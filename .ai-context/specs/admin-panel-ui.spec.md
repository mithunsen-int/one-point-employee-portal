# Spec: Admin Panel UI

## Spec ID
admin-panel-ui

## Status
Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/admin-panel-ui.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/admin-panel-ui.plan.md`, Sequencing steps 10–15. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-admin-panel-ui.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-008. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T10` stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 makes wrong, which new tasks must change along with its tests:*
- *delete actions on users, departments and Job Roles*
- *the `T10` Manager selector on Create User (the manager is now derived from the department)*
- *the Admin-only route gate for the User and Department screens*

*Earlier history: reopened `In QA` → `In Development` → `In QA` on 2026-09-21 via `T10`.)*

## Linked BRD
.ai-context/BRD.md#BRD-008

## Intent
Admin needs screens to use the oversight, user-management and org-structure capabilities this project already exposes as REST APIs. HR now needs some of those same screens too.

This spec builds the Admin Panel (`architecture.md`'s Admin Panel UI module). Each screen is a thin consumption layer over an existing API, and no new backend capability is introduced here.

| Screen | Admin | HR |
|---|---|---|
| Dashboard | ✓ | — |
| Transfer Request Monitoring (with request detail) | ✓ | — |
| User Management (including Manager replacement) | ✓ | ✓, limited to Employee, Manager, Payroll, IT and Facilities accounts |
| Department Management | ✓ | ✓ |
| Job Role Management | ✓ | — |
| Job Postings (built by `internal-job-postings.AC18`) | ✓ | ✓ |

(BRD-008; SOW §1, §7, §8; BRD-008's 2026-12-02 amendment.)

*(Amended 2026-12-02. v1.0: Admin-only screens; delete actions; hand-picked Manager on Create User.)*

## Context
- **Builds on:** `.ai-context/architecture.md` (Admin Panel UI module; Client State section — TanStack Query for all server data). Session/token handling (storage, expiry, force-logout) is owned entirely by `stakeholder-panel-ui.spec.md` (AC1/AC2b). This spec only consumes the resulting session, never re-implements the mechanism.
- **Related:** `.ai-context/specs/transfer-admin-oversight.spec.md` (v1.1, In Peer Review) — dashboard, monitoring list and detail-view screens consume `API01`–`API03` directly.
- **Related:** `.ai-context/specs/user-management-console.spec.md` (v1.1, In Peer Review) — the user-management screens consume `API01`–`API05`, `API07` (reactivate) and `API08` (manager replacement). *(Amended 2026-12-02)*
- **Related:** `.ai-context/specs/org-structure-management.spec.md` (v1.1, In Peer Review) — the Department and Job Role screens consume `API01`–`API04`, `API06`–`API09`, `API11` and `API12`. *(Amended 2026-12-02. `API05` was never set, so v1.0's department detail view had no API behind it.)*
- **Related (New 2026-12-02):** `.ai-context/specs/internal-job-postings.spec.md` (Draft v1.0) — the Job Postings screen is defined there (`AC18`). This spec only adds it to this panel's navigation and access rule.
- **Related:** `.ai-context/specs/rbac-api-security.spec.md` (v1.1, In Peer Review) — server-side enforcement is that spec's contract, not reimplemented here.
- **Related:** `.ai-context/specs/stakeholder-panel-ui.spec.md` (v1.1, In Peer Review) — owns the Login screen and session bootstrap. An Admin is routed here after login. HR lands in the Stakeholder Panel and reaches this panel's HR screens through links there (`stakeholder-panel-ui.AC13`).
- **Related:** `.ai-context/specs/application-constants-management.spec.md` (v1.1, In Peer Review) — the `locationSetup` values and the office-location list used by the user forms are imported from the frontend constants module. Departments and Job Roles are live data from `org-structure-management`. *(Amended 2026-12-02)*

## API Contract
This spec exposes no new endpoints. It consumes the following contracts, whose payload shapes, status codes and exceptions are defined at their source and not restated here (sdd-methodology.md #11.2):

| Consumed | Screen | Notes |
|---|---|---|
| `transfer-admin-oversight.API01` — GET /admin/dashboard | Dashboard | Admin only. |
| `transfer-admin-oversight.API02` — GET /admin/transfer-requests | Monitoring list | Admin only. |
| `transfer-admin-oversight.API03` — GET /admin/transfer-requests/{id} | Request detail view | Admin only. Includes `actionHistory` and, from 2026-12-02, the posting, scorecards and Sync state. |
| `user-management-console.API01`–`API05`, `API07`, `API08` | User management | Create / edit / deactivate / list / detail / reactivate / replace a department's Manager. Admin and HR. `API06` is out of scope (see below). *(Amended 2026-12-02. v1.0: `API01`–`API05`, with `API03` as delete.)* |
| `org-structure-management.API01`–`API04`, `API11` | Department management | Create / edit / deactivate / list / reactivate. Admin and HR. *(Amended 2026-12-02. v1.0: `API01`–`API05`, delete, detail.)* |
| `org-structure-management.API06`–`API09`, `API12` | Job Role management | Create / edit / deactivate / list / reactivate. Admin only. No detail view exists at the API layer. *(Amended 2026-12-02: deactivate and reactivate replace delete.)* |
| `internal-job-postings.API01`–`API05` | Job Postings | Defined by `internal-job-postings.AC18`. Listed here only for navigation and access. *(New 2026-12-02)* |

## Acceptance Criteria
1. admin-panel-ui.AC1 — Given an authenticated Admin, when they navigate to the Dashboard, then `transfer-admin-oversight.API01`'s `userCounts`, `totalTransferRequests` and `statusBreakdown` are fetched and displayed, including every status that API returns.
   *(Amended 2026-12-02: every returned status, not a fixed six.)*
2. admin-panel-ui.AC2 — Given an authenticated Admin, when they navigate to the Transfer Request Monitoring screen, then every request from `transfer-admin-oversight.API02` is listed, each row linking to that request's detail view.
3. admin-panel-ui.AC3 — Given an authenticated Admin, when they open a specific request's detail view, then `transfer-admin-oversight.API03`'s full field set is displayed, including the posting, every scorecard in full, the Sync state and `actionHistory`.
   *(Amended 2026-12-02: posting, scorecards, Sync state.)*
4. admin-panel-ui.AC4 — Given an authenticated Admin or HR user, when they view the User Management screen, then every user from `user-management-console.API04` is listed with name, email, employee code, role, department and active status. Each row has edit and deactivate actions, or reactivate for an inactive user, and there is a create action. HR sees only the users that API returns to HR.
   *(Amended 2026-12-02. v1.0: Admin only; create/edit/delete.)*
5. admin-panel-ui.AC5 — Given an authenticated Admin or HR user, when a create, edit, deactivate or reactivate action is submitted, then the corresponding `user-management-console` endpoint (`API01`/`API02`/`API03`/`API07`) is called and the screen reflects the result. A 4xx error from the API (e.g. `email_exists`, `department_has_no_manager`, `manager_department_not_empty`, `admin_protected`) is shown to the user, not silently dropped.
   *(Amended 2026-12-02. v1.0: create/edit/delete; example "duplicate username".)*
6. admin-panel-ui.AC6 — Given an authenticated Admin or HR user, when they view the Department Management screen, then every department from `org-structure-management.API04` is listed with name, code, Manager (or "No Manager") and active status. There are actions to create, edit, deactivate and reactivate (`API01`/`API02`/`API03`/`API11`). A `department_in_use` refusal is shown with each of its reasons.
   *(Amended 2026-12-02. v1.0: Admin only; create/edit/delete/view detail, though `org-structure-management.API05` was never set.)*
7. admin-panel-ui.AC7 — Given an authenticated Admin, when they view the Job Role Management screen, then every Job Role from `org-structure-management.API09` is listed with its active status. There are actions to create, edit, deactivate and reactivate (`API06`/`API07`/`API08`/`API12`), and no detail view, matching the API layer. A `job_role_in_use` refusal is shown.
   *(Amended 2026-12-02: deactivate and reactivate replace delete.)*
8. admin-panel-ui.AC8 — Given a user authenticated as any role other than Admin, when they attempt to navigate to a screen in this spec, then the client redirects them away rather than rendering it. **Exception:** an HR user may open User Management, Department Management and Job Postings. This is a UX convenience only; the actual enforcement is the 403 each consumed endpoint already returns server-side (Non-Functional Constraints).
   *(Amended 2026-12-02: HR exception added, per BRD-008's amendment.)*
9. admin-panel-ui.AC9 — Given no authenticated session, when a user attempts to navigate to any screen in this spec, then the client redirects to the Login screen (`stakeholder-panel-ui.AC1`).
10. admin-panel-ui.AC10 — Given a session whose stored `expiresAt` has passed, when any screen in this spec attempts an API call, then the same force-logout behavior defined in `stakeholder-panel-ui.AC2b` applies (session/token handling is shared, single-owned logic, not duplicated per panel).
11. admin-panel-ui.AC11 — Given an authenticated Admin or HR user in this panel, a Logout control is available at all times; when clicked, the same voluntary-logout behavior defined in `stakeholder-panel-ui.AC11` applies (clear `localStorage`, redirect to Login) — not a separately implemented logout.
    *(Amended 2026-12-02: HR added.)*
12. admin-panel-ui.AC12 — Given an authenticated user in this panel, a navigation bar is available at all times:
    - **Admin:** links to Dashboard, Transfer Request Monitoring, User Management, Department Management, Job Role Management and Job Postings.
    - **HR:** links to User Management, Department Management and Job Postings, plus a link back to their Stakeholder Panel home (`/my-requests`).

    *(Added 2026-09-21 — closes a real gap found while scoping a visual-polish pass: no screen in this spec had ever linked to any other, so an Admin could only move between screens by typing URLs directly. Not a new business capability, just making the five already-built, already-approved screens reachable from one another.)*
    *(Amended 2026-12-02 — Job Postings added; HR's navigation added.)*
13. admin-panel-ui.AC13 — Given the create and edit user forms, then:
    - the fields shown follow `user-management-console`'s required-by-role rules (`AC18`): department and role start date for Employee, department for Manager, neither for other roles;
    - Department and Job Role are chosen from active records only;
    - location setup and office location are chosen from the constants lists;
    - the current manager is never an input. For an Employee it is shown read-only as the selected department's Manager, and a department without a Manager is shown as unavailable for Employees;
    - an HR user is not offered the HR or Admin role, and no user is offered the Admin role.

    *(New 2026-12-02 — replaces the v1.0 `T10` Manager selector.)*
14. admin-panel-ui.AC14 — Given an authenticated Admin or HR user viewing a department that has a Manager, then a Replace Manager action opens a form that calls `user-management-console.API08`. The form offers:
    - the incoming Manager as one of: promote an existing user, create a new account, or transfer another department's Manager;
    - the outgoing Manager's outcome as one of: move to a Manager-less department, change role, or deactivate.

    Each choice shows only the fields it needs. The form shows any 400/403/409 response without losing the entered data. *(New 2026-12-02)*
15. admin-panel-ui.AC15 — Given a deactivate action on a user whose deactivation `user-management-console` refuses (the Admin, or a Manager whose department isn't empty), then the API's 409 reason is shown. A Manager's refusal also points to the Replace Manager action (`AC14`). *(New 2026-12-02)*

## Unit Test Cases (spec-derived)
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| admin-panel-ui.UT01 | AC1 | Dashboard renders with API01 data including `Pending: Receiving Manager` and On Hold *(amended 2026-12-02)* | Every returned status displayed with its count |
| admin-panel-ui.UT02 | AC2 | Monitoring list renders with 2 requests from API02 | 2 rows rendered, each linking to its own detail view |
| admin-panel-ui.UT03 | AC3 | Detail view renders for a request with a scorecard and a non-empty actionHistory *(amended 2026-12-02)* | Posting, full scorecard, Sync state and every history entry displayed |
| admin-panel-ui.UT04 | AC4 | HR opens User Management with an inactive Employee in the list *(amended 2026-12-02)* | List rendered; inactive row offers reactivate, not deactivate |
| admin-panel-ui.UT05 | AC5 | Create-user form submitted with an email that already exists *(amended 2026-12-02)* | API's `email_exists` error displayed on the form |
| ~~admin-panel-ui.UT06~~ | ~~AC6~~ | ~~Department list renders and a department is deleted~~ *(superseded 2026-12-02 by UT13)* | — |
| admin-panel-ui.UT07 | AC7 | Job Role list renders | List has no per-row "view detail" action; deactivate/reactivate offered by status |
| admin-panel-ui.UT08 | AC8 | An Employee-role session attempts to render an Admin Panel screen | Redirected; screen content not rendered |
| admin-panel-ui.UT08b | AC8 | An HR session opens Department Management, then the Dashboard | Department screen renders; Dashboard redirects away |
| admin-panel-ui.UT09 | AC9 | No session present, screen requested | Redirected to Login |
| admin-panel-ui.UT10 | AC10 | Stored `expiresAt` in the past, an Admin screen makes an API call | Force-logout: `localStorage` cleared, redirected to Login |
| admin-panel-ui.UT11 | AC11 | Authenticated Admin clicks Logout | `localStorage` cleared; redirected to Login |
| admin-panel-ui.UT12 | AC12 | Admin views any screen; HR views any HR screen *(amended 2026-12-02)* | Admin nav: 6 links. HR nav: 3 links plus My Requests |
| admin-panel-ui.UT13 | AC6 | Department deactivation refused with `has_manager` and `active_employees` | Both reasons shown; department still active in list |
| admin-panel-ui.UT14 | AC13 | HR opens Create User and selects role Employee | Department, hire date and role start date shown; no Manager input; HR and Admin not offered as roles |
| admin-panel-ui.UT15 | AC14 | Replace Manager: "promote" incoming and "move" outgoing selected, then submitted | API08 called with `incoming.type: "promote"` and `outgoing.action: "move"` |
| admin-panel-ui.UT16 | AC15 | Deactivate a Manager whose department has an active Employee | `manager_department_not_empty` shown with a pointer to Replace Manager |

## Explicitly Out of Scope
- **The Login screen and session bootstrap** (token acquisition, storage, redirect-on-401). Owned by `stakeholder-panel-ui.spec.md`, and consumed here only as an already-established session.
- **`user-management-console.API06`**, the one-time, unauthenticated Admin self-registration bootstrap. It's a pre-login setup flow, not an Admin Panel screen. Whether it needs any UI at all, rather than staying a direct API call, is undecided and not resolved here.
- **Filtering/search** on the monitoring list or the user, department and Job Role lists. None of the consumed APIs support it (each source spec's own Explicitly Out of Scope already says so), so this spec does not invent client-side filtering the API can't back with real pagination.
- **Real-time or live refresh** of dashboard or monitoring data. `transfer-admin-oversight`'s APIs are plain GETs with no stated refresh cadence (BRD-002 Open item). This spec relies on TanStack Query's default refetch behavior (on mount, on window refocus) rather than inventing a polling or websocket mechanism.
- **Reporting/analytics/export** of any data shown here. Out of scope project-wide (SOW §10).
- **Job Role and department detail views.** Neither exists at the API layer (BRD-004 "optional", never set), so neither is built here. *(Amended 2026-12-02: department added.)*
- **The Job Postings screen's own behaviour.** Owned by `internal-job-postings.AC18`. *(New 2026-12-02)*
- **Password reset or change for any user.** Not in BRD-003, and `user-management-console` sets a password only at creation. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)
- **Client-side gating is UX only.** Role and session gating (AC8/AC9) is a convenience, never a substitute for the server-side enforcement each consumed endpoint already performs (Security Posture). Every screen must handle a 401/403 response from its own API calls regardless of the client-side gate, including HR on endpoints scoped to the five roles. *(Amended 2026-12-02: HR example.)*
- **No client-side logging of personal data.** No employee personal data (name, email, phone, employee code, department) or compensation data is logged client-side beyond what's rendered on screen. Scorecard content shown in the detail view must not be logged (Security Posture). *(Amended 2026-12-02.)*
- **Data fetching.** All server data fetching goes through TanStack Query via custom hooks. No component fetches directly or uses `useEffect` for API calls (Architectural Constraints).
- **Constants.** `locationSetup` and office-location options come from the frontend constants module, never hardcoded (Architectural Constraints). *(New 2026-12-02)*
- **Approved stack only.** Next.js App Router, React functional components, TypeScript strict mode, Tailwind CSS + shadcn/ui, Zustand for session/UI state only (Architectural Constraints).
- **Testing.** Jest + React Testing Library; no snapshot-only tests for logic-bearing components (Testing Discipline). No numeric coverage floor is set project-wide, and this spec does not invent one.
- **No invented numbers.** constitution.md states no numeric latency or performance target yet, and this spec does not invent one (Non-Functional Baselines).
