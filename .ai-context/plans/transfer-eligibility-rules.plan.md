# Plan: Transfer Eligibility Rules

## Derived From
.ai-context/specs/transfer-eligibility-rules.spec.md (Status: Approved — Gate 1 by Test Reviewer, 2026-12-02)

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **Module home: Workflow Engine Service** (existing module, `architecture.md`). Eligibility decides whether a transfer request may begin, so it belongs with the request state machine. Code lives in its own folder, `src/services/eligibility/`. `architecture.md`'s Workflow Engine row is updated to name it.
- **One rule-evaluation function, two callers.** `evaluateEligibility(employeeId, { postingId?, now, session? })` in `src/services/eligibility/evaluateEligibility.ts` returns `{ eligible, reasons, tenureDays }`. It reads current data on every call, with no cache (`AC5`), and lists every failing rule, not just the first. It is called by:
  - `GET /eligibility` (`API01`, this plan);
  - `internal-transfer-workflow`'s apply endpoint, inside that endpoint's own transaction, at the moment of submission (`AC6`). The apply endpoint turns a non-empty `reasons` into `409 not_eligible`, using the reason objects exactly as returned.
- **API route (new):** `src/app/api/eligibility/route.ts`, `GET` = `API01`. It uses `withAuthorization("eligibility.viewOwn", …)` from `rbac-api-security`'s v1.1 plan (Employee only, `AC9`). The employee is always the authenticated caller; no employee id is ever taken from the request.
- **Shared organisation-date helper (new):** `src/services/time/organisationDate.ts`. It converts an instant to its calendar date in `organisationTimeZone` (`Asia/Kolkata`, from the constants module) using the built-in `Intl.DateTimeFormat`, and provides `addDays` and `diffInDays` on calendar dates. No new date library. `receiving-manager-evaluation`'s hold-expiry helper uses the same file (its plan is updated to say so), so the project has one definition of "today in IST".
- **How each rule reads data.** These are direct Mongoose reads, the project pattern, and all read-only:

  | Rule | Reads | Reason returned on failure |
  |---|---|---|
  | 1 — one active request | `TransferRequests` where `employeeId` is the caller and `isActive` is true | `active_request` with that request's id |
  | 2 — minimum tenure | `Users.roleStartDate`. *tenureDays* = today in IST − `roleStartDate`. Fails while < `minimumTenureDays` (90). | `minimum_tenure` with `eligibleFrom = roleStartDate + 90`. A missing `roleStartDate` fails with `eligibleFrom: null`. |
  | 3 — cooling-off | The caller's most recent request in `Rejected`, `Withdrawn` or `Cancelled – Employee Inactive`, by `endedAt`. *exitDate* = `endedAt` as an IST date. Fails while today − *exitDate* < `coolingOffDays` (5). | `cooling_off` with `eligibleFrom = exitDate + 5` |
  | 4 — same target (only when `postingId` is given) | The caller's most recent `Completed` request, by `completedAt`, compared on `departmentId` and `jobRoleId` with the posting's | `same_target` with the completed request's id |

- **Frontend (`AC12`).** New `EligibilityPanel` component and `useEligibility(postingId?)` TanStack Query hook in `src/modules/stakeholder-panel-ui/`, placed on the Job Postings list (no `postingId`) and on the posting detail page (with `postingId`) that `internal-job-postings`' plan builds. The panel shows eligible or not eligible, each reason in plain language, and its `eligibleFrom` date. The same hook's `eligible` flag is what `stakeholder-panel-ui`'s Apply form uses to hide itself. The server-side check at apply time (`AC6`) still applies regardless.

## Data Model

**No new collection.** This plan reads `TransferRequests`, `Users` and `JobPostings`, and writes nothing.

**Read contract this plan requires on `TransferRequests`** (owned by `internal-transfer-workflow`, which must add these in its v1.1 schema step, the same way `rbac-api-security.plan.md` v1.0 asserted its read contract on `Users`):

| Field / index | Requirement | Used for |
|---|---|---|
| `isActive` | Boolean. `true` while the request is in any `Pending: …` status or On Hold. Set to `false` in the same write as every move to a terminal status (`Rejected`, `Withdrawn`, `Completed`, `Cancelled – Employee Inactive`). That includes the Receiving Manager's DO_NOT_RECOMMEND rejection in `receiving-manager-evaluation`. An expired hold stays active. | Rule 1 |
| `endedAt` | Date. Set in the same write as every move to a terminal status, otherwise null. | Rule 3 (exit date) |
| `completedAt` | Already exists. Set on `Completed`. | Rule 4 (most recent completed) |
| `departmentId`, `jobRoleId` | Already exist. On v1.1 requests they are copied from the posting at apply time. | Rule 4 |
| **Partial unique index `{ employeeId: 1 }` where `isActive: true`** | At most one active request per employee, guaranteed by the database. Two applications at the same moment can't both be created (`AC7`): the second one hits a duplicate-key error, which the apply endpoint returns as `409 not_eligible` with `active_request`. The partial filter uses only equality on a boolean, which every supported MongoDB version accepts in a partial index. | `AC7` |

**Read contract on `Users`:** `roleStartDate` (Date). It's provided by `user-management-console` step 8 and reset by `internal-transfer-workflow`'s Sync (`AC10`). This plan treats the stored date's year, month and day as the calendar date the user entered, with no time-zone shift, because it's a date, not an instant.

**Read contract on `JobPostings`:** `departmentId`, `jobRoleId`, `status`, from `internal-job-postings` step 1.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | `API01`, the rule function and the date helper each get Red tests before implementation, including the IST/UTC date boundary (`UT04`) and every rule boundary. Apply-time refusal and the race (`UT11`, `UT12`) and the HR non-refusal (`UT13`) are tested in `internal-transfer-workflow`'s apply and HR tasks, which call this function. Those tests map to this spec's `AC6`–`AC8`. |
| Jest + RTL (Testing Discipline) | ✓ | Jest for the helper, function and route. RTL for `EligibilityPanel` (`UT17`). No snapshot-only tests. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | This plan adds no schema. The partial unique index it relies on is tested by `internal-transfer-workflow`'s schema task, where the index is defined. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | An employee's request history, dates and eligibility results are never logged. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | `eligibility.viewOwn` through the middleware, and the employee is always the token's user, never a parameter. The hidden Apply action is UX only; the apply endpoint re-checks (`AC6`). |
| MongoDB sole datastore (Architectural Constraints) | ✓ | Reads only, from existing collections. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | The only client input is `postingId`, which is validated as an ObjectId before use. Every other filter value comes from the verified token or the server. |
| Codebase constants (Architectural Constraints) | ✓ | 90, 5 and the time zone are read from the backend constants module, never hardcoded. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None. Dates use the built-in `Intl` API, with no new date library. The race guard is a standard MongoDB partial unique index. |
| TanStack Query / approved stack (Architectural Constraints) | ✓ | `useEligibility` is a TanStack Query hook, and the panel is a functional React component with Tailwind + shadcn/ui. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decision:**
- `API01` (`GET /eligibility`): Rate limit: **none, deferred.** It's an authenticated, Employee-only read of the caller's own data, a few indexed reads, internal user base, and no abuse vector beyond what authentication already gates.

## Explicitly Deferred

- **The apply endpoint, its `409 not_eligible` response, and the race handling.** Owned by `internal-transfer-workflow`'s plan, which calls `evaluateEligibility` and relies on the partial unique index above.
- **Maintaining `isActive` and `endedAt`** on every terminal move. Owned by `internal-transfer-workflow` and `receiving-manager-evaluation`, which perform those moves.
- **Removing the HR-stage tenure 409, and the HR applicant panel showing tenure.** Owned by `internal-transfer-workflow` (`AC8` here only requires the refusal to be gone).
- **The Apply form itself.** Owned by `stakeholder-panel-ui`. It reads this plan's hook.
- **Overrides and exceptions, PIP or other HR checks, and Admin/HR viewing another employee's eligibility.** Not in BRD-011.
- **Caching eligibility results.** Not built, because `AC5` requires current data on every request.
- **Notifications** when an employee becomes eligible again. Out of scope project-wide.

## Sequencing

1. **Organisation-date helper.** Add `src/services/time/organisationDate.ts`: the calendar date in `Asia/Kolkata` for an instant, `addDays` and `diffInDays`. Tests include 23:30 UTC (already the next day in IST), month ends and leap years. **Depends on** `application-constants-management` step 3 (`organisationTimeZone`). **Must be Merged before** `receiving-manager-evaluation` step 2, which uses it.
2. **`evaluateEligibility` rule function.** Rules 1–4 as tabled, returning every failing reason with `eligibleFrom` dates and `tenureDays`. Add `UT01`–`UT10`, `UT15`. Covers `AC1`–`AC5`, `AC10`. **Depends on** `internal-transfer-workflow`'s schema step (`isActive`, `endedAt`, the partial index, `postingId`), `user-management-console` step 8 (`roleStartDate`), and `internal-job-postings` step 1.
3. **`GET /eligibility` (`API01`).** Employee only, the caller's own data, optional `postingId` (400 invalid, 404 not found, 409 CLOSED), and `postingChecked`. Add `UT14`, `UT16`. Covers `AC5`, `AC9`, `AC11`. **Depends on** `rbac-api-security` step 10 (`eligibility.viewOwn`).
4. **`EligibilityPanel` and `useEligibility`.** Placed on the Job Postings list and detail pages, with reasons in plain language and their dates. Add `UT17`. Covers `AC12`. **Depends on** step 3 and `internal-job-postings` step 8 (the pages it goes on).
