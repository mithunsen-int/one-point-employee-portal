# Task: application-constants-management.T04

**Implements:** `application-constants-management.T04`, as listed in `.ai-context/tasks/application-constants-management.tasks.md`.

**Acceptance:** `application-constants-management.AC1`, `AC5`, `AC6`, `AC7`. Full text in `.ai-context/specs/application-constants-management.spec.md` (v1.1). Implementation detail: `.ai-context/plans/application-constants-management.plan.md`, Architecture Approach (v1.1 exports table, frontend column) and Sequencing step 4.

**API Contract:** none. This spec has no API surface.

**Scope — build only this:**
- In the frontend constants module only (`src/shared/constants/referenceValues.ts`), add the frontend-column exports from the plan's v1.1 exports table, with exactly the values `AC6`/`AC7` state.
- **Define them independently.** Do not import from the backend module, and do not create a shared source both import (`AC5`).
- Keep the existing `location` export as it is. Its removal is `T05`, and other merged client code still imports it.

**Tests this task may rewrite** (merged, in `src/shared/constants/referenceValues.test.ts`), through this task's own Red/Green cycle, never deleted silently:
- the `location` value-set test (`UT01`) and the `AC4` "plain array" structural test, re-pointed at `officeLocations`.

**Tests this task adds:** `UT07`, and the frontend side of `UT08`/`UT10`.

The existing `AC3` test and the `AC5` "does not import from the backend module" test must keep passing unchanged.

**Do not touch:**
- `application-constants-management.T01`, `T02` (Merged). Don't alter their exports beyond adding new ones.
- `application-constants-management.T03` (backend module).
- Removing `location`. That's `T05`.
- Any component or hook that uses these values. Each consuming spec wires its own imports.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for application-constants-management.T04` has produced Red tests for it, confirmed failing for the right reason.
