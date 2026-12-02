# Spec: User Management Console

## Spec ID
user-management-console

## Status
In Development

*(v1.1: `T08` Merged 2026-12-03 (Test Reviewer). `T09`–`T18` Not Started.)*

*(v1.1 tasks `T08`–`T18` appended 2026-12-03 in Append mode — `tasks/user-management-console.tasks.md`.)*

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/user-management-console.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/user-management-console.plan.md`, Sequencing steps 8–16; ADR-0003 (Proposed) drafted alongside. Awaiting plan review and ADR-0003 acceptance.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-user-management-console.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendments of BRD-003 and BRD-004. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T07` stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 makes wrong, which new tasks must change along with its tests (not silently delete them):*
- *the `T01` test "a soft-deleted Admin doesn't block a new one" (contradicts amended `AC15`)*
- *`dateOfJoining`/`managerId` as entered fields (replaced by `hireDate`/`roleStartDate` and a system-set manager)*
- *soft delete via `deletedAt` (replaced by deactivation)*
- *HR's Employee-only scope and the `role=Manager` carve-out from `T07` (superseded by `AC17`)*

*Dev data is reset, with no migration (change request §E). Earlier history: reopened `In QA` → `In Development` → `In QA` on 2026-09-20 via `T07`, implementing `AC13`'s amendment.)*

## Linked BRD
.ai-context/BRD.md#BRD-003 (also implements the Manager assignment and replacement rules of BRD-004's 2026-12-02 amendment — see Context)

## Intent
Admin and HR need one console to create, view, edit, deactivate and reactivate the user accounts that every workflow and administrative action depends on.

**Profiles.**
- Every user has a profile with identity, contact, job title (Job Role) and work-location details.
- Employees also belong to a department, have a hire date, and have a role start date that drives transfer eligibility.
- An Employee's current manager is never entered by hand. It is always their department's Manager.
- A Manager belongs to exactly one department, as its only Manager.

**Who manages which accounts.**
- HR manages Employee, Manager, Payroll, IT and Facilities accounts.
- Only Admin manages HR accounts and the single Admin account.
- The Admin account is created once through an unauthenticated setup endpoint. It can never be deactivated, have its role changed, or be joined by a second Admin.

**Changes that would leave the organisation inconsistent are refused.** For example:
- moving an Employee who has an active transfer request;
- a Manager leaving a department that still has people in it.

Instead, a single replacement operation hands a department to a new Manager, together with its Employees, postings and waiting requests.

*(Amended 2026-12-02. v1.0: username/password/role plus `dateOfJoining` and a hand-entered `managerId`, soft delete via `deletedAt`, HR limited to Employees, a re-openable Admin bootstrap.)*

## Context
- **Builds on:** `.ai-context/architecture.md` (User Management Service module).
- **Related (blocking):** `.ai-context/specs/rbac-api-security.spec.md` — every endpoint here except `API06` is gated by that spec's authorization contract.
  - **Read contract change (Amended 2026-12-02).** Login moves from `username` to `email`, and inactive users are refused on every request (BRD-007 amendment). That spec now reads `email`, `passwordHash`, `role` and active status from the records this spec owns.
  - **Permissions.** HR's wider rights (`AC17`) must also be added to its permission matrix (`AC9`).
  - Its amendment must be Approved before this spec's Gate 1 checklist item "Related specs Approved" can pass. That dependency on users is a read contract only, so it does not block that spec in return.
- **Related (blocking, New 2026-12-02):** `.ai-context/specs/org-structure-management.spec.md` (v1.1, In Peer Review) — supplies departments (with active status and a read-only Manager) and Job Roles (with active status). This spec writes a department's Manager, through `AC19`, `AC22` and `API08`. The dependency runs one way, from this spec to that one.
- **Related (blocking, New 2026-12-02):** `.ai-context/specs/application-constants-management.spec.md` — the `locationSetup` values and the office-location list (BRD-005 amendment; values still labelled placeholders). Its amendment is not yet written.
- **Non-blocking read-only notes (New 2026-12-02 — those specs depend on this one, not the reverse):**
  - `.ai-context/specs/internal-transfer-workflow.spec.md` — this spec reads its requests for the active-request guards (`AC21`, `AC28`) and the "waiting requests" check (`AC22`). `AC25` (cancellation on deactivation) and `AC27` (handover of waiting requests) trigger behaviour that spec's amendment defines.
  - `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) — `AC22` reads its ACTIVE postings, and `API08` triggers its `AC16` hiring-manager update.
  - `.ai-context/specs/transfer-audit-trail.spec.md` — `API08` records one audit entry per moved request, through that spec's append path.
- **Security note:** `API06` (Admin self-registration) is deliberately unauthenticated. It is the one exception to `rbac-api-security.API01`'s "every protected endpoint" rule, because it exists to bootstrap the first and only Admin account before any authenticated user exists. It is self-limiting: once any Admin has ever existed it returns 409 (`AC15`), so it is not a general unauthenticated surface.
- **API contract (if consuming an external one):** None.

## API Contract

**User object** (New 2026-12-02 — returned by API01, API02, API03, API05, API06, API07 and API08):

```json
{
  "id": "string",
  "username": "string",
  "email": "string (lowercase)",
  "employeeCode": "string",
  "name": "string",
  "phone": "string",
  "role": "Admin | HR | Employee | Manager | Payroll | IT | Facilities",
  "jobRoleId": "string | null",
  "jobRoleTitle": "string | null",
  "departmentId": "string | null",
  "departmentName": "string | null",
  "managerId": "string | null",
  "managerName": "string | null",
  "hireDate": "string (ISO date) | null",
  "roleStartDate": "string (ISO date) | null",
  "locationSetup": "Onsite | Hybrid | Remote",
  "officeLocation": "string",
  "roleOverview": "string | null",
  "keyResponsibilities": ["string"],
  "active": "boolean"
}
```

Field notes:
- **`departmentId`:** the Employee's department, or the department a Manager manages. `null` for other roles.
- **`managerId`:** set only for Employees, always equal to their department's Manager.
- **Never returned:** `password` and `passwordHash`, by any endpoint (`AC31`).

**Field rules** (New 2026-12-02, from BRD-003's amendment; used by every endpoint below):
- **`username`:** non-empty string, unique.
- **`password`:** non-empty string. BRD-003 states no password policy.
- **`email`:** standard address format, unique regardless of case, stored in lowercase.
- **`employeeCode`:** 1–20 letters, digits or hyphens, unique regardless of case.
- **`name`:** 1–100 characters.
- **`phone`:** 7–15 digits, with an optional leading `+`.
- **`jobRoleId`:** an existing, active Job Role.
- **`departmentId`:** an existing, active department.
- **`hireDate`, `roleStartDate`:** ISO dates.
- **`locationSetup`:** one of Onsite, Hybrid or Remote.
- **`officeLocation`:** a value from the office-location constant list.
- **`roleOverview`:** optional, up to 2,000 characters.
- **`keyResponsibilities`:** optional, up to 20 items, each 1–500 characters.

**Required by role** (New 2026-12-02):
- **Every role:** `username`, `password`, `email`, `employeeCode`, `name`, `phone`, `locationSetup`, `officeLocation`.
- **`jobRoleId`:** every role, except the first Admin created through API06.
- **Employee:** also `departmentId`, `hireDate` and `roleStartDate`.
- **Manager:** also `departmentId` (the department they will manage) and `hireDate`.
- **HR, Payroll, IT and Facilities:** `departmentId` and `roleStartDate` are not accepted. `hireDate` is optional.

**Fields no caller may set**, on any endpoint: `managerId`, `active`, `passwordHash`.

### user-management-console.API01 — POST /users (register a user)
**Request payload:**
```json
{
  "username": "string", "password": "string", "email": "string", "employeeCode": "string",
  "name": "string", "phone": "string",
  "role": "Employee | HR | Manager | Payroll | IT | Facilities",
  "jobRoleId": "string", "departmentId": "string (Employee, Manager)",
  "hireDate": "string (Employee, Manager; optional otherwise)", "roleStartDate": "string (Employee)",
  "locationSetup": "string", "officeLocation": "string",
  "roleOverview": "string (optional)", "keyResponsibilities": ["string (optional)"]
}
```
**Success response (201):** the user object, with `active: true`. For an Employee, `managerId` is set to the department's Manager. For a Manager, the department now has this user as its Manager.

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 400 | Any field breaks the field rules; a field required for the role is missing; a field not accepted for the role is supplied; `role` is not one of the six values (`Admin` included, since no endpoint creates an Admin except API06); or `managerId`/`active`/`passwordHash` is supplied | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller is not Admin or HR; or caller is HR and `role` is `HR` | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `jobRoleId` / `departmentId` matches no record | `{ "error": "job_role_not_found" }` / `{ "error": "department_not_found" }` |
| 409 | `username` / `email` / `employeeCode` already used by any user, active or inactive | `{ "error": "username_exists" }` / `{ "error": "email_exists" }` / `{ "error": "employee_code_exists" }` |
| 409 | Job Role inactive; department inactive | `{ "error": "job_role_inactive" }` / `{ "error": "department_inactive" }` |
| 409 | `role: "Employee"` and the department has no Manager | `{ "error": "department_has_no_manager" }` |
| 409 | `role: "Manager"` and the department already has a Manager | `{ "error": "department_already_has_manager" }` |

*(Amended 2026-12-02. v1.0 payload: `username`, `password`, `role`, `dateOfJoining`, `managerId`. Errors: 400/403/404 `manager_not_found`/409 `username_exists`.)*

### user-management-console.API02 — PATCH /users/{id} (edit a user)
**Request payload:** any non-empty subset of API01's fields except `password`, following the same field rules. `role` and `departmentId` changes follow `AC21`–`AC24`. The role's required fields must be present after the change, either already on the record or supplied in the same request.

**Success response (200):** the updated user object.

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 400 | Empty payload; any field breaks the field rules; `password`, `managerId`, `active` or `passwordHash` supplied; `role: "Admin"` supplied; or the new role's required fields would be missing | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller is not Admin or HR; caller is HR and the target user's current or new role is HR or Admin (HR's own record included) | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `id` matches no user; `jobRoleId`/`departmentId` matches no record | `{ "error": "not_found" }` / `job_role_not_found` / `department_not_found` |
| 409 | The target user is inactive | `{ "error": "user_inactive" }` |
| 409 | The target is the Admin and the request changes `role` | `{ "error": "admin_protected" }` |
| 409 | The target is an Employee with an active transfer request and the request changes `role` or `departmentId` | `{ "error": "active_transfer_request" }` |
| 409 | The target is a Manager and the request changes `role` or `departmentId` while their department is not empty (`AC22`) | `{ "error": "manager_department_not_empty" }` |
| 409 | Uniqueness (`username_exists`/`email_exists`/`employee_code_exists`); `job_role_inactive`; `department_inactive`; `department_has_no_manager` (Employee); `department_already_has_manager` (Manager) | as API01 |

*(Amended 2026-12-02. v1.0: `{ role }` and/or username, Admin only, 403/404 only.)*

### user-management-console.API03 — POST /users/{id}/deactivate (deactivate a user)
**Storage semantic:** sets `active` to false. No record is ever physically removed, consistent with `transfer-audit-trail`'s immutability principle.

**Request payload:** none.

**Success response (200):** the user object, with `active: false`.

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 403 | Caller is not Admin or HR; caller is HR and the target is HR or Admin | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `id` matches no user | `{ "error": "not_found" }` |
| 409 | The target is the Admin | `{ "error": "admin_protected" }` |
| 409 | The target is a Manager whose department is not empty (`AC22`). Use API08. | `{ "error": "manager_department_not_empty" }` |
| 409 | Already inactive | `{ "error": "already_inactive" }` |

*(Amended 2026-12-02. Replaces v1.0's `DELETE /users/{id}`, which soft-deleted via `deletedAt` and let Admin delete anyone, possibly themselves. The path, method and semantics changed, so this needs a new Gate 1 pass under the Versioning Rules.)*

### user-management-console.API04 — GET /users (list view)
**Query parameter:** optional `role`, one of the seven role values.

**Success response (200):** `[{ "id", "username", "name", "email", "employeeCode", "role", "departmentId", "departmentName", "active" }]` — every user, active and inactive, filtered by `role` when supplied.
- **Admin** sees every user.
- **HR** sees users whose role is Employee, Manager, Payroll, IT or Facilities.
- Screens that offer a user for selection show only `active: true` records.

**Exceptions:** 403 if the caller is not Admin or HR. 400 (`{ "error": "validation_error", "fields": ["role"] }`) if `role` is not a role value, or if HR supplies `role` = `HR` or `Admin`.

*(Amended 2026-12-02. v1.0: excluded deleted users, returned `id`/`username`/`role` only, and gave HR Employee records only, plus Manager records via the `role=Manager` carve-out of the 2026-09-20 `AC13` amendment, which is now superseded.)*

### user-management-console.API05 — GET /users/{id} (detailed profile view)
**Success response (200):** the user object.

**Exceptions:** 403 if the caller is not Admin or HR, or is HR and the target is HR or Admin. 404 if `id` matches no user.

*(Amended 2026-12-02. v1.0 returned `id`/`username`/`role`/`dateOfJoining`/`managerId`, gave HR Employee records only, and returned 404 for deleted users.)*

### user-management-console.API06 — POST /admin/self-register (bootstrap the single Admin account)
**Request payload:** `{ "username", "password", "email", "employeeCode", "name", "phone", "locationSetup", "officeLocation", "roleOverview (optional)", "keyResponsibilities (optional)" }`. `jobRoleId`, `departmentId`, `hireDate` and `roleStartDate` are not accepted.

**Success response (201):** the user object, with `role: "Admin"`, `jobRoleId: null` and `active: true`.

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 400 | Any field breaks the field rules, a required field is missing, or a field that isn't accepted is supplied | `{ "error": "validation_error", "fields": ["string"] }` |
| 409 | An Admin account has ever been created, active or inactive | `{ "error": "admin_already_exists" }` |

This endpoint is deliberately unauthenticated (see Context) and succeeds exactly once, ever.

*(Amended 2026-12-02. v1.0 payload: `username`/`password` only, and the 409 applied only while an Admin "currently" existed.)*

### user-management-console.API07 — POST /users/{id}/reactivate (reactivate a user) — New 2026-12-02
**Request payload:** `{ "departmentId": "string (optional)" }`.
- **Manager:** required. It must be an active department with no Manager, which the user then manages.
- **Employee:** required only if their recorded department is inactive or has no Manager. It must then be an active department that has a Manager.
- **Other roles:** not accepted.

**Success response (200):** the user object, with `active: true`. For an Employee, `managerId` is re-derived from their department.

**Exceptions:** 400 (`departmentId` missing where required, or supplied where not accepted), 403 (as API03), 404 (`not_found` / `department_not_found`), 409 (`already_active`, `department_inactive`, `department_has_no_manager`, `department_already_has_manager`).

### user-management-console.API08 — POST /departments/{id}/manager-replacement (replace a department's Manager) — New 2026-12-02
This spec owns the operation, even though its path sits under `/departments` (see Context and change request Decision Log item 20).

**Request payload:**
```json
{
  "incoming": { "type": "promote", "userId": "string", "hireDate": "string (if not already on record)" }
            | { "type": "new", "user": { "username", "password", "email", "employeeCode", "name", "phone", "jobRoleId", "hireDate", "locationSetup", "officeLocation", "roleOverview (optional)", "keyResponsibilities (optional)" } }
            | { "type": "transfer", "managerId": "string" },
  "outgoing": { "action": "move", "departmentId": "string" }
            | { "action": "change_role", "role": "Employee | HR | Payroll | IT | Facilities", "departmentId": "string (Employee)", "roleStartDate": "string (Employee)" }
            | { "action": "deactivate" }
}
```
**Success response (200):** `{ "department": <department object as in org-structure-management>, "incomingManager": <user object>, "outgoingManager": <user object> }`

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 400 | `incoming.type` / `outgoing.action` missing or unknown; a field required for the chosen option is missing or breaks the field rules | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller is not Admin or HR; or caller is HR and the operation would promote an HR user or change the outgoing Manager's role to HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | Department, `userId`, `managerId`, `jobRoleId` or outgoing `departmentId` matches no record | `{ "error": "<department_not_found \| user_not_found \| job_role_not_found>" }` |
| 409 | The department is inactive / has no Manager (use API01/API02 to assign one) | `{ "error": "department_inactive" }` / `{ "error": "department_has_no_manager" }` |
| 409 | `promote`: the user is inactive, is already a Manager or the Admin, or is an Employee with an active transfer request | `{ "error": "user_inactive" }` / `{ "error": "invalid_incoming_user" }` / `{ "error": "active_transfer_request" }` |
| 409 | `transfer`: the user isn't an active Manager of another department, or that department is not empty (`AC22`) | `{ "error": "invalid_incoming_user" }` / `{ "error": "manager_department_not_empty" }` |
| 409 | `new`: uniqueness or inactive Job Role | as API01 |
| 409 | `move`: the target department is this department, is inactive, or already has a Manager | `{ "error": "invalid_outgoing_department" }` / `department_inactive` / `department_already_has_manager` |
| 409 | `change_role` to Employee: the given department is inactive, or has no Manager once this operation completes | `department_inactive` / `department_has_no_manager` |

## Acceptance Criteria
1. user-management-console.AC1 — Given an Admin or HR user, when they submit a valid registration for a new Employee (every required field, and a `departmentId` for an active department that has a Manager), then the system creates the user with `active` true and `managerId` equal to that department's Manager, and responds 201.
   *(Amended 2026-12-02. v1.0: `username`, `password`, `role`, `dateOfJoining` and a hand-entered `managerId`.)*
2. user-management-console.AC2 — Given a user with any role other than Admin or HR, when they attempt to register any new user, then the system rejects the request with 403.
   *(Amended 2026-12-02: "a new Employee user" widened to any new user.)*
3. user-management-console.AC3 — Given an Admin, when they submit a valid registration for a new HR, Manager, Payroll, IT or Facilities user, or given HR, when they do so for a Manager, Payroll, IT or Facilities user, then the system creates the user and responds 201.
   *(Amended 2026-12-02. v1.0: Admin only, per `rbac-api-security.AC9`.)*
4. ~~user-management-console.AC4 — Given a user with role Employee, Manager, Payroll, IT, or Facilities, when they attempt to register a new HR, Manager, Payroll, IT, or Facilities user, then the system rejects the request with 403. *(HR's authority to register these five roles is explicitly not covered by this AC.)*~~
   *(Superseded 2026-12-02 by `AC2` (amended) and `AC17`. BRD-003's open item on HR authority is resolved.)*
5. user-management-console.AC5 — Given a registration or edit whose `username`, `email` (regardless of case) or `employeeCode` (regardless of case) is already used by any user, active or inactive, then the system responds 409 (`username_exists` / `email_exists` / `employee_code_exists`) and creates or changes nothing.
   *(Amended 2026-12-02: email and employee code added, plus edits.)*
6. user-management-console.AC6 — Given a registration or edit that breaks any field rule, omits a field required for the role, supplies a field not accepted for the role, uses a `role` outside the six registrable values, or supplies `managerId`, `active` or `passwordHash`, then the system responds 400 naming every invalid field.
   *(Amended 2026-12-02. v1.0: missing `username`/`password`/`dateOfJoining`, an invalid `role`, or a missing `managerId` for Employees.)*
7. user-management-console.AC7 — Given an Admin, when they edit any non-Admin user, or their own profile fields other than `role`, then the system updates the record and responds 200, subject to `AC20`–`AC24`.
   *(Amended 2026-12-02. v1.0: "edit an existing user's account fields".)*
8. user-management-console.AC8 — Given an Admin, or HR within `AC17`, when they deactivate a user (API03), then the user's `active` becomes false, nothing is removed, and the system responds 200. The user can then no longer authenticate (`rbac-api-security` amendment), and screens no longer offer them for selection.
   *(Amended 2026-12-02. v1.0: Admin "deletes", setting `deletedAt` and hiding the user from the list.)*
9. user-management-console.AC9 — Given an Admin, when they request the list view, then the system returns every user, active and inactive, with `id`, `username`, `name`, `email`, `employeeCode`, `role`, `departmentId`, `departmentName` and `active`.
   *(Amended 2026-12-02. v1.0: non-deleted users, `id`/`username`/`role` only.)*
10. user-management-console.AC10 — Given an Admin, when they request a user's detailed profile view, then the system returns the full user object, never including `password` or `passwordHash`.
    *(Amended 2026-12-02. v1.0: `id`/`username`/`role`/`dateOfJoining`/`managerId`.)*
11. ~~user-management-console.AC11 — Given a registration request for `role: "Employee"` whose `managerId` does not reference an existing user with role Manager, then the system responds 404.~~
    *(Superseded 2026-12-02 by `AC16` and `AC19`. `managerId` is never supplied; it comes from the department.)*
12. ~~user-management-console.AC12 — Given HR, when they view, edit, or delete an existing Employee-role record, then the system permits the action, identically to Admin's authority over that record.~~
    *(Superseded 2026-12-02 by `AC17`.)*
13. ~~user-management-console.AC13 — Given HR, when they attempt to view, edit, or delete a non-Employee user record (HR/Manager/Payroll/IT/Facilities), then the system rejects the request with 403 — **except** when HR requests the list view (`API04`) with an explicit `role=Manager` filter, which returns Manager records in the endpoint's existing minimal shape, solely to populate a Manager-selector control.~~
    *(Amended 2026-09-20 — the `role=Manager` carve-out for `stakeholder-panel-ui.T11`'s Manager selector. Gate 1 re-confirmed 2026-09-20 — see `gate-reviews/gate1-review-user-management-console.md`.)*
    *(Superseded 2026-12-02 by `AC17`. HR now manages Managers directly, and the final-mapping Manager selector the carve-out served is removed by the BRD-001 amendment.)*
14. user-management-console.AC14 — Given no Admin account has ever been created, when an unauthenticated request registers the first Admin via `POST /admin/self-register` with every field required for every role (job title excepted), then the system creates that Admin with `jobRoleId` null and responds 201.
    *(Amended 2026-12-02. v1.0 payload: `username`/`password` only.)*
15. user-management-console.AC15 — Given an Admin account has ever been created, active or inactive, when `POST /admin/self-register` is called, then the system rejects it with 409 `admin_already_exists` and creates nothing.
    *(Amended 2026-12-02. v1.0: "an Admin account already exists". The v1.0 behaviour that let a soft-deleted Admin re-open self-registration is withdrawn.)*
16. user-management-console.AC16 — Given any user, then `managerId` can never be supplied by a caller (400). For an Employee it always equals the current Manager of their department, and it changes automatically when the Employee's department changes (`AC24`) or when the department's Manager is replaced (`AC27`). For every other role it is null. *(New 2026-12-02)*
17. user-management-console.AC17 — Given HR, when they create, view, edit, change the role of, deactivate or reactivate a user whose current role, and new role where one is given, is Employee, Manager, Payroll, IT or Facilities, then the system permits it on the same terms as Admin. When the target user, or the requested new role, is HR or Admin, including HR's own record, the system responds 403. *(New 2026-12-02)*
18. user-management-console.AC18 — Given a registration, then the required fields follow the role:
    - **every role:** `username`, `password`, `email`, `employeeCode`, `name`, `phone`, `locationSetup`, `officeLocation`, and `jobRoleId` (except for the first Admin via API06);
    - **Employee:** also `departmentId`, `hireDate`, `roleStartDate`;
    - **Manager:** also `departmentId` and `hireDate`;
    - **HR, Payroll, IT, Facilities:** `departmentId` and `roleStartDate` are refused with 400;
    - `roleOverview` and `keyResponsibilities` are optional for every role.

    *(New 2026-12-02)*
19. user-management-console.AC19 — Given a registration, edit or reactivation that places a user in a department:
    - an Employee is accepted only into an active department that has a Manager (otherwise 409 `department_has_no_manager` / `department_inactive`);
    - a Manager is accepted only into an active department that has no Manager (otherwise 409 `department_already_has_manager` / `department_inactive`), and becomes that department's only Manager.

    *(New 2026-12-02)*
20. user-management-console.AC20 — Given the Admin account, when anyone requests a change to its `role` (API02, API08) or its deactivation (API03), then the system responds 409 `admin_protected` and changes nothing. Given any create or edit with `role: "Admin"`, then the system responds 400. *(New 2026-12-02)*
21. user-management-console.AC21 — Given an Employee with an active transfer request (any `Pending: …` status or On Hold), when an edit changes their `role` or `departmentId`, then the system responds 409 `active_transfer_request` and changes nothing. *(New 2026-12-02)*
22. user-management-console.AC22 — Given a Manager, when an edit changes their `role` or `departmentId` (API02), or they are deactivated (API03), then the system refuses with 409 `manager_department_not_empty` unless their department is empty. Empty means it has no active Employees, no ACTIVE job postings, and no active transfer request waiting on this Manager, either as current Manager or as hiring manager.

    When the change is allowed, the department is left without a Manager. A move (a `departmentId` change) is accepted only into an active department with no Manager. *(New 2026-12-02)*
23. user-management-console.AC23 — Given a role change, then the user must have every field the new role requires after the change, otherwise 400. When the new role is neither Employee nor Manager, `departmentId` and `managerId` become null. *(New 2026-12-02)*
24. user-management-console.AC24 — Given an Employee without an active transfer request, when an edit changes their `departmentId` to an active department that has a Manager, then their `managerId` becomes that department's Manager. *(New 2026-12-02)*
25. user-management-console.AC25 — Given an Employee, when they are deactivated (API03), then in the same operation:
    - their active transfer request, and any `Completed` request not yet synced, are cancelled as defined by `internal-transfer-workflow`'s amendment (`Cancelled – Employee Inactive`);
    - their access ends on their next request, as defined by `rbac-api-security`'s amendment.

    *(New 2026-12-02)*
26. user-management-console.AC26 — Given an inactive user, when an Admin, or HR within `AC17`, reactivates them (API07), then `active` becomes true, the user must satisfy `AC19` (supplying `departmentId` where API07 requires it), an Employee's `managerId` is re-derived, and no previously cancelled transfer request is restored. Reactivating an active user returns 409 `already_active`. *(New 2026-12-02)*
27. user-management-console.AC27 — Given an active department with a Manager, when an Admin or HR user submits a valid manager replacement (API08), then in one operation:
    - the incoming user becomes the department's only Manager;
    - the outgoing Manager is moved, re-roled or deactivated as requested;
    - every active Employee of the department gets the incoming Manager as `managerId`;
    - every posting of the department gets the incoming Manager as hiring manager (`internal-job-postings.AC16`);
    - every active transfer request waiting on the outgoing Manager for this department moves to the incoming Manager, with one audit entry per request (`internal-transfer-workflow` and `transfer-audit-trail` amendments);
    - the system responds 200.

    *(New 2026-12-02)*
28. user-management-console.AC28 — Given a manager replacement, then the incoming Manager must be one of:
    - (a) an existing active user who is not a Manager or the Admin, and, if an Employee, has no active transfer request;
    - (b) a new account with every field a Manager requires (except `departmentId`, which is this department);
    - (c) the active Manager of another department, allowed only if that department is empty under `AC22`, in which case it is left without a Manager.

    Otherwise the system responds 409 as listed in API08. *(New 2026-12-02)*
29. user-management-console.AC29 — Given a manager replacement, then the outgoing Manager must be either moved to another active department with no Manager, given a role other than Manager or Admin (with every field that role requires, an Employee's department being active and having a Manager once the operation completes), or deactivated. Otherwise the system responds 409 or 400 as listed in API08. *(New 2026-12-02)*
30. user-management-console.AC30 — Given a manager replacement that fails any check, then the system changes nothing: no user, department, posting, transfer request or audit entry. A replacement requested by HR that would promote an HR user, or re-role the outgoing Manager to HR, returns 403. *(New 2026-12-02)*
31. user-management-console.AC31 — Given any endpoint in this spec, then its response never contains `password` or `passwordHash`. *(New 2026-12-02)*
32. user-management-console.AC32 — Given an inactive user, when an edit (API02) is submitted for them, then the system responds 409 `user_inactive` and changes nothing. Reactivation (API07) is the only way to change an inactive user. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| user-management-console.UT01 | AC1 | Admin registers a new Employee with all required fields into a department with a Manager *(amended 2026-12-02)* | 201; `managerId` = department's Manager |
| user-management-console.UT02 | AC1 | HR registers a new Employee with all required fields *(amended 2026-12-02)* | 201; user created |
| user-management-console.UT03 | AC2 | Manager attempts to register a new Employee | 403 |
| user-management-console.UT04 | AC3 | HR registers a new Payroll user *(amended 2026-12-02: HR)* | 201; user created |
| ~~user-management-console.UT05~~ | ~~AC4~~ | ~~Employee attempts to register a new IT user~~ *(moved 2026-12-02 to UT19)* | — |
| user-management-console.UT06 | AC5 | Registration with a `username` that already exists | 409; `username_exists`; no duplicate |
| user-management-console.UT07 | AC6 | Registration missing `password` | 400; `fields: ["password"]` |
| user-management-console.UT08 | AC6 | Registration with `role: "Manager-ish"` (invalid value) | 400; `fields: ["role"]` |
| user-management-console.UT09 | AC7 | Admin edits a Payroll user's role to HR *(amended 2026-12-02: v1.0 used a Manager, which `AC22` now governs)* | 200; record updated |
| user-management-console.UT10 | AC8 | Admin deactivates a Payroll user; that user then attempts login *(amended 2026-12-02)* | Deactivate: 200, `active` false. Login: 401 |
| user-management-console.UT11 | AC9 | Admin requests the user list with one active and one inactive user *(amended 2026-12-02)* | 200; both returned with `active` flags |
| user-management-console.UT12 | AC10 | Admin requests a user's detail view | 200; full user object; no `passwordHash` |
| ~~user-management-console.UT13~~ | ~~AC11~~ | ~~Employee registration with a non-existent `managerId`~~ *(superseded 2026-12-02 by UT20)* | — |
| ~~user-management-console.UT14~~ | ~~AC12~~ | ~~HR edits an Employee's `managerId`~~ *(superseded 2026-12-02 by UT22)* | — |
| ~~user-management-console.UT15~~ | ~~AC12~~ | ~~HR deletes an Employee record~~ *(superseded 2026-12-02 by UT23)* | — |
| ~~user-management-console.UT16~~ | ~~AC13~~ | ~~HR attempts to view a Manager-role record~~ *(superseded 2026-12-02 by UT24)* | — |
| ~~user-management-console.UT16a~~ | ~~AC13~~ | ~~HR requests the list view with `?role=Manager`~~ *(superseded 2026-12-02)* | — |
| user-management-console.UT16b | AC17 | HR requests the list view with `?role=HR` *(re-mapped 2026-12-02 from AC13)* | 400; `fields: ["role"]` |
| user-management-console.UT17 | AC14 | First self-registration with all required fields, no Admin ever created *(amended 2026-12-02)* | 201; Admin created; `jobRoleId` null |
| user-management-console.UT18 | AC15 | Self-registration after an Admin was created *(amended 2026-12-02: also after that Admin became inactive, the case v1.0 allowed)* | 409; `admin_already_exists` |
| user-management-console.UT19 | AC2 | Employee attempts to register a new IT user | 403 |
| user-management-console.UT20 | AC16 | Employee registration that includes `managerId` | 400; `fields: ["managerId"]` |
| user-management-console.UT21 | AC5 | Registration with `email` "A@X.com" when "a@x.com" exists | 409; `email_exists` |
| user-management-console.UT22 | AC24 | HR moves an Employee without an active request to another department | 200; `managerId` = new department's Manager |
| user-management-console.UT23 | AC17 | HR deactivates an Employee | 200; `active` false |
| user-management-console.UT24 | AC17 | HR views a Manager's detail; HR views an HR user's detail; HR edits own record | 200; 403; 403 |
| user-management-console.UT25 | AC18 | Registration of an IT user that includes `departmentId` | 400; `fields: ["departmentId"]` |
| user-management-console.UT26 | AC19 | Employee registration into a department with no Manager | 409; `department_has_no_manager` |
| user-management-console.UT27 | AC19 | Manager registration into a department that already has a Manager | 409; `department_already_has_manager` |
| user-management-console.UT28 | AC20 | Admin attempts to change their own role; attempts to deactivate themselves | 409; `admin_protected` (both) |
| user-management-console.UT29 | AC20 | Edit setting a Payroll user's `role` to "Admin" | 400; `fields: ["role"]` |
| user-management-console.UT30 | AC21 | HR changes the department of an Employee who has a request in `Pending: HR` | 409; `active_transfer_request` |
| user-management-console.UT31 | AC22 | HR deactivates a Manager whose department has one active Employee | 409; `manager_department_not_empty` |
| user-management-console.UT32 | AC22 | Admin changes the role of a Manager whose department is empty, to Employee in another department | 200; old department has no Manager |
| user-management-console.UT33 | AC23 | Manager re-roled to Employee without `roleStartDate` | 400; `fields: ["roleStartDate"]` |
| user-management-console.UT34 | AC25 | Admin deactivates an Employee with a request in `Pending: Manager` | 200; request becomes `Cancelled – Employee Inactive` (per `internal-transfer-workflow` amendment) |
| user-management-console.UT35 | AC26 | HR reactivates an Employee whose department is now inactive, supplying an active department with a Manager | 200; `active` true; `managerId` re-derived |
| user-management-console.UT36 | AC27 | Replacement: promote an Employee; outgoing moved to an empty department; the department has 2 active Employees, 1 locked posting, 1 request in `Pending: Manager` | 200; both Employees' `managerId` = incoming; posting hiring manager = incoming; request moved, with 1 audit entry |
| user-management-console.UT37 | AC28 | Replacement: `transfer` of another department's Manager whose department still has an active Employee | 409; `manager_department_not_empty`; nothing changed |
| user-management-console.UT38 | AC28 | Replacement: `new` incoming account | 200; new user is the department's Manager |
| user-management-console.UT39 | AC29 | Replacement: outgoing `move` to a department that already has a Manager | 409; `department_already_has_manager`; nothing changed |
| user-management-console.UT40 | AC30 | HR replacement that promotes an HR user | 403; nothing changed |
| user-management-console.UT41 | AC31 | Responses of API01, API04, API05 and API08 inspected | No `password`/`passwordHash` in any |
| user-management-console.UT42 | AC32 | Admin edits an inactive user's phone | 409; `user_inactive` |

## Explicitly Out of Scope
- External identity/LDAP integration for user provisioning (BRD-003 Decided; SOW §9 Assumptions).
- ~~Whether a user profile includes an organizational Department/BU or Job Role/Position assignment.~~ *(Resolved 2026-12-02. Both are in scope: `departmentId` and `jobRoleId`.)*
- ~~Whether HR is authorized to register HR, Manager, Payroll, IT, or Facilities users.~~ *(Resolved 2026-12-02. See `AC17`.)*
- ~~Whether an Admin is permitted to delete their own account via `API03`.~~ *(Resolved 2026-12-02. The Admin can never be deactivated; see `AC20`.)*
- Bulk user import/export. Not mentioned anywhere in the SOW, and not adopted in the 2026-12-02 amendment.
- Password hashing implementation. A plan-stage detail, already decided in `user-management-console.plan.md` (bcrypt, 12 rounds).
- **Password change, reset, temporary passwords and password policy** (complexity, lockout). BRD-003 still states no password policy, and the sister project's password rules were not adopted. A user's password is set only at registration. *(New 2026-12-02)*
- **Login by email, and refusing inactive users on every request.** Owned by `rbac-api-security`'s amendment; this spec only stores the fields. *(New 2026-12-02)*
- **The effects on transfer requests** of deactivation (`AC25`) and of manager replacement (`AC27`). Their exact status changes and audit entries are defined by `internal-transfer-workflow` and `transfer-audit-trail`. This spec only triggers them in the same operation. *(New 2026-12-02)*
- **Reassignment tooling** (bulk moves when a Manager or department is deactivated). Not adopted by BRD-004. People are moved with API02 and API08. *(New 2026-12-02)*
- **Whitespace trimming and case rules** for `username` and `name`. Still a project-wide open question, flagged across several `test_cases/` files. Not decided here. *(New 2026-12-02)*
- **The real office-location values.** Placeholders until the Product Owner supplies them (BRD-005 amendment). *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Server-side authorization.** Role-based authorization is enforced server-side for every endpoint in this spec except `API06`, via `rbac-api-security`'s contract, not re-implemented here (Security Posture). `API06` is the one deliberate, self-limiting exception (see Context).
- **Never removed.** Users are deactivated, never physically removed, consistent with `transfer-audit-trail`'s immutability principle (Security Posture). *(Amended 2026-12-02: deactivation replaces `deletedAt` soft delete.)*
- **No personal data in logs.** No employee personal data (name, email, phone, employee code, department, role) may appear in application logs. Passwords and password hashes are never logged or returned (Security Posture). *(Amended 2026-12-02: new fields added.)*
- **Untrusted input.** MongoDB is the sole approved datastore. No client-supplied object, including API08's nested `incoming`/`outgoing` objects, may be passed unvalidated into a Mongoose query filter (Security Posture / Architectural Constraints).
- **Constants, not database records.** `locationSetup` values and the office-location list are codebase-defined constants, never database records. Departments and Job Roles are read from `org-structure-management` (Architectural Constraints). *(New 2026-12-02)*
- **Test-first.** Test-first applies to every state-changing operation, including deactivate, reactivate and manager replacement. Each new schema rule (uniqueness regardless of case, email lowercasing, role-dependent required fields, one Manager per department) needs a test proving it is enforced (Testing Discipline). *(New 2026-12-02)*
- **No external integration.** No external identity or system integration in this phase (Security Posture).
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines).
- **Contract stability.** API01–API06 change payloads and responses, and API03 changes path and method. Under the Versioning Rules this needs a spec revision and a new Gate 1 pass, which this v1.1 is. *(New 2026-12-02)*
