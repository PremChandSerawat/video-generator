from __future__ import annotations

import os
import subprocess
from typing import Any

SUPPORTED_BACKENDS = {"cuda", "metal", "directml", "cpu"}


def detect_devices() -> list[dict[str, Any]]:
    devices = [] if os.environ.get("VIDEO_BACKEND_DISABLE_GPU") == "1" else _detect_cuda_devices()
    devices.append({"id": "cpu-0", "backend": "cpu", "vramGb": 0})
    normalized = [normalize_device(device) for device in devices]
    seen: set[str] = set()
    unique = []
    for device in normalized:
        if device["id"] in seen:
            continue
        seen.add(device["id"])
        unique.append(device)
    return unique


def normalize_device(device: dict[str, Any]) -> dict[str, Any]:
    device_id = device.get("id")
    backend = device.get("backend")
    vram_gb = device.get("vramGb", 0)
    if not isinstance(device_id, str) or not device_id:
        device_id = "cpu-0"
    if backend not in SUPPORTED_BACKENDS:
        backend = "cpu"
        device_id = "cpu-0"
    try:
        normalized_vram = float(vram_gb)
    except (TypeError, ValueError):
        normalized_vram = 0.0
    if normalized_vram < 0:
        normalized_vram = 0.0
    return {"id": device_id, "backend": backend, "vramGb": normalized_vram}


def _detect_cuda_devices() -> list[dict[str, Any]]:
    try:
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=index,memory.total", "--format=csv,noheader,nounits"],
            capture_output=True,
            check=False,
            text=True,
            timeout=2,
        )
    except (OSError, subprocess.SubprocessError):
        return []
    if result.returncode != 0:
        return []
    devices: list[dict[str, Any]] = []
    for line in result.stdout.splitlines():
        parts = [part.strip() for part in line.split(",")]
        if len(parts) != 2:
            continue
        try:
            index = int(parts[0])
            vram_gb = round(float(parts[1]) / 1024, 2)
        except ValueError:
            continue
        devices.append({"id": f"cuda-{index}", "backend": "cuda", "vramGb": vram_gb})
    return devices
