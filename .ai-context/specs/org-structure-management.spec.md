# Spec: Organizational Structure Management

## Spec ID

org-structure-management

## Status

Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/org-structure-management.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/org-structure-management.plan.md`, Sequencing steps 3–6. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-org-structure-management.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-004. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T03` stay as they are until new tasks implement v1.1. Two merged behaviours become wrong once v1.1 ships: hard delete (`AC5`, `AC11`) and Admin-only access (`AC2`, `AC6`, `AC12`). Their tests must be updated by those new tasks, not silently deleted. Dev data is reset, with no migration (change request §E).)*

## Linked BRD

.ai-context/BRD.md#BRD-004

## Intent

Admin and HR need to maintain two organizational taxonomies: Departments/Business Units and Job Roles/Positions.
- **What they're used for.** A department groups Employees under one Manager and owns job postings. A Job Role is the job title of both users and postings.
- **Database-backed.** Both are database-backed entities, distinct from the codebase-defined application constants owned by `application-constants-management` (BRD-005).
- **Not the access role.** This spec's "Job Role" always means an organizational job title or position, never the access-control role (Employee, HR, Manager, Payroll, IT, Facilities, Admin) owned by `rbac-api-security` and `user-management-console`.
- **Deactivated, not deleted.** Neither entity is ever deleted. Both can be deactivated and reactivated, and a deactivated record stays on every record that already references it.
- **Department Manager.** A department has at most one Manager. This spec exposes it read-only; it is assigned and replaced only through `user-management-console`.

*(Amended 2026-12-02. v1.0: Admin-only, hard delete, no Manager, no department code, used as transfer-request destinations.)*

## Context

- **Builds on:** `.ai-context/architecture.md` (Org Structure Service module).
- **Related:** `.ai-context/specs/rbac-api-security.spec.md` — every endpoint here is gated by that spec's authorization contract.
  - Mutations: departments are Admin and HR; Job Roles are Admin only.
  - Reads: both lists are Admin and HR.
  - These rights come from BRD-007's 2026-12-02 amendment, and **are not yet in `rbac-api-security`'s permission matrix (`AC9`)**. That spec's amendment must carry them before this spec's Gate 1 checklist item "Related specs Approved" can pass.

  *(Amended 2026-12-02. v1.0: Admin-only for both, per `rbac-api-security.AC9`.)*
- **Non-blocking contrast note** (no functional dependency either way): `.ai-context/specs/application-constants-management.spec.md` — Departments/BUs and Job Roles are explicitly the two entities _excluded_ from that feature's codebase-defined-constants approach. Neither spec's implementation depends on the other.
- **Non-blocking read-only notes** (New 2026-12-02 — the dependency runs from these specs to this one, not the reverse):
  - `.ai-context/specs/user-management-console.spec.md` assigns and replaces a department's Manager, and places Employees in departments. This spec only reads that data for `AC15` and shows `managerId`.
  - `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) holds the postings that `AC15`'s "ACTIVE postings" and `AC22`'s Job Role check read.
  - `.ai-context/specs/internal-transfer-workflow.spec.md` holds the transfer requests that `AC15`'s "active transfer requests" check reads. A request is active in any `Pending: …` status or On Hold (BRD-001 amendment).

  None of these blocks this spec's plan or Gate 1.
- **API contract (if consuming an external one):** None.

## API Contract

**Department object** (New 2026-12-02): `{ "id": "string", "name": "string", "code": "string", "managerId": "string | null", "managerName": "string | null", "active": "boolean" }`

**Job Role object** (New 2026-12-02): `{ "id": "string", "title": "string", "active": "boolean" }`

### org-structure-management.API01 — POST /departments (create)

**Request payload:** `{ "name": "string", "code": "string" }`
**Success response (201):** the department object, with `managerId: null`, `managerName: null`, `active: true`.
**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Missing or empty `name`; missing `code`, or `code` not 1–20 letters, digits or hyphens; or the payload includes `managerId` or `active` | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Requested by any role other than Admin or HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 409 | `name` already exists (any department, active or not) | `{ "error": "name_exists" }` |
| 409 | `code` already exists, regardless of case (any department, active or not) | `{ "error": "code_exists" }` |

*(Amended 2026-12-02. v1.0: payload `{ name }` only, Admin only, no `code`/`managerId`/`active`.)*

### org-structure-management.API02 — PATCH /departments/{id} (edit)

**Request payload:** any non-empty subset of `{ "name": "string", "code": "string" }`.
**Success response (200):** the department object.
**Exceptions:** 400 (validation as API01, or empty payload, or `managerId`/`active` supplied), 403 (not Admin or HR), 404 (`{ "error": "not_found" }`, `id` not found), 409 (`name_exists` / `code_exists` colliding with another record) — same shapes as API01.

*(Amended 2026-12-02. v1.0: `{ name }` only, Admin only. The Manager is never set here; see `user-management-console`.)*

### org-structure-management.API03 — POST /departments/{id}/deactivate (deactivate)

**Request payload:** none.
**Success response (200):** the department object, with `active: false`.
**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | Requested by any role other than Admin or HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `id` not found | `{ "error": "not_found" }` |
| 409 | Already inactive | `{ "error": "already_inactive" }` |
| 409 | The department is in use (see `AC15`). `reasons` lists every reason that applies, in any order. | `{ "error": "department_in_use", "reasons": ["active_employees" \| "has_manager" \| "active_transfer_requests" \| "active_postings"] }` |

*(Amended 2026-12-02. Replaces v1.0's `DELETE /departments/{id}`, which removed the record and left its effect on referencing transfer requests undecided. The path, method and semantics changed under the Versioning Rules, so this needs a new Gate 1 pass.)*

### org-structure-management.API04 — GET /departments (list view)

**Success response (200):** an array of department objects, covering every department, active and inactive. Screens that offer a department for selection show only `active: true` records.
**Exceptions:** 403 (not Admin or HR).

*(Amended 2026-12-02. v1.0: Admin only, `[{ id, name }]`.)*

### org-structure-management.API05 — GET /departments/{id} (detailed view)

**Status:** Not yet set — deferred. SOW marks this view as "Optional" (§3.1.A.3) without stating who decides or whether it's needed this phase. Not committed to in this draft. *(Unchanged 2026-12-02. BRD-004's open item on this still stands.)*

### org-structure-management.API06 — POST /job-roles (create)

**Request payload:** `{ "title": "string" }`
**Success response (201):** the Job Role object, with `active: true`.
**Exceptions:** 400 (missing or empty `title`, or `active` supplied), 403 (non-Admin), 409 (`{ "error": "title_exists" }`, any Job Role, active or not).

*(Amended 2026-12-02. Response now includes `active`. Still Admin only.)*

### org-structure-management.API07 — PATCH /job-roles/{id} (edit)

**Request payload:** `{ "title": "string" }`. **Success response (200):** the Job Role object. **Exceptions:** 400, 403 (non-Admin), 404 (`not_found`), 409 (`title_exists` colliding with another record).

*(Amended 2026-12-02. v1.0: "identical to API02, substituting `title` for `name`". It's restated here because API02 changed.)*

### org-structure-management.API08 — POST /job-roles/{id}/deactivate (deactivate)

**Request payload:** none.
**Success response (200):** the Job Role object, with `active: false`.
**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | Requested by any role other than Admin | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `id` not found | `{ "error": "not_found" }` |
| 409 | Already inactive | `{ "error": "already_inactive" }` |
| 409 | At least one ACTIVE job posting uses this Job Role | `{ "error": "job_role_in_use" }` |

*(Amended 2026-12-02. Replaces v1.0's `DELETE /job-roles/{id}`. Needs a new Gate 1 pass under the Versioning Rules.)*

### org-structure-management.API09 — GET /job-roles (list view)

**Success response (200):** an array of Job Role objects, covering every Job Role, active and inactive. Screens that offer a Job Role for selection show only `active: true` records.
**Exceptions:** 403 (not Admin or HR).

*(Amended 2026-12-02. v1.0: Admin only, `[{ id, title }]`. HR may now read the list for user and posting forms, per the BRD-004 amendment.)*

### org-structure-management.API10 — GET /job-roles/{id} (detailed view)

**Status:** Not yet set — deferred, same reasoning as API05 (SOW §3.1.A.4 marks this "Optional"). *(Unchanged 2026-12-02.)*

### org-structure-management.API11 — POST /departments/{id}/reactivate (reactivate) — New 2026-12-02

**Request payload:** none.
**Success response (200):** the department object, with `active: true`, `managerId: null`, `managerName: null`.
**Exceptions:** 403 (not Admin or HR), 404 (`not_found`), 409 (`{ "error": "already_active" }`).

### org-structure-management.API12 — POST /job-roles/{id}/reactivate (reactivate) — New 2026-12-02

**Request payload:** none.
**Success response (200):** the Job Role object, with `active: true`.
**Exceptions:** 403 (non-Admin), 404 (`not_found`), 409 (`{ "error": "already_active" }`).

## Acceptance Criteria

1. org-structure-management.AC1 — Given an Admin or HR user, when they create a Department/BU with a valid, non-duplicate `name` and `code`, then the system creates the record with no Manager and `active` true, and responds 201.
   *(Amended 2026-12-02. v1.0: Admin only, `name` only.)*
2. org-structure-management.AC2 — Given a user with any role other than Admin or HR, when they attempt to create, edit, deactivate or reactivate a Department/BU, or read the department list, then the system rejects the request with 403.
   *(Amended 2026-12-02. v1.0: "any role other than Admin… create, edit, or delete".)*
3. org-structure-management.AC3 — Given an Admin or HR user, when they submit a Department/BU `name` that already exists, then the system responds 409 and does not create a duplicate.
   *(Amended 2026-12-02: HR added.)*
4. org-structure-management.AC4 — Given an Admin or HR user, when they edit an existing Department/BU's `name` or `code`, then the system updates the record and responds 200.
   *(Amended 2026-12-02: HR and `code` added.)*
5. ~~org-structure-management.AC5 — Given an Admin, when they delete a Department/BU, then the record no longer appears in the list view.~~
   *(Superseded 2026-12-02 by `AC15`–`AC17`. Departments are deactivated, not deleted, and stay in the list with `active` false.)*
6. org-structure-management.AC6 — Given an Admin or HR user, when they request the Department/BU list view, then the system returns every department, active and inactive, each with `code`, `managerId`, `managerName` and `active`.
   *(Amended 2026-12-02. v1.0: Admin only, `id`/`name`.)*
7. org-structure-management.AC7 — Given an Admin, when they create a Job Role with a valid, non-duplicate `title`, then the system creates the record with `active` true and responds 201.
   *(Amended 2026-12-02: `active` added.)*
8. org-structure-management.AC8 — Given a user with any role other than Admin, when they attempt to create, edit, deactivate or reactivate a Job Role, then the system rejects the request with 403.
   *(Amended 2026-12-02: "delete" replaced by deactivate/reactivate.)*
9. org-structure-management.AC9 — Given an Admin, when they submit a Job Role `title` that already exists, then the system responds 409 and does not create a duplicate.
10. org-structure-management.AC10 — Given an Admin, when they edit an existing Job Role's `title`, then the system updates the record and responds 200.
11. ~~org-structure-management.AC11 — Given an Admin, when they delete a Job Role, then the record no longer appears in the list view.~~
    *(Superseded 2026-12-02 by `AC22`–`AC23`.)*
12. org-structure-management.AC12 — Given an Admin or HR user, when they request the Job Role list view, then the system returns every Job Role, active and inactive, each with `active`. Any other role gets 403.
    *(Amended 2026-12-02. v1.0: Admin only.)*
13. org-structure-management.AC13 — Given a create request (Department/BU or Job Role) missing the required `name`/`code`/`title` field, then the system responds 400 naming the missing field.
    *(Amended 2026-12-02: `code` added.)*
14. org-structure-management.AC14 — Given a department create or edit request whose `code` is not 1–20 letters, digits or hyphens, then the system responds 400 naming `code`. Given a `code` that matches another department's code regardless of case, then it responds 409 `code_exists`. *(New 2026-12-02)*
15. org-structure-management.AC15 — Given an active department, when an Admin or HR user deactivates it (API03), then the system responds 409 `department_in_use`, listing every reason that applies and changing nothing, if the department has any of these:
    - an active Employee (`active_employees`)
    - a Manager (`has_manager`)
    - an active transfer request referencing it (`active_transfer_requests`)
    - an ACTIVE job posting (`active_postings`)

    Otherwise it sets `active` false and responds 200. *(New 2026-12-02)*
16. org-structure-management.AC16 — Given a deactivated department, then it stays on every user, posting and transfer request that already references it, and still appears in the list with `active` false. The specs that assign departments refuse it for new assignments (`user-management-console`, `internal-job-postings`). *(New 2026-12-02)*
17. org-structure-management.AC17 — Given an inactive department, when an Admin or HR user reactivates it (API11), then `active` becomes true, it has no Manager, and the system responds 200. Reactivating an active department returns 409 `already_active`. *(New 2026-12-02)*
18. org-structure-management.AC18 — Given any department, then its `managerId` can't be set or changed through this spec's endpoints. Supplying `managerId` to API01 or API02 returns 400. The Manager is assigned or replaced only through `user-management-console` (BRD-004 amendment). *(New 2026-12-02)*
19. org-structure-management.AC19 — Given a department whose Manager was assigned or replaced through `user-management-console`, when it is read through API04, then `managerId` and `managerName` show the current Manager, or `null` when it has none. *(New 2026-12-02)*
20. org-structure-management.AC20 — Given HR, when they deactivate a department that would otherwise pass `AC15`, then the system permits it on the same terms as Admin. *(New 2026-12-02)*
21. org-structure-management.AC21 — Given a deactivate or reactivate request for a department or Job Role that is already in the requested state, then the system responds 409 (`already_inactive` / `already_active`) and changes nothing. *(New 2026-12-02)*
22. org-structure-management.AC22 — Given an active Job Role, when an Admin deactivates it (API08), then the system responds 409 `job_role_in_use` and changes nothing if any ACTIVE job posting uses it. Otherwise it sets `active` false and responds 200. The deactivated Job Role stays on existing users, postings and transfer requests, and the specs that assign Job Roles refuse it for new assignments. *(New 2026-12-02)*
23. org-structure-management.AC23 — Given an inactive Job Role, when an Admin reactivates it (API12), then `active` becomes true and the system responds 200. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
| --- | --- | --- | --- |
| org-structure-management.UT01 | AC1 | HR creates a Department with a valid name and code *(amended 2026-12-02: HR, code)* | 201; `managerId` null; `active` true |
| org-structure-management.UT02 | AC2 | Manager attempts to create a Department | 403 |
| org-structure-management.UT03 | AC3 | Admin creates a Department with a name that already exists | 409; no duplicate |
| org-structure-management.UT04 | AC4 | Admin edits a Department's name | 200; record updated |
| ~~org-structure-management.UT05~~ | ~~AC5~~ | ~~Admin deletes a Department~~ *(superseded 2026-12-02 by UT16–UT18)* | — |
| org-structure-management.UT06 | AC6 | HR requests the Department list with one active and one inactive department *(amended 2026-12-02)* | 200; both returned with `active` flags |
| org-structure-management.UT07 | AC7 | Admin creates a Job Role with a valid title | 201; `active` true |
| org-structure-management.UT08 | AC8 | Employee attempts to create a Job Role | 403 |
| org-structure-management.UT09 | AC9 | Admin creates a Job Role with a title that already exists | 409; no duplicate |
| org-structure-management.UT10 | AC10 | Admin edits a Job Role's title | 200; record updated |
| ~~org-structure-management.UT11~~ | ~~AC11~~ | ~~Admin deletes a Job Role~~ *(superseded 2026-12-02 by UT23–UT24)* | — |
| org-structure-management.UT12 | AC12 | HR requests the Job Role list *(amended 2026-12-02)* | 200; all Job Roles with `active` |
| org-structure-management.UT13 | AC13 | Admin submits a Department create request with no `name` | 400; `fields: ["name"]` |
| org-structure-management.UT14 | AC14 | Department create with `code` "FIN_01" (underscore) | 400; `fields: ["code"]` |
| org-structure-management.UT15 | AC14 | Department create with `code` "fin-01" when "FIN-01" exists | 409; `code_exists` |
| org-structure-management.UT16 | AC15 | Admin deactivates a department that has a Manager and one active Employee | 409; `department_in_use`; `reasons` contains `has_manager` and `active_employees`; still active |
| org-structure-management.UT17 | AC15 | HR deactivates a department with no Manager, no active Employees, no active requests and no ACTIVE postings | 200; `active` false |
| org-structure-management.UT18 | AC16 | Inactive department referenced by a historical transfer request | Request still references it; list shows it with `active` false |
| org-structure-management.UT19 | AC17 | HR reactivates an inactive department | 200; `active` true; `managerId` null |
| org-structure-management.UT20 | AC18 | Department edit request that includes `managerId` | 400; `fields: ["managerId"]` |
| org-structure-management.UT21 | AC19 | Department whose Manager was assigned through `user-management-console` is listed | `managerId`/`managerName` match that Manager |
| org-structure-management.UT22 | AC21 | Admin deactivates an already inactive department | 409; `already_inactive` |
| org-structure-management.UT23 | AC22 | Admin deactivates a Job Role used by an ACTIVE posting | 409; `job_role_in_use`; still active |
| org-structure-management.UT24 | AC22 | Admin deactivates a Job Role used only by a CLOSED posting and by users | 200; `active` false; users and posting still reference it |
| org-structure-management.UT25 | AC23 | Admin reactivates an inactive Job Role | 200; `active` true |
| org-structure-management.UT26 | AC8 | HR attempts to deactivate a Job Role | 403 |

## Explicitly Out of Scope

- **Codebase-defined application constants management.** Departments/BUs and Job Roles are explicitly the exception to that approach (BRD-004 Decided; see `application-constants-management`).
- **Detailed view (API05, API10)** for either entity. The SOW marks this "Optional" without deciding it, so it isn't committed to in this draft (not decided either way, not a firm exclusion).
- ~~The effect of deleting a Department/BU or Job Role that an in-flight or historical transfer request already references.~~ *(Resolved 2026-12-02. Both are deactivate-only and stay referenced; see `AC15`, `AC16` and `AC22`.)*
- **Assigning or replacing a department's Manager**, including moving its Employees, pending requests and posting hiring managers to the new Manager. This is owned by `user-management-console` (BRD-004 amendment). This spec only shows the result (`AC19`). *(New 2026-12-02)*
- **Reassignment tooling** (bulk or individual moves on deactivation) is not adopted by BRD-004. Admin and HR move people first through `user-management-console`. *(New 2026-12-02)*
- **Department cost center.** Not adopted by BRD-004. *(New 2026-12-02)*
- **HR managing Job Roles.** Admin only, per BRD-004. HR may only read the list. *(New 2026-12-02)*
- **Reporting/analytics** on organizational structure. Out of scope project-wide (BRD Coverage Note).
- **Bulk import/export** of Departments or Job Roles. Not mentioned anywhere in the SOW.
- **Whitespace trimming and case rules for `name`/`title`.** Still a project-wide open question, flagged across several `test_cases/` files. Not decided here. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)

- **Server-side authorization.** Role-based authorization is enforced server-side for every endpoint in this spec, via `rbac-api-security`'s contract, not re-implemented here: Admin and HR for departments and both lists, Admin only for Job Role changes (Security Posture). *(Amended 2026-12-02: HR added.)*
- **Untrusted input.** MongoDB is the sole approved datastore. No client-supplied object may be passed unvalidated into a Mongoose query filter (Security Posture / Architectural Constraints).
- **Database-backed entities.** Departments/BUs and Job Roles are DB-backed entities, per constitution.md's Architectural Constraints. A plan may not move either into the codebase-defined constants approach.
- **Test-first.** Test-first applies to every state-changing operation here, including deactivate and reactivate. The new schema rules (`code` format and uniqueness regardless of case, `active` flag) each need a test proving they are enforced (Testing Discipline). *(New 2026-12-02)*
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines).
- **Contract stability.** API03 and API08 change path and method, and the other endpoints change payload and response shape. Under the Versioning Rules this needs a spec revision and a new Gate 1 pass, which this v1.1 is. *(New 2026-12-02)*
