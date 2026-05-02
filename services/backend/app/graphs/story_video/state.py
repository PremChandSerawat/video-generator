from __future__ import annotations

import operator
from typing import Any, Annotated, TypedDict


class StoryVideoState(TypedDict, total=False):
    projectId: str
    conversationId: str
    threadId: str
    promptRunId: str
    graphRunId: str
    objective: str
    message: str
    action: str
    navigation: str | None
    targetStage: str | None
    currentStage: str
    furthestStageReached: str
    awaitingUser: bool
    workRequested: bool
    pendingTurn: dict[str, Any]
    workflowVariables: dict[str, Any]
    lastPromptRefs: dict[str, dict[str, str]]
    config: dict[str, Any]
    textModelId: str | None
    videoModelId: str | None
    renderNow: bool
    project: dict[str, Any]
    scriptVersion: dict[str, Any]
    characters: list[dict[str, Any]]
    scenes: list[dict[str, Any]]
    sceneResults: Annotated[list[dict[str, Any]], operator.add]
    finalVideo: dict[str, Any]
    progressEvents: Annotated[list[dict[str, Any]], operator.add]
    errors: Annotated[list[str], operator.add]
