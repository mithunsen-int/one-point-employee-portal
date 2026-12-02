# Task: user-management-console.T09

**Implements:** `user-management-console.T09`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC30`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 9 and its Data Model.

**API Contract:** none (infrastructure).

**Before starting:** ADR-0003 Accepted (met 2026-12-02).

**Scope — build only this:** Switch `src/test-utils/mongoServer.ts` from `MongoMemoryServer` to `MongoMemoryReplSet` (same package, already installed). Add `runInTransaction(fn)` to `src/services/db/`, per ADR-0003.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): None. Every existing test across the project must keep passing on the new harness.

**Tests this task adds:** A test proving `runInTransaction` rolls back writes to two collections when the function throws, and commits them when it doesn't.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- Any schema, route or service other than the harness and the new helper. `connect.ts`'s production connection logic, apart from what the helper needs.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T09` has produced Red tests for it, confirmed failing for the right reason.
