from __future__ import annotations

from typing import Any

from langgraph.graph import END, START, StateGraph

from app.graphs.story_video.state import StoryVideoState


class StoryVideoGraph:
    """Compiled LangGraph workflow for the story-to-video state machine."""

    def __init__(self, workflow: Any, checkpointer: Any):
        self.workflow = workflow
        self.graph = self._compile(checkpointer)

    def invoke(self, state: StoryVideoState | Any, config: dict[str, Any]) -> StoryVideoState:
        return self.graph.invoke(state, config)

    def get_state(self, config: dict[str, Any]) -> Any:
        return self.graph.get_state(config)

    def _compile(self, checkpointer: Any):
        builder = StateGraph(StoryVideoState)
        builder.add_node("load_project", self.workflow.load_project)
        builder.add_node("ingest_user_turn", self.workflow.ingest_user_turn)
        builder.add_node("draft_or_revise_script", self.workflow.write_or_revise_script)
        builder.add_node("draft_or_revise_characters", self.workflow.extract_characters)
        builder.add_node("draft_or_revise_scenes", self.workflow.break_into_scenes)
        builder.add_node("render_scenes", self.workflow.render_scenes)
        builder.add_node("review_scenes", self.workflow.review_scenes)
        builder.add_node("merge_and_finalize", self.workflow.merge_and_finalize)
        builder.add_node("await_user", self.workflow.await_user)
        builder.add_edge(START, "load_project")
        builder.add_edge("load_project", "ingest_user_turn")
        builder.add_conditional_edges(
            "ingest_user_turn",
            self.workflow.route_stage,
            {
                "draft_or_revise_script": "draft_or_revise_script",
                "draft_or_revise_characters": "draft_or_revise_characters",
                "draft_or_revise_scenes": "draft_or_revise_scenes",
                "render_scenes": "render_scenes",
                "await_user": "await_user",
                "merge_and_finalize": "merge_and_finalize",
            },
        )
        builder.add_edge("draft_or_revise_script", "await_user")
        builder.add_edge("draft_or_revise_characters", "await_user")
        builder.add_edge("draft_or_revise_scenes", "await_user")
        builder.add_edge("render_scenes", "review_scenes")
        builder.add_edge("review_scenes", "await_user")
        builder.add_edge("merge_and_finalize", END)
        return builder.compile(checkpointer=checkpointer)
