from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.prompts.registry import PromptRegistry


class PromptRegistryTest(unittest.TestCase):
    def test_renders_script_prompt_with_frontend_workflow_variables(self) -> None:
        registry = PromptRegistry.from_package()

        rendered = registry.render(
            "story_video.script.user",
            {
                "project_title": "Neon Archive",
                "objective": "A detective follows a lost signal.",
                "previous_script": "No previous script.",
                "category": "short-film",
                "genre": "thriller",
                "tone": "suspenseful",
                "audience": "young-adults",
                "duration_seconds": 45,
                "scene_count": 3,
                "structure": "three-act",
                "language": "EN-US",
                "style_preset": "neon noir",
                "format": "vertical-social",
                "constraints": "No voiceover.",
            },
        )

        self.assertEqual(rendered.prompt_id, "story_video.script.user")
        self.assertEqual(rendered.version, "1")
        self.assertIn("A detective follows a lost signal.", rendered.text)
        self.assertIn("thriller", rendered.text)
        self.assertIn("suspenseful", rendered.text)
        self.assertIn("3 scenes", rendered.text)
        self.assertIn("45 seconds", rendered.text)
        self.assertIn("No voiceover.", rendered.text)

    def test_prompt_rendering_changes_when_stage_variables_change(self) -> None:
        registry = PromptRegistry.from_package()
        base_variables = {
            "project_title": "Neon Archive",
            "objective": "A detective follows a lost signal.",
            "previous_script": "No previous script.",
            "category": "short-film",
            "genre": "thriller",
            "tone": "suspenseful",
            "audience": "young-adults",
            "duration_seconds": 45,
            "scene_count": 3,
            "structure": "three-act",
            "language": "EN-US",
            "style_preset": "neon noir",
            "format": "vertical-social",
            "constraints": "No voiceover.",
        }

        first = registry.render("story_video.script.user", base_variables)
        second = registry.render(
            "story_video.script.user",
            {**base_variables, "scene_count": 6, "duration_seconds": 90, "tone": "hopeful"},
        )

        self.assertNotEqual(first.text, second.text)
        self.assertIn("3 scenes", first.text)
        self.assertIn("6 scenes", second.text)
        self.assertIn("45 seconds", first.text)
        self.assertIn("90 seconds", second.text)
        self.assertIn("hopeful", second.text)

    def test_missing_required_prompt_variable_fails_fast(self) -> None:
        registry = PromptRegistry.from_package()

        with self.assertRaisesRegex(ValueError, "scene_count"):
            registry.render(
                "story_video.script.user",
                {
                    "project_title": "Neon Archive",
                    "objective": "A detective follows a lost signal.",
                    "previous_script": "No previous script.",
                    "category": "short-film",
                    "genre": "thriller",
                    "tone": "suspenseful",
                    "audience": "young-adults",
                    "duration_seconds": 45,
                    "structure": "three-act",
                    "language": "EN-US",
                    "style_preset": "neon noir",
                    "format": "vertical-social",
                    "constraints": "No voiceover.",
                },
            )


if __name__ == "__main__":
    unittest.main()
