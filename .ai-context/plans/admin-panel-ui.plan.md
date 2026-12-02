# Plan: Admin Panel UI

## Derived From
.ai-context/specs/admin-panel-ui.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–9 are implemented and Merged (`T01`–`T10`). The new steps start at 10.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **New frontend module, no new backend module.** `architecture.md`'s Admin Panel UI module (Next.js App Router) gets its first real implementation here: a pure consumption layer over the APIs of `transfer-admin-oversight`, `user-management-console` and `org-structure-management`. Per `int-standards.nextjs.md` #2/#3.1's feature-based structure, it lives at `src/modules/admin-panel-ui/`, with sub-folders for pages, hooks and a thin service layer, rather than a split by technical type (`components/`, `utils/`) at the project root.
- **Service layer** (`src/modules/admin-panel-ui/services/`): one file per consumed backend spec.
  - `dashboardService.ts` and `monitoringService.ts` (`transfer-admin-oversight.API01`–`API03`).
  - `usersService.ts` (`user-management-console.API01`–`API05`). *(Amended 2026-12-02: plus `API07` reactivate and `API08` manager replacement.)*
  - `orgStructureService.ts` (`org-structure-management.API01`–`API09`). *(Amended 2026-12-02: plus `API11`/`API12` reactivate. `API03`/`API08` are now deactivate.)*

  Each is a thin `fetch` wrapper returning typed data, and no component calls `fetch` directly (`int-standards.nextjs.md` #5).
- **Hooks layer** (`src/modules/admin-panel-ui/hooks/`):
  - one TanStack Query hook per screen's read: `useDashboard`, `useTransferRequestsList`, `useTransferRequestDetail`, `useUsers`, `useDepartments`, `useJobRoles`;
  - one mutation hook per write action, each invalidating the relevant list query on success (`int-standards.nextjs.md` #5 — "invalidate or update queries after mutations"). v1.0 had `useCreateUser`/`useEditUser`/`useDeleteUser` and the Department/Job Role equivalents. *(Amended 2026-12-02: the delete hooks become deactivate and reactivate hooks, and `useReplaceManager` is added. A Manager replacement invalidates users, departments and postings.)*
- **Forms** (`AC5`'s create/edit user, and Department/Job Role create/edit): Formik + Yup, per `int-standards.nextjs.md` #11. This isn't a choice invented by this plan: the project's own frontend standard already commits every form in the project to this pairing, and this plan was simply the first to need one. Flagged explicitly because `constitution.md`'s own Architectural Constraints list doesn't separately name a form library. *(Amended 2026-12-02:)* the user form's Yup schema is conditional on the selected role (`AC13`), and the Replace Manager form's schema is conditional on the chosen incoming and outgoing options (`AC14`).
- **Cross-spec build assignment, decided explicitly rather than left blocked.** Every screen in this spec needs a route guard (`AC8`/`AC9`/`AC10`) and a Logout control (`AC11`). The session mechanics underneath them (reading the `localStorage` token, decoding the role, checking `expiresAt`, clearing it on expiry, 401 or manual logout) are defined by `stakeholder-panel-ui.spec.md`'s own contract (`AC1`/`AC2b`/`AC11`), not this spec's.
  - Rather than block this plan on `stakeholder-panel-ui.plan.md` (not yet drafted at the time), **this plan's `T01` built the shared `src/shared/auth/` module itself** (session hook, guard components, logout action), strictly to the already-Approved `stakeholder-panel-ui.AC1`/`AC2b`/`AC11` contract. It isn't this plan's own invention of the behaviour, just its first implementation.
  - `stakeholder-panel-ui.plan.md` must reuse this module rather than rebuild it. Its own Login-screen task only needs to call into it (writing the token and `expiresAt` on success).
  - The decision is recorded here **and must be carried into `stakeholder-panel-ui.plan.md`'s own Architecture Approach**, so a future reader isn't confused about why a session module implementing `stakeholder-panel-ui`'s ACs was built by an `admin-panel-ui` task. See `status.md`'s forward-pointer note.
- **Route structure:** Next.js App Router pages under `src/app/(admin)/`: `dashboard`, `transfer-requests`, `transfer-requests/[id]`, `users`, `departments`, `job-roles`. Each is a thin page component composing the module's hooks and components, per `int-standards.nextjs.md` #3.2's Data Flow (UI → Hooks → State → Service → Backend). *(Amended 2026-12-02: plus `job-postings`, built by `internal-job-postings.plan.md` step 7 inside this panel's layout.)*
- **(New 2026-12-02) Role-aware layout.** `AdminPanelLayout` today hard-codes `session.role !== "Admin"` as its guard and renders five fixed navigation links. It becomes role-aware:
  - **An `allowedRoles` prop**, defaulting to `["Admin"]`. The User Management, Department Management and Job Postings pages pass `["Admin", "HR"]`. Every other page keeps the default, so Dashboard, Monitoring and Job Role Management stay Admin-only (`AC8`).
  - **Navigation built from the session's role** (`AC12`):
    - Admin gets six links: the existing five plus Job Postings.
    - HR gets User Management, Department Management and Job Postings, plus a link back to `/my-requests` (`homeRouteForRole`).

  The guard stays UX only; every consumed endpoint still returns 401/403 on its own.
- **(New 2026-12-02) Derived manager in the user form.** The user form never offers the current manager as an input. For an Employee, it shows the selected department's Manager read-only, from `useDepartments`' `managerName`, and marks departments without a Manager as unavailable for Employees (`AC13`). This replaces step 9's Manager selector, which `user-management-console` v1.1 now refuses with 400.

## Data Model

**N/A — no new MongoDB collection, no new Mongoose schema.** This plan introduces zero backend capability, exactly as the spec states.

The closest equivalent "data model" is a set of TypeScript interfaces mirroring each consumed API response shape, defined once in the service layer and reused by hooks and components, per `int-standards.nextjs.md` #4.4 ("define strict interfaces for API responses"):
- v1.0: `DashboardSummary`, `TransferRequestListItem`, `TransferRequestDetail`, `UserListItem`, `UserDetail`, `DepartmentListItem`, `JobRoleListItem`.
- *(Amended 2026-12-02:)*
  - `DashboardSummary.statusBreakdown` becomes a record keyed by whatever statuses the API returns, rather than six fixed keys;
  - `TransferRequestDetail` gains the posting, `evaluations`, `deferralCount`, `holdUntil` and the Sync fields;
  - `UserListItem`/`UserDetail` take the v1.1 user object;
  - `DepartmentListItem` gains `code`, `managerId`, `managerName` and `active`;
  - `JobRoleListItem` gains `active`;
  - new `ReplaceManagerRequest`/`ReplaceManagerResponse`.

`int-standards.nextjs.md`'s Database Layer section (Mongoose validators, NoSQL-injection guarding) does not apply to this plan, since no route handler is written here.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | No new endpoint exists to test first. The rule is extended to this plan's actual units of work: every hook and every logic-bearing component gets a Red RTL or hook test before implementation, per this project's standing test-first discipline, not just the literal "endpoint" wording. *(Amended 2026-12-02:)* that includes the role-aware layout, the conditional forms and the Replace Manager form. |
| Jest + RTL, no snapshot-only tests for logic-bearing components (Testing Discipline) | ✓ | RTL covers every screen and component. No bare snapshot test is the sole coverage for anything with conditional logic, such as role gating, role-dependent form fields, deactivate/reactivate choice by status, or the Replace Manager options. |
| Mongoose schema validators tested (Testing Discipline) | N/A | No new schema introduced. |
| Coverage floor (Testing Discipline) | ✓ | None set project-wide, and none invented here. |
| No employee personal/compensation data in logs (Security Posture) | ✓ | No `console.log` or logger call in this plan's scope touches API response data. Errors shown to the user are rendered on screen, not logged with their payload. *(Amended 2026-12-02:)* the new user fields and the scorecards in the detail view are covered by the same rule. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Every consumed endpoint already enforces this independently, as verified at each source spec's own Gate 2. This plan's client-side route guard (`AC8`) is explicitly UX only, and every hook must still handle a 401/403 from its own call. *(Amended 2026-12-02:)* that includes HR hitting a five-role-only endpoint for an HR or Admin record. |
| No external identity/system integration (Security Posture) | N/A | This plan doesn't touch the authentication mechanism itself, only consumes its result. |
| MongoDB sole datastore, no new datastore (Architectural Constraints / Security Posture) | ✓ | No datastore touched at all; this is pure frontend. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | N/A | No route handler is written by this plan. |
| Secrets/credentials never hardcoded or logged (Security Posture) | ✓ | The API base URL is the only configuration value this plan needs, and it comes from an environment variable, never hardcoded. No token handling occurs in this plan's own code beyond the shared `src/shared/auth/` module described above. |
| Audit records immutable (Security Posture) | N/A | This plan writes no audit entries. |
| Approved stack only (Architectural Constraints) | ✓ | Next.js App Router, React functional components, TypeScript strict, Tailwind + shadcn/ui, TanStack Query, plus Formik + Yup per `int-standards.nextjs.md` #11 (see Architecture Approach). No library is introduced beyond what's already committed project-wide. |
| No new datastore/client-state library/external integration without ADR (Architectural Constraints) | ✓ | Formik + Yup isn't a *state-management* library (it doesn't compete with Zustand's or TanStack Query's roles), and it's already named in `int-standards.nextjs.md`'s committed stack rather than being a new undecided choice, so no ADR is triggered. |
| Departments/Roles are DB-backed CRUD vs. codebase constants distinction (Architectural Constraints) | ✓ | This plan doesn't change that mechanism. It only renders screens against `org-structure-management`'s existing CRUD API and, for any other dropdown, `application-constants-management`'s frontend constants module. *(Amended 2026-12-02:)* location setup and office location come from the constants module; departments and Job Roles come from their APIs, active records only. |
| All server fetching via TanStack Query custom hooks, no direct fetch/`useEffect` (Architectural Constraints) | ✓ | Every read and write goes through the hooks layer described above. No component calls `fetch` or uses `useEffect` for data. |
| No numeric latency/throughput/availability targets invented (Non-Functional Baselines) | ✓ | None stated in `constitution.md`, and none invented here. |
| Approved API Contract changes require spec revision + new Gate 1 (Versioning Rules) | N/A | This plan changes no API Contract. It only consumes contracts that the v1.1 amendments already fixed and re-approved. |

**Rate limit decisions:** N/A. This plan introduces no new endpoint. Every consumed endpoint's rate-limit decision is fixed in its own plan (`transfer-admin-oversight.plan.md`, `user-management-console.plan.md`, `org-structure-management.plan.md`), each "none, deferred" for authenticated, non-public surfaces, and isn't re-decided here. *(Unchanged 2026-12-02.)*

## Explicitly Deferred

- **The Login screen itself** (the form, submit handler, credential fields, invalid-credential error display). `stakeholder-panel-ui.AC1`/`AC2` remain that spec's own scope. This plan builds the shared session *module* those ACs' behaviour runs on (see Architecture Approach), not the screen that first populates it.
- **The transfer-request submission and lifecycle-action screens** (`stakeholder-panel-ui.AC3`–`AC9`). Entirely that spec's scope, untouched by this plan.
- **`user-management-console.API06`** (Admin self-registration bootstrap) UI, if any. Per spec, undecided; not built here.
- **Filtering/search, real-time refresh, export/reporting** on any screen. Per spec, out of scope; this plan does not invent client-side versions of capabilities the consumed APIs don't back.
- **Job Role detail view.** Not built at the API layer, so not built here. *(Amended 2026-12-02:)* nor a department detail view. v1.0's step 6 listed one, but `org-structure-management.API05` was never set; step 13 removes that action.
- **The Job Postings screen's own content.** Built by `internal-job-postings.plan.md` step 7. This plan only adds it to the layout's access rule and navigation. *(New 2026-12-02)*
- **Password reset or change for users.** Not in `user-management-console`. *(New 2026-12-02)*

## Sequencing

1. ~~Shared `src/shared/auth/` module plus `AdminPanelLayout`, the route guard, and the Logout control that consume it (`AC8`–`AC11`).~~ *(Done — Merged; made role-aware by step 10.)*
2. ~~Dashboard screen (`AC1`).~~ *(Done — Merged; updated by step 11.)*
3. ~~Transfer Request Monitoring list screen (`AC2`).~~ *(Done — Merged; unchanged.)*
4. ~~Transfer Request Detail screen (`AC3`).~~ *(Done — Merged; extended by step 11.)*
5. ~~User Management screen (`AC4`, `AC5`).~~ *(Done — Merged; reworked by step 12.)*
6. ~~Department Management screen (`AC6`).~~ *(Done — Merged; reworked by step 13.)*
7. ~~Job Role Management screen (`AC7`).~~ *(Done — Merged; reworked by step 14.)*
8. ~~Visual-polish pass + navigation (`AC12`).~~ *(Done — Merged; navigation made role-aware by step 10.)*
9. ~~Create User form's Manager field becomes a selector (`AC5`).~~ *(Done — Merged; superseded by step 12.)*
10. **(New 2026-12-02) Role-aware layout and navigation.**
    - `AdminPanelLayout` gains `allowedRoles` (default `["Admin"]`). The `users` and `departments` pages pass `["Admin", "HR"]`.
    - Navigation is built from the session role: six links for Admin, including Job Postings; for HR, User Management, Department Management, Job Postings and a link back to My Requests.
    - The Logout control shows for HR too.
    - Add `UT08b`, and rewrite `UT12`. Covers `AC8`, `AC11`, `AC12`.
    - **Do this step first:** `internal-job-postings` step 7 (the Admin Job Postings screen) depends on it.
11. **(New 2026-12-02) Dashboard and request detail v1.1.**
    - The Dashboard renders every status key the API returns (`AC1`).
    - The request detail shows the posting, every scorecard in full, the hold date and the Sync state (`AC3`).
    - Update `DashboardSummary`/`TransferRequestDetail`. Rewrite `UT01`, `UT03`.
    - **Depends on** `transfer-admin-oversight` steps 4–5.
12. **(New 2026-12-02) User Management v1.1.**
    - The list shows name, email, employee code, role, department and active status, with deactivate or reactivate depending on status. Delete is removed (`AC4`).
    - Create and edit use a role-conditional Formik/Yup form (`AC13`):
      - department and Job Role chosen from active records only;
      - location setup and office location from the constants;
      - the current manager shown read-only and derived;
      - HR and Admin not offered to HR, and Admin never offered.
    - The `T10` Manager selector is removed.
    - API errors are shown, including `manager_department_not_empty` with a pointer to Replace Manager (`AC5`, `AC15`).
    - Rewrite `UT04`, `UT05`, and add `UT14`, `UT16`.
    - **Depends on** `user-management-console` steps 10–13, `org-structure-management` steps 3–4 (HR can read the department and Job Role lists), and `application-constants-management` step 4.
13. **(New 2026-12-02) Department Management v1.1.**
    - The list shows name, code, Manager (or "No Manager") and active status.
    - Create and edit include `code`. Deactivate and reactivate replace delete, and the detail action is removed.
    - A `department_in_use` refusal shows each of its reasons (`AC6`).
    - Add `UT13` (`UT06` superseded).
    - **Depends on** `org-structure-management` steps 3 and 5.
14. **(New 2026-12-02) Job Role Management v1.1.** The list shows active status, with deactivate or reactivate depending on status, and a `job_role_in_use` refusal is shown. Admin only (`AC7`). Rewrite `UT07`. **Depends on** `org-structure-management` steps 4 and 6.
15. **(New 2026-12-02) Replace Manager form.**
    - A Replace Manager action on a department that has a Manager opens a form calling `user-management-console.API08` (`AC14`).
    - The incoming choice is promote, new account or transfer from another department. The outgoing choice is move, change role or deactivate. Each choice shows only the fields it needs.
    - Errors are shown without losing what was entered.
    - Success invalidates the user, department and posting queries. Add `UT15`.
    - **Depends on** step 13 and `user-management-console` step 15.
