# Spec: Receiving Manager Evaluation

## Spec ID

receiving-manager-evaluation

## Status

Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/receiving-manager-evaluation.plan.md`.)*

*(Plan drafted 2026-12-02 — `plans/receiving-manager-evaluation.plan.md`, Sequencing steps 1–6. Awaiting plan review.)*

*(Gate 1: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-receiving-manager-evaluation.md`.)*

## Linked BRD

.ai-context/BRD.md#BRD-010

## Intent

When the current Manager approves a transfer request, it moves to `Pending: Receiving Manager`. At that point the hiring manager of the posting it applied to must evaluate the candidate with a fixed scorecard and one of four recommendations:
- STRONG_APPROVE or APPROVE_WITH_PLAN sends the request to HR.
- DO_NOT_RECOMMEND rejects it permanently.
- DEFER puts it On Hold.

**On Hold.** A request comes back to evaluation at 00:00 IST, 14 calendar days after the deferral date, or earlier if the hiring manager lifts the hold with a reason. A request can be deferred at most 3 times.

**Scorecards.** Each scorecard is final once submitted, and every scorecard is kept.

**Visibility.** The applicant sees only the numbers and the recommendation. Everyone else with access to the request sees the full scorecard.

## Context

- **Builds on:** `.ai-context/architecture.md` (Workflow Engine Service). This adds a stage to the transfer-request state machine. Whether evaluations live in a new `Evaluations` collection or embedded on the request is a plan-stage choice.
- **Related (blocking):** `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) — the posting's `hiringManagerId` identifies the evaluator.
- **Related (blocking):** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — `AC4` amended grants Managers the evaluate, defer and lift-hold actions, and `AC14` refuses inactive users.
- **Related (blocking):** `.ai-context/specs/application-constants-management.spec.md` (v1.1, In Peer Review) — the On Hold length (14), deferral limit (3), handover risk levels (Low, Medium, High) and the time zone (Asia/Kolkata).
- **Related (non-blocking — that spec's amendment depends on this one):** `.ai-context/specs/internal-transfer-workflow.spec.md`. Its 2026-12-02 amendment (change request §C2, C3, C8, C9) owns:
  - the transition into `Pending: Receiving Manager` after current-Manager approval;
  - withdrawal from `Pending: Receiving Manager` and On Hold;
  - the hiring manager's queue (`API10`) and request-detail access (`AC19`);
  - the read-only applicant panel.

  This spec relies on that access rule ("everyone with access to the request") without redefining it.
- **Related (non-blocking — that spec's amendment depends on this one):** `.ai-context/specs/transfer-audit-trail.spec.md`. This spec writes three new action types through its append path: an evaluation submitted, a deferral, and an early lift. If `AuditLogs` can't hold the lift reason, that spec's amendment must add the field.
- **Related (non-blocking):** `.ai-context/specs/user-management-console.spec.md` (v1.1) — `AC27` moves waiting requests to a new Manager when a department's Manager is replaced. The evaluator here is always the posting's *current* hiring manager, so no handover logic is needed in this spec, and the deferral count stays on the request.
- **API contract (if consuming an external one):** None.

## API Contract

All endpoints need an authenticated caller. With no valid identity they return `401 { "error": { "code": "UNAUTHENTICATED", "message": "string" } }` (`rbac-api-security.AC1`, `AC14`).

**On Hold expiry rule (applies to every endpoint and every read of the request).** From 00:00 IST on `holdUntil`, an On Hold request is treated as `Pending: Receiving Manager` for every read and action. `holdUntil` is the deferral date (in IST) plus 14 calendar days. How the status change is applied is a plan-stage decision.

**Full scorecard object:**

```json
{
  "id": "string",
  "sequence": "number (1 for the first scorecard on this request, 2 for the next, …)",
  "techSkills": "integer 1–5",
  "problemSolving": "integer 1–5",
  "learningAgility": "integer 1–5",
  "collaboration": "integer 1–5",
  "averageRating": "number (one decimal place, rounded half up)",
  "overallRating": "integer 1–5",
  "strengths": "string",
  "skillGaps": "string | null",
  "handoverRiskLevel": "Low | Medium | High | null",
  "handoverRiskNote": "string | null",
  "generalComments": "string | null",
  "recommendation": "STRONG_APPROVE | APPROVE_WITH_PLAN | DEFER | DO_NOT_RECOMMEND",
  "submittedBy": "string",
  "submittedByName": "string",
  "submittedAt": "string (ISO timestamp)",
  "holdUntil": "string (ISO date) | null (set only when recommendation is DEFER)",
  "liftedEarly": { "by": "string", "at": "string (ISO timestamp)", "reason": "string" } | null
}
```

**Applicant view of a scorecard:** the same object with only `id`, `sequence`, the four ratings, `averageRating`, `overallRating`, `recommendation`, `submittedAt` and `holdUntil`. `strengths`, `skillGaps`, `handoverRiskLevel`, `handoverRiskNote`, `generalComments`, `submittedBy`, `submittedByName` and `liftedEarly` are omitted.

### receiving-manager-evaluation.API01 — POST /transfer-requests/{id}/evaluations (submit a scorecard)

**Request payload:**

```json
{
  "techSkills": "integer 1–5",
  "problemSolving": "integer 1–5",
  "learningAgility": "integer 1–5",
  "collaboration": "integer 1–5",
  "overallRating": "integer 1–5",
  "strengths": "string (1–2,000 characters)",
  "skillGaps": "string (up to 2,000; required, 1–2,000, for APPROVE_WITH_PLAN)",
  "handoverRiskLevel": "Low | Medium | High (optional)",
  "handoverRiskNote": "string (optional, up to 2,000)",
  "generalComments": "string (up to 2,000; required, 1–2,000, for APPROVE_WITH_PLAN)",
  "recommendation": "STRONG_APPROVE | APPROVE_WITH_PLAN | DEFER | DO_NOT_RECOMMEND"
}
```

**Success response (201):**

```json
{
  "evaluation": "<full scorecard object>",
  "request": { "id": "string", "status": "Pending: HR | Rejected | On Hold", "deferralCount": "number", "holdUntil": "string (ISO date) | null" }
}
```

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Any rating missing, not an integer, or outside 1–5; `strengths` missing, empty or over 2,000 characters; any optional text over 2,000 characters; `handoverRiskLevel` not one of the three values; `recommendation` missing or unknown; APPROVE_WITH_PLAN without non-empty `skillGaps` and `generalComments`; or the payload includes a system field (`averageRating`, `sequence`, `submittedBy`, `submittedAt`, `holdUntil`) | `{ "error": "validation_error", "fields": ["<each invalid field>"] }` |
| 403 | Caller's role is not Manager, or the caller is not the current hiring manager of the posting this request applied to | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no transfer request | `{ "error": "not_found" }` |
| 409 | The request is not in `Pending: Receiving Manager` (including when it is still On Hold, or another action changed its status first) | `{ "error": "invalid_status", "status": "<current status>" }` |
| 409 | `recommendation` is DEFER and the request has already been deferred 3 times | `{ "error": "deferral_limit_reached" }` |

### receiving-manager-evaluation.API02 — POST /transfer-requests/{id}/lift-hold (lift a hold early)

**Request payload:** `{ "reason": "string (1–2,000 characters)" }`

**Success response (200):** `{ "id": "string", "status": "Pending: Receiving Manager", "deferralCount": "number" }`

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | `reason` missing, empty or over 2,000 characters | `{ "error": "validation_error", "fields": ["reason"] }` |
| 403 | Caller's role is not Manager, or the caller is not the current hiring manager of the posting | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no transfer request | `{ "error": "not_found" }` |
| 409 | The request is not On Hold, including when the hold has already expired under the expiry rule | `{ "error": "invalid_status", "status": "<current status>" }` |

### receiving-manager-evaluation.API03 — GET /transfer-requests/{id}/evaluations (scorecard history)

**Request payload:** none.

**Success response (200):** `{ "deferralCount": "number", "holdUntil": "string (ISO date) | null", "evaluations": [ ... ] }`
- `evaluations` lists every scorecard for the request, in submission order (`sequence` ascending).
- The requesting Employee receives each scorecard in the applicant view.
- Every other caller with access to the request, as defined by `internal-transfer-workflow`'s access rule (`AC19`, amended per change request §C9), receives full scorecard objects.
- `holdUntil` is non-null only while the request is On Hold.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 403 | The caller has no access to the request under that rule | `{ "error": { "code": "FORBIDDEN", "message": "string" } }` |
| 404 | `{id}` matches no transfer request | `{ "error": "not_found" }` |

## Acceptance Criteria

1. receiving-manager-evaluation.AC1 — Given a request in `Pending: Receiving Manager`, when the current hiring manager of its posting submits a valid scorecard (API01) with STRONG_APPROVE or APPROVE_WITH_PLAN, then the scorecard is stored with `averageRating` calculated, the request moves to `Pending: HR`, and the system responds 201.
2. receiving-manager-evaluation.AC2 — Given the same, when the recommendation is DO_NOT_RECOMMEND, then the scorecard is stored, the request moves to `Rejected` permanently, and the system responds 201. That rejection counts as a cooling-off exit under BRD-011, which that spec enforces.
3. receiving-manager-evaluation.AC3 — Given the same, when the recommendation is DEFER and the request has been deferred fewer than 3 times, then:
   - the scorecard is stored;
   - the request moves to On Hold;
   - `deferralCount` increases by 1;
   - `holdUntil` is set to the deferral date (in IST) plus 14 calendar days;
   - the system responds 201.
4. receiving-manager-evaluation.AC4 — Given a request already deferred 3 times, when its hiring manager submits a scorecard with DEFER, then the system responds 409 `deferral_limit_reached` and stores nothing. STRONG_APPROVE, APPROVE_WITH_PLAN and DO_NOT_RECOMMEND remain available.
5. receiving-manager-evaluation.AC5 — Given an On Hold request, from 00:00 IST on its `holdUntil` date it is treated as `Pending: Receiving Manager` by every read and action of every role. Example: deferred at any time on 2 December, it is back in evaluation from 00:00 IST on 16 December. Its `holdUntil` becomes null, and its `deferralCount` is unchanged.
6. receiving-manager-evaluation.AC6 — Given an On Hold request before its `holdUntil`, when its hiring manager lifts the hold (API02) with a reason of 1–2,000 characters, then the request returns to `Pending: Receiving Manager`, the deferral still counts toward the limit of 3, the lift (who, when, reason) is recorded on that deferral's scorecard, and the system responds 200.
7. receiving-manager-evaluation.AC7 — Given a lift request on a request that is not On Hold, including one whose hold has already expired under AC5, then the system responds 409 `invalid_status` and changes nothing.
8. receiving-manager-evaluation.AC8 — Given any scorecard submission, then:
   - all five ratings must be integers from 1 to 5;
   - `strengths` is required, 1–2,000 characters;
   - `skillGaps`, `generalComments` and `handoverRiskNote` are at most 2,000 characters;
   - `handoverRiskLevel` is Low, Medium, High or absent;
   - for APPROVE_WITH_PLAN, `skillGaps` and `generalComments` are both required and non-empty.

   Otherwise the system responds 400 naming every invalid field and stores nothing.
9. receiving-manager-evaluation.AC9 — Given four ratings, then `averageRating` is their arithmetic mean rounded half up to one decimal place (e.g. 3, 4, 4, 4 → 3.8; 2, 2, 3, 3 → 2.5; 1, 2, 2, 2 → 1.8). It is calculated by the system, and supplying it returns 400.
10. receiving-manager-evaluation.AC10 — Given a user who is not a Manager, or a Manager who is not the current hiring manager of the request's posting, when they call API01 or API02, then the system responds 403 and changes nothing.
11. receiving-manager-evaluation.AC11 — Given a request in any status other than `Pending: Receiving Manager`, including On Hold before expiry, when a scorecard is submitted, then the system responds 409 `invalid_status` with the current status and stores nothing. When two submissions or actions race, the first wins and the later one gets this 409.
12. receiving-manager-evaluation.AC12 — Given a submitted scorecard, then no endpoint exists to edit or withdraw it. After a hold ends, by expiry or by lift, the hiring manager evaluates by submitting a new scorecard with the next `sequence`, and earlier scorecards are kept unchanged.
13. receiving-manager-evaluation.AC13 — Given the requesting Employee, when they request the scorecard history (API03), then each scorecard is returned in the applicant view. It includes the four ratings, `averageRating`, `overallRating`, `recommendation`, `submittedAt` and `holdUntil`, and leaves out every text field, the handover risk level, the evaluator's identity and the lift details.
14. receiving-manager-evaluation.AC14 — Given any other caller with access to the request under `internal-transfer-workflow`'s access rule, when they request the scorecard history, then every scorecard is returned in full. A caller without access gets 403.
15. receiving-manager-evaluation.AC15 — Given a department whose Manager is replaced (`user-management-console.AC27`) while a request for one of its postings is in `Pending: Receiving Manager` or On Hold, then the new Manager, as the posting's current hiring manager, is the only user who can submit a scorecard or lift the hold. The request's `deferralCount`, `holdUntil` and earlier scorecards are unchanged.
16. receiving-manager-evaluation.AC16 — Given a successful scorecard submission or early lift, then one audit entry is appended through `transfer-audit-trail` with the actor, actor role, timestamp and action:
    - evaluation submitted with its recommendation, or deferred, for API01;
    - hold lifted early, plus the reason, for API02.

    No audit entry contains a scorecard text field, the handover risk level or note, or any rating. The automatic return under AC5 has no actor and writes no audit entry.
17. receiving-manager-evaluation.AC17 — Given a hiring manager in the Stakeholder Panel viewing a request in `Pending: Receiving Manager` for their posting, then an Evaluate screen is available:
    - it shows the applicant panel (`internal-transfer-workflow` amendment), the posting, and earlier scorecards;
    - the scorecard form calls API01;
    - it shows the calculated average as the ratings are entered;
    - it marks skill gaps and general comments as required when APPROVE_WITH_PLAN is chosen;
    - it doesn't offer DEFER once `deferralCount` is 3;
    - any 400/403/409 response is shown on screen.
18. receiving-manager-evaluation.AC18 — Given a hiring manager viewing an On Hold request for their posting, then the screen shows `holdUntil` and a Lift hold action that requires a reason before calling API02. Given the applicant viewing their own request, the scorecard history is shown in the applicant view only.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| receiving-manager-evaluation.UT01 | AC1 | Hiring manager submits a valid STRONG_APPROVE scorecard | 201; request `Pending: HR`; `averageRating` calculated |
| receiving-manager-evaluation.UT02 | AC2 | Hiring manager submits DO_NOT_RECOMMEND | 201; request `Rejected` |
| receiving-manager-evaluation.UT03 | AC3 | First DEFER submitted on 2 Dec (IST) | 201; On Hold; `deferralCount` 1; `holdUntil` 16 Dec |
| receiving-manager-evaluation.UT04 | AC4 | DEFER submitted when `deferralCount` is 3 | 409; `deferral_limit_reached`; nothing stored |
| receiving-manager-evaluation.UT05 | AC5 | On Hold with `holdUntil` 16 Dec, read at 15 Dec 23:59 IST and at 16 Dec 00:00 IST | On Hold, then `Pending: Receiving Manager` |
| receiving-manager-evaluation.UT06 | AC6 | Hiring manager lifts a hold on 5 Dec with a reason | 200; `Pending: Receiving Manager`; `deferralCount` unchanged; lift recorded on the scorecard |
| receiving-manager-evaluation.UT07 | AC6 | Lift request with an empty reason | 400; `fields: ["reason"]` |
| receiving-manager-evaluation.UT08 | AC7 | Lift request after `holdUntil` has passed | 409; `invalid_status` |
| receiving-manager-evaluation.UT09 | AC8 | APPROVE_WITH_PLAN submitted without `generalComments` | 400; `fields: ["generalComments"]` |
| receiving-manager-evaluation.UT10 | AC8 | Scorecard with `techSkills` 4.5 | 400; `fields: ["techSkills"]` |
| receiving-manager-evaluation.UT11 | AC9 | Ratings 3, 4, 4, 4; then 2, 2, 3, 3 | `averageRating` 3.8; then 2.5 |
| receiving-manager-evaluation.UT12 | AC9 | Payload includes `averageRating` | 400; `fields: ["averageRating"]` |
| receiving-manager-evaluation.UT13 | AC10 | A Manager who is not the posting's hiring manager submits a scorecard | 403; nothing stored |
| receiving-manager-evaluation.UT14 | AC11 | Scorecard submitted for a request in `Pending: HR` | 409; `invalid_status`; status `Pending: HR` |
| receiving-manager-evaluation.UT15 | AC12 | After a lift, the hiring manager submits a second scorecard | 201; `sequence` 2; scorecard 1 unchanged |
| receiving-manager-evaluation.UT16 | AC13 | Applicant requests the scorecard history | Ratings, average, overall and recommendation only; no text fields, risk level, evaluator or lift details |
| receiving-manager-evaluation.UT17 | AC14 | HR requests the scorecard history; an unrelated Employee requests it | Full scorecards; 403 |
| receiving-manager-evaluation.UT18 | AC15 | Department Manager replaced while a request is On Hold; the old Manager tries to lift, then the new Manager lifts | 403; then 200; `deferralCount` unchanged |
| receiving-manager-evaluation.UT19 | AC16 | DEFER submitted, then lifted early | 2 audit entries (deferred; lifted with reason); neither contains ratings or scorecard text |
| receiving-manager-evaluation.UT20 | AC17 | Evaluate screen for a request with `deferralCount` 3 | DEFER not offered |
| receiving-manager-evaluation.UT21 | AC18 | Applicant opens their own request after an evaluation | Scorecard shown without text fields |

## Explicitly Out of Scope

- **Moving a request into `Pending: Receiving Manager`** after current-Manager approval, withdrawal from this stage and from On Hold, the hiring manager's queue, request-detail access, and the applicant panel. All owned by `internal-transfer-workflow`'s 2026-12-02 amendment (change request §C2, C3, C8, C9).
- **Cooling-off and other eligibility rules** after a DO_NOT_RECOMMEND rejection. Owned by BRD-011's spec.
- **The Manager-replacement operation.** Owned by `user-management-console` (`API08`). This spec only fixes who may act afterwards (`AC15`).
- **Overdue or SLA indicators**, reminders and escalation. Not adopted (BRD-010; BRD-001 "no SLA").
- **Interview scheduling.** Interviews happen outside the system (BRD-010).
- **Editing or withdrawing a submitted scorecard.** Not supported (BRD-010, decided 2026-12-02).
- **Changing the 14-day, 3-deferral or risk-level values** at runtime. These are code constants (BRD-005) with no settings screen.
- **The mechanism for applying hold expiry** (applied when the request is next read, or by a scheduled job). A plan-stage decision, tracked in `discovery-analysis.md`. This spec fixes only the observable behaviour (`AC5`).
- **An audit entry for the automatic return from hold.** It has no actor, and BRD-010 lists only evaluations, deferrals and early lifts as audited.
- **Notifications** to the applicant or HR. Out of scope project-wide (SOW §10).

## Non-Functional Constraints (from constitution.md)

- **Test-first** is mandatory for every state-changing operation in this spec: submit, defer, lift, and the expiry transition. Every schema rule (rating range and integer type, text lengths, the APPROVE_WITH_PLAN requirement, the deferral limit) needs a test proving it is enforced (Testing Discipline).
- **Server-side authorization** for every endpoint through `rbac-api-security`'s contract. The hiring-manager check is enforced at the API layer, never only by hiding the Evaluate screen (Security Posture).
- **Untrusted input.** No client-supplied object, including the `{id}` path value and every payload field, may be passed unvalidated into a Mongoose query filter (Security Posture).
- **No personal data in logs.** Scorecard content and ratings are personal assessment data. They must not appear in application logs at any level, and they are kept out of audit entries (`AC16`) (Security Posture).
- **Append-only audit.** Audit entries written here are never updated or deleted (Security Posture).
- **Constants, not configuration.** The 14-day length, the 3-deferral limit, the risk levels and the time zone are read from the constants modules, never hardcoded or stored as database configuration (Architectural Constraints).
- **Data fetching.** Client fetching for `AC17`/`AC18` goes through TanStack Query custom hooks (Architectural Constraints).
- **No invented numbers.** `constitution.md` sets no numeric coverage floor or latency/availability targets, and this spec invents none (Testing Discipline; Non-Functional Baselines).
- **Contract stability.** Once Approved, this API Contract changes only through a spec revision and a new Gate 1 pass (Versioning Rules).
