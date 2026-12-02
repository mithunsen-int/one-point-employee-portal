# Change Request: Append Mode for the `generate-tasks` Workflow

## Status
**Implemented** — 2026-12-02, at the Product Owner's direct request ("modify the responsible prompt file(s) to mitigate the above risk"). It changes methodology tooling only. No spec, plan, task or code changed.

## Origin
Found on 2026-12-02 while preparing to generate tasks for the nine specs amended to v1.1 under change request `user-profile-department-alignment`. Those specs already have task lists with Merged tasks.

## Problem
As written, `.agent/workflows/generate-tasks.md` always produced a fresh task list from the plan's Sequencing:
- **Overwrite:** it wrote `.ai-context/tasks/<slug>.tasks.md`, replacing Merged task lines, Gate 2 notes, Open Items and Coverage Gaps.
- **Numbering collisions:** it numbered tasks `T01`, `T02`, … from the plan's steps, colliding with existing IDs. Plan step numbers don't match task numbers in 6 of the 9 lists anyway, because tasks were added after their plans.
- **Lost prompt history:** it wrote `prompts/tasks/<slug>.T0#.prompt.md`, overwriting the prompt files of already-Merged tasks.
- **Reset statuses:** it set every task to `Not Started`, erasing Merged status.
- **Duplicate tasks:** it had no notion of already-done (struck-through) plan steps, so it would create tasks for merged work.

## Change Made
**File changed:** `.agent/workflows/generate-tasks.md`.
- **Two modes, chosen only by whether the task list exists.** Create mode is unchanged. Append mode applies when the task list already exists.
- **Append mode rules:**
  - existing lines, statuses, notes and prompt files are read-only;
  - only new plan steps get tasks, and if it isn't clear whether a step is covered, the workflow stops and asks;
  - numbering continues from the highest existing task number;
  - Acceptance lines use the spec's current, non-superseded ACs;
  - ordering conditions from the plan (Depends on, Blocked until, ADR preconditions, Release together with) are copied into each task line;
  - new tasks go under a dated sub-heading, and coverage is re-checked under a new dated sub-section;
  - a new prompt is written per new task only, stopping on any name collision;
  - tests a task is allowed to rewrite are named explicitly.
- **Five new "Do not" rules** cover overwriting, status resets, prompt-file overwrites, tasks for done steps, and numbering from plan steps.

**File not changed:** the prompt file `prompts/start-gen-tasks.md`. Its own text says it must never duplicate or reconstruct the workflow's instructions, and it already defers entirely to the workflow file.

**Summary updated:** `CLAUDE.md`'s workflow table row for `generate-tasks`.

## Related
- `user-profile-department-alignment.change_request.md`: the amended specs this protects.
- **Similar risk, not addressed here:**
  - `generate-spec.md` would redraft an existing spec from scratch; noted on 2026-12-02 and avoided by amending specs by hand.
  - `generate-plan.md` drafts the plan file from scratch; avoided by amending plans in place by hand.

  Either could get the same kind of mode in a later change request.

## Not a defect in shipped code
No application behaviour is affected. It closes a process gap that would have destroyed task history if the workflow had been run on an amended spec.
