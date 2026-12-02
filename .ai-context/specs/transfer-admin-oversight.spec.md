# Spec: Transfer Administrative Oversight

## Spec ID
transfer-admin-oversight

## Status
Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/transfer-admin-oversight.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/transfer-admin-oversight.plan.md`, Sequencing steps 4–5. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-transfer-admin-oversight.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-002. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0. Merged `T01`–`T03` stay as they are until new tasks implement v1.1.)*

## Linked BRD
.ai-context/BRD.md#BRD-002

## Intent
Admin needs one consolidated view instead of tracking things manually:
- organizational headcounts of active users by role;
- total transfer request volume;
- a breakdown across every request status;
- the ability to inspect any individual request in full, including its posting, every Receiving Manager scorecard, its Sync state and its complete action history.

This is delivered through the Admin Panel's Dashboard and Transfer Request Monitoring screens, which stay Admin-only (BRD-002; SOW §2, §3.1.A.1, §3.1.A.5).

*(Amended 2026-12-02. v1.0: counts of all non-deleted users; six statuses; request fields and action history only.)*

## Context
- **Builds on:** `.ai-context/architecture.md`. No new service module; this spec is a read-only aggregation layer over the Workflow Engine Service (request data), User Management Service (role counts) and Audit Logging Service (action history), surfaced through Admin Panel UI.
- **Related:** `.ai-context/specs/internal-transfer-workflow.spec.md` (v1.1, In Peer Review) — the status breakdown reuses that spec's `AC18` status vocabulary (amended 2026-12-02), resolving BRD-002's original "which statuses" ambiguity rather than re-deciding it. The detailed view returns that spec's v1.1 request fields.
- **Related:** `.ai-context/specs/transfer-audit-trail.spec.md` (v1.1, In Peer Review) — the detailed view's full action history is that spec's `API02` data, surfaced here for Admin (already permitted by its `AC4`).
- **Related (New 2026-12-02):** `.ai-context/specs/receiving-manager-evaluation.spec.md` (Draft v1.0) — the detailed view includes every scorecard in full. Admin is not among the callers that spec's `API03` serves, because Admin is excluded from `internal-transfer-workflow.AC19`. BRD-010 says everyone else with access to the request sees the full scorecard, so Admin sees it here.
- **Related:** `.ai-context/specs/user-management-console.spec.md` (v1.1, In Peer Review) — role counts come from that spec's user records, counting active users only.
- **Related:** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — every endpoint here is Admin-only, per that spec's `AC9`.

## API Contract

### transfer-admin-oversight.API01 — GET /admin/dashboard (summary counts)
**Success response (200):**
```json
{
  "userCounts": { "Employee": 0, "HR": 0, "Manager": 0, "Payroll": 0, "IT": 0, "Facilities": 0 },
  "totalTransferRequests": 0,
  "statusBreakdown": {
    "Pending: Manager": 0, "Pending: Receiving Manager": 0, "On Hold": 0, "Pending: HR": 0,
    "Pending: Payroll, IT, Facilities": 0, "Pending: Transfer": 0,
    "Rejected": 0, "Withdrawn": 0, "Completed": 0, "Cancelled – Employee Inactive": 0
  }
}
```
`userCounts` counts active users only. `statusBreakdown` treats an On Hold request whose hold has expired (`receiving-manager-evaluation.AC5`) as `Pending: Receiving Manager`.
**Exceptions:** 403 if requested by any role other than Admin.

*(Amended 2026-12-02. v1.0: six statuses, which already missed `Pending: Transfer` from the 2026-09-20 workflow amendment, and non-deleted users.)*

### transfer-admin-oversight.API02 — GET /admin/transfer-requests (monitoring list)
**Success response (200):** `[{ "id": "string", "status": "string", "employeeId": "string", "postingId": "string", "submittedAt": "string" }]` — every transfer request, with no filtering or search (see Explicitly Out of Scope).
**Exceptions:** 403 if requested by any role other than Admin.

*(Amended 2026-12-02: `postingId` added.)*

### transfer-admin-oversight.API03 — GET /admin/transfer-requests/{id} (detailed view)
**Success response (200):**
```json
{
  "id", "status", "employeeId",
  "<request fields per internal-transfer-workflow.API02 v1.1, except applicant>",
  "evaluations": ["<full scorecard object per receiving-manager-evaluation>"],
  "actionHistory": [...]
}
```
- The request fields are `postingId`, `posting`, `effectiveDate`, `reason`, `deferralCount`, `holdUntil`, `synced`, `syncedAt` and the three task statuses.
- `actionHistory` comes from `transfer-audit-trail.API02`.

**Exceptions:** 403 (non-Admin — distinct from the stakeholder view in `internal-transfer-workflow.API02`), 404 (`id` not found).

*(Amended 2026-12-02. v1.0: request fields per the old `API01` payload, plus `actionHistory`.)*

## Acceptance Criteria
1. transfer-admin-oversight.AC1 — Given an Admin, when they request the dashboard, then the system returns counts of **active** Employee, HR, Manager, Payroll, IT and Facilities users. Inactive users are not counted.
   *(Amended 2026-12-02: "active" added, per BRD-002's amendment.)*
2. transfer-admin-oversight.AC2 — Given an Admin, when they request the dashboard, then the system returns the total transfer request count and a breakdown across every status defined in `internal-transfer-workflow.AC18` as amended 2026-12-02 (ten statuses, as in API01). An expired hold counts as `Pending: Receiving Manager`.
   *(Amended 2026-12-02. v1.0: AC18's v1.0 statuses.)*
3. transfer-admin-oversight.AC3 — Given a user with any role other than Admin, when they request the dashboard, then the system rejects the request with 403.
4. transfer-admin-oversight.AC4 — Given an Admin, when they request the transfer request monitoring list, then the system returns every transfer request with its current status and `postingId`.
   *(Amended 2026-12-02: `postingId`.)*
5. transfer-admin-oversight.AC5 — Given a user with any role other than Admin, when they request the monitoring list, then the system rejects the request with 403.
6. transfer-admin-oversight.AC6 — Given an Admin, when they request a specific transfer request's detailed view, then the system returns:
   - the request data, including posting details, deferral count, hold date and Sync state;
   - every Receiving Manager scorecard in full, text fields included;
   - its full action history.

   *(Amended 2026-12-02. v1.0: request data and action history.)*
7. transfer-admin-oversight.AC7 — Given a user with any role other than Admin, when they request a transfer request's detailed view via this endpoint, then the system rejects the request with 403.
8. transfer-admin-oversight.AC8 — Given a transfer request `id` that doesn't exist, when its detailed view is requested, then the system responds 404.

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| transfer-admin-oversight.UT01 | AC1 | Admin requests the dashboard with 3 active Employees, 1 inactive Employee, 1 HR, 2 Managers *(amended 2026-12-02)* | 200; Employee count 3; other counts match |
| transfer-admin-oversight.UT02 | AC2 | Admin requests the dashboard with requests in `Pending: Receiving Manager`, On Hold (one expired), and `Cancelled – Employee Inactive` *(amended 2026-12-02)* | 200; all ten keys present; expired hold counted under `Pending: Receiving Manager` |
| transfer-admin-oversight.UT03 | AC3 | Employee requests the dashboard | 403 |
| transfer-admin-oversight.UT04 | AC4 | Admin requests the monitoring list | 200; all requests returned with `postingId` |
| transfer-admin-oversight.UT05 | AC5 | Manager requests the monitoring list | 403 |
| transfer-admin-oversight.UT06 | AC6 | Admin requests the detail of a request with one DEFER scorecard *(amended 2026-12-02)* | 200; request data, full scorecard including `strengths`, and action history returned |
| transfer-admin-oversight.UT07 | AC7 | HR requests a specific request's detailed view via this endpoint | 403 |
| transfer-admin-oversight.UT08 | AC8 | Admin requests detail view for a non-existent request `id` | 404 |

## Explicitly Out of Scope
- **Filtering/search on the monitoring list** (by department, status, date range). Not stated in the SOW; `API02` returns every request unfiltered.
- **Real-time vs. on-demand refresh** for dashboard counts. Not stated; `API01` is a pull-based GET, not a push or streaming mechanism.
- **Reporting/analytics** beyond these basic counts. Out of scope project-wide (SOW §10), and the sister project's analytics were not adopted on 2026-12-02.
- **Export** of monitoring or dashboard data. Not mentioned anywhere in the SOW.
- **HR access to the Dashboard or Monitoring.** Stays Admin-only (BRD-002 amendment). *(New 2026-12-02)*
- **Counts of postings, departments or Job Roles** on the dashboard. Not stated in BRD-002. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Admin only.** Every endpoint in this spec is Admin-only, enforced server-side via `rbac-api-security`'s contract (Security Posture).
- **No extra personal data.** No employee personal or compensation data beyond what `internal-transfer-workflow`, `receiving-manager-evaluation` and `transfer-audit-trail` already expose is surfaced here. Scorecard content returned to Admin must not be logged (Security Posture). *(Amended 2026-12-02: scorecards.)*
- **No new collection.** MongoDB is the sole approved datastore. This spec reads from collections owned elsewhere (`TransferRequests`, `Users`, `AuditLogs`, `JobPostings`, and wherever scorecards are stored) (Architectural Constraints). *(Amended 2026-12-02.)*
- **Contract stability.** `API01`–`API03` change response shape. Under the Versioning Rules this needs a spec revision and a new Gate 1 pass, which this v1.1 is. *(New 2026-12-02)*
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines).
