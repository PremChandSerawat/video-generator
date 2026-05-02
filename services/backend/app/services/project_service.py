from __future__ import annotations

from typing import Any

from app.db.database import Database, from_json, to_json
from app.services.ids import new_id, now_iso

DEFAULT_SETTINGS = {
    "language": "EN-US",
    "aspectRatio": "16:9",
    "resolution": "1024x576",
    "seed": 1234,
    "stylePreset": "cinematic",
}


class ProjectService:
    def __init__(self, db: Database):
        self.db = db

    def create_project(self, title: str, description: str = "", settings: dict[str, Any] | None = None) -> dict[str, Any]:
        now = now_iso()
        project_id = new_id("project")
        next_settings = {**DEFAULT_SETTINGS, **(settings or {})}
        self.db.execute(
            """
            INSERT INTO projects (id, title, description, status, settings_json, final_video_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, NULL, ?, ?)
            """,
            (project_id, title, description, "draft", to_json(next_settings), now, now),
        )
        self.create_conversation(project_id, "Project conversation", now)
        project = self.get_project(project_id)
        if project is None:
            raise RuntimeError("Project was not persisted.")
        return project

    def create_conversation(self, project_id: str, title: str, timestamp: str | None = None) -> dict[str, Any]:
        now = timestamp or now_iso()
        conversation = {"id": new_id("conversation"), "projectId": project_id, "title": title, "createdAt": now, "updatedAt": now}
        self.db.execute(
            "INSERT INTO conversations (id, project_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            (conversation["id"], project_id, title, now, now),
        )
        return conversation

    def list_projects(self) -> list[dict[str, Any]]:
        rows = self.db.fetchall("SELECT * FROM projects ORDER BY updated_at DESC")
        return [self._summary_from_row(row) for row in rows]

    def get_project(self, project_id: str) -> dict[str, Any] | None:
        row = self.db.fetchone("SELECT * FROM projects WHERE id = ?", (project_id,))
        if row is None:
            return None
        return self._project_from_row(row)

    def require_project(self, project_id: str) -> dict[str, Any]:
        project = self.get_project(project_id)
        if project is None:
            raise KeyError(f"Project not found: {project_id}")
        return project

    def update_project(self, project_id: str, **updates: Any) -> dict[str, Any]:
        project = self.require_project(project_id)
        settings = {**project["settings"], **updates.get("settings", {})}
        now = now_iso()
        self.db.execute(
            """
            UPDATE projects
            SET title = ?, description = ?, status = ?, settings_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                updates.get("title", project["title"]),
                updates.get("description", project["description"]),
                updates.get("status", project["status"]),
                to_json(settings),
                now,
                project_id,
            ),
        )
        return self.require_project(project_id)

    def delete_project(self, project_id: str) -> None:
        self.db.execute("DELETE FROM projects WHERE id = ?", (project_id,))

    def default_conversation_id(self, project_id: str) -> str:
        row = self.db.fetchone("SELECT id FROM conversations WHERE project_id = ? ORDER BY created_at ASC LIMIT 1", (project_id,))
        if row:
            return str(row["id"])
        return self.create_conversation(project_id, "Project conversation")["id"]

    def add_chat_message(self, project_id: str, conversation_id: str, role: str, content: str, intent: str | None = None, thread_id: str | None = None) -> dict[str, Any]:
        now = now_iso()
        message = {
            "id": new_id("message"),
            "projectId": project_id,
            "conversationId": conversation_id,
            "threadId": thread_id or f"project:{project_id}:conversation:{conversation_id}",
            "role": role,
            "content": content,
            "intent": intent,
            "createdAt": now,
        }
        self.db.execute(
            """
            INSERT INTO chat_messages (id, project_id, conversation_id, thread_id, role, content, intent, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (message["id"], project_id, conversation_id, message["threadId"], role, content, intent, now),
        )
        return message

    def add_prompt_run(self, project_id: str, conversation_id: str, message_id: str, operation: str, model_id: str | None = None, status: str = "running") -> dict[str, Any]:
        now = now_iso()
        run = {
            "id": new_id("prompt-run"),
            "projectId": project_id,
            "conversationId": conversation_id,
            "messageId": message_id,
            "operation": operation,
            "inputArtifactIds": [],
            "outputArtifactIds": [],
            "status": status,
            "modelId": model_id,
            "createdAt": now,
        }
        self.db.execute(
            """
            INSERT INTO prompt_runs (
              id, project_id, conversation_id, message_id, operation, input_artifact_ids_json,
              output_artifact_ids_json, status, model_id, error, created_at, completed_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)
            """,
            (run["id"], project_id, conversation_id, message_id, operation, "[]", "[]", status, model_id, now),
        )
        return run

    def complete_prompt_run(self, prompt_run_id: str, output_artifact_ids: list[str], status: str = "succeeded", error: str | None = None) -> None:
        self.db.execute(
            """
            UPDATE prompt_runs
            SET output_artifact_ids_json = ?, status = ?, error = ?, completed_at = ?
            WHERE id = ?
            """,
            (to_json(output_artifact_ids), status, error, now_iso(), prompt_run_id),
        )

    def add_script(self, project_id: str, title: str, body: str, prompt_run_id: str) -> dict[str, Any]:
        now = now_iso()
        latest = self.db.fetchone("SELECT * FROM script_versions WHERE project_id = ? ORDER BY version DESC LIMIT 1", (project_id,))
        version = int(latest["version"]) + 1 if latest else 1
        script = {
            "id": new_id("script"),
            "projectId": project_id,
            "title": title,
            "body": body,
            "parentVersionId": latest["id"] if latest else None,
            "version": version,
            "promptRunId": prompt_run_id,
            "createdAt": now,
        }
        self.db.execute(
            """
            INSERT INTO script_versions (id, project_id, title, body, parent_version_id, version, prompt_run_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (script["id"], project_id, title, body, script["parentVersionId"], version, prompt_run_id, now),
        )
        return script

    def add_characters(self, project_id: str, characters: list[dict[str, Any]]) -> list[dict[str, Any]]:
        rows = []
        for character in characters:
            now = character.get("createdAt") or now_iso()
            row = {
                "id": character.get("id") or new_id("character"),
                "projectId": project_id,
                "name": character["name"],
                "visualTraits": character.get("visualTraits", []),
                "behavioralTraits": character.get("behavioralTraits", []),
                "referenceAssetIds": character.get("referenceAssetIds", []),
                "promptRunId": character.get("promptRunId"),
                "createdAt": now,
                "updatedAt": now,
            }
            rows.append(row)
            self.db.execute(
                """
                INSERT INTO characters (
                  id, project_id, name, visual_traits_json, behavioral_traits_json, reference_asset_ids_json,
                  prompt_run_id, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (row["id"], project_id, row["name"], to_json(row["visualTraits"]), to_json(row["behavioralTraits"]), to_json(row["referenceAssetIds"]), row["promptRunId"], now, now),
            )
        return rows

    def add_scenes(self, project_id: str, scenes: list[dict[str, Any]]) -> list[dict[str, Any]]:
        rows = []
        for index, scene in enumerate(scenes):
            now = scene.get("createdAt") or now_iso()
            row = {
                "id": scene.get("id") or new_id("scene"),
                "projectId": project_id,
                "scriptVersionId": scene.get("scriptVersionId"),
                "title": scene.get("title") or f"Scene {index + 1}",
                "summary": scene["summary"],
                "order": scene.get("order", index),
                "durationSeconds": scene.get("durationSeconds", 3),
                "status": scene.get("status", "pending"),
                "approved": bool(scene.get("approved", False)),
                "clip": scene.get("clip"),
                "promptRunId": scene.get("promptRunId"),
                "createdAt": now,
                "updatedAt": now,
            }
            rows.append(row)
            self.db.execute(
                """
                INSERT INTO scenes (
                  id, project_id, script_version_id, title, summary, scene_order, duration_seconds,
                  status, approved, clip_json, prompt_run_id, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (row["id"], project_id, row["scriptVersionId"], row["title"], row["summary"], row["order"], row["durationSeconds"], row["status"], 1 if row["approved"] else 0, to_json(row["clip"]) if row["clip"] else None, row["promptRunId"], now, now),
            )
        return rows

    def mark_scene_generated(self, scene_id: str, clip: dict[str, Any]) -> None:
        self.db.execute("UPDATE scenes SET status = ?, approved = 1, clip_json = ?, updated_at = ? WHERE id = ?", ("generated", to_json(clip), now_iso(), scene_id))

    def set_final_video(self, project_id: str, final_video: dict[str, Any]) -> None:
        self.db.execute("UPDATE projects SET status = ?, final_video_json = ?, updated_at = ? WHERE id = ?", ("completed", to_json(final_video), now_iso(), project_id))

    def _project_from_row(self, row: dict[str, Any]) -> dict[str, Any]:
        project_id = str(row["id"])
        return {
            "id": project_id,
            "title": row["title"],
            "description": row["description"],
            "status": row["status"],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
            "settings": from_json(row["settings_json"], {}),
            "scripts": self._scripts(project_id),
            "characters": self._characters(project_id),
            "scenes": self._scenes(project_id),
            "chatMessages": self._chat_messages(project_id),
            "promptRuns": self._prompt_runs(project_id),
            "finalVideo": from_json(row["final_video_json"], None),
        }

    def _summary_from_row(self, row: dict[str, Any]) -> dict[str, Any]:
        project = self._project_from_row(row)
        duration = sum(scene["durationSeconds"] for scene in project["scenes"])
        completed = sum(1 for scene in project["scenes"] if scene["status"] == "generated" or scene["approved"])
        return {
            "id": project["id"],
            "title": project["title"],
            "description": project["description"],
            "status": project["status"],
            "createdAt": project["createdAt"],
            "updatedAt": project["updatedAt"],
            "updatedLabel": "Updated recently",
            "seed": str(project["settings"].get("seed", "")),
            "durationLabel": f"{int(duration // 60)}:{int(duration % 60):02d}",
            "language": project["settings"].get("language", "EN-US"),
            "formatLabel": f"{project['settings'].get('aspectRatio', '16:9')} {project['settings'].get('resolution', '1024x576')}",
            "progress": round((completed / len(project["scenes"])) * 100) if project["scenes"] else None,
        }

    def _scripts(self, project_id: str) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "title": row["title"],
                "body": row["body"],
                "parentVersionId": row["parent_version_id"],
                "version": row["version"],
                "promptRunId": row["prompt_run_id"],
                "createdAt": row["created_at"],
            }
            for row in self.db.fetchall("SELECT * FROM script_versions WHERE project_id = ? ORDER BY version ASC", (project_id,))
        ]

    def _characters(self, project_id: str) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "name": row["name"],
                "visualTraits": from_json(row["visual_traits_json"], []),
                "behavioralTraits": from_json(row["behavioral_traits_json"], []),
                "referenceAssetIds": from_json(row["reference_asset_ids_json"], []),
                "promptRunId": row["prompt_run_id"],
                "createdAt": row["created_at"],
                "updatedAt": row["updated_at"],
            }
            for row in self.db.fetchall("SELECT * FROM characters WHERE project_id = ? ORDER BY created_at ASC", (project_id,))
        ]

    def _scenes(self, project_id: str) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "scriptVersionId": row["script_version_id"],
                "title": row["title"],
                "summary": row["summary"],
                "order": row["scene_order"],
                "durationSeconds": row["duration_seconds"],
                "status": row["status"],
                "approved": row["approved"] == 1,
                "clip": from_json(row["clip_json"], None),
                "promptRunId": row["prompt_run_id"],
                "createdAt": row["created_at"],
                "updatedAt": row["updated_at"],
            }
            for row in self.db.fetchall("SELECT * FROM scenes WHERE project_id = ? ORDER BY scene_order ASC", (project_id,))
        ]

    def _chat_messages(self, project_id: str) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "conversationId": row["conversation_id"],
                "threadId": row["thread_id"],
                "role": row["role"],
                "content": row["content"],
                "intent": row["intent"],
                "createdAt": row["created_at"],
            }
            for row in self.db.fetchall("SELECT * FROM chat_messages WHERE project_id = ? ORDER BY created_at ASC", (project_id,))
        ]

    def _prompt_runs(self, project_id: str) -> list[dict[str, Any]]:
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "conversationId": row["conversation_id"],
                "messageId": row["message_id"],
                "operation": row["operation"],
                "inputArtifactIds": from_json(row["input_artifact_ids_json"], []),
                "outputArtifactIds": from_json(row["output_artifact_ids_json"], []),
                "status": row["status"],
                "modelId": row["model_id"],
                "error": row["error"],
                "createdAt": row["created_at"],
                "completedAt": row["completed_at"],
            }
            for row in self.db.fetchall("SELECT * FROM prompt_runs WHERE project_id = ? ORDER BY created_at ASC", (project_id,))
        ]
