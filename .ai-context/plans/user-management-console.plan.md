# Plan: User Management Console

## Derived From
.ai-context/specs/user-management-console.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–7 are implemented and Merged (`T01`–`T07`). The new steps start at 8.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap. ADR-0003 was **Accepted** separately by Test Reviewer, 2026-12-02.

## Architecture Approach

- **User Management Service** (existing module, `architecture.md`) is this plan's sole home. It owns the `Users` collection end to end: the authoritative schema that `rbac-api-security.plan.md` and `internal-transfer-workflow.plan.md` both asserted a minimal read contract against.
- **No new module is introduced.** Authorization is enforced by the existing Auth/RBAC middleware for every endpoint except `API06`, which `rbac-api-security.plan.md`'s Sequencing already flags as the one deliberate exception.
- ~~`managerId` validation (`API01`/`AC11`) is a direct Mongoose query against this same `Users` collection (self-referencing), not a call to another service.~~ *(Superseded 2026-12-02. `managerId` is no longer supplied; it's derived from the department, see below.)*
- **(New 2026-12-02) Cross-module reads and writes in v1.1**, using the project's established pattern of direct Mongoose access or direct function calls, never internal HTTP:
  - **Reads:**
    - `Departments` and `JobRoles` (Org Structure): existence, `active`, and the department's `managerId`, for `AC19`.
    - `TransferRequests` (Workflow Engine): the active-request guards (`AC21`, `AC28`) and the "waiting requests" emptiness check (`AC22`). Both use the active-status helper defined by `internal-transfer-workflow`'s v1.1 plan.
    - `JobPostings` (`internal-job-postings`): ACTIVE postings, for the emptiness check (`AC22`).
  - **Writes this plan owns:** `Users`, and `Departments.managerId`. `org-structure-management` stores and indexes that field but never writes it (its `AC18`).
  - **Writes this plan triggers but doesn't own**, called in the same transaction:
    - `internal-transfer-workflow`'s `API12` (cancel on deactivation, `AC25`) and `API13` (handover on replacement, `AC27`), both internal functions;
    - `internal-job-postings`' hiring-manager update (its `AC16`);
    - `transfer-audit-trail`'s append (`API01`).

    Each is called as a function that accepts the transaction session. Each owning plan defines that function's signature.
- **(New 2026-12-02) Atomic cross-collection operations, per ADR-0003 (Accepted 2026-12-02 by Test Reviewer).** Manager creation, move and re-role (Users + Departments), deactivation (Users + TransferRequests + AuditLogs), reactivation of a Manager, and Manager replacement (`API08`) each run inside one MongoDB transaction through a shared `runInTransaction` helper in `src/services/db/`. Any failed check aborts the whole transaction, which is how `AC30`'s "changes nothing" is guaranteed.
- **(New 2026-12-02) Authorization actions** from `rbac-api-security`'s v1.1 plan: `admin.userManagement` (Admin) and `user.manageNonPrivileged` (HR) gate the role-level check. The record-level rules stay in this module's route handlers, because they depend on the target user's role and the requested role, not the caller's role alone. Those rules are: HR only for Employee, Manager, Payroll, IT and Facilities, including the requested role (`AC17`); the protected Admin (`AC20`); and the guards (`AC21`–`AC22`). `rbac-api-security`'s spec explicitly leaves resource-level rules to the owning spec.

## Data Model

**`Users` collection.** The authoritative schema. It consolidates every field asserted by other plans' read contracts (`rbac-api-security`: `username`, `passwordHash`, `role`, `deletedAt`; `internal-transfer-workflow`: `dateOfJoining`, `managerId`) plus this spec's own fields, with no conflicts found across all three plans.

| Field | Type | Notes |
|---|---|---|
| `username` | String, unique, indexed | |
| `passwordHash` | String | Never the raw password; see the hashing decision below. |
| `role` | String enum: `Employee \| HR \| Manager \| Payroll \| IT \| Facilities \| Admin` | **The schema-level enum includes all 7 values**, even though `API01`'s own input validation accepts only the 6 non-Admin values (`AC6`). `Admin` is only ever set via `API06`. This difference between schema enum and endpoint-accepted values is stated explicitly so a future reader doesn't assume they must match. |
| ~~`dateOfJoining`~~ | ~~Date, required~~ | *(Replaced 2026-12-02 by `hireDate` + `roleStartDate`; kept optional until step 16 removes it.)* |
| `managerId` | ObjectId (ref `Users`, self-referencing), required if `role: "Employee"` | *(Amended 2026-12-02.)* Never accepted from a caller. The system sets it to the department's Manager and keeps it in step (`AC16`). It is `null` for every other role. Read by `internal-transfer-workflow` for Manager routing. |
| ~~`deletedAt`~~ | ~~Date, optional/null~~ | *(Replaced 2026-12-02 by `active`; kept until step 16 removes it, because `rbac-api-security`'s login, `transfer-admin-oversight`'s counts and existing route queries still read it until their own tasks migrate.)* |

**(New 2026-12-02) v1.1 fields and indexes.** Every rule is a Mongoose validator or index, an application-layer guarantee per `int-standards.nextjs.md`'s Database Layer section, and each gets a test proving it is enforced. Formats come from the spec's Field rules.

| Field / index | Type | Rule |
|---|---|---|
| `email` | String, `lowercase: true` | Standard address-format validator. A **unique index** on the stored lowercase value gives uniqueness regardless of case (`AC5`). This is the login key read by `rbac-api-security`. |
| `employeeCode` | String | Validator `^[A-Za-z0-9-]{1,20}$`. **Unique index with collation `{ locale: "en", strength: 2 }`**, unique regardless of case. Stored as entered. |
| `name` | String | Length 1–100. |
| `phone` | String | Validator `^\+?\d{7,15}$`. |
| `jobRoleId` | ObjectId ref `JobRole` | Must be active when assigned (checked in the handler, since a ref doesn't guarantee it). Not required at schema level, because the first Admin has none (`AC14`). |
| `departmentId` | ObjectId ref `Department` | For an Employee, their department. For a Manager, the department they manage (mirrors `Departments.managerId`, and both are written in one transaction). `null` for other roles (`AC23`). |
| `hireDate` | Date | Required for Employee and Manager (handler-level from step 10, schema-level from step 16). |
| `roleStartDate` | Date | Required for Employee. Read by `transfer-eligibility-rules` and reset by `internal-transfer-workflow`'s Sync. |
| `locationSetup` | String | Validator: one of the backend constants module's `locationSetupOptions`. |
| `officeLocation` | String | Validator: one of `officeLocations`. |
| `roleOverview` | String, optional | Up to 2,000 characters. |
| `keyResponsibilities` | [String], default `[]` | Up to 20 items, each 1–500 characters. |
| `active` | Boolean, default `true` | Replaces `deletedAt`. Read by `rbac-api-security` at login and on every request (ADR-0002). |
| ~~Partial unique index `{ role: "Admin", deletedAt: null }`~~ | | *(Superseded 2026-12-02, see next row.)* |
| **Partial unique index on `role`** | `partialFilterExpression: { role: "Admin" }` | **At most one Admin record can ever exist, active or inactive.** This enforces amended `AC15` ("an Admin has ever been created") at the database level, under concurrent `API06` calls. Combined with `AC20` (the Admin can't be deactivated or re-roled, and nobody can be promoted to Admin), it means exactly one Admin for the life of the system. |

- **Related-record checks stay application-layer.** As in v1.0, a Mongoose `ref` doesn't guarantee the referenced document exists or is active. The 404/409 checks for `jobRoleId` and `departmentId` (existence, `active`, and whether the department has or lacks a Manager) are explicit queries inside the transaction, documented here rather than left implicit.
- **Existing data:** the change request resets dev data with no migration (§E), so new required fields need no backfill.

**Decision — at-most-one-Admin is enforced at the database level, not just application logic:** a partial unique index guarantees `AC15`'s invariant even under concurrent `API06` calls. An application-layer "count then insert" check alone has a race window that two simultaneous requests could both pass. This is a plan-level engineering decision the spec doesn't dictate, made explicit here rather than left for implementation to discover. *(Amended 2026-12-02: the index no longer excludes deactivated Admins; see the table above.)*

**Decision — password hashing: bcrypt.** `rbac-api-security.plan.md` explicitly deferred this choice *to* this plan, because this plan owns the `Users` write path, so it can't be deferred further. bcrypt was chosen over argon2 for this application: it's a long-established, widely audited Node.js dependency with prebuilt binaries (no complex native-toolchain deployment risk), and this is an internal HR system, not a high-value public target where argon2's marginally stronger guarantees would be decisive. Salt rounds: 12. That's a plan-level security-engineering number, stated explicitly rather than invented silently, the same pattern as `rbac-api-security.plan.md`'s rate-limit threshold. *(Unchanged 2026-12-02.)*

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | All 8 endpoints (`API01`–`API08`), including the new reactivate and manager-replacement endpoints, get Red tests before implementation. Merged tests contradicted by v1.1 are rewritten as part of the step that changes the behaviour, as listed in the spec's Status note. *(Amended 2026-12-02)* |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan; Jest covers it. RTL is N/A, since no UI component is built by this plan. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | Each validator and index in the Data Model has a direct test: the uniqueness of `username`, `email` and `employeeCode` (case-insensitive), the formats of `phone`, `employeeCode` and `email`, the `locationSetup`/`officeLocation` value checks, the `keyResponsibilities` limits, the `role` enum, and the Admin-ever partial unique index. *(Amended 2026-12-02)* |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | Passwords and password hashes are never logged or returned (`AC31`). Name, email, phone, employee code and department are never logged either, per the spec's amended NFR. *(Amended 2026-12-02)* |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Role-level checks go through the middleware. Record-level rules (`AC17`, `AC20`–`AC22`) are enforced in the handlers, never just in the UI. `API06` is the one documented, self-limiting exception. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | `Users` is an existing collection. Transactions (ADR-0003) need MongoDB to run as a replica set, which is a deployment mode of the approved datastore, not a new datastore. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | Every lookup is a typed, single-field query on a validated value (`id`, `email`, `departmentId`, `jobRoleId`). `API08`'s nested `incoming`/`outgoing` objects are validated field by field before any query, never spread into a filter. *(Amended 2026-12-02)* |
| Secrets via env vars only (Security Posture) | N/A | No new secret is introduced by this plan. The JWT signing secret belongs to `rbac-api-security`. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. The one new architectural decision (multi-document transactions, and with them the replica-set requirement) has its own ADR, **ADR-0003 (Accepted 2026-12-02 by Test Reviewer)**. The precondition on steps 9–12 and 15 is met. *(Amended 2026-12-02)* |
| Codebase constants vs. DB entities (Architectural Constraints) | ✓ | `locationSetup` and `officeLocation` are validated against the constants module (BRD-005). Departments and Job Roles are referenced by id from `org-structure-management`, never copied into constants. *(New 2026-12-02)* |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:**
- **`API01`–`API05`, `API07`, `API08`:** Rate limit: **none, deferred.** These are authenticated administrative actions gated to Admin or HR, not a public-facing surface. *(Amended 2026-12-02: `API07` (reactivate) and `API08` (manager replacement) added on the same reasoning. `API03` is now the deactivate endpoint.)*
- **`API06` (`POST /admin/self-register`):** Rate limit: **5 requests per IP per hour.** Unlike the others, this endpoint is genuinely unauthenticated and publicly reachable, by design, to bootstrap the system. It can only ever succeed once (enforced at the database level, above), so this isn't a credential-guessing concern. A modest limit is still worth having as defence-in-depth against abuse or DoS attempts on the one open surface in this spec. Its justification is stated separately rather than lumped into the blanket "none". *(Unchanged 2026-12-02.)*

## Explicitly Deferred

- ~~Whether HR is authorized to register/view/edit/delete HR, Manager, Payroll, IT, or Facilities users.~~ *(Resolved 2026-12-02 by `AC17`; built in steps 10–13.)*
- ~~Whether an Admin can delete their own account.~~ *(Resolved 2026-12-02 by `AC20`: the Admin can never be deactivated.)*
- ~~Whether a user profile needs an organizational Department/BU or Job Role/Position assignment.~~ *(Resolved 2026-12-02: `departmentId` and `jobRoleId` are in scope.)*
- **Bulk user import/export.** Per spec, out of scope.
- **Password change, reset, temporary passwords and policy.** Per spec's amended Out of Scope. A password is set only at creation. *(New 2026-12-02)*
- **What deactivation and replacement do to transfer requests, postings and audit entries.** The exact status changes are defined by `internal-transfer-workflow` (`API12`/`API13`), `internal-job-postings` (`AC16`) and `transfer-audit-trail`. This plan only calls them inside its transaction. *(New 2026-12-02)*
- **Whitespace trimming and case rules for `username` and `name`.** Still a project-wide open question. `username` stays case-sensitive unique, as v1.0 built it. *(New 2026-12-02)*
- **Real office-location names.** Placeholders in the constants module until supplied. *(New 2026-12-02)*
- **Retrying a transaction aborted by a write conflict.** Each step returns 409 `invalid_status`-style conflicts as the spec defines. Automatic retry is not built unless a later plan revision decides it (ADR-0003 Consequences). *(New 2026-12-02)*

## Sequencing

1. ~~`Users` Mongoose schema — all fields per the Data Model above, including the `username` unique index and the `{ role: "Admin", deletedAt: null }` partial unique index.~~ *(Done — Merged; extended by step 8, cleaned up by step 16.)*
2. ~~Password hashing utility (bcrypt, 12 salt rounds) — wired into every write path that sets `passwordHash` (`API01` and `API06`).~~ *(Done — Merged; unchanged.)*
3. ~~`POST /users` (`API01`).~~ *(Done — Merged; reworked by step 10.)*
4. ~~`PATCH /users/{id}` (`API02`), `DELETE /users/{id}` (`API03`).~~ *(Done — Merged; reworked by steps 11–12.)*
5. ~~`GET /users` (`API04`), `GET /users/{id}` (`API05`).~~ *(Done — Merged; reworked by step 13.)*
6. ~~`POST /admin/self-register` (`API06`).~~ *(Done — Merged; reworked by step 14.)*
7. ~~`GET /users` (`API04`) `role=Manager` carve-out for HR.~~ *(Done — Merged; superseded by step 13.)*
8. **(New 2026-12-02) Users schema v1.1, additive.**
   - Add every v1.1 field, validator and index from the Data Model.
   - Replace the Admin index with the "Admin ever" partial unique index.
   - Make `dateOfJoining` optional, and keep it and `deletedAt` for now.
   - Rewrite `User.test.ts`, including the `T01` test "a soft-deleted Admin doesn't block a new one", which amended `AC15` contradicts.
   - **Do this step first:** `rbac-api-security` steps 7 and 9 and `org-structure-management` steps 3 and 5 depend on these fields existing.
   - **Depends on** `application-constants-management` step 3 (the `locationSetupOptions` and `officeLocations` exports).
9. **(New 2026-12-02) Transaction support (ADR-0003).**
   - Switch `src/test-utils/mongoServer.ts` from `MongoMemoryServer` to `MongoMemoryReplSet`, keeping the whole existing suite green.
   - Add `runInTransaction(fn)` to `src/services/db/`, with tests proving that a thrown error rolls back writes to two collections.
   - **Precondition:** ADR-0003 Accepted by the Architect. *(Met 2026-12-02: ADR-0003 Accepted by Test Reviewer.)*
10. **(New 2026-12-02) `POST /users` (`API01`) v1.1.**
    - New payload and field rules, with role-dependent required and refused fields (`AC6`, `AC18`).
    - HR authority (`AC2`, `AC3`, `AC17`).
    - Department placement (`AC19`): an Employee needs an active department with a Manager, and gets `managerId` from it; a Manager needs an active department without one, and `Departments.managerId` is set in the same transaction.
    - Uniqueness 409s (`AC5`), and `managerId` refused (`AC16`).
    - Covers `AC1`–`AC3`, `AC5`, `AC6`, `AC16`–`AC19`, `AC31`.
11. **(New 2026-12-02) `PATCH /users/{id}` (`API02`) v1.1.**
    - Edits under the field rules, and the protected Admin (`AC7`, `AC20`).
    - The Employee guard (`AC21`) and the Manager emptiness rule (`AC22`).
    - Role changes with required fields, clearing `departmentId`/`managerId` (`AC23`).
    - Employee department change re-deriving `managerId` (`AC24`), and inactive users refused (`AC32`).
    - Manager moves and role changes update `Departments.managerId` in the same transaction.
    - **Depends on** `internal-transfer-workflow`'s active-status helper, and the `internal-job-postings` schema task (for the ACTIVE-postings part of `AC22`).
12. **(New 2026-12-02) Deactivate (`API03`) and reactivate (`API07`).**
    - Replace `DELETE /users/{id}` with `POST /users/{id}/deactivate`. It covers the protected Admin, the Manager emptiness rule, and, for an Employee, a call to `internal-transfer-workflow`'s `API12` function in the same transaction (`AC8`, `AC20`, `AC22`, `AC25`).
    - Add `POST /users/{id}/reactivate` (`AC26`).
    - **Depends on** `internal-transfer-workflow` providing its `API12` function.
13. **(New 2026-12-02) List and detail (`API04`/`API05`) v1.1.**
    - New response shapes, including inactive users with the `active` flag.
    - HR sees the five non-HR roles, with HR or Admin refused (`AC9`, `AC10`, `AC17`).
    - Remove the `role=Manager` carve-out (superseded `AC13`), rewriting `T07`'s tests.
    - **Blocked until** `stakeholder-panel-ui` step 15 is Merged. *(Added 2026-12-02 with `stakeholder-panel-ui.plan.md`.)* The current final-mapping Manager selector reads that carve-out.
14. **(New 2026-12-02) Self-register (`API06`) v1.1.** The new payload, with job title not accepted, and 409 once any Admin has ever existed, backed by step 8's index (`AC14`, `AC15`). The rate limit is unchanged.
15. **(New 2026-12-02) Manager replacement (`API08`).** One transaction covering:
    - the three incoming options and three outgoing options (`AC28`, `AC29`);
    - the department's Employees' `managerId`;
    - the `internal-job-postings` hiring-manager update;
    - `internal-transfer-workflow`'s `API13` function, with audit entries through `transfer-audit-trail`;
    - a full rollback on any failure (`AC27`, `AC30`).

    **Depends on** ADR-0003 being Accepted (step 9), `internal-transfer-workflow`'s `API13` function, and the `internal-job-postings` hiring-manager update function.
16. **(New 2026-12-02) Schema clean-up.**
    - Remove `deletedAt` and `dateOfJoining`.
    - Enforce required-by-role at the schema level (`departmentId`, `hireDate`, `roleStartDate`, and `jobRoleId` for non-Admin roles).
    - **Blocked until** no code reads `deletedAt` or `dateOfJoining`. That means `rbac-api-security` step 7, `internal-transfer-workflow`'s removal of the HR tenure check, and `transfer-admin-oversight`'s active-user counts are all Merged. Before starting, search `src/` for both names to confirm.
