# ADR-001: Derive Installable Model Catalog Metadata from Plugin Manifests

## Status

Accepted

## Date

2026-04-29

## Context

The model catalog shows installable local model templates and research-only model links. Installable models already have `model.plugin.json` manifests under `plugins/models/` with ids, names, licenses, source URLs, runtimes, frameworks, required local files, and hardware requirements.

The renderer previously duplicated many of those values in `studioState.ts`. That made the UI easier to drift from the actual local plugin templates and contributed to confusing model download states.

## Options Considered

### Option A: Keep the renderer-only hardcoded catalog
- Pros: Simple to render, no build-time imports from plugin folders.
- Cons: Duplicates manifest data, can show stale names/files/licenses, and makes readiness copy less trustworthy.

### Option B: Derive installable catalog rows from plugin manifests at build time
- Pros: Keeps install facts in one source of truth, works with existing Vite JSON imports, and still allows renderer-specific presentation copy.
- Cons: Renderer imports reach into `plugins/models`, so catalog templates remain part of the frontend build graph.

### Option C: Add a runtime backend catalog endpoint
- Pros: The backend could scan templates dynamically and return the current catalog.
- Cons: Requires new IPC/HTTP contracts and leaves browser preview dependent on a companion service for basic browsing.

## Decision

We choose **Option B: derive installable catalog rows from plugin manifests at build time**.

The manifest owns installable model facts: id, name, license, source URL, runtime, framework, local files, and hardware requirements. The renderer owns product presentation: task labels, recommendation flags, warnings, and research-only model cards.

## Consequences

- Updating an installable template's manifest updates the catalog metadata automatically.
- User-facing labels and warnings still live in renderer code where product copy can be tuned without changing backend validation.
- If model templates need to be discovered dynamically later, this ADR can be superseded by a backend catalog endpoint decision.
