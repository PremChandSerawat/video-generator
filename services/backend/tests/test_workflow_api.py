from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import create_app


class WorkflowApiTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.previous_env = {
            "VIDEO_BACKEND_DB": os.environ.get("VIDEO_BACKEND_DB"),
            "VIDEO_BACKEND_ASSETS": os.environ.get("VIDEO_BACKEND_ASSETS"),
            "VIDEO_BACKEND_TOKEN": os.environ.get("VIDEO_BACKEND_TOKEN"),
        }
        os.environ["VIDEO_BACKEND_DB"] = str(root / "backend.sqlite3")
        os.environ["VIDEO_BACKEND_ASSETS"] = str(root / "assets")
        os.environ["VIDEO_BACKEND_TOKEN"] = "test-token"

    def tearDown(self) -> None:
        for key, value in self.previous_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        self.tmp.cleanup()

    def test_story_video_turn_endpoint_replaces_legacy_workflow_routes(self) -> None:
        with TestClient(create_app()) as client:
            headers = {"Authorization": "Bearer test-token"}
            project = client.post("/projects", headers=headers, json={"title": "Neon Archive", "description": "A rain signal."}).json()

            response = client.post(
                "/workflows/story-video/turn",
                headers=headers,
                json={
                    "projectId": project["id"],
                    "action": "message",
                    "message": "Write a rain signal thriller.",
                    "workflowVariables": {
                        "scriptConfig": {
                            "category": "short-film",
                            "genre": "thriller",
                            "tone": "suspenseful",
                            "audience": "young-adults",
                            "durationSeconds": 45,
                            "sceneCount": 3,
                            "structure": "three-act",
                            "language": "EN-US",
                            "stylePreset": "neon noir",
                            "format": "vertical-social",
                            "constraints": "No voiceover.",
                        }
                    },
                },
            )

            self.assertEqual(response.status_code, 200)
            payload = response.json()
            self.assertEqual(payload["status"], "awaiting_user")
            self.assertEqual(payload["currentStage"], "script")
            self.assertEqual(payload["furthestStageReached"], "script")
            self.assertIn("threadId", payload)
            self.assertEqual(client.post("/projects/generate-script", headers=headers, json={}).status_code, 404)
            self.assertEqual(client.post("/projects/generate-characters", headers=headers, json={}).status_code, 404)
            self.assertEqual(client.post("/projects/break-into-scenes", headers=headers, json={}).status_code, 404)
            self.assertEqual(client.post("/projects/send-prompt", headers=headers, json={}).status_code, 404)
            self.assertEqual(client.post("/workflows/story-video", headers=headers, json={}).status_code, 404)


if __name__ == "__main__":
    unittest.main()
