from __future__ import annotations

import json
import struct
from contextlib import AbstractContextManager
from copy import deepcopy
from pathlib import Path
from typing import Any

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.types import Command, interrupt

from app.db.database import Database, to_json
from app.events.bus import EventBus
from app.graphs.story_video.graph import StoryVideoGraph
from app.graphs.story_video.state import StoryVideoState
from app.prompts.registry import PromptRegistry
from app.services.ids import new_id, now_iso
from app.services.memory_service import MemoryService
from app.services.model_runtime_service import ModelRuntimeService
from app.services.project_service import ProjectService


STAGE_ORDER = ["script", "characters", "scenes", "render", "review", "finalize"]
STAGE_TO_NODE = {
    "script": "draft_or_revise_script",
    "characters": "draft_or_revise_characters",
    "scenes": "draft_or_revise_scenes",
    "render": "render_scenes",
    "review": "await_user",
    "finalize": "merge_and_finalize",
}
DEFAULT_SCRIPT_CONFIG = {
    "category": "short-film",
    "genre": "drama",
    "tone": "cinematic",
    "audience": "general",
    "durationSeconds": 60,
    "sceneCount": 4,
    "structure": "three-act",
    "language": "EN-US",
    "stylePreset": "cinematic",
    "format": "standard-video",
    "constraints": "",
}


class WorkflowService:
    def __init__(self, db: Database, projects: ProjectService, memory: MemoryService, models: ModelRuntimeService, events: EventBus):
        self.db = db
        self.projects = projects
        self.memory = memory
        self.models = models
        self.events = events
        self.prompts = PromptRegistry.from_package()
        self._checkpointer_cm: AbstractContextManager[Any] = SqliteSaver.from_conn_string(str(self._checkpoint_path()))
        self.checkpointer = self._checkpointer_cm.__enter__()
        self.checkpointer.setup()
        self.graph = StoryVideoGraph(self, self.checkpointer)

    def close(self) -> None:
        self._checkpointer_cm.__exit__(None, None, None)

    def _checkpoint_path(self) -> Path:
        return self.db.path.with_name(f"{self.db.path.stem}.langgraph.sqlite3")

    def run_story_video_turn(
        self,
        project_id: str,
        action: str | None = None,
        message: str | None = None,
        workflow_variables: dict[str, Any] | None = None,
        thread_id: str | None = None,
        navigation: str | None = None,
        target_stage: str | None = None,
        text_model_id: str | None = None,
        video_model_id: str | None = None,
        edits: dict[str, Any] | None = None,
        approvals: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        conversation_id = self.projects.default_conversation_id(project_id)
        workflow_thread_id = thread_id or f"project:{project_id}:story-video"
        graph_run_id = new_id("graph-run")
        now = now_iso()
        turn = {
            "action": action or ("navigate" if navigation else "message"),
            "message": message or "",
            "workflowVariables": workflow_variables or {},
            "navigation": navigation,
            "targetStage": target_stage,
            "textModelId": text_model_id,
            "videoModelId": video_model_id,
            "edits": edits or {},
            "approvals": approvals or {},
        }
        self.db.execute(
            "INSERT INTO graph_runs (id, project_id, conversation_id, thread_id, status, current_node, metadata_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (graph_run_id, project_id, conversation_id, workflow_thread_id, "running", "load_project", to_json({"turn": turn}), now, now),
        )
        config = {"configurable": {"thread_id": workflow_thread_id}}
        try:
            graph_state = self.graph.get_state(config)
            if graph_state.values:
                final_state = self.graph.invoke(Command(resume=turn), config)
            else:
                initial_state: StoryVideoState = {
                    "projectId": project_id,
                    "conversationId": conversation_id,
                    "threadId": workflow_thread_id,
                    "graphRunId": graph_run_id,
                    "pendingTurn": turn,
                    "currentStage": "script",
                    "furthestStageReached": "script",
                    "workflowVariables": self._initial_workflow_variables(project_id, workflow_variables),
                    "lastPromptRefs": {},
                    "textModelId": text_model_id,
                    "videoModelId": video_model_id,
                    "sceneResults": [],
                    "progressEvents": [],
                    "errors": [],
                }
                final_state = self.graph.invoke(initial_state, config)
            status = "awaiting_user" if "__interrupt__" in final_state else "completed"
            self.db.execute(
                "UPDATE graph_runs SET status = ?, current_node = ?, metadata_json = ?, updated_at = ? WHERE id = ?",
                (status, final_state.get("currentStage", "END"), to_json({"turn": turn, "state": self._public_state(final_state)}), now_iso(), graph_run_id),
            )
            return {"runId": graph_run_id, "status": status, "project": self.projects.require_project(project_id), **self._public_state(final_state)}
        except Exception as error:
            self.db.execute("UPDATE graph_runs SET status = ?, current_node = ?, updated_at = ? WHERE id = ?", ("failed", "error", now_iso(), graph_run_id))
            raise error

    def load_project(self, state: StoryVideoState) -> dict[str, Any]:
        self._emit(state, "load_project", 5, "Loaded project state.")
        return {"project": self.projects.require_project(state["projectId"])}

    def ingest_user_turn(self, state: StoryVideoState) -> dict[str, Any]:
        turn = state.get("pendingTurn", {})
        current_stage = state.get("currentStage", "script")
        furthest_stage = state.get("furthestStageReached", current_stage)
        workflow_variables = self._merge_workflow_variables(state.get("workflowVariables", {}), turn.get("workflowVariables") or {})
        action = str(turn.get("action") or ("navigate" if turn.get("navigation") else "message"))
        message = str(turn.get("message") or "")
        navigation = turn.get("navigation")

        work_requested = action in {"message", "revise", "advance", "approve", "render", "finish", "finalize"}
        if navigation:
            current_stage = self._navigate(current_stage, furthest_stage, str(navigation), turn.get("targetStage"))
            work_requested = bool(message) or action not in {"navigate", ""}
        if action in {"advance", "approve"}:
            current_stage = self._next_stage(current_stage)
            furthest_stage = self._max_stage(furthest_stage, current_stage)
            work_requested = True
        elif action == "render":
            current_stage = "render"
            furthest_stage = self._max_stage(furthest_stage, current_stage)
            work_requested = True
        elif action in {"finish", "finalize"}:
            current_stage = "finalize"
            furthest_stage = self._max_stage(furthest_stage, current_stage)
            work_requested = True

        return {
            "action": action,
            "message": message,
            "navigation": navigation,
            "targetStage": turn.get("targetStage"),
            "currentStage": current_stage,
            "furthestStageReached": furthest_stage,
            "workflowVariables": workflow_variables,
            "workRequested": work_requested,
            "textModelId": turn.get("textModelId") or state.get("textModelId"),
            "videoModelId": turn.get("videoModelId") or state.get("videoModelId"),
            "pendingTurn": {},
            "awaitingUser": False,
        }

    def route_stage(self, state: StoryVideoState) -> str:
        if not state.get("workRequested", True):
            return "await_user"
        return STAGE_TO_NODE.get(state.get("currentStage", "script"), "await_user")

    def init_prompt_run(self, state: StoryVideoState) -> dict[str, Any]:
        user_message = self.projects.add_chat_message(state["projectId"], state["conversationId"], "user", state["objective"], "script", state["threadId"])
        run = self.projects.add_prompt_run(state["projectId"], state["conversationId"], user_message["id"], "render_video", state.get("textModelId"), "running")
        state["promptRunId"] = run["id"]
        self._emit(state, "init_prompt_run", 10, "Created prompt run and conversation message.")
        return {"promptRunId": run["id"]}

    def write_or_revise_script(self, state: StoryVideoState) -> dict[str, Any]:
        project = self.projects.require_project(state["projectId"])
        prompt_ref, prompt_text = self._render_script_prompt(state, project)
        user_message = self.projects.add_chat_message(state["projectId"], state["conversationId"], "user", state.get("message", prompt_text), "script", state["threadId"])
        operation = "revise_script" if project["scripts"] else "generate_script"
        run = self.projects.add_prompt_run(state["projectId"], state["conversationId"], user_message["id"], operation, state.get("textModelId"), "running")
        text = self.models.generate_text(prompt_text, state.get("textModelId"), context=f"Project: {project['title']}")
        script = self.projects.add_script(state["projectId"], f"{project['title']} v{len(project['scripts']) + 1}", text["text"], run["id"])
        self.projects.complete_prompt_run(run["id"], [script["id"]])
        self.projects.add_chat_message(state["projectId"], state["conversationId"], "assistant", "Generated a script draft for review.", "script", state["threadId"])
        self._emit(state, "write_or_revise_script", 25, "Generated script version.")
        return {"scriptVersion": script, "promptRunId": run["id"], "lastPromptRefs": {"script": prompt_ref}}

    def extract_characters(self, state: StoryVideoState) -> dict[str, Any]:
        project = self.projects.require_project(state["projectId"])
        if project["characters"] and state.get("action") not in {"message", "revise"}:
            self._emit(state, "extract_characters", 40, "Revisited existing character profiles.")
            return {"characters": project["characters"]}
        prompt_ref, prompt_text = self._render_characters_prompt(state, project)
        user_message = self.projects.add_chat_message(state["projectId"], state["conversationId"], "user", state.get("message") or "Generate characters.", "characters", state["threadId"])
        run = self.projects.add_prompt_run(state["projectId"], state["conversationId"], user_message["id"], "generate_characters", state.get("textModelId"), "running")
        words = [word for word in project["title"].split() if word]
        names = [words[0] if words else "Ava", words[1] if len(words) > 1 else "Milo", "Nova"]
        characters = self.projects.add_characters(
            state["projectId"],
            [
                {
                    "name": name,
                    "visualTraits": [self._script_config(state).get("stylePreset", project["settings"].get("stylePreset", "cinematic")), "consistent reference silhouette"],
                    "behavioralTraits": ["story-driving" if index == 0 else "contrast character"],
                    "promptRunId": run["id"],
                }
                for index, name in enumerate(names)
            ],
        )
        self.projects.complete_prompt_run(run["id"], [character["id"] for character in characters])
        self.projects.add_chat_message(state["projectId"], state["conversationId"], "assistant", f"Generated character profiles from prompt: {prompt_text[:120]}", "characters", state["threadId"])
        self._emit(state, "extract_characters", 40, "Generated character memory and profiles.")
        return {"characters": characters, "promptRunId": run["id"], "lastPromptRefs": {"characters": prompt_ref}}

    def break_into_scenes(self, state: StoryVideoState) -> dict[str, Any]:
        project = self.projects.require_project(state["projectId"])
        if project["scenes"] and state.get("action") not in {"message", "revise"}:
            self._emit(state, "break_into_scenes", 55, "Revisited existing scene plan.")
            return {"scenes": project["scenes"]}
        script = state.get("scriptVersion") or (project["scripts"][-1] if project["scripts"] else {"id": None, "body": state.get("message", "")})
        config = self._script_config(state)
        prompt_ref, _prompt_text = self._render_scenes_prompt(state, project, script)
        user_message = self.projects.add_chat_message(state["projectId"], state["conversationId"], "user", state.get("message") or "Break into scenes.", "scenes", state["threadId"])
        run = self.projects.add_prompt_run(state["projectId"], state["conversationId"], user_message["id"], "break_into_scenes", state.get("textModelId"), "running")
        scene_count = max(1, min(12, int(config.get("sceneCount", 3))))
        duration = max(1, float(config.get("durationSeconds", 45)) / scene_count)
        lines = [line.strip() for line in script["body"].splitlines() if line.strip()]
        summaries = [line for line in lines if line.lower().startswith("scene ")]
        if len(summaries) < scene_count:
            summaries.extend([f"Scene {index + 1}: Advance {state['objective']} with a clear visual beat." for index in range(len(summaries), scene_count)])
        scenes = self.projects.add_scenes(
            state["projectId"],
            [
                {
                    "scriptVersionId": script["id"],
                    "title": f"Scene {index + 1}",
                    "summary": summaries[index],
                    "order": index,
                    "durationSeconds": duration,
                    "status": "pending",
                    "approved": False,
                    "promptRunId": run["id"],
                }
                for index in range(scene_count)
            ],
        )
        self.projects.complete_prompt_run(run["id"], [scene["id"] for scene in scenes])
        self.projects.add_chat_message(state["projectId"], state["conversationId"], "assistant", "Generated a scene plan for review.", "scenes", state["threadId"])
        self._emit(state, "break_into_scenes", 55, "Created scene plan.")
        return {"scenes": scenes, "promptRunId": run["id"], "lastPromptRefs": {"scenes": prompt_ref}}

    def validate_scene_plan(self, state: StoryVideoState) -> dict[str, Any]:
        if not state.get("scenes"):
            return {"errors": ["Scene plan is empty."]}
        self.memory.remember(state["projectId"], "style_bible", f"Style: {state['project']['settings'].get('stylePreset', 'cinematic')}", state["conversationId"])
        self._emit(state, "validate_scene_plan", 65, "Validated scene plan and stored style memory.")
        return {}

    def render_scenes(self, state: StoryVideoState) -> dict[str, Any]:
        results = []
        project = self.projects.require_project(state["projectId"])
        scenes = state.get("scenes") or project["scenes"]
        for scene in scenes:
            result = self.models.generate_video(state["projectId"], scene, state.get("videoModelId"), {"stylePreset": self._script_config(state).get("stylePreset", project["settings"].get("stylePreset", "cinematic"))})
            if result["ok"]:
                self.projects.mark_scene_generated(scene["id"], result["clip"])
            results.append(result)
        self._emit(state, "render_scenes", 85, "Rendered scene artifacts.")
        return {"sceneResults": results, "currentStage": "review", "furthestStageReached": self._max_stage(state.get("furthestStageReached", "render"), "review")}

    def review_scenes(self, state: StoryVideoState) -> dict[str, Any]:
        self._emit(state, "review_scenes", 90, "Prepared rendered scenes for review.")
        return {"currentStage": "review", "awaitingUser": True}

    def merge_scenes(self, state: StoryVideoState) -> dict[str, Any]:
        project = self.projects.require_project(state["projectId"])
        successful = [result for result in state.get("sceneResults", []) if result.get("ok")]
        media_path = self._write_final_media_file(state, successful)
        final_video = {
            "id": new_id("video"),
            "projectId": state["projectId"],
            "url": media_path.as_uri(),
            "path": str(media_path),
            "mimeType": "video/x-msvideo",
            "durationSeconds": sum(float(scene.get("durationSeconds", 0)) for scene in state.get("scenes") or project["scenes"]),
            "createdAt": now_iso(),
            "sourceAssetIds": [result["artifact"]["assetId"] for result in successful],
        }
        self._emit(state, "merge_scenes", 93, "Merged scene artifacts into final video record.")
        return {"finalVideo": final_video}

    def _write_final_media_file(self, state: StoryVideoState, scene_results: list[dict[str, Any]]):
        project = self.projects.require_project(state["projectId"])
        media_dir = self.models.asset_root.parent / "media" / state["projectId"]
        media_dir.mkdir(parents=True, exist_ok=True)
        media_path = media_dir / "final-preview.avi"
        manifest_path = media_dir / "final-preview.json"
        scenes = state.get("scenes") or project["scenes"]
        source_ids = [result["artifact"]["assetId"] for result in scene_results if result.get("ok") and result.get("artifact")]
        media_path.write_bytes(create_storyboard_avi(scenes))
        manifest_path.write_text(
            json.dumps(
                {
                    "projectId": state["projectId"],
                    "projectTitle": project["title"],
                    "sceneCount": len(scenes),
                    "scenes": [{"id": scene["id"], "title": scene["title"], "summary": scene["summary"]} for scene in scenes],
                    "sourceAssetIds": source_ids,
                },
                indent=2,
                sort_keys=True,
            ),
            encoding="utf-8",
        )
        return media_path

    def persist_final_video(self, state: StoryVideoState) -> dict[str, Any]:
        project = self.projects.require_project(state["projectId"])
        script = state.get("scriptVersion") or (project["scripts"][-1] if project["scripts"] else {"id": "missing-script"})
        characters = state.get("characters") or project["characters"]
        scenes = state.get("scenes") or project["scenes"]
        output_ids = [script["id"], *[character["id"] for character in characters], *[scene["id"] for scene in scenes], state["finalVideo"]["id"]]
        self.projects.set_final_video(state["projectId"], state["finalVideo"])
        if state.get("promptRunId"):
            self.projects.complete_prompt_run(state["promptRunId"], output_ids)
        self.projects.add_chat_message(state["projectId"], state["conversationId"], "assistant", "Completed story-to-video workflow and prepared the final render record.", "video", state["threadId"])
        self._emit(state, "persist_final_video", 100, "Completed workflow.")
        return {}

    def merge_and_finalize(self, state: StoryVideoState) -> dict[str, Any]:
        merged = self.merge_scenes(state)
        final_state = {**state, **merged}
        self.persist_final_video(final_state)
        return {"finalVideo": merged["finalVideo"], "currentStage": "finalize", "furthestStageReached": "finalize", "awaitingUser": False}

    def await_user(self, state: StoryVideoState) -> Command:
        payload = self._interrupt_payload(state)
        turn = interrupt(payload)
        return Command(update={"pendingTurn": turn, "awaitingUser": False}, goto="ingest_user_turn")

    def _initial_workflow_variables(self, project_id: str, workflow_variables: dict[str, Any] | None = None) -> dict[str, Any]:
        project = self.projects.require_project(project_id)
        defaults = {
            "scriptConfig": {
                **DEFAULT_SCRIPT_CONFIG,
                "language": project["settings"].get("language", DEFAULT_SCRIPT_CONFIG["language"]),
                "stylePreset": project["settings"].get("stylePreset", DEFAULT_SCRIPT_CONFIG["stylePreset"]),
            },
            "projectSettingsPatch": {},
            "renderSettings": {},
        }
        return self._merge_workflow_variables(defaults, workflow_variables or {})

    def _merge_workflow_variables(self, current: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
        merged = deepcopy(current) if current else {}
        if not merged:
            merged = {"scriptConfig": deepcopy(DEFAULT_SCRIPT_CONFIG), "projectSettingsPatch": {}, "renderSettings": {}}
        for key, value in (incoming or {}).items():
            if isinstance(value, dict) and isinstance(merged.get(key), dict):
                merged[key] = {**merged[key], **value}
            else:
                merged[key] = value
        if "scriptConfig" not in merged:
            merged["scriptConfig"] = deepcopy(DEFAULT_SCRIPT_CONFIG)
        else:
            merged["scriptConfig"] = {**DEFAULT_SCRIPT_CONFIG, **merged["scriptConfig"]}
        return merged

    def _script_config(self, state: StoryVideoState) -> dict[str, Any]:
        return {**DEFAULT_SCRIPT_CONFIG, **state.get("workflowVariables", {}).get("scriptConfig", {})}

    def _render_script_prompt(self, state: StoryVideoState, project: dict[str, Any]) -> tuple[dict[str, str], str]:
        config = self._script_config(state)
        latest = project["scripts"][-1]["body"] if project["scripts"] else "No previous script."
        rendered = self.prompts.render(
            "story_video.script.user",
            {
                "project_title": project["title"],
                "objective": state.get("message") or "Revise the current script.",
                "previous_script": latest,
                "category": config["category"],
                "genre": config["genre"],
                "tone": config["tone"],
                "audience": config["audience"],
                "duration_seconds": config["durationSeconds"],
                "scene_count": config["sceneCount"],
                "structure": config["structure"],
                "language": config["language"],
                "style_preset": config["stylePreset"],
                "format": config["format"],
                "constraints": config.get("constraints", ""),
            },
        )
        return rendered.ref, rendered.text

    def _render_characters_prompt(self, state: StoryVideoState, project: dict[str, Any]) -> tuple[dict[str, str], str]:
        config = self._script_config(state)
        script_excerpt = project["scripts"][-1]["body"][:1200] if project["scripts"] else state.get("message", "")
        rendered = self.prompts.render(
            "story_video.characters.user",
            {
                "project_title": project["title"],
                "script_excerpt": script_excerpt,
                "style_preset": config["stylePreset"],
                "tone": config["tone"],
                "genre": config["genre"],
            },
        )
        return rendered.ref, rendered.text

    def _render_scenes_prompt(self, state: StoryVideoState, project: dict[str, Any], script: dict[str, Any]) -> tuple[dict[str, str], str]:
        config = self._script_config(state)
        character_summary = "; ".join(character["name"] for character in project["characters"]) or "No characters generated yet."
        rendered = self.prompts.render(
            "story_video.scenes.user",
            {
                "project_title": project["title"],
                "script_body": script.get("body", ""),
                "character_summary": character_summary,
                "scene_count": config["sceneCount"],
                "duration_seconds": config["durationSeconds"],
                "tone": config["tone"],
                "style_preset": config["stylePreset"],
            },
        )
        return rendered.ref, rendered.text

    def _interrupt_payload(self, state: StoryVideoState) -> dict[str, Any]:
        actions = self._allowed_actions(state)
        rendered = self.prompts.render(
            "story_video.interrupt.payload",
            {
                "current_stage": state.get("currentStage", "script"),
                "summary": self._stage_summary(state),
                "allowed_actions": ", ".join(actions),
                "workflow_variables": state.get("workflowVariables", {}),
            },
        )
        return {
            "currentStage": state.get("currentStage", "script"),
            "furthestStageReached": state.get("furthestStageReached", "script"),
            "allowedActions": actions,
            "message": rendered.text,
            "promptRef": rendered.ref,
        }

    def _stage_summary(self, state: StoryVideoState) -> str:
        stage = state.get("currentStage", "script")
        if stage == "script" and state.get("scriptVersion"):
            return f"Script version {state['scriptVersion'].get('version')} is ready for review."
        if stage == "characters":
            return f"{len(state.get('characters', []))} character profiles are ready for review."
        if stage == "scenes":
            return f"{len(state.get('scenes', []))} scenes are ready for review."
        return f"Workflow is waiting at {stage}."

    def _allowed_actions(self, state: StoryVideoState) -> list[str]:
        stage = state.get("currentStage", "script")
        actions = ["message", "revise"]
        if self._stage_index(stage) > 0:
            actions.append("back")
        if self._stage_index(stage) < self._stage_index(state.get("furthestStageReached", stage)):
            actions.append("forward")
        if stage in {"script", "characters", "scenes"}:
            actions.append("advance")
        if stage == "render":
            actions.append("render")
        if stage == "review":
            actions.append("finalize")
        return actions

    def _navigate(self, current_stage: str, furthest_stage: str, navigation: str, target_stage: str | None) -> str:
        if navigation == "back":
            return self._previous_stage(current_stage)
        if navigation == "forward":
            next_stage = self._next_stage(current_stage)
            return next_stage if self._stage_index(next_stage) <= self._stage_index(furthest_stage) else current_stage
        if navigation == "goto" and target_stage in STAGE_ORDER and self._stage_index(target_stage) <= self._stage_index(furthest_stage):
            return target_stage
        return current_stage

    def _next_stage(self, stage: str) -> str:
        return STAGE_ORDER[min(self._stage_index(stage) + 1, len(STAGE_ORDER) - 1)]

    def _previous_stage(self, stage: str) -> str:
        return STAGE_ORDER[max(self._stage_index(stage) - 1, 0)]

    def _max_stage(self, left: str, right: str) -> str:
        return left if self._stage_index(left) >= self._stage_index(right) else right

    def _stage_index(self, stage: str) -> int:
        return STAGE_ORDER.index(stage) if stage in STAGE_ORDER else 0

    def _emit(self, state: StoryVideoState, stage: str, progress: int, message: str) -> None:
        event = {"type": "workflow.progress", "projectId": state["projectId"], "runId": state.get("promptRunId"), "stage": stage, "progress": progress, "message": message}
        self.events.publish(event)
        self.db.execute(
            "INSERT INTO graph_events (id, graph_run_id, project_id, type, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (new_id("graph-event"), state.get("graphRunId"), state["projectId"], stage, to_json(event), now_iso()),
        )

    def _public_state(self, state: StoryVideoState) -> dict[str, Any]:
        return {
            "projectId": state["projectId"],
            "threadId": state.get("threadId"),
            "currentStage": state.get("currentStage", "script"),
            "furthestStageReached": state.get("furthestStageReached", state.get("currentStage", "script")),
            "allowedActions": self._allowed_actions(state),
            "navigation": {"canGoBack": self._stage_index(state.get("currentStage", "script")) > 0, "canGoForward": self._stage_index(state.get("currentStage", "script")) < self._stage_index(state.get("furthestStageReached", state.get("currentStage", "script")))},
            "promptRunId": state.get("promptRunId"),
            "scriptVersionId": state.get("scriptVersion", {}).get("id"),
            "sceneCount": len(state.get("scenes", [])),
            "finalVideoId": state.get("finalVideo", {}).get("id"),
            "lastPromptRefs": state.get("lastPromptRefs", {}),
        }


def create_storyboard_avi(scenes: list[dict[str, Any]], width: int = 320, height: int = 180) -> bytes:
    frames = [_frame_bytes(index, width, height) for index, _scene in enumerate(scenes or [{}])]
    frame_size = len(frames[0])
    frame_count = len(frames)
    microseconds_per_frame = 1_000_000
    avih = (
        struct.pack(
            "<IIIIIIIIIIIIII",
            microseconds_per_frame,
            frame_size,
            0,
            0x10,
            frame_count,
            0,
            1,
            frame_size,
            width,
            height,
            0,
            0,
            0,
            0,
        )
    )
    strh = struct.pack("<4s4sIHHIIIIIIIIhhhh", b"vids", b"DIB ", 0, 0, 0, 0, 1, 1, 0, frame_count, frame_size, 0xFFFFFFFF, 0, 0, 0, width, height)
    strf = struct.pack("<IiiHHIIiiII", 40, width, height, 1, 24, 0, frame_size, 0, 0, 0, 0)
    hdrl = _list_chunk(b"hdrl", _chunk(b"avih", avih) + _list_chunk(b"strl", _chunk(b"strh", strh) + _chunk(b"strf", strf)))
    movi_payload = b""
    offsets: list[int] = []
    for frame in frames:
        offsets.append(len(movi_payload) + 4)
        movi_payload += _chunk(b"00db", frame)
    movi = _list_chunk(b"movi", movi_payload)
    idx_entries = b"".join(struct.pack("<4sIII", b"00db", 0x10, offset, frame_size) for offset in offsets)
    body = hdrl + movi + _chunk(b"idx1", idx_entries)
    return b"RIFF" + struct.pack("<I", len(body) + 4) + b"AVI " + body


def _frame_bytes(index: int, width: int, height: int) -> bytes:
    row_padding = (4 - (width * 3) % 4) % 4
    rows = []
    base = [(35, 45, 80), (70, 90, 140), (110, 80, 45), (40, 110, 100)][index % 4]
    for y in range(height):
        row = bytearray()
        for x in range(width):
            stripe = 50 if (x + y + index * 30) % 90 < 20 else 0
            row.extend((min(255, base[2] + stripe), min(255, base[1] + stripe), min(255, base[0] + stripe)))
        row.extend(b"\x00" * row_padding)
        rows.insert(0, bytes(row))
    return b"".join(rows)


def _chunk(chunk_id: bytes, payload: bytes) -> bytes:
    padding = b"\x00" if len(payload) % 2 else b""
    return chunk_id + struct.pack("<I", len(payload)) + payload + padding


def _list_chunk(list_type: bytes, payload: bytes) -> bytes:
    return b"LIST" + struct.pack("<I", len(payload) + 4) + list_type + payload
