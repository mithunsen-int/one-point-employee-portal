# Plan: Receiving Manager Evaluation

## Derived From
.ai-context/specs/receiving-manager-evaluation.spec.md (Status: Approved — Gate 1 by Test Reviewer, 2026-12-02)

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **Module home: Workflow Engine Service** (existing module, `architecture.md`). Evaluation is a stage of the transfer-request state machine, which that module owns. Code lives in its own folder, `src/services/evaluation/`. `architecture.md`'s Workflow Engine row is updated to name the stage.
- **API routes (new):**
  - `src/app/api/transfer-requests/[id]/evaluations/route.ts`: `POST` = `API01`, `GET` = `API03`.
  - `src/app/api/transfer-requests/[id]/lift-hold/route.ts`: `POST` = `API02`.
- **Authorization:**
  - `API01`/`API02` use `withAuthorization("transfer.evaluateAsHiringManager", …)` from `rbac-api-security`'s v1.1 plan (Manager), followed by the record-level check that the caller is the **current** `hiringManagerId` of the request's posting (`AC10`, `AC15`). That check reads `JobPostings` directly. Because it reads the current value, a Manager replacement needs no handover logic here.
  - `API03` calls `authenticateRequest`, then `internal-transfer-workflow`'s request-access helper (its amended `AC19`, which its v1.1 plan exposes as a function). The requesting Employee gets the applicant view; everyone else with access gets full scorecards; anyone else gets 403.
- **Decision — scorecards are stored inside the transfer request** (an `evaluations` subdocument array on `TransferRequests`), not in a separate collection.
  - **Why:** submitting a scorecard must, in one step, store it, change the status, increase `deferralCount` and set `holdUntil`, with the first concurrent action winning (`AC11`). Inside one document that is a single atomic `findOneAndUpdate` with a status filter, needing no multi-document transaction (so this plan does not depend on ADR-0003). Scorecards are never read except together with their request.
  - **Who owns the schema:** this plan defines the subdocument schema (`src/services/evaluation/evaluationSchema.ts`) and adds four fields to `TransferRequest.ts`, the schema `internal-transfer-workflow` owns. That plan must keep these fields and not redefine them.
- **Decision — hold expiry is applied when the request is next read, not by a scheduled job.** This is the plan-stage choice the spec and `discovery-analysis.md` left open.
  - **How it works:** when a request is deferred, the plan stores `holdUntil`, the IST calendar date (deferral date in IST plus 14 days), and `holdReleaseAt`, the exact moment 00:00 IST begins on that date, stored in UTC.
  - **Reads:** `src/services/evaluation/holdExpiry.ts` provides:
    - `effectiveStatus(request, now)`: an On Hold request with `holdReleaseAt <= now` reads as `Pending: Receiving Manager`, and its `holdUntil` reads as null (`AC5`);
    - Mongo filter helpers that let list and count queries classify requests the same way.
  - **Writes:** every write that acts on the request (submit here, withdraw in the workflow) uses a conditional filter that accepts either `Pending: Receiving Manager`, or On Hold with `holdReleaseAt <= now`. The expired hold is therefore saved as `Pending: Receiving Manager` by the first write that touches it.
  - **Why:** the project has no scheduled background jobs. A scheduler (cron, worker or hosted job) would be new infrastructure needing an ADR, and hosting isn't even decided. Checking at read time meets `AC5`'s "every read and action of every role from 00:00 IST" with no infrastructure, and without the delay a polling job would add.
  - **Consumers that must use these helpers instead of reading `status` directly:** `internal-transfer-workflow` (`API02`, `API09`, `API10`, its `AC37`), `transfer-admin-oversight` (`statusBreakdown`), and any "active request" check. On Hold is active either way, so the active set is unaffected.
- **Time zone without a new library:**
  - `holdUntil` is calculated by formatting the deferral moment in `organisationTimeZone` (`Asia/Kolkata`, from the constants module) with the built-in `Intl.DateTimeFormat`, then adding 14 (`onHoldDays`) calendar days.
  - `holdReleaseAt` is that date at 00:00 in `Asia/Kolkata`, converted to UTC. Asia/Kolkata has a fixed offset (UTC+05:30, no daylight saving), so the conversion is exact.
  - *(Amended 2026-12-02, after `transfer-eligibility-rules.plan.md`.)* The calendar-date conversion and day arithmetic come from the shared `src/services/time/organisationDate.ts`, defined by that plan's step 1, so the project has a single definition of "today in IST". `holdExpiry.ts` adds only the hold-specific logic.
- **Average rating:** computed on the server as the mean of the four ratings, rounded half up to one decimal (`Math.round(mean × 10) / 10`). A mean of four integers always ends in .00, .25, .50 or .75, and all of those are exact in binary floating point, so rounding never misbehaves. It is stored on the scorecard so it never changes later.
- **Audit (`AC16`):** after a successful submission or lift, one entry is appended through `transfer-audit-trail`'s existing `appendAuditLogEntry`. The `action` is `evaluated: <RECOMMENDATION>` or `deferred` for API01, and `hold lifted early` (with `reason`) for API02. No ratings or scorecard text ever go in. This follows the existing workflow transitions' pattern (request write, then audit append, without a transaction). If ADR-0003 is accepted and `internal-transfer-workflow`'s plan wraps transitions in transactions, this stage follows the same pattern.
- **Frontend (`AC17`, `AC18`)**, in the Stakeholder Panel, inside the existing request detail screen (`RequestDetail`), the same way the Manager/HR decision panels are:
  - new components `EvaluationPanel` (scorecard form, live average, required-field hints for APPROVE_WITH_PLAN, DEFER hidden once `deferralCount` reaches `maxDeferralsPerRequest`), `LiftHoldPanel` (shows `holdUntil`, requires a reason) and `ScorecardHistory` (full or applicant view, as the API returns it), in `src/modules/stakeholder-panel-ui/components/`;
  - TanStack Query hooks in `src/modules/stakeholder-panel-ui/hooks/`;
  - risk levels and the deferral limit imported from the frontend constants module.

## Data Model

**Fields added to `TransferRequests`** (owned by `internal-transfer-workflow`; added by this plan's step 1). Every rule is a Mongoose validator, an application-layer guarantee per `int-standards.nextjs.md`, and each gets a test proving it is enforced.

| Field | Type | Rule |
|---|---|---|
| `evaluations` | [Evaluation subdocument], default `[]` | Appended only; never edited or removed (`AC12`). |
| `deferralCount` | Number, default `0` | Minimum 0, maximum `maxDeferralsPerRequest` (3). Increased only by a DEFER submission. |
| `holdUntil` | Date (IST calendar date), default `null` | Set on DEFER. Cleared on lift, or treated as null once expired. |
| `holdReleaseAt` | Date (UTC instant), default `null` | 00:00 IST on `holdUntil`. Indexed together with `status` so list and count queries stay efficient. |

**Evaluation subdocument:**

| Field | Type | Rule |
|---|---|---|
| `sequence` | Number, required | 1, 2, 3, … in submission order. |
| `techSkills`, `problemSolving`, `learningAgility`, `collaboration`, `overallRating` | Number, required | Whole number from 1 to 5 (`AC8`). |
| `averageRating` | Number, required | Set by the server (`AC9`). |
| `strengths` | String, required | 1–2,000 characters. |
| `skillGaps`, `generalComments` | String, default `null` | Up to 2,000 characters. Both required and non-empty when `recommendation` is APPROVE_WITH_PLAN; this is a document-level validator on the subdocument. |
| `handoverRiskLevel` | String, default `null` | One of `handoverRiskLevels`, or null. |
| `handoverRiskNote` | String, default `null` | Up to 2,000 characters. |
| `recommendation` | String enum, required | `STRONG_APPROVE` \| `APPROVE_WITH_PLAN` \| `DEFER` \| `DO_NOT_RECOMMEND`. |
| `submittedBy` / `submittedAt` | ObjectId ref `User` / Date, required | |
| `holdUntil` | Date, default `null` | Copied onto a DEFER scorecard for history. |
| `liftedEarly` | `{ by: ObjectId, at: Date, reason: String (1–2,000) }`, default `null` | Set on that DEFER scorecard by `API02`. |

**Index:** `{ status: 1, holdReleaseAt: 1 }` on `TransferRequests`, used by the read-time expiry filters.

**Status values** `Pending: Receiving Manager` and `On Hold` come from the constants module's `transferRequestStatuses`, which `internal-transfer-workflow`'s schema adopts in its own step.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | Submit, defer, lift, the expiry behaviour, and history each get Red tests before implementation (`UT01`–`UT21`). |
| Jest + RTL (Testing Discipline) | ✓ | Jest for the schema, helpers and routes. RTL for `EvaluationPanel`, `LiftHoldPanel` and `ScorecardHistory`, with no snapshot-only tests. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | Every rule in the Data Model has a direct test, including the APPROVE_WITH_PLAN document validator and the `deferralCount` maximum. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | Ratings and scorecard text are never logged and never written to audit entries (`AC16`). |
| Role-based authorization enforced server-side (Security Posture) | ✓ | The middleware action, plus the current-hiring-manager check and the request-access helper, all at the API layer. The UI hides actions for convenience only. |
| Audit records immutable (Security Posture) | ✓ | Entries are only appended through `appendAuditLogEntry`. The automatic expiry writes none (`AC16`). |
| MongoDB sole datastore (Architectural Constraints) | ✓ | Fields and a subdocument on an existing collection. No new collection, datastore or scheduler. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | `{id}` is validated as an ObjectId. Every payload field is validated one by one, system fields are rejected with 400, and nothing from the body is spread into a filter or update. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None. Choosing read-time expiry over a scheduled job specifically avoids new infrastructure. Dates use the built-in `Intl` API, with no new date library. This plan doesn't depend on ADR-0003, because every state change is a single-document update. |
| Codebase constants (Architectural Constraints) | ✓ | 14 days, 3 deferrals, the risk levels and the time zone are read from the constants modules, never hardcoded. |
| TanStack Query / approved stack (Architectural Constraints) | ✓ | The three components use custom TanStack Query hooks, inside the existing request detail screen. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:**
- `API01` (submit scorecard): Rate limit: **none, deferred.** Authenticated and limited to the request's current hiring manager; at most a handful of submissions per request.
- `API02` (lift hold): Rate limit: **none, deferred.** Same reasoning as `API01`. It can only succeed on an On Hold request.
- `API03` (scorecard history): Rate limit: **none, deferred.** Authenticated read, limited to callers with access to the request; internal user base.

## Explicitly Deferred

- **Owned by `internal-transfer-workflow`:** moving a request into `Pending: Receiving Manager`, withdrawal from this stage and from On Hold, the hiring manager's queue (`API10`), the request-access helper and the applicant panel. This plan provides the expiry helpers those must use.
- **Cooling-off after DO_NOT_RECOMMEND.** Owned by `transfer-eligibility-rules`.
- **The Manager-replacement operation.** Owned by `user-management-console`. Nothing is needed here, because the evaluator is always the posting's current hiring manager.
- **A scheduled job for hold expiry.** Not built. Read-time expiry covers `AC5`. If hosting later provides a scheduler and someone wants expired holds saved proactively, that would be an additive change with its own ADR.
- **Not adopted:** overdue or SLA indicators, interview scheduling, and editing or withdrawing a submitted scorecard.
- **An audit entry for the automatic return from hold.** Not written (`AC16`).
- **Notifications.** Out of scope project-wide.

## Sequencing

1. **Evaluation data model.**
   - Add `src/services/evaluation/evaluationSchema.ts` (the subdocument with every validator) and the average-rating function.
   - Add `evaluations`, `deferralCount`, `holdUntil` and `holdReleaseAt` to `TransferRequest.ts`, with the `{ status, holdReleaseAt }` index.
   - Schema tests for every rule, and `UT11` for the average.
   - **Depends on** `application-constants-management` step 3 (risk levels, 14, 3, time zone), and on `internal-transfer-workflow`'s schema step adopting the v1.1 status list, so that `Pending: Receiving Manager`/`On Hold` are valid values.
2. **Hold-expiry helpers.** *(Amended 2026-12-02: uses `transfer-eligibility-rules` step 1's `organisationDate.ts`, so it depends on that step being Merged.)*
   - Add `src/services/evaluation/holdExpiry.ts` with:
     - `computeHoldUntil(deferredAt)` and `holdReleaseInstant(holdUntil)` (IST via `Intl`);
     - `effectiveStatus(request, now)`;
     - Mongo filter helpers for "effectively On Hold" and "effectively Pending: Receiving Manager".
   - Add `UT05`, including the 23:59/00:00 IST boundary, and a UTC-vs-IST date-boundary case.
   - **Must be Merged before** `internal-transfer-workflow` and `transfer-admin-oversight` tasks that read On Hold requests.
3. **`POST /transfer-requests/{id}/evaluations` (`API01`).**
   - Payload validation, and the current-hiring-manager check.
   - One atomic conditional update: accepts `Pending: Receiving Manager` or an expired hold; appends the scorecard; sets the new status (`Pending: HR`, `Rejected` or `On Hold`); on DEFER, increases `deferralCount` and sets `holdUntil`/`holdReleaseAt`, refusing when `deferralCount` is already 3.
   - *(Amended 2026-12-02, after `transfer-eligibility-rules.plan.md`.)* On DO_NOT_RECOMMEND, the same write also sets `isActive: false` and `endedAt: now`, the terminal-move fields `internal-transfer-workflow`'s schema defines. Without them, cooling-off (rule 3) and one-active-request (rule 1) would miss this rejection.
   - On no match, re-read to return 409 `invalid_status` or `deferral_limit_reached`. Then append the audit entry.
   - Add `UT01`–`UT04`, `UT09`, `UT10`, `UT12`–`UT15`, `UT18`, `UT19`.
   - Covers `AC1`–`AC4`, `AC8`–`AC12`, `AC15`, `AC16`.
   - **Depends on** `rbac-api-security` step 10 (`transfer.evaluateAsHiringManager`), `internal-job-postings` step 1 (`hiringManagerId`), and `internal-transfer-workflow`'s schema step (`postingId` on requests).
4. **`POST /transfer-requests/{id}/lift-hold` (`API02`).**
   - Reason validation and the current-hiring-manager check.
   - One atomic update: only an On Hold request whose `holdReleaseAt` is still in the future. It sets `Pending: Receiving Manager`, clears `holdUntil`/`holdReleaseAt`, and records `liftedEarly` on the latest DEFER scorecard; `deferralCount` is unchanged.
   - Append the audit entry with its `reason`.
   - Add `UT06`–`UT08`. Covers `AC6`, `AC7`, `AC16`.
   - **Depends on** `transfer-audit-trail`'s schema step (the `reason` field).
5. **`GET /transfer-requests/{id}/evaluations` (`API03`).** Access through `internal-transfer-workflow`'s request-access helper. The applicant view shows only the allowed fields; everyone else gets full scorecards. `deferralCount`, and `holdUntil` as of now (null once expired). Add `UT16`, `UT17`. Covers `AC13`, `AC14`. **Depends on** `internal-transfer-workflow` exposing its access helper.
6. **Stakeholder Panel evaluation screens.** `EvaluationPanel`, `LiftHoldPanel` and `ScorecardHistory`, wired into `RequestDetail` for the hiring manager and the applicant, with TanStack Query hooks. Add `UT20`, `UT21`. Covers `AC17`, `AC18`. **Depends on** steps 3–5, and on `stakeholder-panel-ui`'s task that routes the hiring manager's Pending Actions items to the request detail screen.
