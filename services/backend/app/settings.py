from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    host: str
    port: int
    token: str
    database_path: Path
    asset_root: Path
    model_root: Path


def load_settings() -> Settings:
    user_data = Path(os.environ.get("VIDEO_BACKEND_USER_DATA_DIR", Path.cwd() / ".video-generator")).resolve()
    return Settings(
        host=os.environ.get("VIDEO_BACKEND_HOST", "127.0.0.1"),
        port=int(os.environ.get("VIDEO_BACKEND_PORT", "8765")),
        token=os.environ.get("VIDEO_BACKEND_TOKEN", "dev-token"),
        database_path=Path(os.environ.get("VIDEO_BACKEND_DB", user_data / "backend.sqlite3")).resolve(),
        asset_root=Path(os.environ.get("VIDEO_BACKEND_ASSETS", user_data / "assets")).resolve(),
        model_root=Path(os.environ.get("VIDEO_BACKEND_MODELS", user_data / "models")).resolve(),
    )
