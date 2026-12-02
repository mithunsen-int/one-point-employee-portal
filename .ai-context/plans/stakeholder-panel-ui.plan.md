# Plan: Stakeholder Panel UI

## Derived From
.ai-context/specs/stakeholder-panel-ui.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–10 are implemented and Merged (`T01`–`T13`). The new steps start at 11.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **New frontend module, no new backend module.** `architecture.md`'s Stakeholder Panel UI module (Next.js App Router) gets its first real implementation here: a consumption layer over `rbac-api-security.API02` and `internal-transfer-workflow.API01`–`API10`. *(Amended 2026-12-02: plus `API11` (Sync).)* Per `int-standards.nextjs.md` #2/#3.1, it lives at `src/modules/stakeholder-panel-ui/`, mirroring `admin-panel-ui.plan.md`'s feature-based structure (pages, hooks, service layer).
- **Reuses, does not rebuild, the shared `src/shared/auth/` module.** `admin-panel-ui.plan.md`'s `T01` already built this module (session hook, guard components, logout action), strictly to this spec's own `AC1`/`AC2b`/`AC11` contract, as the forward-pointer recorded in `status.md` said when that decision was made. This plan's Login screen task calls that module's login function to persist the token and `expiresAt` on success, and its layout reuses the same guard and logout components `admin-panel-ui` uses. No second implementation of token storage, expiry checking or logout is written here.
- **Service layer** (`src/modules/stakeholder-panel-ui/services/`):
  - `authService.ts` (`rbac-api-security.API02`);
  - `transferRequestsService.ts` (`internal-transfer-workflow.API01`–`API10`);
  - ~~`managersLookupService.ts` (a single read-only call to `user-management-console.API04` filtered to `role: "Manager"`, for `AC9`'s selector)~~ *(Removed 2026-12-02 by step 15: the final step has no Manager selector.)*
  - *(Note, 2026-12-02: `orgStructureLookupService.ts`, added after v1.0 for the old Submit form's dropdowns, is removed by step 13.)*
- **Hooks layer** (`src/modules/stakeholder-panel-ui/hooks/`): `useLogin`, `useMyRequests` (`API10`, role-filtered per `AC2c`), `useRequestDetail` (`API02`), `useSubmitRequest` (`API01`, mutation), `useWithdraw` (`API09`, mutation), `useManagerDecision` (`API03`), `useHrDecision` (`API04`), `usePayrollTask`/`useItTask`/`useFacilitiesTask` (`API05`–`API07`), `useHrFinalMapping` (`API08`), and ~~`useManagersList`~~. Every mutation invalidates the query keys of `useMyRequests` and `useRequestDetail` on success (`int-standards.nextjs.md` #5).
  - *(Amended 2026-12-02:)*
    - `useSubmitRequest` sends `{ postingId, effectiveDate, reason }`.
    - `useWithdraw` sends a reason.
    - `useHrFinalMapping` sends no payload.
    - New `useSync` (`API11`), which also invalidates the user queries.
    - `useManagersList` and `useOrgStructureOptions` are removed.
- **Forms:** Formik + Yup, per `int-standards.nextjs.md` #11 and the same project-standard choice `admin-panel-ui.plan.md` already made. Used for:
  - the Submit Request form (`AC3`);
  - the Manager/HR decision forms (`AC6`/`AC7`), with Yup enforcing the required reason on reject before submit;
  - the three task-completion forms (`AC8`), with three separate Yup schemas, since Payroll, IT and Facilities each have a structurally different payload;
  - the final-mapping form (`AC9`).

  *(Amended 2026-12-02:)* the Submit Request form becomes the Apply form on a posting (`AC3`: Effective Date plus an optional reason). The Withdraw action gains a Yup-required reason (`AC5`). The final step needs no form, just a confirm action (`AC9`).
- **Route structure:** Next.js App Router pages under `src/app/(stakeholder)/`:
  - `login`;
  - `my-requests` (the `AC2c` list);
  - `transfer-requests/new` (`AC3`) *(Removed 2026-12-02 by step 13: applying happens from a posting's detail page)*;
  - `my-requests/[id]`. It adapts its actions to the viewer's role and the request's status, per `AC4`–`AC9`: one adaptive detail and action screen, not five near-duplicate ones, since they all read the same `API02`-shaped data and differ only in which action panel is shown.

  **Corrected 2026-09-20, found while scoping `T03`:** the detail route was originally planned as `transfer-requests/[id]`, which was a real collision nobody had caught. Next.js route groups don't affect the actual URL, and `admin-panel-ui.plan.md` already claims that exact path for its own (different, Admin-only, read-only) detail screen, already Merged as `admin-panel-ui.T05`. It was nested under `my-requests` instead, the list screen this detail view belongs to, rather than changing the already-Merged admin route.

  **Extended 2026-09-20 (`AC12`):** the app's root route, `src/app/page.tsx`, sits outside any route group and was still the unmodified `create-next-app` scaffold. This plan claims it too, because it's the same role-redirect decision that `AC1` and this panel's `login` route already own, applied to one more entry point.

  *(Note, 2026-12-02: `job-postings` and `job-postings/[id]` are added under this group by `internal-job-postings.plan.md` step 8. This plan adds the Apply form and links to them.)*
- **(New 2026-12-02) Screens from other specs, placed inside this panel.** This plan doesn't build these; it places them:
  - **`ScorecardHistory` and `EvaluationPanel`/`LiftHoldPanel`** (`receiving-manager-evaluation` step 6) render inside the `my-requests/[id]` screen, the same way the existing decision panels do.
  - **`EligibilityPanel`** and its `useEligibility` hook (`transfer-eligibility-rules` step 4) render on the postings pages. The Apply form hides itself when that hook reports not eligible.
- **(New 2026-12-02) Sequencing with other plans so the live app never breaks.** The current Merged screens depend on three things other v1.1 plans remove:
  - the `username` login field, which `rbac-api-security` step 7 replaces with email;
  - Employees reading `GET /departments`/`GET /job-roles` for the old Submit form, which `org-structure-management` steps 3–4 restrict to Admin/HR;
  - the `role=Manager` user list for the final-mapping selector, which `user-management-console` step 13 removes.

  Each of those plans now records a matching ordering note, and the matching step here (11, 13 and 15) is the one that unblocks it.

## Data Model

**N/A — no new MongoDB collection, no new Mongoose schema.** As in `admin-panel-ui.plan.md`, zero backend capability is introduced.

TypeScript interfaces mirror each consumed response shape, defined once in the service layer per `int-standards.nextjs.md` #4.4: `LoginResponse`, `MyRequestsListItem` from `API10`, `RequestDetail` from `API02`, plus the request and response shapes for each action endpoint.
- *(Amended 2026-12-02:)*
  - `MyRequestsListItem` gains `postingId`/`synced`;
  - `RequestDetail` gains `posting`, `deferralCount`, `holdUntil`, the Sync fields and the optional `applicant`, and task statuses gain `Cancelled`;
  - the login request uses `email`;
  - a `NotEligibleError` type holds `API01`'s `not_eligible` reasons.

The Database Layer section of `int-standards.nextjs.md` doesn't apply, because no route handler is written by this plan.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | No new endpoint exists to test first, so the rule is extended to every hook and logic-bearing component in this plan's scope, per this project's standing test-first discipline. *(Amended 2026-12-02:)* that includes the Apply form, the withdraw reason, the Sync action and the role-built navigation. |
| Jest + RTL, no snapshot-only tests for logic-bearing components (Testing Discipline) | ✓ | RTL covers every screen. The required-reason-on-reject logic and the role-adaptive rendering in particular get real assertion-based tests, not snapshots. *(Amended 2026-12-02:)* so do withdraw-by-status, Apply hidden when not eligible, the applicant panel shown only to reviewers, and Sync errors. |
| Mongoose schema validators tested (Testing Discipline) | N/A | No new schema introduced. |
| Coverage floor (Testing Discipline) | ✓ | None set project-wide, and none invented here. |
| Storing the JWT in `localStorage` (Security Posture) | ✓ | Already an explicit, accepted decision recorded in the spec's own Non-Functional Constraints (post-Gate-1), not re-argued here. This plan's Login task simply calls the shared module that implements it. |
| No employee personal/compensation data in logs (Security Posture) | ✓ | Payroll's task-completion screen in particular renders but never logs salary/compensation/tax fields, per the spec's carry-forward from `internal-transfer-workflow`. *(Amended 2026-12-02:)* the applicant panel and scorecard content are never logged either. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Every consumed endpoint already enforces this independently. This plan's client-side action visibility (`AC5`–`AC8`) is UX only, and every hook must still handle a 401/403/409 from its own call. *(Amended 2026-12-02:)* the hidden Apply form never replaces the server's `not_eligible` refusal, and a 401 from a deactivated user goes through `AC2b`'s existing force-logout. |
| MongoDB sole datastore, no new datastore (Architectural Constraints) | ✓ | No datastore touched; this is pure frontend. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | N/A | No route handler is written by this plan. |
| Secrets/credentials never hardcoded or logged (Security Posture) | ✓ | No token handling occurs in this plan's own code; it's delegated entirely to the shared `src/shared/auth/` module. |
| Codebase constants (Architectural Constraints) | ✓ | Status labels come from the frontend constants module's `transferRequestStatuses`. *(New 2026-12-02)* |
| Approved stack only (Architectural Constraints) | ✓ | Next.js App Router, React functional components, TypeScript strict, Tailwind + shadcn/ui, TanStack Query, and Formik + Yup (per `int-standards.nextjs.md` #11, already committed, not newly introduced here). No additional library. |
| No new datastore/client-state library/external integration without ADR (Architectural Constraints) | ✓ | None introduced. Formik + Yup is already justified as non-state-management tooling in `admin-panel-ui.plan.md`. |
| All server fetching via TanStack Query custom hooks, no direct fetch/`useEffect` (Architectural Constraints) | ✓ | Every read and write goes through the hooks layer described above. |
| No numeric latency/throughput/availability targets invented (Non-Functional Baselines) | ✓ | None stated in `constitution.md`, and none invented here. |
| Approved API Contract changes require spec revision + new Gate 1 (Versioning Rules) | N/A | This plan changes no API Contract. The v1.1 contracts it consumes were each re-approved at Gate 1 on 2026-12-02. |

**Rate limit decisions:** N/A. This plan introduces no new endpoint. Every consumed endpoint's rate-limit decision is fixed in its own plan (`rbac-api-security.plan.md`'s login limit, now counted per email; `internal-transfer-workflow.plan.md`'s "none, deferred" for the rest, including `API11`), and isn't re-decided here.

## Explicitly Deferred

- **The shared session module itself** (token storage, expiry check, force-logout, voluntary logout). Already built by `admin-panel-ui.plan.md`'s `T01`; this plan only consumes it.
- **Any Admin Panel screen** (dashboard, monitoring, user and org management). Entirely `admin-panel-ui.spec.md`'s scope. *(Note, 2026-12-02: HR reaches those screens through step 12's links.)*
- **A token refresh flow, and general server-side token revocation** before natural expiry. Per spec, explicitly out of scope (`ADR-0001`), and not invented here. *(Note, 2026-12-02: ADR-0002's server-side refusal of inactive or re-roled users needs no client change beyond the existing `AC2b` 401 fallback.)*
- **Notifications and SLA/escalation indicators.** Out of scope project-wide.
- **Owned by other specs** *(New 2026-12-02)*:
  - the Job Postings list and detail pages (`internal-job-postings`);
  - the eligibility panel (`transfer-eligibility-rules`);
  - the Evaluate, lift-hold and scorecard components (`receiving-manager-evaluation`).
- **Editing a submitted request, and HR cancelling an approved one.** Not adopted. *(New 2026-12-02)*

## Sequencing

1. ~~`StakeholderPanelLayout` (route guard reusing the shared module's guard component, `AC10`) + Login screen (`AC1`, `AC2`) + Logout control (`AC11`).~~ *(Done — Merged; login reworked by step 11, navigation by step 12.)*
2. ~~"My Requests" / "Pending Actions" list screen (`AC2c`).~~ *(Done — Merged; extended by step 14.)*
3. ~~Submit Request screen (`AC3`) — Employee-only Formik/Yup form over `useSubmitRequest`.~~ *(Done — Merged; replaced by step 13.)*
4. ~~The adaptive request detail/action screen: Employee own-status view + Withdraw (`AC4`, `AC5`).~~ *(Done — Merged; extended by step 14.)*
5. ~~Manager Decision panel (`AC6`).~~ *(Done — Merged; applicant panel added by step 14.)*
6. ~~HR Decision panel (`AC7`).~~ *(Done — Merged; applicant panel and scorecards added by step 14.)*
7. ~~Payroll/IT/Facilities task-completion panels (`AC8`).~~ *(Done — Merged; posting details and `Cancelled` added by step 14.)*
8. ~~HR Final Mapping panel (`AC9`) — `useHrFinalMapping` plus `useManagersList` for the selector.~~ *(Done — Merged; reworked by step 15.)*
9. ~~Root route redirect (`AC12`).~~ *(Done — Merged; unchanged.)*
10. ~~Visual-polish pass + navigation (`AC13`).~~ *(Done — Merged; navigation reworked by step 12.)*
11. **(New 2026-12-02) Email login.**
    - `LoginForm`'s field becomes `email`, with a Yup email-format check, and `authService` sends `{ email, password }`.
    - The invalid-credentials error display is unchanged.
    - Rewrite `UT01`/`UT01b`/`UT02`. Covers `AC1`, `AC2`.
    - **Release together with `rbac-api-security` step 7**, which switches the API to email; neither should be released alone.
12. **(New 2026-12-02) Navigation by role (`AC13`).** `StakeholderPanelLayout`'s links:
    - **every role:** My Requests / Pending Actions;
    - **Employee and Manager:** Job Postings;
    - **HR:** links to the Admin Panel's User Management, Department Management and Job Postings screens;
    - **Payroll, IT and Facilities:** no postings link.

    The Submit Request link is removed. Rewrite `UT13`/`UT13b`, and add `UT13c`.
    - **Must be Merged before** `internal-job-postings` step 8, which adds the postings pages these links point to (the links can ship first; the pages land with that step).
13. **(New 2026-12-02) Apply from a posting (`AC3`).**
    - Add `ApplyForm` (Effective Date, optional reason) in the slot `internal-job-postings` step 8 leaves on the posting detail page. It calls `useSubmitRequest` with `postingId`.
    - It is hidden while `useEligibility(postingId)` reports not eligible.
    - On `409 not_eligible`, it shows each reason in plain language, using the same reason-text helper as `EligibilityPanel`. Other 400/403/404/409 errors are shown on the form.
    - Remove `SubmitRequestForm`, the `transfer-requests/new` page, `useOrgStructureOptions` and `orgStructureLookupService`.
    - Rewrite `UT03`, and add `UT03b`.
    - **Depends on** `internal-transfer-workflow` step 19, `internal-job-postings` step 8 and `transfer-eligibility-rules` step 4.
    - **Unblocks** `org-structure-management` steps 3–4 (Employees no longer read the department and Job Role lists), `application-constants-management` step 5 and `internal-transfer-workflow` step 27 (the `location` field is gone from the client).
14. **(New 2026-12-02) Request detail and list v1.1.**
    - The `my-requests/[id]` screen shows the posting details for every role (`AC4`, `AC8`).
    - The read-only applicant panel shows when `API02` returns it: assigned Manager, hiring manager, HR, with tenure as information for HR (`AC6`, `AC7`).
    - Scorecards show through `ScorecardHistory`: the applicant view for the Employee, full for HR (`AC4`, `AC7`).
    - Withdraw is offered in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`, using the effective status, and needs a reason (`AC5`).
    - `Cancelled` tasks offer no action (`AC8`).
    - The list (`AC2c`) renders the v1.1 statuses from the constants module, and links hiring-manager and Sync-needed items to the same detail screen.
    - Rewrite `UT04`/`UT05`, and add `UT02e`, `UT05b`, `UT07` (applicant panel assertion).
    - **Depends on** `internal-transfer-workflow` steps 21–23, `receiving-manager-evaluation` step 6 and `application-constants-management` step 4.
15. **(New 2026-12-02) Final step without a Manager selector (`AC9`).**
    - `HrFinalMappingPanel` becomes a Complete Transfer confirm action, calling `useHrFinalMapping` with no payload.
    - Remove `useManagersList` and `managersLookupService`.
    - Rewrite `UT09`.
    - **Depends on** `internal-transfer-workflow` step 20.
    - **Unblocks** `user-management-console` step 13 (removing the `role=Manager` carve-out).
16. **(New 2026-12-02) HR Sync action (`AC14`).**
    - A `SyncPanel` on a `Completed`, not-yet-synced request for HR calls `useSync`.
    - On success the request shows as synced and the action disappears.
    - On a 409, the specific reason (e.g. `department_has_no_manager`) is shown and the action stays.
    - Add `UT14`, `UT14b`.
    - **Depends on** `internal-transfer-workflow` step 24.
