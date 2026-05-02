from __future__ import annotations

import json
from collections.abc import Generator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse

from app.db.database import Database
from app.events.bus import EventBus
from app.schemas.api import CreateProjectRequest, InstallFolderRequest, MergeScenesRequest, RunLocalSceneGenerationRequest, StoryVideoTurnRequest, UpdateProjectRequest
from app.services.memory_service import MemoryService
from app.services.model_runtime_service import ModelRuntimeService
from app.services.project_service import ProjectService
from app.services.workflow_service import WorkflowService
from app.settings import Settings, load_settings


class AppState:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.db = Database(settings.database_path)
        self.events = EventBus()
        self.projects = ProjectService(self.db)
        self.memory = MemoryService(self.db)
        self.models = ModelRuntimeService(self.db, settings.asset_root, self.events)
        self.workflows = WorkflowService(self.db, self.projects, self.memory, self.models, self.events)


def create_app() -> FastAPI:
    settings = load_settings()
    state = AppState(settings)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        state.db.initialize()
        yield
        state.workflows.close()
        state.db.close()

    app = FastAPI(title="Video Generator Backend", version="0.1.0", lifespan=lifespan)
    app.state.backend = state
    removed_workflow_paths = {
        "/projects/generate-script",
        "/projects/generate-characters",
        "/projects/break-into-scenes",
        "/projects/send-prompt",
        "/workflows/story-video",
    }

    @app.middleware("http")
    async def reject_removed_workflow_paths(request: Request, call_next):
        if request.url.path in removed_workflow_paths:
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        return await call_next(request)

    def require_auth(authorization: str | None = Header(default=None)) -> None:
        if authorization != f"Bearer {settings.token}":
            raise HTTPException(status_code=401, detail="Invalid backend token.")

    def backend() -> AppState:
        return state

    @app.get("/health")
    def health() -> dict:
        return {"ok": True, "backend": "video-generator-backend"}

    @app.get("/ready")
    def ready(_: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return {"ok": True, "database": str(app_state.settings.database_path), "models": app_state.models.health()}

    @app.get("/events/stream")
    def events(_: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> StreamingResponse:
        def stream() -> Generator[str, None, None]:
            while True:
                event = app_state.events.next_event(timeout=None)
                yield f"data: {json.dumps(event)}\n\n"

        return StreamingResponse(stream(), media_type="text/event-stream")

    @app.get("/projects")
    def list_projects(_: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> list[dict]:
        return app_state.projects.list_projects()

    @app.post("/projects")
    def create_project(input: CreateProjectRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.projects.create_project(input.title, input.description, input.settings)

    @app.get("/projects/{project_id}")
    def get_project(project_id: str, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict | None:
        return app_state.projects.get_project(project_id)

    @app.patch("/projects/{project_id}")
    def update_project(project_id: str, input: UpdateProjectRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.projects.update_project(project_id, **input.model_dump(exclude_none=True))

    @app.delete("/projects/{project_id}")
    def delete_project(project_id: str, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        app_state.projects.delete_project(project_id)
        return {"ok": True}

    @app.post("/workflows/story-video/turn")
    def story_video_turn(input: StoryVideoTurnRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.workflows.run_story_video_turn(
            project_id=input.projectId,
            thread_id=input.threadId,
            action=input.action,
            message=input.message,
            workflow_variables=input.workflowVariables,
            navigation=input.navigation,
            target_stage=input.targetStage,
            text_model_id=input.textModelId,
            video_model_id=input.videoModelId,
            edits=input.edits,
            approvals=input.approvals,
        )

    @app.get("/models")
    def list_models(_: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> list[dict]:
        return app_state.models.list_installed()

    @app.post("/models/install-from-folder")
    def install_from_folder(input: InstallFolderRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.models.install_from_folder(input.folderPath)

    @app.post("/models/{model_id}/load")
    def load_model(model_id: str, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.models.load_model(model_id)

    @app.post("/models/{model_id}/unload")
    def unload_model(model_id: str, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.models.unload_model(model_id)

    @app.get("/models/{model_id}/health")
    def model_health(model_id: str, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return {**app_state.models.health(), "modelId": model_id}

    @app.post("/jobs/run-local-scene-generation")
    def run_local_scene_generation(input: RunLocalSceneGenerationRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        return app_state.models.generate_video(input.projectId, input.scene, input.modelId, input.settings)

    @app.post("/jobs/merge-scenes")
    def merge_scenes(input: MergeScenesRequest, _: None = Depends(require_auth), app_state: AppState = Depends(backend)) -> dict:
        project = app_state.projects.require_project(input.projectId)
        return {"ok": True, "projectId": input.projectId, "timelineId": input.timelineId, "sceneIds": input.sceneIds, "finalVideo": project.get("finalVideo")}

    return app


app = create_app()
