# Task: user-management-console.T11

**Implements:** `user-management-console.T11`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC5`, `AC6`, `AC7`, `AC17`, `AC20`, `AC21`, `AC22`, `AC23`, `AC24`, `AC32`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 11 and its Data Model.

**API Contract:** `user-management-console.API02`.

**Before starting:** T08, T09 and T10 Merged; `internal-transfer-workflow` step 14 (active-status helper) and `internal-job-postings` step 1 (`hasActivePostings`) Merged; `org-structure-management` step 3 and `rbac-api-security` step 10 Merged.

**Scope — build only this:** Rework `PATCH /users/{id}` in `src/app/api/users/[id]/route.ts` to the v1.1 rules: protected Admin, the Employee active-request guard, the Manager emptiness rule, role changes, `managerId` re-derivation and inactive users refused. Manager moves and role changes update `Departments.managerId` in a transaction. This closes the tracked Open Item (PATCH could set `role: "Admin"`).

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/users/[id]/route.test.ts`: the PATCH tests contradicted by v1.1, including the superseded `UT14`.

**Tests this task adds:** Spec UT09, UT22, UT24 (edit part), UT28 (role part), UT29, UT30, UT32, UT33, UT42, plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- The GET and deactivate handlers (T12, T15). The workflow and postings code, which is read only through their exported helpers.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T11` has produced Red tests for it, confirmed failing for the right reason.
