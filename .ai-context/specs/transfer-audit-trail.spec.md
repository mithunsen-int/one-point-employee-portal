# Spec: Transfer Request Audit Trail

## Spec ID
transfer-audit-trail

## Status
Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/transfer-audit-trail.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/transfer-audit-trail.plan.md`, Sequencing steps 4–5. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-transfer-audit-trail.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-006. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T04` stay as they are until new tasks implement v1.1. `AuditLog.ts` gains optional fields (`AC7`), and existing entries need no change because dev data is reset (change request §E).)*

## Linked BRD
.ai-context/BRD.md#BRD-006

## Intent
The system has no SLA or escalation mechanism, and a transfer request can remain pending indefinitely. An immutable, complete record of every actor, action and timestamp across the request's lifecycle is therefore the compensating control for accountability.

Every state-changing action on a transfer request appends an audit entry that can never be modified or deleted. This covers the actions in `internal-transfer-workflow` and `receiving-manager-evaluation`, and the cancellations and handovers triggered by `user-management-console`. The requesting Employee can retrieve the entries for their own request, and Admin can retrieve them for any request.

Some entries also carry a reason (withdrawals, early hold lifts) or the outgoing and incoming Manager (handovers). No entry ever carries scorecard text or ratings.

*(Amended 2026-12-02. v1.0: `internal-transfer-workflow` actions only, and actor/action/timestamp only.)*

## Context
- **Builds on:** `.ai-context/architecture.md` (Audit Logging Service module).
- **Related:** `.ai-context/specs/internal-transfer-workflow.spec.md` (v1.1, In Peer Review) — every transition it defines (`API01`–`API09`, `API11`–`API13`) is a source of audit entries here. This spec owns the storage and append contract. `internal-transfer-workflow.API02`'s `actionHistory` field is sourced from this spec's data, embedded inline for convenience; `transfer-audit-trail.API02` below is the same data as a standalone endpoint. *(Amended 2026-12-02: `API11`–`API13` added.)*
- **Related (New 2026-12-02):** `.ai-context/specs/receiving-manager-evaluation.spec.md` (Draft v1.0) — its `AC16` writes evaluation, deferral and early-lift entries through `API01`, with no scorecard text or ratings.
- **Related:** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — read access is gated per that spec's contract.
- **Related:** `.ai-context/specs/transfer-admin-oversight.spec.md` — consumes this spec's data for the Admin detailed-request view's full action history.
- **Non-blocking (New 2026-12-02):** `internal-transfer-workflow.AC19`'s historical-actor rule and `internal-job-postings.AC13`'s "was the assigned current Manager" rule both read these entries. A handover entry's recorded outgoing Manager (`AC10`) is how the latter is proven.

## API Contract

### transfer-audit-trail.API01 — Append an audit entry (cross-cutting, internal)
**Request payload:** N/A. Invoked internally by other services whenever they complete a state-changing operation on a transfer request: `internal-transfer-workflow`, `receiving-manager-evaluation`, and through `internal-transfer-workflow.API12`/`API13`, `user-management-console`. Not a client-facing endpoint.

**Behavior:** creates one entry recording:
- `actor` (user id and role)
- `action` (the transition that occurred)
- `timestamp`
- optionally `reason` (string)
- optionally `fromUserId` and `toUserId` (handovers)

No code path may update or delete an existing entry; the log is append-only.

*(Amended 2026-12-02: optional `reason`, `fromUserId`, `toUserId`; more callers.)*

### transfer-audit-trail.API02 — GET /transfer-requests/{id}/audit-log (read a request's audit entries)
**Success response (200):** `[{ "actor": "string", "action": "string", "timestamp": "string", "reason": "string | null", "fromUserId": "string | null", "toUserId": "string | null" }]`
*(Amended 2026-12-02: three optional fields added.)*

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 403 | Requested by anyone other than the requesting Employee or an Admin | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `id` does not match an existing transfer request | `{ "error": "not_found" }` |

## Acceptance Criteria
1. transfer-audit-trail.AC1 — Given any of these state-changing actions on a transfer request, when it completes successfully, then an audit entry recording the actor, the action and the timestamp is appended:
   - **`internal-transfer-workflow`:** apply, Manager decision, HR decision, any parallel task completion, the HR final step, Sync, withdrawal, cancellation on employee deactivation, and handover on Manager replacement;
   - **`receiving-manager-evaluation`:** scorecard submission (with its recommendation), deferral, and early hold lift.

   *(Amended 2026-12-02. v1.0: submit, Manager decision, HR decision, any parallel task completion, final mapping, withdrawal.)*
2. transfer-audit-trail.AC2 — Given an existing audit entry, no code path may update or delete it. Entries are append-only.
3. transfer-audit-trail.AC3 — Given the requesting Employee, when they request their own transfer request's audit log, then the system returns all entries for that request.
4. transfer-audit-trail.AC4 — Given an Admin, when they request any transfer request's audit log, then the system returns all entries for that request.
5. transfer-audit-trail.AC5 — Given a user with any role other than the requesting Employee or Admin, when they request a transfer request's audit log, then the system rejects the request with 403.
6. transfer-audit-trail.AC6 — Given a transfer request `id` that doesn't exist, when its audit log is requested, then the system responds 404.
7. transfer-audit-trail.AC7 — Given an append that supplies `reason`, `fromUserId` or `toUserId`, then the entry stores them and `API02` returns them. Given one that doesn't, those fields are `null`. *(New 2026-12-02)*
8. transfer-audit-trail.AC8 — Given a withdrawal (`internal-transfer-workflow.AC16`) or an early hold lift (`receiving-manager-evaluation.AC6`), then its entry carries the reason given. Manager and HR rejection reasons stay on the request as in v1.0, and are not duplicated here. *(New 2026-12-02)*
9. transfer-audit-trail.AC9 — Given a cancellation on employee deactivation (`internal-transfer-workflow.AC31`), then its entry's actor is the Admin or HR user who deactivated the employee, and its action names `Cancelled – Employee Inactive`. *(New 2026-12-02)*
10. transfer-audit-trail.AC10 — Given a handover on Manager replacement (`internal-transfer-workflow.AC32`), then its entry's actor is the Admin or HR user who made the replacement, `fromUserId` is the outgoing Manager, and `toUserId` is the incoming Manager. *(New 2026-12-02)*
11. transfer-audit-trail.AC11 — Given any entry written for `receiving-manager-evaluation`, then it contains no rating, no average, no scorecard text and no handover risk level or note. Its `action` names only the event and, for a submission, the recommendation. This keeps the applicant's restricted scorecard view (`receiving-manager-evaluation.AC13`) intact under `AC3`. *(New 2026-12-02)*
12. transfer-audit-trail.AC12 — Given an On Hold request returning to evaluation automatically at expiry (`receiving-manager-evaluation.AC5`), then no audit entry is written, because no actor performed it. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| transfer-audit-trail.UT01 | AC1 | Employee applies to a posting *(amended 2026-12-02: was "submits")* | Audit entry appended: actor=Employee, action="submitted", timestamp set |
| transfer-audit-trail.UT02 | AC1 | Manager approves a request | Audit entry appended: actor=Manager, action="approved", timestamp set |
| transfer-audit-trail.UT03 | AC2 | Attempt to modify or delete an existing audit entry directly | Rejected/not possible — no update or delete path exists |
| transfer-audit-trail.UT04 | AC3 | Requesting Employee reads their own request's audit log | 200; all entries returned |
| transfer-audit-trail.UT05 | AC4 | Admin reads another employee's request's audit log | 200; all entries returned |
| transfer-audit-trail.UT06 | AC5 | A different Employee (not the requester) attempts to read the audit log | 403 |
| transfer-audit-trail.UT07 | AC6 | Audit log requested for a non-existent request `id` | 404 |
| transfer-audit-trail.UT08 | AC1 | HR performs Sync | Entry appended: actor=HR, action names Sync |
| transfer-audit-trail.UT09 | AC7 | Entry appended without optional fields | `reason`, `fromUserId`, `toUserId` all null in `API02` |
| transfer-audit-trail.UT10 | AC8 | Employee withdraws with reason "Personal" | Entry `reason` = "Personal" |
| transfer-audit-trail.UT11 | AC9 | HR deactivates an Employee with an active request | Entry actor = that HR user; action names `Cancelled – Employee Inactive` |
| transfer-audit-trail.UT12 | AC10 | Admin replaces a department's Manager, moving one request | Entry actor = Admin; `fromUserId` = outgoing; `toUserId` = incoming |
| transfer-audit-trail.UT13 | AC11 | Hiring manager submits an APPROVE_WITH_PLAN scorecard | Entry action names the submission and recommendation; no ratings or text present |
| transfer-audit-trail.UT14 | AC12 | An On Hold request's hold expires | No new audit entry |

## Explicitly Out of Scope
- **Audit logging for `user-management-console` or `org-structure-management` actions** (user, department and Job Role changes). Not mentioned anywhere in the SOW, and neither spec declares an audit requirement of its own. **Whether this spec's scope should extend to cover them is a genuinely open architectural question, not decided here.** *(Unchanged 2026-12-02. The cancellation and handover entries in `AC9`/`AC10` are transfer-request events triggered by those specs, not user or department audit.)*
- **Audit logging for job postings.** Not required by BRD-009; see `internal-job-postings.AC17`. *(New 2026-12-02)*
- **Retention period for audit records.** Not stated anywhere in BRD-006/SOW; per constitution.md, records are retained indefinitely absent a stated period.
- **Export of audit data.** Not stated. SOW's exclusion of "reporting/analytics beyond basic counts" suggests view-only, but this isn't explicit enough to treat as decided.
- **Whether the acting Manager or HR reviewer can view a request's full audit log**, as opposed to just performing their own action. Not stated, so scoped here to Employee (own) and Admin (any) only, per what BRD-006 and BRD-002 decided.
- **Hiding the early-lift reason from the applicant.** Under `AC3` the requesting Employee sees every entry, including an early lift's reason. BRD-010 hides only scorecard content from the applicant, so this spec doesn't hide the reason. If it should be hidden, that needs a BRD-010 decision first. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Append-only.** Audit records are immutable and append-only. No code path may update or delete an existing entry, only append new ones (Security Posture).
- **Minimal personal data.** Audit entries identify the actor by user ID and role, not by logging raw personal data beyond what accountability needs. Scorecard content never enters an entry (`AC11`) (Security Posture). *(Amended 2026-12-02: scorecard exclusion added.)*
- **Datastore.** MongoDB is the sole approved datastore (Architectural Constraints).
- **Server-side authorization.** Role-based authorization is enforced server-side for `API02`, via `rbac-api-security`'s contract (Security Posture).
- **Test-first.** The new optional fields need schema tests proving they are stored and that existing append-only protection still holds (Testing Discipline). *(New 2026-12-02)*
- **No invented numbers.** constitution.md states no numeric retention period, coverage floor, or latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines).
