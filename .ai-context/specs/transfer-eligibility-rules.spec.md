# Spec: Transfer Eligibility Rules

## Spec ID

transfer-eligibility-rules

## Status

Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/transfer-eligibility-rules.plan.md`.)*

*(Plan drafted 2026-12-02 — `plans/transfer-eligibility-rules.plan.md`, Sequencing steps 1–4. Awaiting plan review.)*

*(Gate 1: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-transfer-eligibility-rules.md`.)*

## Linked BRD

.ai-context/BRD.md#BRD-011

## Intent

When an Employee applies to a job posting, the system refuses the application, with no override, if any of four rules fails:
1. **One request at a time.** The Employee already has an active transfer request.
2. **Minimum tenure.** Fewer than 90 days have passed since their role start date.
3. **Cooling-off.** Fewer than 5 days have passed since their most recent rejection, withdrawal, or cancellation for inactivity.
4. **No repeat target.** The posting has the same department and Job Role as their most recent completed transfer.

Days are counted as calendar dates in IST.

Before applying, the Employee can see, at any time, whether they are eligible and which rule blocks them. The check runs when the request is made, against current data.

HR approval no longer re-checks eligibility.

## Context

- **Builds on:** `.ai-context/architecture.md` (Workflow Engine Service). The check is a read-only rule evaluation, used by the eligibility endpoint here and by the apply endpoint. It introduces no new collection.
- **Related (blocking):** `.ai-context/specs/user-management-console.spec.md` (v1.1, In Peer Review) — `roleStartDate` and the Employee role. Rule 2 reads them.
- **Related (blocking):** `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) — the posting's department, Job Role and status. Rule 4 and `API01`'s `postingId` read them.
- **Related (blocking):** `.ai-context/specs/application-constants-management.spec.md` (v1.1, In Peer Review) — minimum tenure (90), cooling-off period (5), the status list and the time zone (Asia/Kolkata).
- **Related (blocking):** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — `AC3` amended grants Employees "view own eligibility".
- **Related (non-blocking — that spec's amendment depends on this one):** `.ai-context/specs/internal-transfer-workflow.spec.md`.
  - This spec reads its transfer requests: status, Rejected/Withdrawn/Cancelled exits and their dates, and Completed requests with their target department and Job Role.
  - Its 2026-12-02 amendment (change request §C1, C2) must call this spec's check from the apply endpoint (`AC6`). It must also remove the tenure 409 from its HR decision endpoint (`API03`, `AC7`), as `AC8` here requires.
- **Related (non-blocking):** `.ai-context/specs/receiving-manager-evaluation.spec.md` (Draft v1.0) — its DO_NOT_RECOMMEND rejection is one of rule 3's exits.
- **API contract (if consuming an external one):** None.

## API Contract

All endpoints need an authenticated caller. With no valid identity they return `401 { "error": { "code": "UNAUTHENTICATED", "message": "string" } }` (`rbac-api-security.AC1`, `AC14`).

**Reason object** (used by API01 and by the apply refusal in `AC6`). One per failing rule:

```json
{ "rule": "active_request", "requestId": "string" }
{ "rule": "minimum_tenure", "eligibleFrom": "string (ISO date, IST)" }
{ "rule": "cooling_off", "eligibleFrom": "string (ISO date, IST)" }
{ "rule": "same_target", "completedRequestId": "string" }
```

### transfer-eligibility-rules.API01 — GET /eligibility (the caller's own eligibility)

**Query parameter:** optional `postingId`. When supplied, rule 4 is checked against that posting. When absent, only rules 1–3 are checked.

**Success response (200):**

```json
{
  "eligible": "boolean (true only if no checked rule fails)",
  "checkedAt": "string (ISO timestamp)",
  "postingChecked": "boolean (true when postingId was supplied)",
  "tenureDays": "number | null (days since roleStartDate; null if none recorded)",
  "reasons": ["<reason object>"]
}
```

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | `postingId` supplied but not a valid ID | `{ "error": "validation_error", "fields": ["postingId"] }` |
| 403 | Caller's role is not Employee | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `postingId` matches no posting | `{ "error": "posting_not_found" }` |
| 409 | `postingId` refers to a CLOSED posting | `{ "error": "posting_closed" }` |

## Acceptance Criteria

1. transfer-eligibility-rules.AC1 — Given an Employee with a transfer request in any `Pending: …` status or On Hold, then rule 1 fails with reason `active_request` naming that request. Requests in `Rejected`, `Withdrawn`, `Completed` or `Cancelled – Employee Inactive` never fail rule 1.
2. transfer-eligibility-rules.AC2 — Given an Employee, let *tenureDays* be today's date in IST minus their `roleStartDate`, counted in calendar days. Then rule 2 fails when *tenureDays* is less than 90, with reason `minimum_tenure` and `eligibleFrom` = `roleStartDate` + 90 days. Example: role start date 1 January 2026 → fails through 31 March 2026, passes from 1 April 2026. An Employee with no `roleStartDate` recorded fails rule 2, with `eligibleFrom` null.
3. transfer-eligibility-rules.AC3 — Given an Employee's most recent exit among these:
   - `Rejected`, by the current Manager, the Receiving Manager or HR;
   - `Withdrawn`;
   - `Cancelled – Employee Inactive`.

   Let *exitDate* be the IST calendar date it happened. Then rule 3 fails while today's date in IST minus *exitDate* is less than 5, with reason `cooling_off` and `eligibleFrom` = *exitDate* + 5 days. Example: withdrawn on 2 December → fails through 6 December, passes from 7 December. Only the most recent such exit counts.
4. transfer-eligibility-rules.AC4 — Given an Employee whose most recent `Completed` transfer request targeted department D and Job Role J, when eligibility is checked against a posting with department D and Job Role J, then rule 4 fails with reason `same_target` naming that completed request. This applies whether or not it is the same posting. A posting differing in department or Job Role passes rule 4. An Employee with no `Completed` request always passes rule 4.
5. transfer-eligibility-rules.AC5 — Given an Employee, when they request their eligibility (API01), then the rules are evaluated against current data at the time of the request, nothing is cached, and the response lists every failing rule, not only the first. With `postingId`, rules 1–4 are checked. Without it, rules 1–3 are checked and `postingChecked` is false. `eligible` is true only when `reasons` is empty.
6. transfer-eligibility-rules.AC6 — Given an Employee applying to an ACTIVE posting through `internal-transfer-workflow`'s apply endpoint (as amended per change request §C1), then rules 1–4 are evaluated against that posting at the moment of submission. If any rule fails, the apply endpoint responds `409 { "error": "not_eligible", "reasons": [<reason object>, …] }` and creates no request.
7. transfer-eligibility-rules.AC7 — Given two applications from the same Employee submitted at the same moment, then at most one transfer request is created. The other is refused under rule 1 with `not_eligible`, as `AC6` describes.
8. transfer-eligibility-rules.AC8 — Given a request reaching HR approval, then no eligibility rule is re-evaluated, and HR's approve/reject is never refused for tenure, cooling-off, one active request or same target. The 409 for fewer than 90 days in `internal-transfer-workflow.API03` is withdrawn by that spec's amendment.
9. transfer-eligibility-rules.AC9 — Given a user whose role is not Employee, when they call API01, then the system responds 403. Given one applying to a posting, the apply endpoint refuses them per `rbac-api-security.AC3`.
10. transfer-eligibility-rules.AC10 — Given an Employee whose `roleStartDate` was reset by HR Sync to a completed request's Effective Date (`internal-transfer-workflow` amendment), then rule 2 counts from that new date.
11. transfer-eligibility-rules.AC11 — Given API01 with a `postingId` that matches no posting, then the system responds 404 `posting_not_found`. Given one that refers to a CLOSED posting, it responds 409 `posting_closed`.
12. transfer-eligibility-rules.AC12 — Given an authenticated Employee in the Stakeholder Panel, then:
    - the Job Postings screen shows an eligibility panel from API01 without `postingId`;
    - each posting's detail view shows the panel from API01 with that `postingId`;
    - the panel shows eligible or not eligible, and for each failing rule a plain-language reason, with its `eligibleFrom` date where one exists;
    - the apply action is not offered while the panel shows not eligible. The server-side refusal in `AC6` still applies.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| transfer-eligibility-rules.UT01 | AC1 | Employee has a request in `Pending: Receiving Manager` | Not eligible; reason `active_request` with that request's ID |
| transfer-eligibility-rules.UT02 | AC1 | Employee's only request is On Hold | Not eligible; `active_request` |
| transfer-eligibility-rules.UT03 | AC2 | Role start date 1 Jan 2026; checked on 31 Mar 2026 and 1 Apr 2026 (IST) | Fails with `eligibleFrom` 2026-04-01; then passes |
| transfer-eligibility-rules.UT04 | AC2 | Check at 23:30 UTC on 31 Mar 2026, which is already 1 Apr in IST, for role start 1 Jan 2026 | Passes (IST date used) |
| transfer-eligibility-rules.UT05 | AC3 | Withdrawn on 2 Dec; checked on 6 Dec and 7 Dec | Fails with `eligibleFrom` 7 Dec; then passes |
| transfer-eligibility-rules.UT06 | AC3 | Rejected by the Receiving Manager 10 days ago, then withdrew another request 1 day ago | Fails `cooling_off` (most recent exit counts) |
| transfer-eligibility-rules.UT07 | AC4 | Most recent Completed request targeted dept D / Job Role J; check against a different posting with D / J | Fails `same_target` |
| transfer-eligibility-rules.UT08 | AC4 | Same history; check against a posting with D and a different Job Role | Passes rule 4 |
| transfer-eligibility-rules.UT09 | AC5 | Employee failing rules 2 and 3 at once | `eligible` false; both reasons listed |
| transfer-eligibility-rules.UT10 | AC5 | API01 without `postingId` for an Employee whose last Completed request matches some posting | `postingChecked` false; no `same_target` reason |
| transfer-eligibility-rules.UT11 | AC6 | Employee in cooling-off applies to an ACTIVE posting | 409 `not_eligible` with `cooling_off`; no request created |
| transfer-eligibility-rules.UT12 | AC7 | Two concurrent applications from one eligible Employee | One request created; the other 409 `not_eligible` with `active_request` |
| transfer-eligibility-rules.UT13 | AC8 | HR approves a request whose employee's tenure is now under 90 days (role start date edited after applying) | Approval succeeds; no eligibility refusal |
| transfer-eligibility-rules.UT14 | AC9 | Manager calls API01 | 403 |
| transfer-eligibility-rules.UT15 | AC10 | Sync sets role start date to an Effective Date 10 days ago | Fails `minimum_tenure`; `eligibleFrom` = Effective Date + 90 |
| transfer-eligibility-rules.UT16 | AC11 | API01 with the ID of a CLOSED posting | 409 `posting_closed` |
| transfer-eligibility-rules.UT17 | AC12 | Employee in cooling-off opens a posting's detail view | Panel shows not eligible with the cooling-off reason and date; apply not offered |

## Explicitly Out of Scope

- **The apply endpoint itself**, its payload, and which posting statuses it accepts. These are owned by `internal-transfer-workflow`'s 2026-12-02 amendment (change request §C1). This spec fixes only the eligibility check it must run and the refusal it must return (`AC6`, `AC7`).
- **HR's tenure display at approval and the reviewer's applicant panel.** Owned by `internal-transfer-workflow`'s amendment (change request §C8). This spec fixes only that HR approval is not refused for eligibility (`AC8`).
- **Overrides or exceptions** for any rule. BRD-011 decides "hard blocks, no overrides".
- **PIP, performance or other HR-policy checks** not named in BRD-011.
- **Admin or HR viewing another Employee's eligibility.** BRD-011 grants this view to the Employee only.
- **Changing 90, 5 or the time zone at runtime.** These are code constants (BRD-005) with no settings screen.
- **Notifications** when an Employee becomes eligible again. Out of scope project-wide (SOW §10).

## Non-Functional Constraints (from constitution.md)

- **Test-first** is mandatory for the eligibility check and for the refusal it causes at apply time. Every rule, its day boundaries and the IST date handling need tests proving they are enforced (Testing Discipline).
- **Server-side authorization and enforcement.** Authorization and the eligibility check are enforced server-side at the API layer. The panel and the hidden apply action in `AC12` never replace the check in `AC6` (Security Posture).
- **Untrusted input.** No client-supplied value, including `postingId`, may be passed unvalidated into a Mongoose query filter (Security Posture).
- **No personal data in logs.** An Employee's request history, dates and eligibility results must not appear in application logs (Security Posture).
- **Constants, not configuration.** The 90-day and 5-day values and the time zone are read from the constants modules, never hardcoded (Architectural Constraints).
- **Data fetching.** Client fetching for `AC12` goes through TanStack Query custom hooks (Architectural Constraints).
- **No invented numbers.** `constitution.md` sets no numeric coverage floor and no latency or availability targets, and this spec invents none (Testing Discipline; Non-Functional Baselines).
- **Contract stability.** Once Approved, this API Contract and the `not_eligible` refusal shape change only through a spec revision and a new Gate 1 pass (Versioning Rules).
