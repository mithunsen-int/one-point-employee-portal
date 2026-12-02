# Task: user-management-console.T10

**Implements:** `user-management-console.T10`, as listed in `.ai-context/tasks/user-management-console.tasks.md`.

**Acceptance:** `AC1`, `AC2`, `AC3`, `AC5`, `AC6`, `AC16`, `AC17`, `AC18`, `AC19`, `AC31`. Full text in `.ai-context/specs/user-management-console.spec.md` (v1.1). Implementation detail: `.ai-context/plans/user-management-console.plan.md`, Plan step 10 and its Data Model.

**API Contract:** `user-management-console.API01`.

**Before starting:** T08 and T09 Merged; `org-structure-management` steps 3–4 Merged (`Departments.managerId`/`active`, `JobRoles.active`); `rbac-api-security` step 10 Merged (`user.manageNonPrivileged`).

**Scope — build only this:** Rework `POST /users` in `src/app/api/users/route.ts` to the v1.1 contract: field rules, role-dependent required and refused fields, HR authority, department placement, a derived `managerId`, and a Manager setting `Departments.managerId` inside `runInTransaction`.

**Tests this task may rewrite** (merged tests, through this task's own Red/Green cycle, never deleted silently): In `src/app/api/users/route.test.ts`: the POST tests for the v1.0 payload (`managerId`, `dateOfJoining`) and the superseded `UT05`/`UT13` cases.

**Tests this task adds:** Spec UT01–UT04, UT06–UT08, UT19–UT21, UT25–UT27, UT41 (API01 part), plus the matching QA rows.

**Do not touch:**
- `user-management-console.T01`–`T07` (Merged), apart from the tests listed above.
- The GET handler in the same file (T14). `src/app/api/users/[id]/route.ts` (T11, T12, T15). Org-structure's routes and schemas, which are read and written only through the fields their spec defines.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for user-management-console.T10` has produced Red tests for it, confirmed failing for the right reason.
