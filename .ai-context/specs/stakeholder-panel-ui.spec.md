# Spec: Stakeholder Panel UI

## Spec ID
stakeholder-panel-ui

## Status
Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/stakeholder-panel-ui.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/stakeholder-panel-ui.plan.md`, Sequencing steps 11–16. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-stakeholder-panel-ui.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendments of BRD-001, BRD-007 and BRD-008. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T13` stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 makes wrong, which new tasks must change along with its tests:*
- *the username Login field (`T01`)*
- *the free-choice Submit Request form (`AC3`)*
- *Withdraw shown only in `Pending: Manager`, with no reason (`AC5`)*
- *the final-mapping Manager selector (`AC9`)*
- *the "Submit Request" navigation link (`AC13`)*

*Earlier history: reopened `In QA` → `In Development` → `In QA` on 2026-09-21 via `T13`.)*

## Linked BRD
.ai-context/BRD.md#BRD-008

## Intent
Every role that takes part in the transfer workflow (Employee, Manager, HR, Payroll, IT, Facilities) needs screens to act on transfer requests without calling a REST API directly.

This spec builds the Stakeholder Panel UI (`architecture.md`'s module, backing BRD-001):
- **Login.** The shared email/password Login screen used by every role. Admin is then routed to `admin-panel-ui`.
- **Role-specific request screens**, each a thin consumption layer over an existing `internal-transfer-workflow` endpoint:
  - apply to a posting;
  - view own status;
  - approve or reject;
  - complete a task;
  - HR's final step and one-time Sync;
  - withdraw with a reason.

Screens owned by the new feature specs are reached from this panel's lists and navigation, but defined in those specs:
- the posting list and detail (`internal-job-postings`);
- the eligibility panel (`transfer-eligibility-rules`);
- the Receiving Manager evaluation screen (`receiving-manager-evaluation`).

(BRD-008; SOW §1, §7, §8.)

*(Amended 2026-12-02. v1.0: username login, free-choice submit form, final manager mapping with a selector, withdraw before Manager approval only.)*

## Context
- **Builds on:** `.ai-context/architecture.md` (Stakeholder Panel UI module; Client State section — TanStack Query for all server data). The session token is persisted to `localStorage` (AC1/AC2b) rather than held only in Zustand, because Zustand's in-memory state doesn't survive a page refresh. Zustand still holds the decoded role/identity for UI gating, sourced from the `localStorage`-persisted token.
- **Related:** `.ai-context/specs/internal-transfer-workflow.spec.md` (v1.1, In Peer Review) — the request-lifecycle screens consume `API01`–`API11`. `API10` (added 2026-09-19, after this spec's own Gate 1) is the discovery mechanism `AC2c` depends on. *(Amended 2026-12-02: `API11` Sync added.)*
- **Related:** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — the Login screen consumes `API02` (now `email` + `password`). Every other screen requires the resulting authenticated session, enforced server-side by that spec's contract. A user who is deactivated or changes role gets 401 on their next call (`rbac-api-security.AC14`), which `AC2b`'s existing 401 fallback already turns into a force-logout. *(Amended 2026-12-02)*
- **Related (New 2026-12-02):** `.ai-context/specs/internal-job-postings.spec.md`, `.ai-context/specs/transfer-eligibility-rules.spec.md` and `.ai-context/specs/receiving-manager-evaluation.spec.md` (all Draft v1.0) — own the Job Postings screen (`AC19`), the eligibility panel (`AC12`) and the Evaluate screen (`AC17`/`AC18`), which this panel links to.
- **Non-blocking navigation note** (Amended 2026-12-02 — the dependency runs from `admin-panel-ui` to this spec, not the reverse): `.ai-context/specs/admin-panel-ui.spec.md` is a sibling spec. An Admin authenticating through this spec's Login screen is routed there, and an HR user stays here and reaches that panel's HR screens through `AC13`'s links. These are navigation targets only. `admin-panel-ui` depends on this spec's Login and session handling, so this reference does not block this spec's Gate 1. The same fix was used for the earlier circular references (`status.md`, 2026-09-10).
- ~~Related: `user-management-console.spec.md` — the HR final-mapping screen needs the list of Managers to populate a selector, via that spec's `API04` filtered to `role: "Manager"`.~~ *(Removed 2026-12-02. The final step has no Manager selector, so this spec no longer reads user records.)*
- **Related:** `.ai-context/specs/application-constants-management.spec.md` (v1.1, In Peer Review) — status labels are imported from the frontend constants module. The v1.0 Location dropdown is gone with the free-choice form. *(Amended 2026-12-02)*

## API Contract
This spec exposes no new endpoints. It consumes the following contracts, whose payload shapes, status codes and exceptions are defined at their source and not restated here (sdd-methodology.md #11.2):

| Consumed | Screen | Notes |
|---|---|---|
| `rbac-api-security.API02` — POST /auth/login | Login | Shared entry point for all roles, including Admin. `email` + `password`. *(Amended 2026-12-02)* |
| `internal-transfer-workflow.API01` — POST /transfer-requests | Apply (from a posting's detail view) | Employee only. Payload: `postingId`, `effectiveDate`, optional `reason`. *(Amended 2026-12-02. v1.0: the free-choice Submit Request form.)* |
| `internal-transfer-workflow.API02` — GET /transfer-requests/{id} | Request view (every role) | Returns `actionHistory`, `pendingStakeholders`, the posting, and, for reviewers, the applicant panel. This spec does not separately call `transfer-audit-trail.API02`. *(Amended 2026-12-02)* |
| `internal-transfer-workflow.API03` — manager-decision | Manager approve/reject | |
| `internal-transfer-workflow.API04` — hr-decision | HR approve/reject | |
| `internal-transfer-workflow.API05`/`API06`/`API07` — payroll/it/facilities-task | Task completion | Payroll's screen additionally offers "No Action Needed", per that endpoint's own contract. |
| `internal-transfer-workflow.API08` — hr-final-mapping | HR final step | No input; a single confirm action. *(Amended 2026-12-02. v1.0: Manager selector.)* |
| `internal-transfer-workflow.API09` — withdraw | Employee withdraw | Reason required. *(Amended 2026-12-02)* |
| `internal-transfer-workflow.API10` — GET /transfer-requests/mine | Own-requests / pending-actions list | Role-filtered server-side (added 2026-09-19, after this spec was first drafted — see `AC2c`). This is how every screen discovers *which* request(s) to show, before opening one via `API02`. |
| `internal-transfer-workflow.API11` — sync | HR Sync | *(New 2026-12-02)* |

## Acceptance Criteria
1. stakeholder-panel-ui.AC1 — Given valid credentials, when a user submits the one shared Login form with their **email** and password (there is exactly one login endpoint — no separate Admin login screen exists), then `rbac-api-security.API02`'s `access_token` and `expires_in` are stored in `localStorage` (token itself, plus a computed `expiresAt = login time + expires_in`), and the user is routed to `admin-panel-ui` if their role is Admin or into this panel otherwise, based on the role decoded from the response.
   *(Amended 2026-12-02: email replaces username.)*
2. stakeholder-panel-ui.AC2 — Given invalid credentials, when a user submits the Login form, then the API's 401 is surfaced as an on-screen error and no session is established.
3. stakeholder-panel-ui.AC2b — Given a stored `expiresAt` that is in the past, when any subsequent API call is attempted (from either this spec's screens or `admin-panel-ui`'s), then the client force-logs-out — clears the stored token/`expiresAt` from `localStorage` and redirects to Login — without waiting for the API to reject the request. A 401 returned by an API call for any other reason triggers the same force-logout as a fallback. That includes the server refusing a deactivated or re-roled user under `rbac-api-security.AC14`.
   *(Amended 2026-12-02: v1.0's example "server invalidating the token before its stated expiry" replaced by the now-defined `AC14` case. No refresh mechanism exists, per `ADR-0001`.)*
4. stakeholder-panel-ui.AC2c — Given an authenticated user in any non-Admin role, when they land on their "My Requests" (Employee) or "Pending Actions" (Manager/HR/Payroll/IT/Facilities) screen, then `internal-transfer-workflow.API10` is called and its role-filtered results are listed. Each item links to the request view (`AC4`) or the role-specific action screen:
   - `AC6` for a Manager as current Manager;
   - `receiving-manager-evaluation.AC17`/`AC18` for a Manager as hiring manager;
   - `AC7`, `AC9` or `AC14` for HR;
   - `AC8` for Payroll, IT or Facilities.

   This is the only navigation path into those screens.
   *(Amended 2026-12-02: the evaluation and Sync destinations are added.)*
5. stakeholder-panel-ui.AC3 — Given an authenticated, eligible Employee viewing an ACTIVE posting's detail (`internal-job-postings.AC19`), when they submit the Apply form (Effective Date, optional reason), then `internal-transfer-workflow.API01` is called with that posting's `postingId`. A 400/403/404/409 response is shown on the form, not silently dropped; for `not_eligible`, each reason is shown in plain language. The Apply form is not offered while the eligibility panel (`transfer-eligibility-rules.AC12`) shows not eligible.
   *(Amended 2026-12-02. v1.0: a standalone Submit Request form with Department/BU, Location, Job Role and Effective Date.)*
6. stakeholder-panel-ui.AC4 — Given an authenticated Employee viewing their own request (reached from `AC2c`'s list), then `internal-transfer-workflow.API02`'s status, posting details, action history and pending stakeholders are displayed. Where scorecards exist, they appear in the applicant view only (`receiving-manager-evaluation.AC13`).
   *(Amended 2026-12-02: posting details and applicant-view scorecards.)*
7. stakeholder-panel-ui.AC5 — Given an authenticated Employee viewing their own request while it is in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`, then a Withdraw action is available. It requires a reason before it calls `API09`. For every other status it is not shown — a UX convenience only, not a substitute for the API's own 409 enforcement (Non-Functional Constraints).
   *(Amended 2026-12-02. v1.0: `Pending: Manager` only, no reason.)*
8. stakeholder-panel-ui.AC6 — Given an authenticated Manager viewing a request assigned to them in `Pending: Manager` (reached from `AC2c`'s list), then the read-only applicant panel (`internal-transfer-workflow.AC35`) and the posting are displayed, and Approve/Reject actions calling `API03` are available. Reject requires a reason to be entered before the action can be submitted, mirroring the API's own required-reason contract.
   *(Amended 2026-12-02: applicant panel and posting shown.)*
9. stakeholder-panel-ui.AC7 — Given an authenticated HR user viewing a request in `Pending: HR` (reached from `AC2c`'s list), then the applicant panel, including tenure shown as information only, the posting, and the full scorecards are displayed. Approve/Reject actions calling `API04` are available, with the same required-reason-on-reject behavior as AC6.
   *(Amended 2026-12-02: applicant panel, tenure as information, scorecards.)*
10. stakeholder-panel-ui.AC8 — Given an authenticated Payroll, IT or Facilities user viewing a request in `Pending: Payroll, IT, Facilities` (reached from `AC2c`'s list), then the posting details are displayed and a Complete-task action calling that role's own endpoint (`API05`/`API06`/`API07`) is available. Payroll's screen additionally offers "No Action Needed". A task shown as `Cancelled` offers no action.
    *(Amended 2026-12-02: posting details; `Cancelled` tasks.)*
11. stakeholder-panel-ui.AC9 — Given an authenticated HR user viewing a request in `Pending: Transfer` (reached from `AC2c`'s list), then a Complete Transfer action calling `API08` is available. It takes no input; there is no Manager selector.
    *(Amended 2026-12-02. v1.0: a final-mapping screen with a Manager selector from `user-management-console.API04`.)*
10. stakeholder-panel-ui.AC10 — Given no authenticated session, when a user attempts to navigate to any screen in this spec other than Login, then the client redirects to Login.
11. stakeholder-panel-ui.AC11 — Given an authenticated session (any role, in either this panel or `admin-panel-ui`), a Logout control is available at all times; when clicked, the client clears the stored token/`expiresAt` from `localStorage` (same clearing behavior as the force-logout in `AC2b`, triggered voluntarily rather than by expiry/401) and redirects to Login.
12. stakeholder-panel-ui.AC12 — Given the application's root route (`/`), when a user visits it, then the client checks for a valid (non-expired) session: with none, it redirects to Login; with one, it redirects to the role's home page (`admin-panel-ui`'s `/dashboard` for Admin, `/my-requests` otherwise) — the exact same role-routing decision `AC1` already makes on a fresh login, reused rather than re-derived. The same already-authenticated redirect also applies to Login itself — a user who navigates there directly while already holding a valid session is redirected to their home page rather than shown the form again.
    *(Added 2026-09-20 — closes a real, previously-unnoticed gap: the root route was never assigned to any spec, so `/` was still the unmodified Next.js scaffold page, with no path at all from the bare site URL into either panel. Not a new capability requiring a fresh BRD entry — a small extension of `BRD-008`'s already-resolved session/redirect behavior (the same decision `AC1` already makes), applied to two more entry points. By explicit user instruction, recorded as a spec amendment only, no BRD change.)*
13. stakeholder-panel-ui.AC13 — Given an authenticated user in this panel, a navigation bar is available at all times, with these links:
    - **every role:** "My Requests" / "Pending Actions" (`AC2c`'s list);
    - **Employee:** "Job Postings" (`internal-job-postings.AC19`, with the eligibility panel);
    - **Manager:** "Job Postings" (the postings they may see);
    - **HR:** links to the Admin Panel's User Management, Department Management and Job Postings screens (`admin-panel-ui.AC8`).

    Payroll, IT and Facilities get no postings link.
    *(Added 2026-09-21 — same origin as `admin-panel-ui.AC12`: no screen in this spec had ever linked to any other, so a user could only move between screens by typing URLs directly. Recorded as a spec amendment only, no BRD change, same reasoning as `AC12`.)*
    *(Amended 2026-12-02 — the Employee's "Submit Request" link becomes "Job Postings"; Manager and HR links added.)*
14. stakeholder-panel-ui.AC14 — Given an authenticated HR user viewing a `Completed` request that is not yet synced (reached from `AC2c`'s list), then a "Sync employee info" action calling `internal-transfer-workflow.API11` is available. On success the request shows as synced and the action disappears. On a 409, the specific reason (e.g. `department_has_no_manager`) is shown and the action stays available. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| stakeholder-panel-ui.UT01 | AC1 | Login submitted with a valid Employee email and password *(amended 2026-12-02)* | Session established; routed into the Stakeholder Panel, not Admin Panel |
| stakeholder-panel-ui.UT01b | AC1 | Login submitted with valid Admin credentials | Session established; routed to `admin-panel-ui` |
| stakeholder-panel-ui.UT02 | AC2 | Login submitted with an invalid password | On-screen error shown; no session established |
| stakeholder-panel-ui.UT02b | AC2b | Stored `expiresAt` is in the past, then an API call is attempted | Call is not sent (or its result is ignored); `localStorage` cleared; redirected to Login |
| stakeholder-panel-ui.UT02c | AC2b | Stored `expiresAt` is still in the future, but the API responds 401 (e.g. user deactivated) | Same force-logout behavior triggered by the 401 fallback |
| stakeholder-panel-ui.UT02d | AC2c | Manager with 1 pending-decision request lands on "Pending Actions" | API10 called; 1 item listed, linking to the Manager decision screen |
| stakeholder-panel-ui.UT02e | AC2c | Hiring manager with 1 `Pending: Receiving Manager` request lands on "Pending Actions" | Item links to the Evaluate screen |
| stakeholder-panel-ui.UT03 | AC3 | Eligible Employee submits the Apply form on a posting *(amended 2026-12-02)* | API01 called with that `postingId`, `effectiveDate` and `reason` |
| stakeholder-panel-ui.UT03b | AC3 | API01 returns 409 `not_eligible` with `cooling_off` | Plain-language cooling-off reason shown on the form |
| stakeholder-panel-ui.UT04 | AC4 | Own-request view rendered for a request with a scorecard and history *(amended 2026-12-02)* | Status, posting, history and pending stakeholders shown; scorecard without text fields |
| stakeholder-panel-ui.UT05 | AC5 | Own-request view rendered for a request in `Pending: Payroll, IT, Facilities` *(amended 2026-12-02)* | Withdraw action not shown |
| stakeholder-panel-ui.UT05b | AC5 | Employee withdraws an On Hold request without entering a reason | Submission blocked client-side before API09 is called |
| stakeholder-panel-ui.UT06 | AC6 | Manager attempts to submit Reject with no reason entered | Submission blocked client-side before API03 is called |
| stakeholder-panel-ui.UT07 | AC7 | HR approves a request in `Pending: HR` | API04 called with `decision: "approve"`; applicant panel with tenure shown |
| stakeholder-panel-ui.UT08 | AC8 | Payroll marks their task "No Action Needed" | API05 called with that option |
| stakeholder-panel-ui.UT09 | AC9 | HR opens a `Pending: Transfer` request *(amended 2026-12-02)* | Complete Transfer action with no Manager selector; API08 called with no payload |
| stakeholder-panel-ui.UT10 | AC10 | No session present, a request-detail route requested | Redirected to Login |
| stakeholder-panel-ui.UT11 | AC11 | Authenticated user clicks Logout | `localStorage` cleared; redirected to Login |
| stakeholder-panel-ui.UT12 | AC12 | No session visits `/` | Redirected to `/login` |
| stakeholder-panel-ui.UT12b | AC12 | Admin session visits `/` | Redirected to `/dashboard` |
| stakeholder-panel-ui.UT12c | AC12 | Non-Admin session visits `/` | Redirected to `/my-requests` |
| stakeholder-panel-ui.UT12d | AC12 | Already-authenticated session visits `/login` directly | Redirected to the role's home page, form not shown |
| stakeholder-panel-ui.UT13 | AC13 | Authenticated Employee views any screen *(amended 2026-12-02)* | Nav links to My Requests and Job Postings; no Submit Request link |
| stakeholder-panel-ui.UT13b | AC13 | Authenticated IT user views any screen *(amended 2026-12-02)* | Nav links to Pending Actions only |
| stakeholder-panel-ui.UT13c | AC13 | Authenticated HR user views any screen | Nav includes links to Admin Panel User Management, Department Management and Job Postings |
| stakeholder-panel-ui.UT14 | AC14 | HR syncs a request and API11 returns 409 `department_has_no_manager` | Reason shown; Sync action still available |
| stakeholder-panel-ui.UT14b | AC14 | HR syncs successfully | Request shown as synced; Sync action no longer shown |

## Explicitly Out of Scope
- **Registering new users, or any User/Department/Job Role management screen.** Owned by `admin-panel-ui.spec.md`. HR reaches those screens there.
- **Viewing requests the viewer has no access to.** Each role sees only its own requests (Employee) or those its role currently has access to (`internal-transfer-workflow.AC19`). The unrestricted, any-request detail view is `admin-panel-ui.AC3`, Admin-only.
- **The Job Postings screen, the eligibility panel and the Evaluate screen.** Owned by `internal-job-postings`, `transfer-eligibility-rules` and `receiving-manager-evaluation`. This spec only links to them and hosts the Apply form (`AC3`). *(New 2026-12-02)*
- **Token refresh** (silently renewing an about-to-expire token without forcing re-login). `ADR-0001` leaves this undecided project-wide, and this spec doesn't invent one. On expiry the only behavior is force-logout (AC2b), never a silent refresh.
- **General server-side token revocation** before natural expiry. `ADR-0001` defines no revocation mechanism, and a force-logout (AC2b) only clears the client's copy. **Exception (2026-12-02):** the server now refuses deactivated or re-roled users (`rbac-api-security.AC14`), and this client reacts to that 401 through `AC2b`.
- **Notifications** of any kind (email/SMS/push, or an in-app toast beyond the on-screen result of the action just taken). Out of scope project-wide (SOW §10).
- **SLA/escalation indicators** (e.g., "this request has been pending N days"). No SLA mechanism exists anywhere in this project (BRD-001 Decided).
- **Editing a submitted request**, or HR cancelling an approved one. Not adopted on 2026-12-02. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Storing the JWT in `localStorage` is an explicit, accepted decision, not an oversight.** `localStorage` is readable by any script running on the page, so this carries real XSS exposure that an in-memory-only or `httpOnly`-cookie approach would avoid. constitution.md's Security Posture doesn't prohibit this choice, and no XSS-specific mitigation beyond React's own default output-escaping is decided here. Flagged plainly so this trade-off is visible at Gate 1, not discovered later.
- **Client-side gating is UX only.** Role and session gating (AC3, AC5, AC6–AC9 and AC14's action visibility, AC10) is a convenience, never a substitute for the server-side enforcement each consumed endpoint already performs (Security Posture). Every screen must handle a 401/403/409 response from its own API calls regardless of the client-side gate. *(Amended 2026-12-02: AC3, AC14.)*
- **No client-side logging of personal data.** No employee personal, compensation or assessment data is logged client-side. Payroll's task-completion screen must never log the salary/compensation/tax fields it may display, and the applicant panel and scorecards must not be logged either (Security Posture, carried from `internal-transfer-workflow` and `receiving-manager-evaluation`). *(Amended 2026-12-02.)*
- **Data fetching.** All server data fetching goes through TanStack Query via custom hooks. No component fetches directly or uses `useEffect` for API calls (Architectural Constraints).
- **Approved stack only.** Next.js App Router, React functional components, TypeScript strict mode, Tailwind CSS + shadcn/ui, Zustand for session/UI state only (Architectural Constraints).
- **Testing.** Jest + React Testing Library; no snapshot-only tests for logic-bearing components (Testing Discipline). No numeric coverage floor is set project-wide, and this spec does not invent one.
- **No invented numbers.** constitution.md states no numeric latency or performance target yet, and this spec does not invent one (Non-Functional Baselines).
