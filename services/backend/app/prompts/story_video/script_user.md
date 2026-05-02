---
id: story_video.script.user
version: "1"
variables:
  - project_title
  - objective
  - previous_script
  - category
  - genre
  - tone
  - audience
  - duration_seconds
  - scene_count
  - structure
  - language
  - style_preset
  - format
  - constraints
---
Project: {project_title}

Objective:
{objective}

Use these workflow variables from the stage UI:
- Category: {category}
- Genre: {genre}
- Tone: {tone}
- Audience: {audience}
- Structure: {structure}
- Language: {language}
- Style preset: {style_preset}
- Format: {format}
- Target runtime: {duration_seconds} seconds
- Target structure: {scene_count} scenes
- Constraints: {constraints}

Previous script context:
{previous_script}

Write or revise the script so it follows the objective and all workflow variables above.
