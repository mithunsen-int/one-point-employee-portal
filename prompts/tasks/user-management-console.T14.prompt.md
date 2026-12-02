# Task: user-management-console.T14

**Implements:** `user-management-console.T14`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC9`, `AC17`, `AC31`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 13 (list part) and its Data Model.

**API Contract:** `user-management-console.API04`.

**Before starting:** **Blocked until** `stakeholder-panel-ui` step 15 is Merged (its Manager selector still reads the carve-out). T08 and `rbac-api-security` step 10 Merged.

**Scope — build only this:** Rework `GET /users` in `src/app/api/users/route.ts`: the v1.1 response shape including inactive users with `active`, HR limited to the five non-HR roles, the `role` filter (HR asking for HR/Admin gets 400), and the `role=Manager` carve-out removed.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/users/route.test.ts`: the list tests, including T07's carve-out tests (superseded `UT16a`; `UT16b` re-mapped to `AC17`).

**Tests this task adds:** Spec UT11, UT16b, plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- The POST handler in the same file (T10).

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T14` has produced Red tests for it, confirmed failing for the right reason.
