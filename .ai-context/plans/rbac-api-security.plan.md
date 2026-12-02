# Plan: Role-Based Access Control and API Security

## Derived From
.ai-context/specs/rbac-api-security.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–6 are already implemented and Merged (`T01`–`T08`). The new steps start at 7.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap. ADR-0002 was **Accepted** separately by Test Reviewer, 2026-12-02.

## Architecture Approach

- **Auth/RBAC Service** (existing module, `architecture.md`) is this plan's sole home. It implements:
  - JWT issuance and verification (new logic in this module; no new module introduced).
  - Cross-cutting authorization middleware applied to every protected Next.js API route (`rbac-api-security.API01`).
- **Data Layer** (existing module): read-only consumer relationship only. See Data Model below for the cross-plan dependency this creates.
- **No new module is introduced.** No frontend UI is built by this plan, because `rbac-api-security.spec.md` defines an API contract only. A login *screen* belongs to whichever Admin/Stakeholder Panel spec renders it, and must consume `API02` as defined here rather than re-deriving its own contract.
- **(New 2026-12-02) v1.1 changes, all inside the Auth/RBAC Service:**
  - **Login by email (`AC10`–`AC12`, `AC15`).** `src/app/api/auth/login/route.ts` accepts `email` + `password`. It validates `email` as a non-empty string in standard address format (the same rule as `user-management-console`'s field rules), lowercases it, and looks it up. `findUserForLogin` in `src/services/auth/userLookup.ts` takes the normalised email instead of a username. An inactive user gets the same 401 `invalid_credentials` as a wrong password (`AC11`), replacing the v1.0 `deletedAt` check.
  - **Rate limiter keyed by normalised email (`AC13`).** `src/services/auth/rateLimiter.ts` keeps its mechanism and threshold. Only the key changes, from `username` to the lowercased email, so attempts as "A@X.com" and "a@x.com" share one counter.
  - **Per-request user check (`AC14`), per ADR-0002 (Accepted 2026-12-02 by Test Reviewer):**
    - `authenticateRequest` in `src/services/auth/authenticate.ts` becomes `async`. After `verifyToken`, it calls a new `findUserForAuthentication(userId)` in `userLookup.ts`, which reads only `role` and `active` by `_id`.
    - It returns 401 `UNAUTHENTICATED` if the user is missing, inactive, or has a different `role` from the token.
    - `withAuthorization` awaits it. The 16 route files that call `authenticateRequest` directly (listed under Sequencing step 9) change only by adding `await`. TypeScript strict mode rejects any caller that reads `.authenticated` off an un-awaited promise, so none can be missed.
  - **Permission matrix (`AC3`–`AC5`, `AC9`).** `src/services/auth/permissions.ts` gains the actions below. Obsolete actions are removed only after their consumer routes, owned by other specs, have switched (step 11), so no route ever references a missing action.

    | Role | Actions after v1.1 |
    |---|---|
    | Employee | `transfer.initiate`, `transfer.viewOwnStatus`, `transfer.withdrawOwn` *(replaces `transfer.withdrawOwnPendingManager`; which statuses allow it is enforced by `internal-transfer-workflow`)*, `posting.viewActive`, `eligibility.viewOwn` |
    | Manager | `transfer.reviewAsManager`, `transfer.evaluateAsHiringManager` *(evaluate, defer, lift hold)*, `posting.viewScoped` |
    | HR | `transfer.reviewAsHR`, `transfer.completeAsHR` *(replaces `transfer.finalManagerMappingAsHR`)*, `transfer.syncProfileAsHR`, `user.manageNonPrivileged` *(replaces `user.registerEmployee`; the five-role limit per record is enforced by `user-management-console`)*, `department.manage`, `posting.manage`, `jobRole.read` |
    | Payroll / IT / Facilities | unchanged |
    | Admin | `admin.userManagement`, `department.manage`, `jobRole.manage`, `jobRole.read`, `posting.manage`, `admin.transferMonitoring` *(`admin.departmentRoleManagement` is split into `department.manage` and `jobRole.manage`)* |

    Removed once unused: `transfer.validateEligibilityAsHR`, `transfer.withdrawOwnPendingManager`, `transfer.finalManagerMappingAsHR`, `user.registerEmployee`, `admin.departmentRoleManagement`.

    Resource-level rules are not encoded here: "routed to this Manager", "this Manager is the posting's hiring manager", "HR may not touch HR accounts". The spec's Out of Scope leaves them to the owning specs, which return 403 through this spec's contract.

## Data Model

- **No new MongoDB collection is introduced by this plan.** JWT is stateless per `ADR-0001-jwt-authentication.md`, so no session or token store is needed. *(Note, 2026-12-02: per ADR-0002, the authentication step now also reads the existing `Users` collection on each request. Still no new collection.)*
- **Role-permission matrix (AC3–AC9) is code-defined, not database-defined.** The roles are fixed by the SOW, not user-configurable, so a DB-backed permission table would be unjustified complexity. This is a plan-level decision, not left for implementation to invent silently.
- **Cross-plan dependency (not resolved by this plan).** The authoritative `Users` schema belongs to `user-management-console`. *(Amended 2026-12-02.)* This plan asserts the minimal read contract it requires, consistent with `user-management-console.spec.md` v1.1's user object and field rules:
  - **`email`:** unique regardless of case and stored in lowercase, so the login lookup is an exact match on the lowercased input. It replaces `username` as the login key. `username` still exists but is no longer read here.
  - **`passwordHash`:** never the raw password.
  - **`role`:** one of the six roles + Admin.
  - **`active`:** must be `true` for login (`AC11`) and on every authenticated request (`AC14`). It replaces v1.0's `deletedAt` check, and keeps the same "same 401 as a wrong password" rule at login.
  - **`_id`:** the per-request lookup is by `_id`, which MongoDB always indexes. No new index is needed.

  `user-management-console`'s v1.1 plan must keep these field names and the lowercase-email rule, or this plan must be revisited.
- **Exception to the middleware's blanket coverage:** `user-management-console.API06` (`POST /admin/self-register`) is deliberately unauthenticated by that spec's own design, to bootstrap the system's single Admin account. The middleware built in Sequencing step 6 explicitly excludes this one route rather than wiring it in like every other endpoint. *(Note, 2026-12-02: still true. That route calls `authenticateRequest` today only to detect an optional caller, so step 9's `await` change applies to it mechanically, with no change in behaviour.)*

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every API endpoint/state-changing op (Testing Discipline) | ✓ | Each new step becomes a task with Red tests first. The re-pointed login tests (`UT11`–`UT14`) and new `UT15`–`UT21` are written and confirmed Red before the code changes. *(Amended 2026-12-02)* |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan (login, middleware, matrix), so Jest covers it. RTL is N/A, since no UI component is introduced. |
| Mongoose schema validators tested (Testing Discipline) | N/A | No new schema is introduced. The `Users` schema this plan reads is owned and tested by `user-management-console`. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | Login failures log the outcome only, never the submitted email, the password or the issued JWT. The per-request check logs nothing about the user. *(Amended 2026-12-02: email named, per the spec's NFR.)* |
| Role-based authorization enforced server-side (Security Posture) | ✓ | This is the plan's core deliverable: the middleware, now also checking the user's current role and status (`AC14`), not client-side gating. |
| No external identity integration (Security Posture) | ✓ | JWT is self-hosted; no SSO/LDAP introduced. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | No new datastore. The per-request check reads the existing MongoDB `Users` collection; ADR-0002 rejected a denylist collection for that reason. *(Amended 2026-12-02)* |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | Login looks up by `email` through a typed, single-field query on a validated, lowercased string, never a spread of the raw body. The per-request lookup uses the `userId` from a verified token, never client input. *(Amended 2026-12-02)* |
| Secrets via env vars only (Security Posture) | ✓ | JWT signing secret is read from an environment variable, never hardcoded or logged. Unchanged. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. The one new architectural decision (the per-request check) has its own ADR, **ADR-0002 (Accepted 2026-12-02 by Test Reviewer)**. Step 9's precondition is met. *(Amended 2026-12-02)* |
| TanStack Query for all server-state fetching (Architectural Constraints) | N/A | No frontend component is built by this plan. Noted for whichever spec builds the login screen. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. ADR-0002 notes the extra indexed read per request without claiming a latency figure. |

**Rate limit decision (`rbac-api-security.API02` — `POST /auth/login`):** Rate limit: **5 failed attempts per normalised (lowercased) email within a rolling 15-minute window, then 429 with `retry_after: 900`.** *(Amended 2026-12-02: keyed by email instead of username, per `AC13`. Threshold and window unchanged.)* This is a plan-level security-engineering decision (standard brute-force mitigation), not a business requirement; the spec only fixed that a 429 contract exists (`AC13`), not the threshold. `rbac-api-security.API01` (the cross-cutting authorization check, including the new per-request lookup) carries no separate rate limit of its own. It inherits whatever limit the underlying endpoint defines, if any.

**Token lifetime decision (discovered during `T01` implementation, 2026-09-16):** `expires_in` default: **900 seconds (15 minutes)**, used when `signToken()` is called without an explicit override. Neither the spec (`AC10` just requires `expires_in` to be present) nor `ADR-0001` states a duration. This is the same kind of gap as the rate-limit threshold above, an unstated number decided explicitly here rather than invented silently or left undefined, and it surfaced only once `T01`'s Red tests required the utility to have *some* default. `signToken()` still accepts an explicit `expiresInSeconds` override per call, so this default doesn't rule out a different value set by a later spec amendment. *(Unchanged 2026-12-02. With `AC14`, the lifetime no longer delays deactivation or role-change taking effect.)*

## Explicitly Deferred

- **SSO/LDAP integration, multi-factor authentication, password reset/account recovery, password change, temporary passwords and password policy.** Per spec's Explicitly Out of Scope, this plan builds none of it. *(Amended 2026-12-02: password change, temporary passwords and policy listed.)*
- **Token refresh flow, and general token revocation before natural expiry** (forced logout, compromised token). Per `ADR-0001`'s Consequences, as narrowed by ADR-0002, this plan does not design either. ADR-0002 covers only deactivation and role change.
- **Caching the per-request user lookup.** Not needed without a latency target. If one is set later, caching would be a separate decision under ADR-0002's Consequences. *(New 2026-12-02)*
- **Full `Users` collection schema ownership.** Owned by `user-management-console.spec.md`; this plan only asserts the minimal fields it reads (see Data Model).
- **Login UI (frontend screen).** Deferred to `stakeholder-panel-ui`, which must consume `API02` as defined, not redefine it.
- **Password hashing algorithm choice.** Already decided by `user-management-console.plan.md` (bcrypt, 12 rounds), not by this plan.
- **Switching other specs' routes to the new action names.** For example, department routes move to `department.manage`, Job Role routes to `jobRole.manage`/`jobRole.read`, and the withdraw route to `transfer.withdrawOwn`. Those routes belong to `org-structure-management`, `internal-transfer-workflow` and the new specs, and are changed by their own tasks. This plan only adds the actions (step 10) and removes the obsolete ones once unused (step 11). *(New 2026-12-02)*
- **Resource-level authorization rules.** Owned by each resource's spec (see Architecture Approach). *(New 2026-12-02)*

## Sequencing

1. ~~JWT signing/verification utility + environment-variable-based secret configuration.~~ *(Done — Merged.)*
2. ~~`POST /auth/login` (`API02`): payload validation (400 on malformed), credential lookup and verification against the minimal `Users` read-contract (including the `deletedAt` check), JWT issuance (200) or rejection (401).~~ *(Done — Merged; reworked by step 7.)*
3. ~~Login rate-limiting: 5 failed attempts / 15-minute window per username → 429 with `retry_after`.~~ *(Done — Merged; rekeyed by step 8.)*
4. ~~Cross-cutting authorization middleware (`API01`): bearer-token verification (401) applied to every protected route.~~ *(Done — Merged; extended by step 9.)*
5. ~~Role-permission matrix (code/config) covering all six roles + Admin, implementing `AC3`–`AC9`.~~ *(Done — Merged; extended by steps 10–11.)*
6. ~~Wire the middleware into every existing/future protected endpoint, explicitly excluding `user-management-console.API06`.~~ *(Done — Merged.)*
7. **(New 2026-12-02) Login by email.**
   - `API02` accepts `email` + `password`, validates the email format, and lowercases the email before lookup.
   - `findUserForLogin(email)` matches on `email`.
   - An inactive user gets the same 401 `invalid_credentials`.
   - Re-point `UT11`–`UT13` to email, and add `UT15` and `UT18`.
   - Covers `AC10`, `AC11`, `AC12`, `AC15`.
   - **Depends on** the `user-management-console` v1.1 task that adds `email` and `active` to the `User` schema being Merged.
   - **Release together with** `stakeholder-panel-ui` step 11 (the login form's email field). *(Added 2026-12-02 with `stakeholder-panel-ui.plan.md`.)* Switching the API alone would stop every user logging in through the current username form.
8. **(New 2026-12-02) Rate limiter keyed by normalised email.** Re-point `UT14`, and add `UT19`. Covers `AC13`.
9. **(New 2026-12-02) Per-request user check.**
   - Add `findUserForAuthentication(userId)`, reading `role` and `active` by `_id`.
   - Make `authenticateRequest` async, and return 401 if the user is missing, inactive, or has a different role.
   - Make `withAuthorization` await it.
   - Add `await` at each direct caller, with no other behaviour change: `src/app/api/admin/self-register/route.ts`, `admin/transfer-requests/[id]`, `departments`, `users`, `users/[id]`, `job-roles`, `transfer-requests/mine`, `transfer-requests/[id]`, `[id]/audit-log`, `[id]/manager-decision`, `[id]/hr-decision`, `[id]/payroll-task`, `[id]/it-task`, `[id]/facilities-task`, `[id]/hr-final-mapping`, `[id]/withdraw`.
   - Add `UT16` and `UT17`.
   - Covers `AC1`, `AC14`.
   - **Precondition:** ADR-0002 Accepted by the Architect. *(Met 2026-12-02: Accepted by Test Reviewer.)*
   - **Depends on** the same `user-management-console` schema task as step 7.
10. **(New 2026-12-02) Add the v1.1 permission actions** to `permissions.ts`, per the table in Architecture Approach, keeping the obsolete actions for now. Add `UT20` and `UT21`, and update `UT04` to an HR-approval action. Covers `AC3`, `AC4`, `AC5`, `AC9`.
11. **(New 2026-12-02) Remove the obsolete actions** from `permissions.ts`: `transfer.validateEligibilityAsHR`, `transfer.withdrawOwnPendingManager`, `transfer.finalManagerMappingAsHR`, `user.registerEmployee`, `admin.departmentRoleManagement`. **Blocked until** no route references any of them, which means the `org-structure-management` and `internal-transfer-workflow` tasks that switch their routes to the new actions are Merged. Before starting, search `src/` for each name to confirm.
