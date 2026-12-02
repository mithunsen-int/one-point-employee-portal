# Task: user-management-console.T17

**Implements:** `user-management-console.T17`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC16`, `AC20`, `AC22`, `AC27`, `AC28`, `AC29`, `AC30`, `AC31`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 15 and its Data Model.

**API Contract:** `user-management-console.API08`.

**Before starting:** T09, T10 and T11 Merged; `internal-transfer-workflow` step 26 (`handOverRequests`) and `internal-job-postings` step 2 (`reassignHiringManager`) Merged; `rbac-api-security` step 10 Merged.

**Scope — build only this:** Add `POST /departments/{id}/manager-replacement` (owned by this spec), all inside one `runInTransaction`: the incoming and outgoing options, the department's Employees' `managerId`, `internal-job-postings`' `reassignHiringManager`, and `internal-transfer-workflow`'s `handOverRequests` (with audit entries). Full rollback on any failure.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): None.

**Tests this task adds:** Spec UT36–UT40, UT41 (API08 part), plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- `org-structure-management`'s department routes (this route only shares the `/departments` path prefix). Postings and workflow internals, which are called through their exported functions only.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T17` has produced Red tests for it, confirmed failing for the right reason.
