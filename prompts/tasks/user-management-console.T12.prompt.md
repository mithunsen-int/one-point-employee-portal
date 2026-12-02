# Task: user-management-console.T12

**Implements:** `user-management-console.T12`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC8`, `AC17`, `AC20`, `AC22`, `AC25`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 12 (deactivate part) and its Data Model.

**API Contract:** `user-management-console.API03`.

**Before starting:** T08 and T09 Merged; `internal-transfer-workflow` step 25 (`cancelEmployeeRequests`) Merged; `rbac-api-security` step 10 Merged.

**Scope — build only this:** Replace `DELETE /users/{id}` with `POST /users/{id}/deactivate`: protected Admin, the Manager emptiness rule, and for an Employee, `internal-transfer-workflow`'s `cancelEmployeeRequests` called inside the same `runInTransaction`. Remove the `DELETE` handler.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/users/[id]/route.test.ts`: the DELETE tests, including the superseded `UT15`.

**Tests this task adds:** Spec UT10, UT23, UT28 (deactivate part), UT31, UT34, plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- The workflow's cancellation logic, which is called, not changed. Reactivate (T13).

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T12` has produced Red tests for it, confirmed failing for the right reason.
