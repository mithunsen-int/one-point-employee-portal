# Task: user-management-console.T08

**Implements:** `user-management-console.T08`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC5`, `AC6`, `AC15`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 8 and its Data Model.

**API Contract:** none (schema only).

**Before starting:** Already met: `application-constants-management.T03` is Merged.

**Scope — build only this:** Add every v1.1 field, validator and index from the plan's Data Model to `src/services/users/User.ts`, including the "at most one Admin ever" partial unique index that replaces the old `{ role: "Admin", deletedAt: null }` index. Make `dateOfJoining` optional. Keep `dateOfJoining` and `deletedAt` (T18 removes them).

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/services/users/User.test.ts`: T01's "a soft-deleted Admin doesn't block a new one" test (contradicted by amended `AC15`) and the `dateOfJoining`-required test.

**Tests this task adds:** Schema-level tests for each new validator and index (uniqueness of `email` and `employeeCode` regardless of case, email lowercasing, phone and employee-code formats, the constants checks, the `keyResponsibilities` limits, the `active` default, the Admin-ever index), drawn from spec `AC5`/`AC6`/`AC15` and `test_cases/user-management-console.test_cases.md`.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- Any route handler (T10–T16 change those). Other specs' code that reads `deletedAt`/`dateOfJoining` (rbac, workflow, oversight). Removing either field (T18).

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T08` has produced Red tests for it, confirmed failing for the right reason.
