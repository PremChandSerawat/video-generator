from __future__ import annotations

import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db.database import Database
from app.events.bus import EventBus
from app.services.memory_service import MemoryService
from app.services.model_runtime_service import ModelRuntimeService
from app.services.project_service import ProjectService
from app.services.workflow_service import WorkflowService


class ProjectWorkflowTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.db = Database(root / "backend.sqlite3")
        self.db.initialize()
        self.events = EventBus()
        self.projects = ProjectService(self.db)
        self.memory = MemoryService(self.db)
        self.models = ModelRuntimeService(self.db, root / "assets", self.events)
        self.workflows = WorkflowService(self.db, self.projects, self.memory, self.models, self.events)

    def tearDown(self) -> None:
        self.workflows.close()
        self.db.close()
        self.tmp.cleanup()

    def test_story_video_turn_persists_state_and_navigates_between_stages(self) -> None:
        project = self.projects.create_project(
            title="Neon Archive",
            description="A detective finds a lost signal.",
            settings={"language": "EN-US", "stylePreset": "neon noir", "seed": 7},
        )

        result = self.workflows.run_story_video_turn(
            project_id=project["id"],
            action="message",
            message="Write a thriller about a signal in the rain.",
            workflow_variables={
                "scriptConfig": {
                    "category": "short-film",
                    "genre": "thriller",
                    "tone": "suspenseful",
                    "audience": "young-adults",
                    "durationSeconds": 75,
                    "sceneCount": 5,
                    "structure": "three-act",
                    "language": "EN-US",
                    "stylePreset": "neon noir",
                    "format": "vertical-social",
                    "constraints": "No voiceover.",
                }
            },
            text_model_id="deterministic-text",
        )

        saved = self.projects.get_project(project["id"])
        self.assertEqual(result["status"], "awaiting_user")
        self.assertEqual(result["currentStage"], "script")
        self.assertEqual(result["furthestStageReached"], "script")
        self.assertIn("advance", result["allowedActions"])
        self.assertEqual(len(saved["scripts"]), 1)
        self.assertIn("5 scenes", saved["scripts"][0]["body"])
        self.assertIn("75 seconds", saved["scripts"][0]["body"])
        self.assertGreaterEqual(len(saved["chatMessages"]), 1)
        self.assertGreaterEqual(len(saved["promptRuns"]), 1)

        advanced = self.workflows.run_story_video_turn(project_id=project["id"], thread_id=result["threadId"], action="advance")
        with_characters = self.projects.get_project(project["id"])
        self.assertEqual(advanced["currentStage"], "characters")
        self.assertEqual(advanced["furthestStageReached"], "characters")
        self.assertGreaterEqual(len(with_characters["characters"]), 3)

        back = self.workflows.run_story_video_turn(project_id=project["id"], thread_id=result["threadId"], navigation="back")
        self.assertEqual(back["currentStage"], "script")
        self.assertEqual(len(self.projects.get_project(project["id"])["characters"]), len(with_characters["characters"]))

        forward = self.workflows.run_story_video_turn(project_id=project["id"], thread_id=result["threadId"], navigation="forward")
        self.assertEqual(forward["currentStage"], "characters")
        self.assertEqual(len(self.projects.get_project(project["id"])["characters"]), len(with_characters["characters"]))

    def test_story_video_turn_resumes_after_service_rebuild(self) -> None:
        project = self.projects.create_project(title="Threaded Signal", description="A signal crosses time.", settings={})

        first = self.workflows.run_story_video_turn(
            project_id=project["id"],
            action="message",
            message="Write a mystery about an old transmitter.",
            workflow_variables={
                "scriptConfig": {
                    "category": "short-film",
                    "genre": "mystery",
                    "tone": "mysterious",
                    "audience": "general",
                    "durationSeconds": 45,
                    "sceneCount": 3,
                    "structure": "three-act",
                    "language": "EN-US",
                    "stylePreset": "cinematic",
                    "format": "standard-video",
                    "constraints": "",
                }
            },
        )
        rebuilt = WorkflowService(self.db, self.projects, self.memory, self.models, self.events)
        try:
            resumed = rebuilt.run_story_video_turn(project_id=project["id"], thread_id=first["threadId"], action="advance")
        finally:
            rebuilt.close()

        self.assertEqual(resumed["currentStage"], "characters")
        self.assertEqual(resumed["threadId"], first["threadId"])

    def test_project_queries_are_safe_from_fastapi_worker_threads(self) -> None:
        self.projects.create_project(
            title="Threaded Project",
            description="Created on the main thread.",
            settings={},
        )

        with ThreadPoolExecutor(max_workers=1) as executor:
            projects = executor.submit(self.projects.list_projects).result()

        self.assertEqual(projects[0]["title"], "Threaded Project")


if __name__ == "__main__":
    unittest.main()
