# Workflow: /generate-tasks

> **Methodology reference:** sdd-methodology.md **#10** (Step 3 — tasks generated from the plan's Sequencing section, one per step), **#9** (stable ID scheme: `<feature-slug>.T0#`), **#16** (Prompt Engineering — "prompt by identity, not by description"; "one task, one prompt"; "state the acceptance criteria ID the agent should self-check against").

**Purpose:** Generates `.ai-context/tasks/<feature-slug>.tasks.md` from a plan's Sequencing section, and for each task a standalone, identity-scoped prompt file under `prompts/tasks/<feature-slug>.T0#.prompt.md`. Tasks are generated from the plan, never hand-written from memory; prompts reference IDs, never re-describe the feature.

**Usage:** `/generate-tasks <feature-slug>` — or, since this project does not use slash commands, via its prompt file: `@generate-tasks.md for <feature-slug>`.

**Modes (added 2026-12-02, change request `generate-tasks-append-mode`).** The mode is decided only by whether a task list already exists. It is never chosen by the invoker.
- **Create mode:** `.ai-context/tasks/<feature-slug>.tasks.md` does **not** exist. The workflow runs exactly as originally written (Steps 1–6).
- **Append mode:** that file **already exists**, for example because the spec and plan were amended in place after some tasks were Merged. The workflow then **adds** tasks for the plan's new work, following the "Append mode" section below instead of Steps 1–6. It never rewrites, renumbers, re-states or deletes anything already in the task list or in `prompts/tasks/`.

## Preconditions

1. `.ai-context/plans/<feature-slug>.plan.md` does not exist — stop.
2. The plan's own Constitution Check lists any unaddressed gap (an item not ticked, or ticked without justification) — stop and report it; do not generate tasks against a plan that hasn't cleared its own review.
3. The plan's Sequencing section is empty or missing — stop; there is nothing to decompose.

## Steps

1. Read the plan's Sequencing section, in order.
2. For each sequencing step, generate one task with ID `<feature-slug>.T0#` (sequential, zero-padded). If a step bundles more than one independently-verifiable unit of work, split it into separate tasks rather than preserving the bundle.
3. For each task, write an explicit "Acceptance: `<AC IDs>`" line, pulling real AC IDs from `.ai-context/specs/<feature-slug>.spec.md` — never invent a placeholder AC number.
4. Confirm every AC in the spec is covered by at least one task. Report any uncovered AC as a Coverage Gap rather than silently leaving it untested.
5. For each task, generate a standalone prompt file at `prompts/tasks/<feature-slug>.T0#.prompt.md`. Each prompt file must, per **#16**:
   - Reference the task by ID only — e.g., "Implement `<feature-slug>.T03`" — never re-describe the feature from memory.
   - State exactly which `<AC IDs>`, and API Contract ID(s) if applicable, this task must satisfy.
   - Explicitly state what not to touch: sibling tasks already Merged, and any file or module outside this task's declared scope.
   - Contain instructions for that task only — one task, one prompt file. Never batch multiple tasks' instructions into a single prompt.
6. Set every generated task's initial state to `Not Started`.

## Append mode (when `.ai-context/tasks/<feature-slug>.tasks.md` already exists)

Use these steps instead of Steps 1–6 above. The Preconditions still apply.

1. **Read the existing task list in full.** Record:
   - every existing task ID and its current status (Merged, Green, Not Started, etc.);
   - the highest existing task number (`T0n`);
   - the Open Items and Coverage Gaps sections.

   These are read-only for the rest of this workflow.
2. **Identify which plan Sequencing steps are new work.** A step is already covered, and gets no task, if it is struck through or marked done/Merged in the plan, or if an existing task line implements it. A step is new work if it is marked as new or amended, for example "(New `<date>`)", and no existing task implements it. **If it isn't clear whether a step is already covered, stop and ask. Never guess, and never create a task for already-Merged work.**
3. **Number new tasks by continuing the existing numbering:** `T0(n+1)`, `T0(n+2)`, and so on, in plan Sequencing order. Task numbers are **not** the plan's step numbers, because existing task lists often contain extra tasks added after their plan was written. As in Create mode Step 2, split a step that bundles more than one independently verifiable unit of work.
4. **Write each new task's "Acceptance:" line** from the spec's **current** AC IDs. Use amended and new ACs as they now read. Never cite an AC the spec marks as superseded, and never invent one.
5. **Copy every ordering condition from the plan step into the new task line,** in words: "Depends on …", "Blocked until …", "Precondition: ADR-NNNN Accepted", "Must be Merged before …", "Release together with …". A gated task must be visibly gated in the task list, not only in the plan.
6. **Append the new task lines** at the end of the existing task list section, under a dated sub-heading, e.g. `### Added <date> — <change request or reason>`.
   - Their initial state is `Not Started`.
   - **Every existing line stays byte-for-byte unchanged**: its text, checkbox, status, Gate 2 notes and position. The same goes for Open Items.
7. **Check coverage across every current, non-superseded AC** in the spec, existing tasks included. Append the result to the Coverage Gaps section as a new dated sub-section, e.g. `### Coverage — <date> (after T0x–T0y)`. Do not rewrite earlier coverage notes. List any uncovered AC as a gap.
8. **Write a prompt file for each new task only,** at `prompts/tasks/<feature-slug>.T0#.prompt.md`, following Create mode Step 5's rules.
   - If a file with that name already exists, **stop and report it. Never overwrite an existing prompt file.**
   - Each new prompt's "do not touch" list must name the already-Merged sibling tasks, and any merged test files the task may update only as its plan step allows. Many v1.1 tasks are allowed to rewrite specific contradicted tests; the prompt names exactly which ones.
9. **If the plan names merged behaviour or tests that a new task must change** (for example, a spec's Status note listing contradicted tests), state in that task's line and prompt which existing tests it rewrites. Those tests are rewritten by the new task's own Red/Green cycle, never deleted silently.

## Output

- `.ai-context/tasks/<feature-slug>.tasks.md` — per **#29**'s tasks skeleton: `- [ ] <feature-slug>.T0# — <description> — Acceptance: <AC IDs>`.
- One `prompts/tasks/<feature-slug>.T0#.prompt.md` file per task.
- A Coverage Gaps section (may be empty, but must be present) listing any spec AC with no corresponding task.
- **Append mode:** the existing `.ai-context/tasks/<feature-slug>.tasks.md` gains the new dated task section and the new dated coverage sub-section, and nothing else in the file changes. A new prompt file is written for each new task ID only. A short report lists the new task IDs, which plan step each one comes from, and any step that was skipped as already covered, with the reason.

## Do not

1. Do not generate tasks from a plan carrying an unresolved Constitution Check gap.
2. Do not batch multiple tasks into a single prompt file.
3. Do not let a prompt file re-describe the feature from memory instead of citing stable IDs.
4. Do not invent an AC ID that doesn't exist in the spec.
5. Do not write implementation code or tests as a side effect of this workflow.
6. Do not overwrite, regenerate, renumber, reorder or delete an existing task list or any existing line in it. When the file exists, use Append mode.
7. Do not change an existing task's status. Never reset a Merged or Green task to `Not Started`.
8. Do not overwrite an existing prompt file in `prompts/tasks/`. If a generated name would collide, stop.
9. Do not create a task for a plan step that is already done, struck through, or implemented by an existing task.
10. Do not number new tasks from the plan's step numbers. Continue from the highest existing task number.
