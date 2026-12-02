# Plan: Organizational Structure Management

## Derived From
.ai-context/specs/org-structure-management.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–2 are implemented and Merged (`T01`–`T03`). The new steps start at 3.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **Org Structure Service** (existing module, `architecture.md`) is this plan's sole home. It has two independent, structurally similar resources: Departments and Job Roles.
- **No new module is introduced.** Authorization is enforced entirely by the existing Auth/RBAC middleware (`rbac-api-security.plan.md`), not reimplemented here. *(Amended 2026-12-02. v1.0 was Admin-only for every endpoint. v1.1 uses the actions `rbac-api-security`'s plan adds:)*
  - `department.manage` (Admin, HR): department create, edit, deactivate and reactivate, and the department list.
  - `jobRole.manage` (Admin): Job Role create, edit, deactivate and reactivate.
  - `jobRole.read` (Admin, HR): the Job Role list.
- **Reads now cross into other modules** *(amended 2026-12-02; v1.0 had no cross-service reads).* Following the project's established pattern (direct Mongoose queries, never internal HTTP calls; see `internal-transfer-workflow.plan.md`), v1.1 reads:
  - **Users** (User Management Service): active Employees in a department, and the Manager's name for `managerName` (`AC6`, `AC15`, `AC19`).
  - **TransferRequests** (Workflow Engine Service): active requests whose target `departmentId` is the department (`AC15`). "Active" comes from the active-status helper that `internal-transfer-workflow`'s v1.1 plan defines, so this plan doesn't keep its own copy of the status rule.
  - **JobPostings** (owned by `internal-job-postings`): ACTIVE postings for a department or Job Role (`AC15`, `AC22`).

  These are read-only. This plan never writes another module's collection.
- **A department's Manager is written only by `user-management-console`** (its `API01`/`API02`/`API07`/`API08`). This plan stores the field and exposes it read-only (`AC18`, `AC19`). *(New 2026-12-02)*
- **(New 2026-12-02) Read access narrows.** `GET /departments` and `GET /job-roles` were opened to every authenticated role by `T03` (2026-09-20), so Employees could fill the old transfer form's dropdowns. v1.1 limits both to Admin and HR (`AC2`, `AC12`). The Employee need is gone, because applications now come from a posting, which carries its own department and Job Role names. The tests asserting any-role access are updated by step 3/4, not deleted.

## Data Model

Two new collections (new collections within the already-approved MongoDB datastore, not a new datastore, so no ADR is triggered):

| Collection | Field | Type | Notes |
|---|---|---|---|
| `Departments` | `name` | String, unique | Enforced via a Mongoose unique index. `API01`/`API02`'s 409 on a duplicate is this constraint surfaced as an application-level error, not a raw driver exception leaking to the client. |
| `JobRoles` | `title` | String, unique | Same pattern as `Departments.name`. |

Both schemas are otherwise minimal (`id` and the one uniquely constrained field), since the spec defines no other fields for either entity. Detail views (`API05`/`API10`) remain undecided and are not built by this plan; see Explicitly Deferred.

**(New 2026-12-02) v1.1 fields and indexes.** Every rule is a Mongoose schema rule plus index, an application-layer guarantee per `int-standards.nextjs.md`'s Database Layer section. Each one gets a test proving it is enforced.

| Collection | Field / index | Type | Rule |
|---|---|---|---|
| `Departments` | `code` | String, required | Validator: `^[A-Za-z0-9-]{1,20}$` (`AC14`). |
| `Departments` | unique index on `code` | collation `{ locale: "en", strength: 2 }` | Uniqueness regardless of case ("FIN-01" vs "fin-01" → 409 `code_exists`), enforced by the index, not a check-then-insert. The stored value keeps the case it was entered with. |
| `Departments` | `managerId` | ObjectId ref `User`, default `null` | Never accepted from API01/API02 (400, `AC18`). Written only by `user-management-console`. |
| `Departments` | partial unique index on `managerId` | `partialFilterExpression: { managerId: { $type: "objectId" } }` | Database-level guarantee that one Manager can't be the Manager of two departments (BRD-004 "a Manager belongs to exactly one department"), closing the race window a check-then-write would leave. Departments with no Manager are excluded from the index. |
| `Departments` | `active` | Boolean, default `true` | Never accepted from API01/API02 (400). Changed only by deactivate/reactivate. |
| `JobRoles` | `active` | Boolean, default `true` | Never accepted from API06/API07 (400). Changed only by deactivate/reactivate. |

- **`managerName`** in the department object is resolved at read time from `Users` (one batched `find` over the listed `managerId`s), not stored.
- **Existing data:** `code` becomes required, and existing department records have none. The change request resets dev data with no migration (§E), so no backfill step exists.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | All 10 v1.1 endpoints (`API01`–`API04`, `API06`–`API09`, `API11`, `API12`) get Red tests before implementation, including the reworked deactivate routes and the narrowed list access. *(Amended 2026-12-02)* |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan; Jest covers it. RTL is N/A, since no UI component is built by this plan. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | Each rule has a direct test: the unique `name`/`title` indexes (v1.0), plus the `code` format validator, the case-insensitive `code` index, the partial unique `managerId` index, and the `active` defaults (v1.1). *(Amended 2026-12-02)* |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Delegated to the `rbac-api-security` middleware with the actions listed in Architecture Approach. HR's department rights and Admin-only Job Role changes are both enforced server-side. *(Amended 2026-12-02)* |
| MongoDB sole datastore (Architectural Constraints) | ✓ | New fields and indexes on existing collections; the cross-module reads are MongoDB collections. No new datastore. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | Every lookup is a typed, single-field `id` query, and the in-use checks filter on server-side values (the department or Job Role id from a validated path parameter, plus fixed status sets). Never a spread of raw request content into a filter. |
| No PII in logs (Security Posture) | ✓ | Department and Job Role data isn't personal. The Manager's name, read for `managerName`, is returned but never logged. *(New 2026-12-02)* |
| Departments/Roles are DB-backed CRUD, never moved into the codebase-constants approach (Architectural Constraints) | ✓ | Both stay live, database-backed collections, consistent with the BRD-004/BRD-005 contrast documented in both specs. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:** `API01`–`API04`, `API06`–`API09`, `API11`, `API12`: Rate limit: **none, deferred.** Every endpoint is authenticated, limited to Admin (and HR for departments and the Job Role list), and is low-volume administrative work, not a public-facing or credential-guessing surface. Stated explicitly for the full endpoint set rather than silently omitted. *(Amended 2026-12-02: `API11`, `API12` added; `API03`/`API08` are now the deactivate endpoints.)*

## Explicitly Deferred

- **`API05`/`API10` (detailed views).** Per spec, the SOW marks these "Optional" without deciding them, so this plan does not build either.
- ~~The effect of deleting a Department/Job Role already referenced by a transfer request (in-flight or historical).~~ *(Resolved 2026-12-02. Delete is replaced by deactivate, and deactivated records stay referenced; see steps 5–6.)*
- **Bulk import/export, and reporting/analytics** on org structure. Per spec, out of scope.
- **Assigning or replacing a department's Manager.** Owned by `user-management-console` (`API08`), which writes `Departments.managerId`. This plan only provides the field, its index and its read-only display. *(New 2026-12-02)*
- **Reassignment tooling** on deactivation, and **department cost center.** Not adopted by BRD-004. *(New 2026-12-02)*
- **Whitespace trimming and case rules for `name`/`title`.** Still a project-wide open question. `name`/`title` stay case-sensitive unique exactly as v1.0 built them, and only `code` is case-insensitive, as `AC14` requires. *(New 2026-12-02)*
- **Refusing inactive departments and Job Roles for new assignments.** Enforced by the assigning specs (`user-management-console`, `internal-job-postings`), as `AC16`/`AC22` say. This plan only supplies the `active` flag. *(New 2026-12-02)*

## Sequencing

1. ~~`Departments` Mongoose schema (unique `name`) + full CRUD (`API01` create, `API02` edit, `API03` delete, `API04` list).~~ *(Done — Merged; reworked by steps 3 and 5.)*
2. ~~`JobRoles` Mongoose schema (unique `title`) + full CRUD (`API06` create, `API07` edit, `API08` delete, `API09` list).~~ *(Done — Merged; reworked by steps 4 and 6.)*
3. **(New 2026-12-02) Department schema and contract update.**
   - Add `code` (format validator and case-insensitive unique index), `managerId` (with its partial unique index) and `active` to `Department.ts`.
   - Update `API01`/`API02` to accept and validate `code`, refuse `managerId`/`active` with 400, and return 409 `code_exists`.
   - Switch the department mutation routes and `GET /departments` to `department.manage`. `GET` returns every department with `code`, `managerId`, `managerName` and `active`, and is Admin/HR only, replacing `T03`'s any-role read.
   - Update `UT01`, `UT06` and the `T03` any-role tests. Add `UT14`, `UT15`, `UT20`, `UT21`.
   - Covers `AC1`–`AC4`, `AC6`, `AC13`, `AC14`, `AC18`, `AC19`.
   - **Depends on** `rbac-api-security` step 10 (actions added) and, for `managerName`, the `user-management-console` schema task.
   - **Also blocked until** `stakeholder-panel-ui` step 13 is Merged. *(Added 2026-12-02 with `stakeholder-panel-ui.plan.md`.)* The current Submit form reads `GET /departments` as an Employee, so narrowing the list to Admin/HR first would break it.
4. **(New 2026-12-02) Job Role schema and access update.**
   - Add `active` to `JobRole.ts`, include it in `API06`/`API07` responses, and refuse it in payloads.
   - Switch the Job Role mutation routes to `jobRole.manage` and `GET /job-roles` to `jobRole.read` (Admin/HR only, all records with `active`).
   - Update `UT07`, `UT12` and the any-role tests. Add `UT26`.
   - Covers `AC7`, `AC8`, `AC12`.
   - **Depends on** `rbac-api-security` step 10.
   - **Also blocked until** `stakeholder-panel-ui` step 13 is Merged, for the same reason as step 3 (`GET /job-roles` is read by the current Submit form). *(Added 2026-12-02.)*
5. **(New 2026-12-02) Department deactivate and reactivate.**
   - Replace `DELETE /departments/{id}` with `POST /departments/{id}/deactivate` (`API03`). It refuses with 409 `department_in_use`, listing every reason that applies, when any of these holds:
     - active Employees with that `departmentId`;
     - a non-null `managerId`;
     - active transfer requests targeting it;
     - ACTIVE postings for it.

     It returns 409 `already_inactive` when the department is already inactive.
   - Add `POST /departments/{id}/reactivate` (`API11`), which returns it with `managerId` null.
   - Remove the `DELETE` handler and its tests (`UT05` superseded). Add `UT16`–`UT19`, `UT22`.
   - Covers `AC5` (superseded), `AC15`–`AC17`, `AC20`, `AC21`.
   - **Depends on** the `user-management-console` schema task (`departmentId`, `active` on users), `internal-transfer-workflow`'s active-status helper, and the `internal-job-postings` schema task (the `JobPostings` model).
6. **(New 2026-12-02) Job Role deactivate and reactivate.**
   - Replace `DELETE /job-roles/{id}` with `POST /job-roles/{id}/deactivate` (`API08`). It refuses with 409 `job_role_in_use` while any ACTIVE posting uses the Job Role, and with 409 `already_inactive` when it's already inactive.
   - Add `POST /job-roles/{id}/reactivate` (`API12`).
   - Remove the `DELETE` handler and its tests (`UT11` superseded). Add `UT23`–`UT25`.
   - Covers `AC11` (superseded), `AC21`–`AC23`.
   - **Depends on** the `internal-job-postings` schema task.
