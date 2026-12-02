# Task: user-management-console.T16

**Implements:** `user-management-console.T16`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC14`, `AC15`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 14 and its Data Model.

**API Contract:** `user-management-console.API06`.

**Before starting:** T08 Merged.

**Scope — build only this:** Rework `POST /admin/self-register` to the v1.1 payload (job title, department and dates not accepted). Return 409 once any Admin has ever existed, backed by T08's index. The rate limit is unchanged.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/admin/self-register/route.test.ts`: the tests for the v1.0 payload and the v1.0 "re-opens after a soft-deleted Admin" behaviour.

**Tests this task adds:** Spec UT17, UT18, plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- `selfRegisterRateLimiter.ts`'s limit (unchanged). The RBAC middleware exclusion for this route (unchanged).

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T16` has produced Red tests for it, confirmed failing for the right reason.
