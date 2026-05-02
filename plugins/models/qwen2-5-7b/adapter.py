from __future__ import annotations

import json
import importlib.util
from pathlib import Path

from app.models.adapters import ModelAdapter


class TextGenerationAdapter(ModelAdapter):
    def generate(self, job):
        output_dir = Path(job.output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)
        intent = str(job.settings.get("intent", "general"))
        context = str(job.settings.get("context", ""))
        model_path = Path(str(job.settings.get("modelInstallPath", "."))) / "weights" / "model.gguf"
        if not model_path.is_file():
            message = f"GGUF model file is missing: {model_path}. Download the model weights from the Model Catalog before generating text."
            return {"status": "failed", "error": message, "framework": "gguf", "jobId": job.job_id}
        if importlib.util.find_spec("llama_cpp") is None:
            message = "llama-cpp-python is not installed in the Python runner environment. Install it to run GGUF text models."
            return {"status": "failed", "error": message, "framework": "gguf", "jobId": job.job_id}

        text = _run_llama_cpp(model_path, job.prompt, intent, context)
        artifact_path = output_dir / "generated-text.json"
        artifact_path.write_text(json.dumps({
            "text": text,
            "modelId": job.plugin_id,
            "intent": intent,
            "framework": "llama-cpp-python",
        }, indent=2), encoding="utf-8")
        return {"status": "succeeded", "framework": "gguf", "jobId": job.job_id, "artifact": {"path": str(artifact_path)}}


def _run_llama_cpp(model_path: Path, prompt: str, intent: str, context: str) -> str:
    from llama_cpp import Llama

    llm = Llama(model_path=str(model_path), n_ctx=2048, n_threads=4, n_batch=128, verbose=False)
    response = llm(_build_instruction(prompt, intent, context), max_tokens=96, temperature=0.7, stop=["</s>", "### User:"])
    text = str(response["choices"][0]["text"]).strip()
    if not text:
        raise RuntimeError("GGUF model returned empty text.")
    return text


def _build_instruction(prompt: str, intent: str, context: str) -> str:
    if intent == "script":
        task = "Write a vivid short video script with 3 renderable scenes. Use the user's exact idea as the subject."
    if intent == "scenes":
        task = "Break the current script into concise production scenes."
    elif intent == "characters":
        task = "Create concise character profiles for image generation."
    else:
        task = "Answer as a helpful script assistant."
    return f"### System:\n{task}\nGround every answer in the user's prompt. Avoid generic placeholders like protagonist.\n\n### Project Context:\n{context}\n\n### User:\n{prompt}\n\n### Assistant:\n"

Adapter = TextGenerationAdapter
