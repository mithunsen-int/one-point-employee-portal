# Spec: Internal Transfer Workflow

## Spec ID
internal-transfer-workflow

## Status
Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/internal-transfer-workflow.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/internal-transfer-workflow.plan.md`, Sequencing steps 14–27. Awaiting plan review and ADR-0003 acceptance.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-001. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0, including the 2026-09-20 and 2026-09-21 amendments already re-confirmed.*

*Merged `T01`–`T13` and the 2026-09-21 hotfix stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 makes wrong, which new tasks must change along with its tests (not silently delete them):*
- *submission with hand-picked `departmentId`/`location`/`jobRoleId` (`UT01`, `UT02`)*
- *Manager approval going straight to `Pending: HR` (`UT04`)*
- *the HR 90-day 409 on `dateOfJoining` (`UT07`)*
- *final mapping taking `newManagerId` and updating the manager (`UT13`)*
- *withdrawal allowed only in `Pending: Manager`, with no reason (`UT16`, `UT17`)*

*Dev data is reset, with no migration (change request §E). Earlier history: reopened `In QA` → `In Development` on 2026-09-21 for `HOTFIX-2026-0921-stakeholder-lost-view-after-action`, and returned to `In QA` the same day.)*

## Linked BRD
.ai-context/BRD.md#BRD-001

## Intent
An Employee needs a governed, sequenced way to transfer internally by applying to an ACTIVE internal job posting. The request moves through these stages:
1. Approval by their current Manager.
2. Evaluation by the posting's hiring manager.
3. HR approval.
4. Three independent parallel tasks (Payroll, IT, Facilities).
5. HR's final step, which completes it.

Once completed, HR runs a one-time Sync that copies the posting's department, Job Role, manager, location and role details onto the employee's profile, and restarts their tenure from the request's Effective Date.

Other rules:
- The employee may withdraw, with a reason, until HR approves.
- If the employee is deactivated, the request is cancelled automatically.
- If a department's Manager is replaced, its waiting requests move to the new Manager.
- There is no SLA or escalation mechanism, so a request may remain pending indefinitely (BRD-001; SOW §1, §2, §4).

*(Amended 2026-12-02. v1.0: free-choice target department/Location/Job Role; Manager → HR eligibility check and approval → tasks → HR final manager mapping; withdrawal only before Manager approval.)*

## Context
- **Builds on:** `.ai-context/architecture.md` (Workflow Engine Service module).
- **Related (blocking):** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — every action below is gated by role, per that spec's `AC3`–`AC8` as amended 2026-12-02.
- **Related (blocking):** `.ai-context/specs/user-management-console.spec.md` (v1.1, In Peer Review) — the acting users, and the requesting Employee's `managerId`, `roleStartDate` and active status.
  - "The assigned Manager" means `assignedManagerId`: the employee's `managerId` at submission, which is always their department's Manager, as changed by `AC32`.
  - That spec's `AC25` (deactivation) and `AC27` (manager replacement) invoke this spec's internal operations `API12` and `API13`.
  - *(Amended 2026-12-02. v1.0: `managerId` and `dateOfJoining` as entered fields.)*
- **Related (blocking, New 2026-12-02):** `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) — a request applies to a posting, takes its target department and Job Role from it, and sets its `hasApplications`.
- **Related (blocking, New 2026-12-02):** `.ai-context/specs/transfer-eligibility-rules.spec.md` (Draft v1.0) — the eligibility check `API01` must run (that spec's `AC6`, `AC7`), and the removal of the HR-stage tenure check (`AC8`).
- **Related (blocking, New 2026-12-02):** `.ai-context/specs/receiving-manager-evaluation.spec.md` (Draft v1.0) — owns everything in `Pending: Receiving Manager` and On Hold: scorecards, deferral, lift and expiry. This spec owns entry into that stage (`AC4`), withdrawal from it (`AC16`), and its queue and access (`AC19`, `AC21`).
- **Related (blocking):** `.ai-context/specs/org-structure-management.spec.md` (v1.1, In Peer Review) — department and Job Role active status and Manager, read by Sync (`AC29`).
- **Related (blocking):** `.ai-context/specs/application-constants-management.spec.md` (v1.1, In Peer Review) — the transfer status list and the time zone. *(Amended 2026-12-02. v1.0: the Location values, now removed.)*
- **Related:** `.ai-context/specs/transfer-audit-trail.spec.md` (v1.1, In Peer Review) and `.ai-context/specs/transfer-admin-oversight.spec.md` — consume this spec's state transitions.
- **Related:** `.ai-context/specs/stakeholder-panel-ui.spec.md` — `API10` (added 2026-09-19) exists because that spec's `AC4`/`AC6`–`AC9` need a way to discover which requests concern the caller. The screens for v1.1 (apply from a posting, withdraw with reason, HR Sync, the applicant panel) are added by that spec's own 2026-12-02 amendment.

## API Contract

All endpoints need an authenticated caller. With no valid identity they return `401` per `rbac-api-security.AC1`/`AC14`.

### internal-transfer-workflow.API01 — POST /transfer-requests (Employee applies to a posting)
**Request payload:** `{ "postingId": "string", "effectiveDate": "string (ISO date)", "reason": "string (optional)" }`
**Success response (201):** `{ "id": "string", "status": "Pending: Manager", "postingId": "string", "submittedAt": "string" }`

The request's target `departmentId` and `jobRoleId` are copied from the posting, and `assignedManagerId` is set to the employee's current `managerId`.

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 400 | `postingId` or `effectiveDate` missing or invalid; or `departmentId`, `jobRoleId` or `location` supplied | `{ "error": "validation_error", "fields": ["string"] }` |
| 403 | Requested by any role other than Employee | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `postingId` matches no posting | `{ "error": "posting_not_found" }` |
| 409 | The posting is CLOSED | `{ "error": "posting_closed" }` |
| 409 | Any eligibility rule fails (`transfer-eligibility-rules.AC6`) | `{ "error": "not_eligible", "reasons": ["<reason object>"] }` |

*(Amended 2026-12-02. v1.0 payload: `departmentId`, `location`, `jobRoleId`, `effectiveDate`, `reason`. v1.0 had a 404 for unknown department or Job Role.)*

### internal-transfer-workflow.API02 — GET /transfer-requests/{id} (status/history/pending stakeholders)
**Success response (200):**
```json
{
  "id": "string", "status": "string", "employeeId": "string", "postingId": "string",
  "posting": { "jobRoleTitle": "string", "departmentName": "string", "hiringManagerName": "string",
               "locationSetup": "string", "officeLocation": "string", "roleOverview": "string", "keyResponsibilities": ["string"] },
  "effectiveDate": "string", "reason": "string | null",
  "deferralCount": "number", "holdUntil": "string | null",
  "synced": "boolean", "syncedAt": "string | null",
  "payrollTaskStatus": "Pending | Completed | Cancelled", "itTaskStatus": "…", "facilitiesTaskStatus": "…",
  "applicant": { "employeeCode": "string", "name": "string", "email": "string", "phone": "string",
                 "jobTitle": "string | null", "departmentName": "string | null",
                 "hireDate": "string | null", "roleStartDate": "string | null", "tenureDays": "number | null" } ,
  "actionHistory": [...], "pendingStakeholders": [...]
}
```
`applicant` is included only for the callers listed in `AC35`, and omitted for everyone else.

**Exceptions:** 403 (caller not allowed by `AC19`), 404 (`id` not found).

*(Amended 2026-12-02. v1.0: `{ id, status, actionHistory, pendingStakeholders }`.)*

### internal-transfer-workflow.API03 — POST /transfer-requests/{id}/manager-decision
**Request payload:** `{ "decision": "approve | reject", "reason": "string (required if reject)" }`
**Success response (200):** `{ "id", "status": "Pending: Receiving Manager" }` (approve) or `{ "id", "status": "Rejected" }` (reject)
**Exceptions:** 400 (`reason` missing on reject), 403 (non-Manager, or not this request's assigned Manager), 404, 409 (`{ "error": "invalid_status", "status": "<current>" }` — request not in `Pending: Manager`).

*(Amended 2026-12-02. v1.0: approve went to `Pending: HR`.)*

### internal-transfer-workflow.API04 — POST /transfer-requests/{id}/hr-decision
**Request payload:** `{ "decision": "approve | reject", "reason": "string (required if reject)" }`
**Success response (200):** `{ "id", "status": "Pending: Payroll, IT, Facilities" }` (approve — creates three independent tasks) or `{ "id", "status": "Rejected" }` (reject)
**Exceptions:** 400 (`reason` missing on reject), 403 (non-HR), 404, 409 (`invalid_status` — request not in `Pending: HR`).

*(Amended 2026-12-02. The v1.0 409 for "fewer than 90 days since `dateOfJoining`" is removed; eligibility is checked only at `API01`, per `transfer-eligibility-rules.AC8`.)*

### internal-transfer-workflow.API05 — POST /transfer-requests/{id}/payroll-task
**Request payload:** `{ "action": "update | no_action_needed", "salary": "string (if update)", "compensation": "string (if update)", "tax": "string (if update)", "costCenter": "string (if update)" }`
**Success response (200):** `{ "id", "payrollTaskStatus": "Completed" }`
**Exceptions:** 403 (non-Payroll), 404, 409 (request not in `Pending: Payroll, IT, Facilities`, or Payroll task already `Completed` or `Cancelled`).

### internal-transfer-workflow.API06 — POST /transfer-requests/{id}/it-task
**Request payload:** `{ "systemsAccess": ["string"], "permissions": ["string"], "devices": ["string"] }`
**Success response (200):** `{ "id", "itTaskStatus": "Completed" }`
**Exceptions:** same shapes as API05, substituting the IT task.

### internal-transfer-workflow.API07 — POST /transfer-requests/{id}/facilities-task
**Request payload:** `{ "workspace": "string", "officeLogistics": "string", "locationSetup": "string" }`
**Success response (200):** `{ "id", "facilitiesTaskStatus": "Completed" }`
**Exceptions:** same shapes as API05, substituting the Facilities task.

*(Note, 2026-12-02: this task's free-text `locationSetup` is Facilities' own working note. It is unrelated to the user and posting `locationSetup` value (Onsite/Hybrid/Remote).)*

### internal-transfer-workflow.API08 — POST /transfer-requests/{id}/hr-final-mapping (HR final step)
**Request payload:** none.
**Success response (200):** `{ "id", "status": "Completed" }`
**Exceptions:** 400 (any payload field supplied, e.g. the v1.0 `newManagerId`), 403 (non-HR), 404, 409 (`invalid_status` — request not in `Pending: Transfer`).

*(Amended 2026-12-02. v1.0 payload: `{ newManagerId }`, and the step updated the employee's manager. The path is kept for continuity; the profile change now happens only at `API11`.)*

### internal-transfer-workflow.API09 — POST /transfer-requests/{id}/withdraw
**Request payload:** `{ "reason": "string (required, non-empty)" }`
**Success response (200):** `{ "id", "status": "Withdrawn" }`
**Exceptions:** 400 (`reason` missing or empty), 403 (requested by anyone other than the requesting Employee), 404, 409 (`invalid_status` — request not in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`).

*(Amended 2026-12-02. v1.0: no payload; only `Pending: Manager`.)*

### internal-transfer-workflow.API10 — GET /transfer-requests/mine (requests relevant to the caller)
**Success response (200):**
```json
[
  {
    "id": "string",
    "status": "string",
    "employeeId": "string",
    "postingId": "string",
    "submittedAt": "string",
    "synced": "boolean",
    "payrollTaskStatus": "Pending | Completed | Cancelled",
    "itTaskStatus": "Pending | Completed | Cancelled",
    "facilitiesTaskStatus": "Pending | Completed | Cancelled"
  }
]
```
Filtered server-side by the caller's role. No client-supplied filter parameter exists.
- **Employee:** every request they submitted (`employeeId` = caller), any status.
- **Manager:**
  - requests where `assignedManagerId` = caller and status is `Pending: Manager`;
  - **(New 2026-12-02)** requests in `Pending: Receiving Manager` or On Hold whose posting's current hiring manager is the caller;
  - plus the historical-actor carve-out (`AC21`).
- **HR:**
  - requests in `Pending: HR`;
  - requests in `Pending: Transfer`;
  - **(New 2026-12-02)** requests in `Completed` that are not yet synced;
  - plus the historical-actor carve-out (`AC22`).
- **Payroll:** requests in `Pending: Payroll, IT, Facilities` where `payrollTaskStatus` is still `Pending`. IT and Facilities: the same pattern against their own task status field.

**Exceptions:** 403 if requested by Admin. Admin's equivalent, unfiltered view already exists at `transfer-admin-oversight.API02`/`API03`, and this endpoint is not a second copy of it.

*(Amended 2026-12-02: Manager and HR queues extended; `postingId`/`synced` added; `Cancelled` task status.)*

### internal-transfer-workflow.API11 — POST /transfer-requests/{id}/sync (HR one-time profile Sync) — New 2026-12-02
**Request payload:** none.
**Success response (200):** `{ "id", "status": "Completed", "synced": true, "syncedAt": "string" }`

In one atomic update, the employee's profile gets:
- `departmentId` ← the posting's department
- `jobRoleId` ← the posting's Job Role
- `managerId` ← that department's current Manager
- `locationSetup`, `officeLocation`, `roleOverview`, `keyResponsibilities` ← the posting's values
- `roleStartDate` ← the request's `effectiveDate`

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 403 | Caller's role is not HR | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no transfer request | `{ "error": "not_found" }` |
| 409 | Request not in `Completed` (including `Cancelled – Employee Inactive`) | `{ "error": "invalid_status", "status": "<current>" }` |
| 409 | Already synced | `{ "error": "already_synced" }` |
| 409 | The employee is inactive / is no longer an Employee | `{ "error": "employee_inactive" }` / `{ "error": "not_an_employee" }` |
| 409 | The posting's department is inactive / has no Manager / its Job Role is inactive | `{ "error": "department_inactive" }` / `{ "error": "department_has_no_manager" }` / `{ "error": "job_role_inactive" }` |

### internal-transfer-workflow.API12 — Cancel an employee's requests on deactivation (cross-cutting, internal) — New 2026-12-02
**Invoked by:** `user-management-console.API03` (its `AC25`), in the same operation that deactivates an Employee. It is not a client-facing endpoint.

**Behavior:**
- Every request of that employee in an active status, or in `Completed` and not yet synced, moves to `Cancelled – Employee Inactive`.
- Each `Pending` Payroll, IT or Facilities task on those requests becomes `Cancelled`.
- One audit entry per cancelled request is appended, with the deactivating user as actor.

### internal-transfer-workflow.API13 — Hand over waiting requests on Manager replacement (cross-cutting, internal) — New 2026-12-02
**Invoked by:** `user-management-console.API08` (its `AC27`), in the same operation that replaces a department's Manager. It is not a client-facing endpoint.

**Behavior:**
- Every `Pending: Manager` request whose `assignedManagerId` is the outgoing Manager, and whose employee belongs to that department, gets `assignedManagerId` = the incoming Manager.
- Every `Pending: Receiving Manager` or On Hold request for one of that department's postings is now evaluated by the incoming Manager, who becomes the posting's hiring manager (`internal-job-postings.AC16`). No request field changes for these.
- One audit entry per affected request is appended, with the replacing user as actor and the outgoing and incoming Managers recorded.

## Acceptance Criteria
1. internal-transfer-workflow.AC1 — Given an Employee who passes every eligibility rule, when they apply to an ACTIVE posting with a valid `effectiveDate`, then:
   - the system creates the request with status `Pending: Manager`;
   - its target department and Job Role are copied from the posting;
   - `assignedManagerId` is the employee's current `managerId`;
   - the system responds 201.

   *(Amended 2026-12-02. v1.0: a valid Department/BU, Location, Job Role and Effective Date chosen by the Employee.)*
2. internal-transfer-workflow.AC2 — Given an application missing `postingId` or `effectiveDate`, or supplying `departmentId`, `jobRoleId` or `location`, then the system responds 400 naming each invalid field.
   *(Amended 2026-12-02. v1.0: missing required fields among the four hand-picked ones.)*
3. internal-transfer-workflow.AC3 — Given a user with any role other than Employee, when they attempt to submit a transfer request, then the system rejects it with 403.
4. internal-transfer-workflow.AC4 — Given a request in `Pending: Manager`, when the assigned Manager approves it, then status moves to `Pending: Receiving Manager`.
   *(Amended 2026-12-02. v1.0: moved to `Pending: HR`. The evaluation stage is owned by `receiving-manager-evaluation`.)*
5. internal-transfer-workflow.AC5 — Given a request in `Pending: Manager`, when the assigned Manager rejects it with a reason, then status moves to `Rejected` and the request is permanently closed.
6. internal-transfer-workflow.AC6 — Given a Manager rejection with no reason provided, then the system responds 400.
7. internal-transfer-workflow.AC7 — Given a request in `Pending: HR`, when HR approves, then status moves to `Pending: Payroll, IT, Facilities` and three independent parallel tasks are created. No eligibility rule is re-checked, and approval is never refused for tenure (`transfer-eligibility-rules.AC8`).
   *(Amended 2026-12-02. v1.0 required at least 90 days since `dateOfJoining`. That measured time since hire, not time in the current role, and is replaced by the check at application time.)*
8. internal-transfer-workflow.AC8 — Given a request in `Pending: HR`, when HR rejects it with a reason, then status moves to `Rejected` and the request is permanently closed.
9. internal-transfer-workflow.AC9 — Given a `Rejected` request, no action resumes it. To pursue the transfer again the Employee applies again, subject to `transfer-eligibility-rules` (cooling-off and the other rules).
   *(Amended 2026-12-02: the eligibility reference is added.)*
10. internal-transfer-workflow.AC10 — Given a request with all three parallel tasks pending, when Payroll completes its task (update or "No Action Needed"), then only the Payroll task moves to `Completed`, independent of IT/Facilities.
11. internal-transfer-workflow.AC11 — Given a request with all three parallel tasks pending, when IT completes its task, then only the IT task moves to `Completed`, independent of Payroll/Facilities.
12. internal-transfer-workflow.AC12 — Given a request with all three parallel tasks pending, when Facilities completes its task, then only the Facilities task moves to `Completed`, independent of Payroll/IT.
13. internal-transfer-workflow.AC13 — Given a request in `Pending: Transfer`, when HR performs the final step, then status moves to `Completed`. No user profile field changes at this step; the profile is changed only by Sync (`AC28`).
    *(Amended 2026-09-20 — see `AC25`. Previously gated directly on all three task-status fields; now gated on the `Pending: Transfer` status those fields' completion produces, per user direction during `stakeholder-panel-ui.T11`'s Gate 2 review. Gate 1 re-confirmed 2026-09-20 by Test Reviewer — see `gate-reviews/gate1-review-internal-transfer-workflow.md`, "Re-confirmation — AC13/AC14/AC18/AC22 amendments and new AC25". *(Stale "needs re-confirmation" label corrected 2026-12-02.)*)*
    *(Amended 2026-12-02 — v1.0: "the employee's manager is updated", via `newManagerId`. HR no longer picks a Manager; Sync derives it from the posting's department.)*
14. internal-transfer-workflow.AC14 — Given a request not in `Pending: Transfer` (i.e., at least one parallel task not yet `Completed`), when HR attempts the final step, then the system rejects it with 409.
    *(Amended 2026-09-20 — same change as `AC13`. Gate 1 re-confirmed 2026-09-20 by Test Reviewer — see `gate-reviews/gate1-review-internal-transfer-workflow.md`, "Re-confirmation — AC13/AC14/AC18/AC22 amendments and new AC25". *(Stale "needs re-confirmation" label corrected 2026-12-02.)*)*
15. internal-transfer-workflow.AC15 — Given a request that reaches `Completed`, then the employee receives an in-app confirmation of the successful transfer.
16. internal-transfer-workflow.AC16 — Given a request in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`, when the requesting Employee withdraws it with a non-empty reason, then status moves to `Withdrawn`. The reason is recorded in the request's audit entry.
    *(Amended 2026-12-02. v1.0: only `Pending: Manager`, no reason.)*
17. internal-transfer-workflow.AC17 — Given a request in any other status, when the requesting Employee attempts to withdraw it, then the system rejects it with 409. A withdrawal without a reason gets 400.
    *(Amended 2026-12-02. v1.0: "any status other than `Pending: Manager`".)*
18. internal-transfer-workflow.AC18 — Given any request, while it is pending its status is always displayed as `Pending: [Stakeholder]` or On Hold. Pending statuses include:
    - `Pending: Receiving Manager`;
    - `Pending: Transfer` (`AC25`), which names the pending action rather than a single stakeholder but is still HR's turn to act.

    Once resolved, it shows its terminal status: `Rejected`, `Withdrawn`, `Completed` or `Cancelled – Employee Inactive`. A request is *active* in any `Pending: …` status or On Hold.
    *(Amended 2026-09-20 — extended to explicitly cover `Pending: Transfer`. Gate 1 re-confirmed 2026-09-20 by Test Reviewer — see `gate-reviews/gate1-review-internal-transfer-workflow.md`, "Re-confirmation — AC13/AC14/AC18/AC22 amendments and new AC25". *(Stale "needs re-confirmation" label corrected 2026-12-02.)*)*
    *(Amended 2026-12-02 — added `Pending: Receiving Manager`, On Hold and `Cancelled – Employee Inactive`, and defined "active".)*
19. internal-transfer-workflow.AC19 — Given the requesting Employee, when they request their own request's status/history/pending stakeholders, then the system returns that data.
    - **Currently-relevant stakeholder.** Given the currently-relevant assigned stakeholder for that specific request (Manager/HR/Payroll/IT/Facilities, using the identical per-role eligibility rule already defined by `AC21`–`AC23`), the system also returns that data. **(Amended 2026-12-02)** This includes:
      - the posting's current hiring manager while the request is in `Pending: Receiving Manager` or On Hold;
      - HR while the request is `Completed` and not yet synced.
    - **Historical actor.** Given a Manager/HR/Payroll/IT/Facilities user who has personally, previously acted on this specific request (an `AuditLog` entry exists for this request with their own `actorId`), the system also returns that data. This access is permanent, regardless of current status, and read-only: no action panel is implied or granted by this clause, and each action endpoint's own eligibility, unchanged, is what actually gates any action.
    - **Everyone else.** Given any other non-Admin role, or Admin, the system rejects with 403.

    *(Amended 2026-09-20 — the original wording rejected even the legitimately assigned stakeholder, discovered while building `stakeholder-panel-ui.T06`'s Manager Decision panel: a Manager could never view the one request they're assigned to decide on. The carve-out deliberately reuses `AC21`–`AC23`'s already-defined eligibility rule rather than inventing a new one, and preserves the "no Admin carve-out" rule from `AC24`'s precedent. Gate 1 re-confirmed 2026-09-20 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`.)*
    *(Amended again 2026-09-21, via `HOTFIX-2026-0921-stakeholder-lost-view-after-action` — the "currently-relevant" carve-out above only ever covered a stakeholder who has **not yet** acted; the moment they did act, status moved on and they lost all view access to a request they were legitimately involved in, surfacing as a real bug reported from actual usage ("Something went wrong loading your request" immediately after approving). Added a historical-actor clause, scoped to the specific person via the audit trail (not their whole role) — least-privilege, and precisely what the audit trail already proves. Explicitly read-only: does not grant or imply any action eligibility, which stays exactly as each action endpoint already independently enforces. Gate 1 re-confirmed 2026-09-21 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`.)*
    *(Amended 2026-12-02 — hiring manager and HR-before-Sync added to the currently-relevant clause.)*
20. internal-transfer-workflow.AC20 — Given an Employee, when they request `API10`, then the system returns every request they've submitted, regardless of status.
21. internal-transfer-workflow.AC21 — Given a Manager, when they request `API10`, then the system returns:
    - requests currently assigned to them (`assignedManagerId`) with status `Pending: Manager`;
    - **(New 2026-12-02)** requests in `Pending: Receiving Manager` or On Hold whose posting's current hiring manager is the caller;
    - additionally, given that same Manager has personally, previously acted on a specific request (an `AuditLog` entry exists for that request with their own `actorId`), that request too — permanently, regardless of current status, read-only, the identical historical-actor carve-out `AC19` already defines for the detail view.

    *(Amended 2026-09-21, via `HOTFIX-2026-0921-stakeholder-lost-view-after-action` — this list is `AC2c`'s only navigation path into the detail screen, so `AC19`'s historical-actor carve-out for `API02` was reachable in theory but undiscoverable in practice: a stakeholder who'd acted on a request could no longer find it in "My Requests" to click into it. Gate 1 re-confirmed 2026-09-21 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`.)*
    *(Amended 2026-12-02 — the receiving-stage clause is added.)*
22. internal-transfer-workflow.AC22 — Given an HR user, when they request `API10`, then the system returns:
    - every request in `Pending: HR`;
    - every request in `Pending: Transfer`;
    - **(New 2026-12-02)** every request in `Completed` not yet synced;
    - additionally, given that same HR user has personally, previously acted on a specific request (an `AuditLog` entry exists for that request with their own `actorId`), that request too — permanently, regardless of current status, read-only, the identical historical-actor carve-out `AC19` already defines for the detail view.

    *(Amended 2026-09-20 — previously "every request in `Pending: Payroll, IT, Facilities` whose Payroll/IT/Facilities tasks are all `Completed`"; simplified to the new status directly, per `AC25`. Gate 1 re-confirmed 2026-09-20.)*
    *(Amended again 2026-09-21, via `HOTFIX-2026-0921-stakeholder-lost-view-after-action` — same historical-actor gap as `AC21`'s amendment above. Gate 1 re-confirmed 2026-09-21 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`.)*
    *(Amended 2026-12-02 — unsynced `Completed` requests are added so HR can find the Sync action.)*
23. internal-transfer-workflow.AC23 — Given a Payroll, IT, or Facilities user, when they request `API10`, then the system returns only requests in `Pending: Payroll, IT, Facilities` where that role's own task status is still `Pending`; additionally, given that same user has personally, previously acted on a specific request (an `AuditLog` entry exists for that request with their own `actorId`), the system also includes that request — permanently, regardless of current status, read-only, the identical historical-actor carve-out `AC19` already defines for the detail view.
    *(Amended 2026-09-21, via `HOTFIX-2026-0921-stakeholder-lost-view-after-action` — same historical-actor gap as `AC21`'s amendment above. Gate 1 re-confirmed 2026-09-21 — see `gate-reviews/gate1-review-internal-transfer-workflow.md`.)*
24. internal-transfer-workflow.AC24 — Given an Admin, when they request `API10`, then the system rejects with 403.
25. internal-transfer-workflow.AC25 — Given a request in `Pending: Payroll, IT, Facilities` whose Payroll, IT, and Facilities tasks all become `Completed` (regardless of completion order), then its status automatically moves to `Pending: Transfer`, signaling that HR's final step (`AC13`) is now the only remaining action.
    *(Added 2026-09-20 — introduced at explicit user direction during `stakeholder-panel-ui.T11`'s Gate 2 review, closing a real gap: `API02`'s response had no field at all indicating individual task-completion progress, so the frontend's HR Final Mapping panel had no way to distinguish "all three tasks done, my turn" from "still waiting on Payroll/IT/Facilities" except by relying on the detail-view's own access-control side effect. This status makes that distinction a first-class, directly observable part of the request's own state. Gate 1 re-confirmed 2026-09-20 by Test Reviewer — see `gate-reviews/gate1-review-internal-transfer-workflow.md`, "Re-confirmation — AC13/AC14/AC18/AC22 amendments and new AC25". *(Stale "needs re-confirmation" label corrected 2026-12-02.)*)*
26. internal-transfer-workflow.AC26 — Given an application whose `postingId` matches no posting, then the system responds 404 `posting_not_found`. Given one for a CLOSED posting, it responds 409 `posting_closed`. Given one from an Employee failing any eligibility rule, it responds 409 `not_eligible` with the reasons from `transfer-eligibility-rules.AC6`. Two simultaneous applications from one Employee create at most one request (`transfer-eligibility-rules.AC7`). *(New 2026-12-02)*
27. internal-transfer-workflow.AC27 — Given a successful application, then in the same operation the posting's `hasApplications` becomes true, so its content is locked from then on (`internal-job-postings.AC7`). *(New 2026-12-02)*
28. internal-transfer-workflow.AC28 — Given a `Completed` request not yet synced, whose employee is an active Employee and whose posting's department is active with a Manager and Job Role active, when HR calls Sync (`API11`), then in one atomic update the employee's profile gets:
    - department, Job Role, location setup, office location, role overview and key responsibilities from the posting;
    - `managerId` = that department's current Manager;
    - `roleStartDate` = the request's `effectiveDate`.

    The request is marked synced with `syncedAt`, an audit entry is appended, and the system responds 200. *(New 2026-12-02)*
29. internal-transfer-workflow.AC29 — Given a Sync request, the system responds 409, changes nothing, and leaves Sync available for a later attempt, when:
    - the request is not `Completed` (`invalid_status`);
    - it is already synced (`already_synced`);
    - the employee is inactive (`employee_inactive`) or no longer an Employee (`not_an_employee`);
    - the posting's department is inactive (`department_inactive`) or has no Manager (`department_has_no_manager`);
    - its Job Role is inactive (`job_role_inactive`).

    *(New 2026-12-02)*
30. internal-transfer-workflow.AC30 — Given a user whose role is not HR, when they call Sync, then the system responds 403. *(New 2026-12-02)*
31. internal-transfer-workflow.AC31 — Given an Employee being deactivated (`user-management-console.AC25`), then in the same operation (`API12`):
    - every one of their active requests, and any `Completed` request not yet synced, moves to `Cancelled – Employee Inactive`;
    - every `Pending` Payroll, IT or Facilities task on those requests becomes `Cancelled`;
    - one audit entry per request is appended with the deactivating user as actor.

    A cancelled request can't be acted on further, and Sync is refused for it. *(New 2026-12-02)*
32. internal-transfer-workflow.AC32 — Given a department whose Manager is replaced (`user-management-console.AC27`), then in the same operation (`API13`):
    - every `Pending: Manager` request assigned to the outgoing Manager for an employee of that department is reassigned to the incoming Manager;
    - every `Pending: Receiving Manager` or On Hold request for that department's postings is from then on actionable only by the incoming Manager;
    - one audit entry per affected request records the replacing user as actor and the outgoing and incoming Managers.

    No other request changes. *(New 2026-12-02)*
33. internal-transfer-workflow.AC33 — Given two state-changing actions on the same request that race (e.g. a withdrawal and a Manager decision), then the first to complete wins. The later one responds 409 `invalid_status` with the request's current status and changes nothing. *(New 2026-12-02)*
34. internal-transfer-workflow.AC34 — Given a same-department transfer, where the employee's current Manager is also the posting's hiring manager, then that Manager first approves or rejects at `Pending: Manager` (`API03`). Only after approval do they evaluate at `Pending: Receiving Manager` (`receiving-manager-evaluation.API01`). An approval never also counts as the evaluation. *(New 2026-12-02)*
35. internal-transfer-workflow.AC35 — Given `API02`, then the `applicant` object (employee code, name, email, phone, job title, department, hire date, role start date, and *tenureDays* = today in IST minus `roleStartDate`) is included only for:
    - the request's assigned Manager;
    - the posting's current hiring manager;
    - HR.

    It is omitted for the requesting Employee, Payroll, IT and Facilities. No caller can edit the application or its Effective Date. *(New 2026-12-02)*
36. internal-transfer-workflow.AC36 — Given any caller allowed by `AC19`, including Payroll, IT and Facilities, then `API02` includes the posting's details (`posting` object), so roles without access to postings still see the posting inside the requests they work on (BRD-009). *(New 2026-12-02)*
37. internal-transfer-workflow.AC37 — Given an On Hold request whose hold has expired under `receiving-manager-evaluation.AC5`, then `API02`, `API09` and `API10` treat it as `Pending: Receiving Manager`. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| internal-transfer-workflow.UT01 | AC1 | Eligible Employee applies to an ACTIVE posting *(amended 2026-12-02)* | 201; status `Pending: Manager`; department and Job Role copied from the posting |
| internal-transfer-workflow.UT02 | AC2 | Application missing `effectiveDate`; application including `location` *(amended 2026-12-02)* | 400; `fields: ["effectiveDate"]`; 400; `fields: ["location"]` |
| internal-transfer-workflow.UT03 | AC3 | Manager attempts to submit a transfer request | 403 |
| internal-transfer-workflow.UT04 | AC4 | Manager approves a `Pending: Manager` request *(amended 2026-12-02)* | Status → `Pending: Receiving Manager` |
| internal-transfer-workflow.UT05 | AC5 | Manager rejects with a reason | Status → `Rejected` |
| internal-transfer-workflow.UT06 | AC6 | Manager rejects with no reason | 400 |
| internal-transfer-workflow.UT07 | AC7 | HR approves a `Pending: HR` request whose employee's tenure is now under 90 days *(amended 2026-12-02)* | Status → `Pending: Payroll, IT, Facilities`; 3 tasks created; no tenure refusal |
| internal-transfer-workflow.UT08 | AC8 | HR rejects with a reason | Status → `Rejected` |
| internal-transfer-workflow.UT09 | AC9 | Attempt to resume a `Rejected` request | No resume path exists; new request required |
| internal-transfer-workflow.UT10 | AC10 | Payroll marks its task "No Action Needed" | Payroll task → `Completed`; IT/Facilities unaffected |
| internal-transfer-workflow.UT11 | AC11 | IT completes its task | IT task → `Completed`; others unaffected |
| internal-transfer-workflow.UT12 | AC12 | Facilities completes its task | Facilities task → `Completed`; others unaffected |
| internal-transfer-workflow.UT13 | AC13 | HR performs the final step on a `Pending: Transfer` request *(amended 2026-12-02)* | Status → `Completed`; employee profile unchanged |
| internal-transfer-workflow.UT14 | AC14 | HR attempts the final step while still `Pending: Payroll, IT, Facilities` (IT task not yet `Completed`) | 409 |
| internal-transfer-workflow.UT15 | AC15 | Request reaches `Completed` | Employee sees in-app confirmation |
| internal-transfer-workflow.UT16 | AC16 | Employee withdraws an On Hold request with a reason *(amended 2026-12-02)* | Status → `Withdrawn`; reason in audit entry |
| internal-transfer-workflow.UT17 | AC17 | Employee attempts withdrawal on a `Pending: Payroll, IT, Facilities` request; withdrawal without a reason *(amended 2026-12-02)* | 409; 400 |
| internal-transfer-workflow.UT18 | AC18 | Request status rendered while pending, On Hold, and resolved | Matches `Pending: [Stakeholder]`, On Hold, or a terminal status |
| internal-transfer-workflow.UT19 | AC19 | Manager (not the requester, and not the assigned Manager for this specific request) requests its detail | 403 |
| internal-transfer-workflow.UT19a | AC19 | The assigned Manager requests detail of a `Pending: Manager` request assigned to them | 200; returns detail (HR/Payroll/IT/Facilities equivalents deferred to whichever task first needs them, per `AC19`'s amendment note) |
| internal-transfer-workflow.UT19b | AC19 | The posting's hiring manager requests detail of a `Pending: Receiving Manager` request | 200 |
| internal-transfer-workflow.UT20 | AC20 | Employee with 2 requests (one `Completed`, one `Pending: Manager`) requests `API10` | Both returned |
| internal-transfer-workflow.UT21 | AC21 | Manager assigned to 1 of 2 `Pending: Manager` requests requests `API10` | Only the assigned one returned |
| internal-transfer-workflow.UT21a | AC21 | Manager who approved an `AuditLog`-recorded request now `Completed` requests `API10` | That request is included, read-only |
| internal-transfer-workflow.UT21b | AC21 | Hiring manager with one On Hold request for their posting requests `API10` | That request is included |
| internal-transfer-workflow.UT22 | AC22 | HR requests `API10` with one request in `Pending: HR` and one in `Pending: Transfer` | Both returned |
| internal-transfer-workflow.UT22a | AC22 | HR who performed the final step on an `AuditLog`-recorded request now `Completed` requests `API10` | That request is included, read-only |
| internal-transfer-workflow.UT22b | AC22 | HR requests `API10` with one unsynced and one synced `Completed` request (neither acted on by this HR user) | Only the unsynced one returned |
| internal-transfer-workflow.UT23 | AC23 | Payroll requests `API10` with one request whose `payrollTaskStatus` is `Completed` and one still `Pending` | Only the `Pending` one returned |
| internal-transfer-workflow.UT23a | AC23 | Payroll who completed their task on an `AuditLog`-recorded request now `Completed` requests `API10` | That request is included, read-only |
| internal-transfer-workflow.UT25 | AC25 | The last of the 3 parallel tasks (in any order) completes | Status → `Pending: Transfer` |
| internal-transfer-workflow.UT24 | AC24 | Admin requests `API10` | 403 |
| internal-transfer-workflow.UT26 | AC26 | Employee in cooling-off applies | 409 `not_eligible`; no request created |
| internal-transfer-workflow.UT27 | AC26 | Application to a CLOSED posting | 409 `posting_closed` |
| internal-transfer-workflow.UT28 | AC27 | First application to a posting | Posting `hasApplications` true |
| internal-transfer-workflow.UT29 | AC28 | HR syncs a valid `Completed` request with Effective Date 1 Jan 2027 | 200; profile department/Job Role/manager/location/role fields from the posting; `roleStartDate` 2027-01-01; synced |
| internal-transfer-workflow.UT30 | AC29 | HR syncs when the posting's department has no Manager | 409 `department_has_no_manager`; profile unchanged; Sync still available |
| internal-transfer-workflow.UT31 | AC29 | HR syncs an already synced request | 409 `already_synced` |
| internal-transfer-workflow.UT32 | AC30 | Admin calls Sync | 403 |
| internal-transfer-workflow.UT33 | AC31 | Employee with a `Pending: Payroll, IT, Facilities` request (IT task Completed) is deactivated | Request `Cancelled – Employee Inactive`; Payroll and Facilities tasks `Cancelled`; IT stays `Completed`; 1 audit entry |
| internal-transfer-workflow.UT34 | AC31 | Employee with an unsynced `Completed` request is deactivated | Request `Cancelled – Employee Inactive`; Sync → 409 `invalid_status` |
| internal-transfer-workflow.UT35 | AC32 | Department Manager replaced with one `Pending: Manager` and one On Hold request | First reassigned to the incoming Manager; second actionable only by the incoming Manager; 2 audit entries with outgoing/incoming recorded |
| internal-transfer-workflow.UT36 | AC33 | Employee withdraws while the Manager approves, simultaneously | One succeeds; the other 409 `invalid_status` |
| internal-transfer-workflow.UT37 | AC34 | Same-department request approved by the Manager at `Pending: Manager` | Status `Pending: Receiving Manager`; no scorecard exists |
| internal-transfer-workflow.UT38 | AC35 | Hiring manager and Payroll each request `API02` | `applicant` present with `tenureDays`; `applicant` absent |
| internal-transfer-workflow.UT39 | AC36 | IT user requests `API02` for a request whose IT task is pending | `posting` details included |
| internal-transfer-workflow.UT40 | AC37 | Employee withdraws a request whose hold expired yesterday | 200; `Withdrawn` |

## Explicitly Out of Scope
- **Failure or correction path** for the Payroll/IT/Facilities parallel tasks beyond Payroll's "No Action Needed" option. Not stated in SOW/BRD-001.
- **Notification behavior** on Manager/HR rejection, beyond the completion confirmation on success. Not stated.
- ~~Whether an Employee can hold more than one active transfer request concurrently.~~ *(Resolved 2026-12-02: one at a time, enforced by `transfer-eligibility-rules`.)*
- **HR assignment/routing logic** (which specific HR user reviews a given request). Not stated in SOW/BRD-001, so assumed as given context. Manager routing is resolved: see Context, "the assigned Manager".
- **SLA/escalation.** Out of scope project-wide (BRD-001 Decided; SOW §5, §9, §10).
- **Notifications** beyond the in-app completion confirmation (Email/SMS/Push). Out of scope project-wide (SOW §10).
- **Eligibility rules themselves.** Owned by `transfer-eligibility-rules`; this spec only calls the check. *(New 2026-12-02)*
- **Scorecards, deferral, hold lift and hold expiry.** Owned by `receiving-manager-evaluation`. *(New 2026-12-02)*
- **Posting management and visibility.** Owned by `internal-job-postings`. *(New 2026-12-02)*
- **The deactivation and manager-replacement operations themselves**, and who may run them. Owned by `user-management-console`; this spec defines only their effect on requests (`API12`, `API13`). *(New 2026-12-02)*
- **Effective Date rules** such as a minimum lead time, and the employee editing the request before the Manager acts. Not adopted (change request §Not Part of This Change). The Effective Date stays a valid date entered by the Employee, as in v1.0. *(New 2026-12-02)*
- **HR cancelling an approved transfer**, and blocking a transfer that reaches its Effective Date with tasks incomplete. Not adopted. *(New 2026-12-02)*
- **The Stakeholder Panel screens** for applying, withdrawing with a reason, Sync and the applicant panel. Owned by `stakeholder-panel-ui`'s 2026-12-02 amendment. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Server-side authorization.** Role-based authorization is enforced server-side for every endpoint in this spec, via `rbac-api-security`'s contract (Security Posture).
- **No personal data in logs.** Payroll's salary/compensation/tax fields, and the applicant profile data returned by `API02`, must never appear in logs (Security Posture). *(Amended 2026-12-02: applicant data added.)*
- **Untrusted input.** MongoDB is the sole approved datastore. No client-supplied object may be passed unvalidated into a Mongoose query filter (Security Posture / Architectural Constraints).
- **Independent tasks.** The workflow engine must support Payroll/IT/Facilities as three independently completable tasks, none blocking another (Architectural Constraints; `AC10`–`AC12` above implement this directly). Cancellation under `AC31` changes only tasks still `Pending`.
- **Audit dependency.** Every transition in this spec, including Sync, cancellation and handover, is logged by `transfer-audit-trail`. It's not re-decided here, just noted as a dependency.
- **Test-first** applies to every new state-changing operation (apply, withdraw with reason, final step, Sync, `API12`, `API13`) and to every race covered by `AC33` and `AC26` (Testing Discipline). *(New 2026-12-02)*
- **Contract stability.** `API01`, `API02`, `API03`, `API04`, `API08`, `API09` and `API10` change payloads, responses or behaviour. Under the Versioning Rules this needs a spec revision and a new Gate 1 pass, which this v1.1 is. *(New 2026-12-02)*
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines).
