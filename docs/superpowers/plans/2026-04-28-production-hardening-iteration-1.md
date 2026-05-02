# Production Hardening Iteration 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stabilize the deterministic local generation loop by preventing unsafe render settings, making prompt planning repeatable, and hardening Python worker calls against hangs and failed responses.

**Architecture:** Keep Electron IPC thin and schema-validated, keep renderer state pure/testable, and keep Python worker communication behind a typed client. This iteration avoids broad rewrites and adds focused guardrails that support later queue/progress orchestration.

**Tech Stack:** Electron, React, Zustand, TypeScript, Zod, Vitest, Python runner.

---

## Production Gap Classification

**Critical**
- Python worker calls have no timeout, so a hung local model can leave generation awaiting indefinitely.
- Renderer render resolution accepts any `WIDTHxHEIGHT` string, so unsafe values can allocate huge canvases and freeze or crash the UI.
- Prompt plan IDs use randomness, so identical script/scene/character inputs do not produce deterministic provenance.

**High**
- Failed Python worker results cannot be represented cleanly because the TypeScript result schema requires an artifact for every status.
- Electron exposes a `jobs:progress` subscription, but the main process does not forward backend job events to the renderer.
- Durable job status is enqueued but not updated to running/succeeded/failed by the local generation IPC path.

**Medium**
- Python runner stubs do not execute plugin adapters or validate that output files were created.
- Scene merge manifests only model a simple two-input filter graph and are not yet a real FFmpeg execution plan for longer timelines.
- Hardware scheduling is CPU-only and does not reflect CUDA/Metal/DirectML availability.

**Low**
- Several seeded production screens still contain mock operational data that should be replaced by persisted job/project state.
- Local install code has duplicated file checks and one unused intermediate value.

## Iteration 1 Tasks

### Task 1: Add regression tests

**Files:**
- Modify: `packages/core/src/pipeline/videoPipeline.test.ts`
- Create: `apps/desktop/renderer/src/lib/renderSettings.test.ts`
- Create: `packages/backend-host/src/pythonWorkerClient.test.ts`

- [ ] **Step 1: Add deterministic prompt-plan test**

Verify identical scene/character/style inputs generate the same prompt ID and character references.

- [ ] **Step 2: Add render resolution bounds tests**

Verify valid HD/4K values pass and huge or malformed values fail with actionable messages.

- [ ] **Step 3: Add worker client timeout/failure tests**

Verify request timeout surfaces as an error and failed worker JSON preserves its error message.

### Task 2: Implement deterministic prompt planning

**Files:**
- Modify: `packages/core/src/pipeline/scenePlanner.ts`

- [ ] **Step 1: Remove random prompt IDs**

Derive prompt IDs from stable scene, style, location, and character continuity content.

- [ ] **Step 2: Normalize character order**

Sort character continuity by stable ID before prompt text and references are generated.

### Task 3: Implement safe render settings

**Files:**
- Create: `apps/desktop/renderer/src/lib/renderSettings.ts`
- Modify: `apps/desktop/renderer/src/lib/studioState.ts`
- Modify: `apps/desktop/renderer/src/lib/localVideoGenerator.ts`

- [ ] **Step 1: Add reusable resolution parser**

Validate integer dimensions, minimum dimensions, maximum dimensions, and total pixel budget.

- [ ] **Step 2: Wire settings validation**

Use the parser so unsafe settings block generation before local canvas allocation.

- [ ] **Step 3: Add generator fallback**

Use a safe fallback resolution if generation is called directly with invalid settings.

### Task 4: Harden Python worker client

**Files:**
- Modify: `packages/backend-host/src/pythonWorkerClient.ts`
- Modify: `apps/desktop/electron/ipc/jobs.ipc.ts`

- [ ] **Step 1: Add request timeout support**

Abort health, capabilities, and job-start calls after a configurable timeout.

- [ ] **Step 2: Parse failed worker responses**

Represent failed/cancelled jobs without requiring artifacts and return worker error details through IPC.

- [ ] **Step 3: Improve IPC failure copy**

Use the parsed worker error/status instead of a generic parse failure.

### Task 5: Validate

**Files:**
- Verify: `package.json`
- Verify: `services/python-runner/video_runner/**/*.py`

- [ ] **Step 1: Run focused tests**

Run Vitest for the changed TypeScript test files.

- [ ] **Step 2: Run full checks**

Run `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run python:check`, and `npm.cmd run build`.

