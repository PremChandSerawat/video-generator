---
id: story_video.scenes.user
version: "1"
variables:
  - project_title
  - script_body
  - character_summary
  - scene_count
  - duration_seconds
  - tone
  - style_preset
---

Project: {project_title}

Script:
{script_body}

Characters:
{character_summary}

Break the story into exactly {scene_count} scenes totaling about {duration_seconds} seconds.
Keep the pacing {tone} and the visual language {style_preset}.
Return scene titles and summaries that are ready for text-to-video prompts.