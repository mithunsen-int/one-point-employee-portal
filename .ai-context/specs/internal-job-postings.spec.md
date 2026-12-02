# Spec: Internal Job Postings

## Spec ID

internal-job-postings

## Status

Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/internal-job-postings.plan.md`.)*

*(Plan drafted 2026-12-02 — `plans/internal-job-postings.plan.md`, Sequencing steps 1–8. Awaiting plan review.)*

*(Gate 1: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-internal-job-postings.md`.)*

## Linked BRD

.ai-context/BRD.md#BRD-009

## Intent

Admin and HR need to publish open internal roles as job postings, so that every transfer applicant is assessed against the same fixed content, and so that a completed transfer can copy its department, Job Role, location and role description onto the employee's profile from one agreed source.

This spec covers:
- **Managing postings.** Admin and HR create, edit and close postings. A posting's content locks permanently once its first application exists, and closing is final.
- **Hiring manager.** It is always derived from the posting's department, and follows that department's Manager when the Manager is replaced.
- **Visibility by role.** Employees see ACTIVE postings. Admin and HR see all postings. Managers see the postings they hire for, or whose requests they reviewed as current Manager. Payroll, IT and Facilities have no access.
- **Screens.** The Admin Panel and Stakeholder Panel screens for the above.

Applying to a posting is not part of this spec.

## Context

- **Builds on:** `.ai-context/architecture.md` (Modules; Data Flow). No module owns job postings yet, so the plan must add one to `architecture.md` and a new `JobPostings` collection in the Data Layer.
- **Related specs:**
  - `.ai-context/specs/org-structure-management.spec.md` — supplies departments and Job Roles. This spec relies on BRD-004's 2026-12-02 amendment: a department's Manager, active status on departments and Job Roles, This spec relies on v1.1 (2026-12-02, In Peer Review) of that spec, which is not yet re-confirmed. Gate 1 checklist item "Related specs Approved" can't pass until it is amended and re-confirmed.
  - `.ai-context/specs/user-management-console.spec.md` — Manager users, their department assignment, and the Manager-replacement operation (`API08`) that triggers `AC16`. This spec relies on v1.1 (2026-12-02, In Peer Review) of that spec, which is not yet re-confirmed.
  - `.ai-context/specs/rbac-api-security.spec.md` — authentication and server-side authorization. The posting permissions in BRD-007's 2026-12-02 amendment still have to be added to that spec's permission matrix.
  - `.ai-context/specs/application-constants-management.spec.md` — the `locationSetup` values and the office-location list (BRD-005 amendment). The list values are still labelled placeholders, which is acceptable because this spec refers only to "a value from the list". Also not yet amended.
  - `.ai-context/specs/internal-transfer-workflow.spec.md` — the consumer. It sets `hasApplications` when the first application is submitted, and records which Manager reviewed each request (BRD-001 amendment; not yet amended). Applying, eligibility (BRD-011) and Sync stay in that spec and BRD-011's spec.
  - `.ai-context/specs/admin-panel-ui.spec.md` and `.ai-context/specs/stakeholder-panel-ui.spec.md` — host the screens in `AC18`/`AC19`. HR's access to the Admin Panel comes from BRD-008's amendment and is still to be added to `admin-panel-ui`.
- **API contract (if consuming an external one):** None.

## API Contract

All endpoints need an authenticated caller. With no valid identity, every endpoint returns `401 { "error": { "code": "UNAUTHENTICATED", "message": "string" } }`, per `rbac-api-security.AC1`. This is not repeated in each table below.

**Posting object** (returned by API01, API02, API03 and API05, and each element of API04):

```json
{
  "id": "string",
  "jobRoleId": "string",
  "jobRoleTitle": "string",
  "departmentId": "string",
  "departmentName": "string",
  "hiringManagerId": "string",
  "hiringManagerName": "string",
  "locationSetup": "Onsite | Hybrid | Remote",
  "officeLocation": "string (one value from the office-location constant list)",
  "roleOverview": "string",
  "keyResponsibilities": ["string"],
  "status": "ACTIVE | CLOSED",
  "hasApplications": "boolean",
  "createdBy": "string",
  "createdAt": "string (ISO timestamp)",
  "closedBy": "string | null",
  "closedAt": "string (ISO timestamp) | null"
}
```

### internal-job-postings.API01 — POST /job-postings (create)

**Request payload:**

```json
{
  "jobRoleId": "string",
  "departmentId": "string",
  "locationSetup": "Onsite | Hybrid | Remote",
  "officeLocation": "string",
  "roleOverview": "string",
  "keyResponsibilities": ["string"]
}
```

**Success response (201):** the posting object. `status` is `"ACTIVE"`, `hasApplications` is `false`, `hiringManagerId` is the department's Manager, `createdBy`/`createdAt` are set, and `closedBy`/`closedAt` are `null`.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Any of the six fields missing; `locationSetup` not one of the three values; `officeLocation` not a value from the office-location list; `roleOverview` empty or over 2,000 characters; `keyResponsibilities` not an array, empty, over 20 items, or with any item empty or over 500 characters; `jobRoleId`/`departmentId` not a valid ID; or the payload includes a field the caller may not set (`hiringManagerId`, `status`, `hasApplications`, `createdBy`, `createdAt`, `closedBy`, `closedAt`) | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller's role is not Admin or HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `jobRoleId` matches no Job Role | `{ "error": "job_role_not_found" }` |
| 404 | `departmentId` matches no department | `{ "error": "department_not_found" }` |
| 409 | The Job Role is inactive | `{ "error": "job_role_inactive" }` |
| 409 | The department is inactive | `{ "error": "department_inactive" }` |
| 409 | The department has no Manager | `{ "error": "department_has_no_manager" }` |

### internal-job-postings.API02 — PATCH /job-postings/{id} (edit)

**Request payload:** any non-empty subset of API01's six fields, with the same rules per field. If `departmentId` changes, `hiringManagerId` is re-derived from the new department's Manager.

**Success response (200):** the updated posting object.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Empty payload; any supplied field fails API01's rule for it; or the payload includes a field the caller may not set (as in API01) | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller's role is not Admin or HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no posting | `{ "error": "posting_not_found" }` |
| 404 | Supplied `jobRoleId`/`departmentId` matches no record | `{ "error": "job_role_not_found" }` / `{ "error": "department_not_found" }` |
| 409 | The posting is CLOSED | `{ "error": "posting_closed" }` |
| 409 | The posting has at least one application (`hasApplications` is `true`) at the moment of the write | `{ "error": "posting_locked" }` |
| 409 | Supplied Job Role inactive / department inactive / department has no Manager | as API01 |

### internal-job-postings.API03 — POST /job-postings/{id}/close (close)

**Request payload:** none.

**Success response (200):** the posting object, with `status: "CLOSED"`, `closedBy` set to the caller and `closedAt` set to the time of closing.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | Caller's role is not Admin or HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no posting | `{ "error": "posting_not_found" }` |
| 409 | The posting is already CLOSED | `{ "error": "posting_closed" }` |

### internal-job-postings.API04 — GET /job-postings (list)

**Request payload:** none. No query parameters.

**Success response (200):** an array of posting objects, limited to the postings visible to the caller:
- **Employee:** every ACTIVE posting, in any department.
- **Admin, HR:** every posting, ACTIVE or CLOSED.
- **Manager:** every posting, ACTIVE or CLOSED, where the caller is the hiring manager, or which is referenced by a transfer request where the caller is or was the assigned current Manager.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | Caller's role is Payroll, IT or Facilities | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |

### internal-job-postings.API05 — GET /job-postings/{id} (detail)

**Request payload:** none.

**Success response (200):** the posting object, when the posting is visible to the caller under API04's rules.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | Caller's role is Payroll, IT or Facilities; or the posting exists but is not visible to the caller under API04's rules (e.g. an Employee requesting a CLOSED posting) | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no posting | `{ "error": "posting_not_found" }` |

## Acceptance Criteria

1. internal-job-postings.AC1 — Given an Admin or HR user, when they submit a valid create request (API01) for an active Job Role and an active department that has a Manager, then the system creates the posting with `status` ACTIVE, `hasApplications` false, `hiringManagerId` equal to that department's Manager, `createdBy`/`createdAt` recorded and `closedBy`/`closedAt` null, and responds 201.
2. internal-job-postings.AC2 — Given a user whose role is not Admin or HR, when they call API01, API02 or API03, then the system responds 403 and creates or changes nothing.
3. internal-job-postings.AC3 — Given a create or edit request where a required field is missing, or a field breaks its rule as listed in API01's 400 row (including `officeLocation` not on the office-location list, and `keyResponsibilities` empty or over 20 items), or the payload includes a field the caller may not set, then the system responds 400 naming every invalid field and creates or changes nothing.
4. internal-job-postings.AC4 — Given a create or edit request whose `jobRoleId` or `departmentId` matches no record, then the system responds 404 with `job_role_not_found` or `department_not_found`.
5. internal-job-postings.AC5 — Given a create or edit request whose Job Role is inactive, or whose department is inactive or has no Manager, then the system responds 409 with `job_role_inactive`, `department_inactive` or `department_has_no_manager`, and creates or changes nothing.
6. internal-job-postings.AC6 — Given an ACTIVE posting with `hasApplications` false, when an Admin or HR user submits a valid edit (API02), then the system updates the supplied fields and responds 200. If `departmentId` changed, `hiringManagerId` becomes the new department's Manager.
7. internal-job-postings.AC7 — Given a posting with `hasApplications` true, when an Admin or HR user submits any edit, then the system responds 409 `posting_locked` and changes no field. This also holds when the first application is recorded between the request arriving and the write: the edit is accepted only if `hasApplications` is still false at the moment of the write.
8. internal-job-postings.AC8 — Given a CLOSED posting, when an Admin or HR user submits any edit, then the system responds 409 `posting_closed` and changes no field.
9. internal-job-postings.AC9 — Given an ACTIVE posting, when an Admin or HR user closes it (API03), then its `status` becomes CLOSED, `closedBy`/`closedAt` are recorded, and the system responds 200. Transfer requests already made against that posting are not changed by the closing.
10. internal-job-postings.AC10 — Given a CLOSED posting, when an Admin or HR user calls API03, then the system responds 409 `posting_closed`. No endpoint exists to reopen a posting.
11. internal-job-postings.AC11 — Given an Employee, when they request the list (API04), then the system returns every ACTIVE posting, in their own department and every other, and no CLOSED posting.
12. internal-job-postings.AC12 — Given an Admin or HR user, when they request the list, then the system returns every posting, ACTIVE and CLOSED.
13. internal-job-postings.AC13 — Given a Manager, when they request the list, then the system returns every posting (ACTIVE or CLOSED) where they are the hiring manager, plus every posting referenced by a transfer request where they are or were the assigned current Manager, and no other posting.
14. internal-job-postings.AC14 — Given a Payroll, IT or Facilities user, when they call API04 or API05, then the system responds 403.
15. internal-job-postings.AC15 — Given any caller allowed by AC11–AC13, when they request a posting's detail (API05), then the system responds 200 if that posting would appear in their list, 403 if it exists but would not, and 404 if no posting has that ID.
16. internal-job-postings.AC16 — Given a department whose Manager is replaced through `user-management-console.API08` (the replacement operation defined by BRD-004's 2026-12-02 amendment), then in the same operation every posting of that department, whether ACTIVE or CLOSED and whether locked or not, gets `hiringManagerId` set to the new Manager. No other posting field changes, and this does not count as an edit under AC7 or AC8.
17. internal-job-postings.AC17 — Given any posting, its only history is `createdBy`/`createdAt` and `closedBy`/`closedAt`. Edits keep no field-level history, and posting operations write no `AuditLogs` entries (BRD-006's audit scope stays transfer-request events).
18. internal-job-postings.AC18 — Given an authenticated Admin or HR user in the Admin Panel, when they open the Job Postings screen, then every posting from API04 is listed with its status, and create, edit and close actions call API01, API02 and API03.
    - The edit action is not offered for a posting that is CLOSED or has `hasApplications` true. The close action is not offered for a CLOSED posting.
    - Any 400/403/404/409 response is shown on screen without leaving the screen.
    - A user of any other role who navigates to the screen is redirected away. This client-side redirect does not replace AC2 and AC14.
19. internal-job-postings.AC19 — Given an authenticated Employee or Manager in the Stakeholder Panel, a Job Postings screen is available that lists the postings from API04 and opens each posting's read-only detail from API05.
    - Payroll, IT and Facilities users get no navigation link to it, and are redirected away if they open its route directly.
    - The apply action on the detail view is not part of this spec (see Explicitly Out of Scope).

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| internal-job-postings.UT01 | AC1 | HR creates a posting for an active Job Role in an active department with a Manager | 201; status ACTIVE; `hasApplications` false; `hiringManagerId` = department's Manager; `closedBy`/`closedAt` null |
| internal-job-postings.UT02 | AC2 | Manager attempts to create a posting | 403; no posting created |
| internal-job-postings.UT03 | AC3 | Create request missing `roleOverview` | 400; `fields: ["roleOverview"]` |
| internal-job-postings.UT04 | AC3 | Create request with `officeLocation` not on the office-location list | 400; `fields: ["officeLocation"]` |
| internal-job-postings.UT05 | AC3 | Create request with 21 `keyResponsibilities` items | 400; `fields: ["keyResponsibilities"]` |
| internal-job-postings.UT06 | AC3 | Create request that includes `hiringManagerId` | 400; `fields: ["hiringManagerId"]` |
| internal-job-postings.UT07 | AC4 | Create request with a `departmentId` matching no department | 404; `department_not_found` |
| internal-job-postings.UT08 | AC5 | Create request for a department that has no Manager | 409; `department_has_no_manager` |
| internal-job-postings.UT09 | AC5 | Create request for an inactive Job Role | 409; `job_role_inactive` |
| internal-job-postings.UT10 | AC6 | Admin edits `roleOverview` on an ACTIVE posting with no applications | 200; field updated |
| internal-job-postings.UT11 | AC6 | HR changes `departmentId` on an ACTIVE posting with no applications | 200; `hiringManagerId` = new department's Manager |
| internal-job-postings.UT12 | AC7 | HR edits a posting whose `hasApplications` is true | 409; `posting_locked`; no field changed |
| internal-job-postings.UT13 | AC8 | Admin edits a CLOSED posting | 409; `posting_closed`; no field changed |
| internal-job-postings.UT14 | AC9 | HR closes an ACTIVE posting that has applications | 200; status CLOSED; `closedBy`/`closedAt` set; the existing transfer request is unchanged |
| internal-job-postings.UT15 | AC10 | Admin closes an already CLOSED posting | 409; `posting_closed` |
| internal-job-postings.UT16 | AC11 | Employee lists postings when one ACTIVE and one CLOSED posting exist | Only the ACTIVE posting returned |
| internal-job-postings.UT17 | AC12 | HR lists postings when one ACTIVE and one CLOSED posting exist | Both returned |
| internal-job-postings.UT18 | AC13 | Manager lists postings: one where they are hiring manager, one referenced by a request they reviewed as current Manager, one unrelated | First two returned; the unrelated one is not |
| internal-job-postings.UT19 | AC14 | IT user lists postings | 403 |
| internal-job-postings.UT20 | AC15 | Employee requests the detail of a CLOSED posting | 403 |
| internal-job-postings.UT21 | AC15 | Admin requests a posting ID that doesn't exist | 404; `posting_not_found` |
| internal-job-postings.UT22 | AC16 | A department's Manager is replaced while it has one locked ACTIVE posting and one CLOSED posting | Both postings' `hiringManagerId` = new Manager; no other field changed |
| internal-job-postings.UT23 | AC17 | A posting is edited twice and then closed | Only `createdBy`/`createdAt`/`closedBy`/`closedAt` recorded; no `AuditLogs` entry written |
| internal-job-postings.UT24 | AC18 | HR opens the Admin Panel Job Postings screen with one locked posting | List rendered; no edit action on the locked posting |
| internal-job-postings.UT25 | AC19 | Payroll user navigates to the Stakeholder Panel Job Postings route | Redirected away; no navigation link shown |

## Explicitly Out of Scope

- **Applying to a posting**, the apply action on the detail screen, and setting `hasApplications`. These belong to `internal-transfer-workflow`'s amendment (BRD-001), with eligibility rules in BRD-011's spec.
- **Refusing to deactivate a department or Job Role that has ACTIVE postings.** This is enforced by `org-structure-management`'s amendment (BRD-004). This spec only stores the data that check reads.
- **The Manager-replacement operation itself.** It is owned by `user-management-console` (`API08`, BRD-004). This spec defines only its effect on postings (`AC16`).
- **Not supported:** reopening a CLOSED posting, editing a CLOSED or locked posting, or deleting a posting. BRD-009 decides closing is final, and no delete exists.
- **Not in this phase:** a qualifications field (BRD-009, decided 2026-12-02), application deadlines, vacancy limits and headcount quotas (BRD-009 Not adopted).
- **Field-level edit history and audit-log entries for postings.** Not required by BRD-009, and outside BRD-006's transfer-request audit scope.
- **List filtering, search, sorting and pagination.** Not stated anywhere in BRD-009.
- **Whitespace trimming and case rules for text input.** Still a project-wide open question, flagged across several `test_cases/` files. Not decided here.
- **The real office-location values.** The list stays labelled placeholders until the Product Owner supplies names (BRD-005 amendment). Replacing them is a constants-only change.
- **Notifications when a posting is created or closed.** Out of scope project-wide (SOW §10).

## Non-Functional Constraints (from constitution.md)

- **Test-first** is mandatory for every endpoint and state-changing operation in this spec: create, edit, close, and the `AC16` hiring-manager update. Each `JobPostings` schema validation rule needs a test proving it is enforced (Testing Discipline).
- **Server-side authorization.** Role- and visibility-based authorization is enforced at the API layer for every endpoint, through `rbac-api-security`'s contract. The client-side redirects in `AC18`/`AC19` never replace it (Security Posture).
- **Untrusted input.** MongoDB is the sole approved datastore. No client-supplied object may be passed unvalidated into a Mongoose query filter, which covers the `{id}` path values and every payload field (Security Posture; Architectural Constraints).
- **No personal data in logs.** Posting content, and names returned in the posting object, must not be written to application logs at any level (Security Posture).
- **Constants, not database records.** `locationSetup` values and the office-location list are codebase-defined constants read from each layer's constants module. They are never stored or managed as database CRUD data. Departments and Job Roles stay database-backed (Architectural Constraints).
- **Data fetching.** All client fetching for `AC18`/`AC19` goes through TanStack Query custom hooks. No component fetches directly or uses `useEffect` for API calls (Architectural Constraints).
- **No invented numbers.** `constitution.md` sets no numeric coverage floor and no latency, throughput or availability targets, and this spec does not invent any (Testing Discipline; Non-Functional Baselines).
- **Contract stability.** Once this API Contract is Approved at Gate 1, changing it requires a spec revision and a new Gate 1 pass (Versioning Rules).
