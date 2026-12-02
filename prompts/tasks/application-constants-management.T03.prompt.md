# Task: application-constants-management.T03

**Implements:** `application-constants-management.T03`, as listed in `.ai-context/tasks/application-constants-management.tasks.md`.

**Acceptance:** `application-constants-management.AC2`, `AC6`, `AC7`. Full text in `.ai-context/specs/application-constants-management.spec.md` (v1.1). Implementation detail: `.ai-context/plans/application-constants-management.plan.md`, Architecture Approach (v1.1 exports table) and Sequencing step 3.

**API Contract:** none. This spec has no API surface.

**Scope — build only this:**
- In the backend constants module only (`src/services/constants/referenceValues.ts`), add the backend-column exports from the plan's v1.1 exports table, with exactly the values `AC6`/`AC7` state.
- Keep the existing `location` export as it is. Its removal is `T05`, and other specs' merged code still imports it.

**Tests this task may rewrite** (merged, in `src/services/constants/referenceValues.test.ts`), through this task's own Red/Green cycle, never deleted silently:
- the `location` value-set tests (`UT02`) and the `AC4` "plain array" structural test, re-pointed at `officeLocations`;
- the backend side of `UT04`/`UT05`, re-pointed at `officeLocations`.

**Tests this task adds:** `UT06`, `UT08`, `UT10` (backend side).

The existing `AC3` test (no `department`/`jobRole` key) must keep passing unchanged.

**Do not touch:**
- `application-constants-management.T01`, `T02` (Merged). Don't alter their exports beyond adding new ones.
- The frontend module (`src/shared/constants/referenceValues.ts`). That's `T04`.
- Removing `location`. That's `T05`.
- Any consumer of these exports, such as `src/services/workflow/TransferRequest.ts`'s status enum or the transfer-requests route. Each consuming spec wires its own imports.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for application-constants-management.T03` has produced Red tests for it, confirmed failing for the right reason.
