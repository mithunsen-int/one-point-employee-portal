# Task: user-management-console.T13

**Implements:** `user-management-console.T13`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC17`, `AC19`, `AC26`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 12 (reactivate part) and its Data Model.

**API Contract:** `user-management-console.API07`.

**Before starting:** T08, T09 and T12 Merged; `org-structure-management` step 3 and `rbac-api-security` step 10 Merged.

**Scope — build only this:** Add `POST /users/{id}/reactivate`: re-check department placement (`departmentId` required for a Manager, and for an Employee whose department is now inactive or has no Manager), re-derive an Employee's `managerId`, and restore no cancelled request.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): None.

**Tests this task adds:** Spec UT35, plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- Deactivate (T12). Any transfer-request data.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T13` has produced Red tests for it, confirmed failing for the right reason.
