from __future__ import annotations

from abc import ABC, abstractmethod


class ModelAdapter(ABC):
    @abstractmethod
    def generate(self, job):
        raise NotImplementedError


class DiffusersTextToVideoAdapter(ModelAdapter):
    def generate(self, job):
        return {"status": "not_configured", "framework": "diffusers", "jobId": job.job_id}


class OnnxVideoAdapter(ModelAdapter):
    def generate(self, job):
        return {"status": "not_configured", "framework": "onnx", "jobId": job.job_id}
