---
name: Real Video Generation
overview: Implement real local text-to-video generation through the Electron-launched Python backend using Diffusers, while clearly separating demo/browser preview clips from real model-backed outputs.
todos:
  - id: adapter-tests
    content: Write failing backend tests for Diffusers adapter real-video artifact generation and missing dependency/model errors
    status: pending
  - id: adapter-implementation
    content: Implement DiffusersTextToVideoAdapter with lazy imports, model path validation, output writing, and structured result metadata
    status: pending
  - id: runtime-wireup
    content: Wire ModelRuntimeService.generate_video to installed plugin manifests/adapters instead of deterministic JSON for real model IDs
    status: pending
  - id: manifest-validation
    content: Tighten model manifest/local file validation so only usable Diffusers models become selectable for real generation
    status: pending
  - id: ui-guardrails
    content: Update renderer/store/UI copy so demo preview cannot be mistaken for real generation and browser-only mode blocks real generation
    status: pending
  - id: real-e2e-check
    content: Add opt-in real model smoke verification that asserts a playable video output, plus standard test/typecheck commands
    status: pending
isProject: false
---

# Real Local Video Generation Plan

## Root Cause
The app currently has two placeholder paths:
- Browser-only QA uses [apps/desktop/renderer/src/lib/localVideoGenerator.ts](apps/desktop/renderer/src/lib/localVideoGenerator.ts), which draws deterministic canvas/WebM previews.
- Backend `deterministic-video` in [services/backend/app/services/model_runtime_service.py](services/backend/app/services/model_runtime_service.py) writes JSON manifests and `local://assets/...`, not decoded/generated video.
- Plugin adapters like [plugins/models/wan2-1-t2v-1-3b/adapter.py](plugins/models/wan2-1-t2v-1-3b/adapter.py) point at `DiffusersTextToVideoAdapter`, but [services/backend/app/models/adapters.py](services/backend/app/models/adapters.py) is still a stub.

## Chosen Approach
Use **local Python Diffusers generation through the Electron-launched backend** as the first-class real generation path. Browser/Vite mode remains useful for UI preview, but must not be presented as real video generation.

```mermaid
flowchart TD
  userAction["User clicks Generate Scene"] --> rendererStore["useStudioStore.generateScene"]
  rendererStore --> desktopApi["window.videoApp.jobs.runLocalSceneGeneration"]
  desktopApi --> fastApi["POST /jobs/run-local-scene-generation"]
  fastApi --> runtime["ModelRuntimeService.generate_video"]
  runtime --> adapter["DiffusersTextToVideoAdapter.generate"]
  adapter --> mediaFile["real MP4 or WebM asset"]
  mediaFile --> projectScene["scene.clip video URL"]
  projectScene --> reviewFlow["Review, approve, merge"]
```

## Design Rules
- **No silent fallback** from real generation to demo/canvas video. If the user asks for real generation and no real local model is ready, show a blocking error with next steps.
- **Demo model remains labeled demo** and cannot be used to claim real generation.
- **Generated assets must be real playable video files** (`video/mp4` or `video/webm`) with file-backed paths/URLs, not JSON manifests.
- **Tests first** for every behavior change.

## Implementation Tasks
1. **Add backend adapter tests first**
   - Test [services/backend/app/models/adapters.py](services/backend/app/models/adapters.py) via a fake Diffusers pipeline object.
   - Assert `DiffusersTextToVideoAdapter.generate(...)` writes a real video artifact path with `video/mp4` or `video/webm`, returns duration metadata, and rejects missing model paths instead of returning `not_configured`.

2. **Implement the Diffusers adapter boundary**
   - Replace the stub in [services/backend/app/models/adapters.py](services/backend/app/models/adapters.py) with a small adapter that accepts a job-like input: prompt, output path, model path, settings.
   - Lazy-load Diffusers only inside the generation method so backend startup does not fail when optional ML dependencies are absent.
   - Produce a clear error if `diffusers`, `torch`, model weights, or supported pipeline files are missing.

3. **Wire `ModelRuntimeService.generate_video` to installed model plugins**
   - Modify [services/backend/app/services/model_runtime_service.py](services/backend/app/services/model_runtime_service.py) so non-deterministic installed model IDs load the plugin manifest, resolve `entry_path/install_path`, create a real generation job, and call the adapter.
   - Keep `deterministic-video` as demo-only, but mark output/provenance as `demo` and never as real generation.

4. **Update model manifest expectations**
   - Ensure plugin manifests under [plugins/models/](plugins/models/) declare the local files/pipeline type needed for Diffusers.
   - Add validation so a “ready” model has sufficient local files before generation is enabled.

5. **Update renderer/store guardrails**
   - In [apps/desktop/renderer/src/store/useStudioStore.ts](apps/desktop/renderer/src/store/useStudioStore.ts), block real generation when `window.videoApp` is missing or the selected model is `fake-local-video-model`.
   - Browser preview can still generate demo clips, but copy/status must say “Demo preview” and not “real local model”.

6. **Update UI labels and QA signals**
   - Update affected UI copy in workspace/model panels so demo mode is explicit.
   - Add a visible indicator on generated clips: `Real local model` vs `Demo preview` based on clip provenance/mime type/source.

7. **Add E2E-real verification path**
   - Add a test or script that can run only when a real model folder is configured, e.g. `VIDEO_REAL_MODEL_ID` / `VIDEO_REAL_MODEL_PATH`.
   - The check should fail if output is JSON manifest or deterministic demo, and pass only for a playable video file.

8. **Verification**
   - Run targeted backend tests for adapter/runtime.
   - Run renderer/store tests for demo-vs-real guardrails.
   - Run `npm run python:check`, `npm run typecheck`, and targeted Vitest tests.
   - Manual QA must be done in Electron, not browser-only Vite, for real generation because `window.videoApp` is required.

## Open Risk
Real Diffusers video generation is hardware/model dependent. The implementation should support a small smoke mode with dependency injection/fake pipeline for CI, and a separate opt-in local smoke test for actual GPU/CPU model generation.