from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db.database import Database
from app.events.bus import EventBus
from app.services.model_runtime_service import ModelRuntimeService


class ModelRuntimeServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.db = Database(root / "backend.sqlite3")
        self.db.initialize()
        self.events = EventBus()
        self.models = ModelRuntimeService(self.db, root / "assets", self.events)

    def tearDown(self) -> None:
        self.db.close()
        self.tmp.cleanup()

    def test_video_generation_creates_job_artifact_and_progress_events(self) -> None:
        seen_events: list[dict] = []
        self.events.subscribe(seen_events.append)

        result = self.models.generate_video(
            project_id="project-1",
            scene={"id": "scene-1", "title": "Rain Signal", "summary": "A glowing signal appears in rain.", "durationSeconds": 3},
            model_id="deterministic-video",
            settings={"stylePreset": "neon noir"},
        )

        self.assertEqual(result["ok"], True)
        self.assertTrue(Path(result["artifact"]["path"]).is_file())
        job = self.db.fetchone("SELECT * FROM jobs WHERE id = ?", (result["jobId"],))
        self.assertIsNotNone(job)
        self.assertEqual(job["status"], "succeeded")
        self.assertTrue(any(event["type"] == "job.progress" for event in seen_events))
        self.assertTrue(any(event["type"] == "job.completed" for event in seen_events))


if __name__ == "__main__":
    unittest.main()
