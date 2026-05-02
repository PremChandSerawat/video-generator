---
name: product-manager-skills
description: Applies Dean Peters' Product-Manager-Skills library (47 PM frameworks) for PRDs, roadmaps, discovery, JTBD, prioritization, positioning, user stories, and workshops. Use when the user does product management, strategy, validation, stakeholder docs, or references PM Skills, Teresa Torres, Jeff Patton, Geoffrey Moore, or the deanpeters/Product-Manager-Skills repo.
---

# Product Manager Skills (Cursor bridge)

This skill tells you how to use the open library **[Product-Manager-Skills](https://github.com/deanpeters/Product-Manager-Skills)** (CC BY-NC-SA 4.0) inside Cursor. The library is the source of truth; do not invent substitute frameworks when the user wants this material.

## Operating philosophy (from the upstream repo)

- **Dual audience:** Equip the agent *and* teach the human PM the *why* (reasoning, anti-patterns, examples).
- **ABC — Always Be Coaching:** Prefer explanations and scaffolding over bare bullet output when using these frameworks.
- **Pedagogic-first:** Do not strip learning context just to shorten replies.

## Three skill types (pick the right depth)

| Type | Count (typical) | Use when |
|------|-----------------|----------|
| **Component** | ~21 | You need a concrete artifact template (user story, PRD section, positioning, press release, JTBD, etc.). |
| **Interactive** | ~20 | You need adaptive Q&A before choosing a method (prioritization-advisor, discovery prep, workshop flows). |
| **Workflow** | ~6 | You need a multi-day orchestration (PRD development, roadmap planning, discovery process, product strategy session). |

See [reference.md](reference.md) for naming hints and raw URLs.

## How to load a framework in Cursor

1. **Local clone (preferred):** If the repo exists on disk (any path), read `skills/<skill-folder>/SKILL.md` and any linked files in that folder. Search the workspace for `Product-Manager-Skills` or `skills/prioritization-advisor` if the user is unsure where it lives.
2. **On-demand path:** User can `@`-reference a copied skill file in the project (e.g. under `prompts/` or `.cursor/skills/` copies), per upstream [Using PM Skills with Cursor](https://github.com/deanpeters/Product-Manager-Skills/blob/main/docs/Using%20PM%20Skills%20with%20Cursor.md).
3. **No local copy:** Fetch the needed file from Raw GitHub (pattern in [reference.md](reference.md)), then follow that skill’s sections exactly.

## Task → starting skill (quick routing)

Use these as *first* skills to open; follow each file’s “References” and internal links for chaining.

| User goal | Start here (folder under `skills/`) |
|-----------|-------------------------------------|
| Write / refine PRD | `prd-development` (workflow) or problem/solution component skills as linked inside it |
| Roadmap / sequencing | `roadmap-planning` |
| Customer / problem discovery | `discovery-process` or `discovery-interview-prep` |
| Choose prioritization method | `prioritization-advisor` |
| User stories / AC | `user-story` |
| Epic → stories split | `epic-breakdown-advisor` or `user-story-splitting` |
| Jobs to be done | `jobs-to-be-done` |
| Positioning | `positioning-statement` or `positioning-workshop` |
| Validation experiment | `pol-probe` + `pol-probe-advisor` |
| Strategy alignment (long arc) | `product-strategy-session` |
| SaaS metrics / health | `business-health-diagnostic`, `saas-revenue-growth-metrics`, `finance-metrics-quickref` as appropriate |

If unsure, suggest **`START_HERE.md`** in the repo or run the user’s scenario through an **interactive** skill before a **workflow**.

## Commands layer (upstream)

The repo ships **command** workflows under `commands/` (e.g. discover, write-prd) meant to chain skills. If the user has the repo locally, prefer `scripts/run-pm.sh` per upstream `README.md`; in Cursor-only sessions, simulate the same *order* by reading the command definition and opening each referenced skill in sequence.

## Safety

- Read any `scripts/` under a skill before executing; prefer least privilege.
- **License:** CC BY-NC-SA 4.0 — respect non-commercial and share-alike terms; attribute the framework and link to the repo when sharing derived writeups outside the team’s private use.

## More detail

- Expanded links, Raw GitHub template, and catalog pointers: [reference.md](reference.md)
- Official Cursor integration notes from the project: [Using PM Skills with Cursor](https://raw.githubusercontent.com/deanpeters/Product-Manager-Skills/main/docs/Using%20PM%20Skills%20with%20Cursor.md)
