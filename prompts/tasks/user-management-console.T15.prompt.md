# Task: user-management-console.T15

**Implements:** `user-management-console.T15`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC10`, `AC17`, `AC31`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 13 (detail part) and its Data Model.

**API Contract:** `user-management-console.API05`.

**Before starting:** T08 and `rbac-api-security` step 10 Merged.

**Scope — build only this:** Rework `GET /users/{id}`: the full user object, never password fields; HR refused for HR/Admin targets; inactive users returned rather than 404.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/users/[id]/route.test.ts`: the detail tests, including the superseded `UT16`.

**Tests this task adds:** Spec UT12, UT24 (view part), UT41 (API05 part), plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- PATCH and deactivate in the same file (T11, T12).

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T15` has produced Red tests for it, confirmed failing for the right reason.
