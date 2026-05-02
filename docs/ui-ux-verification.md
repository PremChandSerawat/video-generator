# UI/UX Verification Script

Use this script after UI changes that affect first-run setup, generation, review, merge, or export. The goal is to verify that a creator can always tell what state the studio is in and what to do next.

## First-Run Setup

1. Start the app with the default initial state.
2. Confirm the workspace headline shows a model setup action instead of a disabled generation dead end.
3. Confirm the workflow stepper marks `Choose Model` as active and `Generate Scenes` as blocked.
4. Click `Open Model Catalog`.
5. Confirm the model catalog explains license, hardware, warnings, and required local files.
6. Return to the workspace and confirm the setup checklist is still understandable without reading developer docs.

Expected result: a first-time user knows generation is blocked by model setup and has a clear path to the model catalog.

## Core Generation Loop

1. Install or validate a demo/local model.
2. Confirm the workflow stepper marks `Choose Model` complete and `Generate Scenes` active.
3. Generate one scene.
4. Confirm the selected scene status changes from `Draft` to `Generating` to `Needs Review`.
5. Approve the generated scene.
6. Generate and approve the remaining scenes.
7. Confirm the workflow stepper marks `Review` complete and `Merge` active.
8. Merge the sequence.
9. Confirm the app routes to publish/export and the final render can be downloaded.

Expected result: model setup, generation, review, merge, and export feel like one continuous workflow.

## Failure Recovery

1. Simulate or trigger a failed local model validation.
2. Confirm the catalog does not show a fake ready state.
3. Confirm the error message names the missing requirement or failed validation.
4. Simulate or trigger a failed scene generation.
5. Confirm the scene shows `Failed` and the queue/job messaging explains what needs attention.
6. Retry generation after fixing the issue or selecting a working model.

Expected result: users understand what failed and where to recover without restarting the app.

## Static Control Audit

1. Visit Workspace, Projects, Gallery, Queue, Review, and Publish.
2. For every visible control, verify one of these is true:
   - It performs the labeled action.
   - It is disabled and explains why.
   - It routes to the correct supported screen.
3. Confirm Projects and Gallery filters change visible results.
4. Confirm unsupported actions such as share links, archive, retry failed jobs, and project edit/delete are visibly disabled.

Expected result: no visible control implies functionality that is not available.

## Accessibility And Responsive Checks

1. Navigate the primary workflow with keyboard focus only.
2. Confirm visible focus rings appear on navigation, command palette actions, scene cards, and primary buttons.
3. Confirm `Ctrl K`, `P`, and `Enter` shortcuts match the visible hints.
4. Resize below `1180px` and `760px`.
5. Confirm the workflow stepper, setup card, workspace grid, project rows, and gallery cards remain readable.

Expected result: the updated workflow remains usable with keyboard navigation and smaller windows.
