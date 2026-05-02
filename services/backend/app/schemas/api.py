from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class CreateProjectRequest(BaseModel):
    title: str
    description: str = ""
    settings: dict[str, Any] = Field(default_factory=dict)


class UpdateProjectRequest(BaseModel):
    title: str | None = None
    description: str | None = None
    status: str | None = None
    settings: dict[str, Any] | None = None


class StoryVideoTurnRequest(BaseModel):
    projectId: str
    threadId: str | None = None
    action: str | None = None
    message: str | None = None
    workflowVariables: dict[str, Any] = Field(default_factory=dict)
    navigation: str | None = None
    targetStage: str | None = None
    textModelId: str | None = None
    videoModelId: str | None = None
    edits: dict[str, Any] = Field(default_factory=dict)
    approvals: dict[str, Any] = Field(default_factory=dict)


class InstallFolderRequest(BaseModel):
    folderPath: str


class InstallCatalogModelRequest(BaseModel):
    templateId: str


class LoadModelRequest(BaseModel):
    modelId: str


class RunLocalSceneGenerationRequest(BaseModel):
    projectId: str
    scene: dict[str, Any]
    modelId: str
    settings: dict[str, Any] = Field(default_factory=dict)


class MergeScenesRequest(BaseModel):
    projectId: str
    timelineId: str
    sceneIds: list[str]
    transition: str = "cut"
