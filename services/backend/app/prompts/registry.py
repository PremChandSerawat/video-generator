from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from string import Formatter
from typing import Any

from langchain_core.prompts import PromptTemplate


@dataclass(frozen=True)
class PromptTemplateRecord:
    prompt_id: str
    version: str
    variables: tuple[str, ...]
    body: str
    path: Path


@dataclass(frozen=True)
class RenderedPrompt:
    prompt_id: str
    version: str
    text: str

    @property
    def ref(self) -> dict[str, str]:
        return {"promptId": self.prompt_id, "promptVersion": self.version}


class PromptRegistry:
    def __init__(self, templates: dict[str, PromptTemplateRecord]):
        self._templates = templates

    @classmethod
    def from_package(cls) -> "PromptRegistry":
        return cls.from_directory(Path(__file__).parent / "story_video")

    @classmethod
    def from_directory(cls, directory: Path) -> "PromptRegistry":
        templates = {}
        for path in sorted(directory.glob("*.md")):
            record = _load_template(path)
            if record.prompt_id in templates:
                raise ValueError(f"Duplicate prompt id: {record.prompt_id}")
            templates[record.prompt_id] = record
        return cls(templates)

    def render(self, prompt_id: str, variables: dict[str, Any]) -> RenderedPrompt:
        if prompt_id not in self._templates:
            raise KeyError(f"Unknown prompt id: {prompt_id}")
        template = self._templates[prompt_id]
        missing = [name for name in template.variables if name not in variables]
        if missing:
            raise ValueError(f"Missing prompt variables for {prompt_id}: {', '.join(missing)}")
        rendered = PromptTemplate.from_template(template.body).format(**{key: _format_value(value) for key, value in variables.items()})
        return RenderedPrompt(prompt_id=template.prompt_id, version=template.version, text=rendered.strip())

    def prompt_ref(self, prompt_id: str) -> dict[str, str]:
        if prompt_id not in self._templates:
            raise KeyError(f"Unknown prompt id: {prompt_id}")
        template = self._templates[prompt_id]
        return {"promptId": template.prompt_id, "promptVersion": template.version}


def _load_template(path: Path) -> PromptTemplateRecord:
    raw = path.read_text(encoding="utf-8")
    metadata, body = _split_frontmatter(path, raw)
    prompt_id = metadata.get("id")
    version = metadata.get("version")
    variables = metadata.get("variables")
    if not isinstance(prompt_id, str) or not prompt_id:
        raise ValueError(f"Prompt template {path} is missing id.")
    if not isinstance(version, str) or not version:
        raise ValueError(f"Prompt template {path} is missing version.")
    if not isinstance(variables, list) or not all(isinstance(item, str) for item in variables):
        raise ValueError(f"Prompt template {path} is missing variables.")

    placeholders = {field_name for _, field_name, _, _ in Formatter().parse(body) if field_name}
    missing_contract = sorted(placeholders - set(variables))
    if missing_contract:
        raise ValueError(f"Prompt template {path} has unlisted variables: {', '.join(missing_contract)}")

    return PromptTemplateRecord(prompt_id=prompt_id, version=version, variables=tuple(variables), body=body, path=path)


def _split_frontmatter(path: Path, raw: str) -> tuple[dict[str, Any], str]:
    if not raw.startswith("---\n"):
        raise ValueError(f"Prompt template {path} must start with YAML frontmatter.")
    try:
        _, metadata_raw, body = raw.split("---\n", 2)
    except ValueError as error:
        raise ValueError(f"Prompt template {path} has invalid frontmatter.") from error
    return _parse_simple_yaml(metadata_raw), body


def _parse_simple_yaml(raw: str) -> dict[str, Any]:
    result: dict[str, Any] = {}
    current_list: str | None = None
    for line in raw.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("- "):
            if current_list is None:
                raise ValueError(f"List item without key: {line}")
            result[current_list].append(_strip_quotes(stripped[2:].strip()))
            continue
        key, separator, value = stripped.partition(":")
        if not separator:
            raise ValueError(f"Invalid frontmatter line: {line}")
        key = key.strip()
        value = value.strip()
        if value:
            result[key] = _strip_quotes(value)
            current_list = None
        else:
            result[key] = []
            current_list = key
    return result


def _strip_quotes(value: str) -> str:
    if (value.startswith('"') and value.endswith('"')) or (value.startswith("'") and value.endswith("'")):
        return value[1:-1]
    return value


def _format_value(value: Any) -> str:
    if isinstance(value, list):
        return ", ".join(_format_value(item) for item in value)
    if isinstance(value, dict):
        return "\n".join(f"- {key}: {_format_value(nested)}" for key, nested in value.items())
    return str(value)
