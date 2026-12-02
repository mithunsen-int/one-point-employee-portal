# Task: user-management-console.T18

**Implements:** `user-management-console.T18`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC18`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 16 and its Data Model.

**API Contract:** none (schema only).

**Before starting:** **Blocked until** no code in `src/` reads `deletedAt` or `dateOfJoining`: `rbac-api-security` step 7, `internal-transfer-workflow` step 18 and `transfer-admin-oversight` step 4 Merged. Search for both names before starting, and stop and report if any remain.

**Scope — build only this:** Remove `deletedAt` and `dateOfJoining` from `User.ts`, and enforce required-by-role at the schema level (`departmentId`, `hireDate`, `roleStartDate`, and `jobRoleId` for non-Admin roles).

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): Any remaining schema tests that reference `deletedAt` or `dateOfJoining`.

**Tests this task adds:** Schema tests proving the role-dependent required rules are enforced.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- Any other spec's code. A remaining reference is a blocker to report, not something to fix here.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T18` has produced Red tests for it, confirmed failing for the right reason.
