# Spec: Role-Based Access Control and API Security

## Spec ID

rbac-api-security

## Status

Plan Reviewed

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/rbac-api-security.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/rbac-api-security.plan.md`, Sequencing steps 7–11; ADR-0002 (Proposed) drafted alongside. Awaiting plan review and ADR-0002 acceptance.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-rbac-api-security.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-007. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T08` stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 makes wrong, which new tasks must change along with its tests (not silently delete them):*
- *login by `username` (`T02`, `UT11`–`UT13`)*
- *the rate limiter keyed by username (`T03`, `UT14`)*
- *`authenticate.ts` trusting the token without looking up the user (`T04`)*
- *the permission matrix in `permissions.ts` (`T05`)*

*Earlier history: reopened `In QA` → `In Development` → `In QA` on 2026-09-21 via `T08`, wiring the real MongoDB connection at server startup.)*

## Linked BRD

.ai-context/BRD.md#BRD-007

## Intent

Every action across the Internal Transfer Journey System is gated by the acting user's role (Employee, Manager, HR, Payroll, IT, Facilities or Admin), so that a user can only perform the actions their role permits.
- **Server-side checks.** Every API endpoint enforces this server-side, rather than relying on the client to hide disallowed actions. This applies uniformly across the Admin Panel and Stakeholder Panel, for every state-changing operation this project defines.
- **Login.** Users sign in with their email and password.
- **Current status checked on every request.** A user who has been deactivated, or whose role has changed since their token was issued, is refused on their next request, not only when the token expires.
- **No external identity provider** (LDAP/SSO) is introduced in this phase (BRD-007; SOW §6.1, §7, §9).

*(Amended 2026-12-02. v1.0: login by username; the token's role was trusted until expiry.)*

## Context

- **Builds on:** `.ai-context/architecture.md` (Auth/RBAC Service module).
- **Related (Amended 2026-12-02):** the specs that reference this spec's role/permission contract are:
  - `internal-transfer-workflow`
  - `user-management-console` (v1.1, In Peer Review)
  - `org-structure-management` (v1.1, In Peer Review)
  - `transfer-admin-oversight`
  - `internal-job-postings` (Draft v1.0)
  - `admin-panel-ui`
  - `stakeholder-panel-ui`
  - the specs still to be drafted for BRD-010 and BRD-011

  They depend on this spec, not the reverse. BRD-005's application-constants feature has no API surface and does not consume this contract.
- **Non-blocking read-only note (New 2026-12-02):** `.ai-context/specs/user-management-console.spec.md` owns the user records this spec reads at login and on every request (`email`, `passwordHash`, `role`, active status). This is a read contract only, so it does not make this spec wait on that spec's Gate 1.
- **API contract (if consuming an external one):** None. No external identity provider is introduced in this phase (BRD-007 Decided; SOW §9 Assumptions).
- **Authentication mechanism:** JWT bearer tokens. See `.ai-context/decisions/ADR-0001-jwt-authentication.md` for the decision, rationale and consequences.
  - **(New 2026-12-02)** `AC14` adds a check of the user's current active status and role on every authenticated request. ADR-0001 describes stateless tokens and leaves revocation undecided, so the plan for this amendment must record the mechanism as an update to ADR-0001 or a new ADR (BRD-007 amendment; tracked in `discovery-analysis.md`).

## API Contract

### rbac-api-security.API01 — Authorization enforcement (cross-cutting, applies to every protected endpoint)

**Request payload:** N/A. This is an enforcement rule applied to every existing and future endpoint's request handling, not a distinct endpoint.
**Success response:** The endpoint's own success response proceeds unmodified when the acting user is active, their current role matches their token, and that role is permitted to perform the requested action.
**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 401 | No valid bearer token on the request (`Authorization: Bearer <token>` missing, malformed or expired); **or** the token is valid but its user no longer exists, is inactive, or now holds a different role from the one in the token *(condition amended 2026-12-02)* | `{ "error": { "code": "UNAUTHENTICATED", "message": string } }` |
| 403 | The authenticated user's role is not permitted to perform the requested action | `{ "error": { "code": "FORBIDDEN", "message": string } }` |

### rbac-api-security.API02 — POST /auth/login

**Mechanism:** JWT bearer tokens. See `ADR-0001-jwt-authentication.md`.

**Request payload:**

```json
{
  "email": "string",
  "password": "string"
}
```

*(Amended 2026-12-02. v1.0: `username` instead of `email`.)*

**Success response (200):**

```json
{
  "access_token": "string",
  "token_type": "Bearer",
  "expires_in": "number"
}
```

**Exceptions:**
| Code | Condition | Response body |
|---|---|---|
| 401 | Invalid credentials: no user with that email (matched regardless of case), wrong password, or the user is inactive. All three cases return the identical response. *(Amended 2026-12-02)* | `{ "error": "invalid_credentials" }` |
| 429 | Rate limit exceeded for that email *(amended 2026-12-02: counted per normalised email)* | `{ "error": "rate_limited", "retry_after": "number" }` |
| 400 | Malformed payload | `{ "error": "validation_error", "fields": ["string"] }` |

The specific rate-limit threshold (attempts per window) is not fixed here. That is a plan-stage decision (see Explicitly Out of Scope); this contract only fixes that a 429 response exists.

## Acceptance Criteria

1. rbac-api-security.AC1 — Given a request to any protected endpoint with no valid authenticated identity, when the request is received, then the API responds 401 Unauthenticated and the requested action is not performed.
2. rbac-api-security.AC2 — Given an authenticated request whose user's role is not permitted to perform the requested action, when the request is received, then the API responds 403 Forbidden and the requested action is not performed.
3. rbac-api-security.AC3 — Given a user with role Employee, when they request an action other than these, then the API rejects the action per AC2:
   - viewing ACTIVE job postings;
   - viewing their own eligibility status;
   - applying to a posting (initiating a transfer request);
   - viewing their own request's status, history and pending stakeholders;
   - withdrawing their own request while it is in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`.

   *(Amended 2026-12-02. v1.0: initiate, view own, withdraw only while Pending Manager Approval.)*
4. rbac-api-security.AC4 — Given a user with role Manager, when they request an action other than these, then the API rejects the action per AC2:
   - approving or rejecting a transfer request routed to them as the employee's current Manager;
   - evaluating, deferring, or lifting the hold on a transfer request for a posting where they are the hiring manager;
   - viewing the job postings they hire for, or that are referenced by requests where they are or were the current Manager.

   *(Amended 2026-12-02. v1.0: approve/reject as Manager only.)*
5. rbac-api-security.AC5 — Given a user with role HR, when they request an action other than these, then the API rejects the action per AC2:
   - approving or rejecting a transfer request routed to them for HR review;
   - performing the final step on a `Pending: Transfer` request;
   - performing the one-time Sync on a `Completed` request;
   - managing Employee, Manager, Payroll, IT and Facilities user accounts (including manager replacement);
   - managing departments;
   - managing job postings;
   - reading the Job Role list.

   *(Amended 2026-12-02. v1.0: validating eligibility, HR approve/reject, final manager mapping. Eligibility validation at the HR stage is removed by the BRD-001 amendment.)*
6. rbac-api-security.AC6 — Given a user with role Payroll, when they request an action other than updating salary/compensation/tax/cost-center data for their own assigned parallel task, or marking it "No Action Needed," then the API rejects the action per AC2.
7. rbac-api-security.AC7 — Given a user with role IT, when they request an action other than provisioning or revoking systems access, permissions, or devices for their own assigned parallel task, then the API rejects the action per AC2.
8. rbac-api-security.AC8 — Given a user with role Facilities, when they request an action other than arranging workspace, office logistics, or location setup for their own assigned parallel task, then the API rejects the action per AC2.
9. rbac-api-security.AC9 — Given a user with role Admin, when they request any of these, then the API permits the action:
   - user management (every non-Admin account, plus their own profile fields other than role);
   - department management;
   - Job Role management;
   - job posting management;
   - transfer-request monitoring and the dashboard.

   Given a request to register any new user from a role other than Admin or HR, or from HR for an HR account, then the API rejects that request per AC2.

   *(Amended 2026-12-02. v1.0: Admin user/department/role management and monitoring; only Admin or HR may register Employees.)*
10. rbac-api-security.AC10 — Given valid `email`/`password` credentials of an active user, when `POST /auth/login` is called, then the API responds 200 with an `access_token`, `token_type` of `"Bearer"`, and `expires_in`.
    *(Amended 2026-12-02: `email` replaces `username`; active user.)*
11. rbac-api-security.AC11 — Given invalid credentials (an unknown email, a wrong password, or the credentials of an inactive user), when `POST /auth/login` is called, then the API responds 401 with `{ "error": "invalid_credentials" }`, the response is identical in all three cases, and no token is issued.
    *(Amended 2026-12-02: email; inactive user added.)*
12. rbac-api-security.AC12 — Given a login request missing or malformed `email`/`password` fields, when `POST /auth/login` is called, then the API responds 400 with `{ "error": "validation_error", "fields": [...] }` naming each invalid field.
    *(Amended 2026-12-02: `email` replaces `username`.)*
13. rbac-api-security.AC13 — Given login attempts for one email exceeding the (plan-defined) rate-limit threshold, when a further `POST /auth/login` request is made for that email, in any letter case, then the API responds 429 with `{ "error": "rate_limited", "retry_after": ... }`. Attempts for a different email are not affected.
    *(Amended 2026-12-02: counted per normalised email.)*
14. rbac-api-security.AC14 — Given a request carrying an otherwise valid, unexpired token, when its user has since been deactivated, no longer exists, or holds a different role from the one in the token, then the API responds 401 Unauthenticated and the requested action is not performed. *(New 2026-12-02)*
15. rbac-api-security.AC15 — Given a login request whose `email` differs from the stored address only in letter case, when the password is correct and the user is active, then the API responds 200 as in AC10. *(New 2026-12-02)*

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
| --- | --- | --- | --- |
| rbac-api-security.UT01 | AC1 | Request to a protected endpoint with no authenticated identity | 401 Unauthenticated; action not performed |
| rbac-api-security.UT02 | AC2 | Authenticated user requests an action outside their role's permitted set | 403 Forbidden; action not performed |
| rbac-api-security.UT03 | AC3 | Employee attempts to approve a transfer request (Manager-only action) | 403 Forbidden |
| rbac-api-security.UT04 | AC4 | Manager attempts to perform an HR approval *(amended 2026-12-02: v1.0 used HR eligibility validation, which no longer exists)* | 403 Forbidden |
| rbac-api-security.UT05 | AC5 | HR attempts to update Payroll compensation data for a parallel task | 403 Forbidden |
| rbac-api-security.UT06 | AC6 | Payroll attempts to provision IT systems access | 403 Forbidden |
| rbac-api-security.UT07 | AC7 | IT attempts to arrange Facilities workspace logistics | 403 Forbidden |
| rbac-api-security.UT08 | AC8 | Facilities attempts to register a new Employee user | 403 Forbidden |
| rbac-api-security.UT09 | AC9 | Manager attempts to register a new Employee user (only Admin/HR permitted) | 403 Forbidden |
| rbac-api-security.UT10 | AC9 | Admin performs a Department/BU management action | 200 (permitted) |
| rbac-api-security.UT11 | AC10 | Valid `email`/password of an active user submitted to `POST /auth/login` *(amended 2026-12-02)* | 200; `access_token`, `token_type: "Bearer"`, `expires_in` returned |
| rbac-api-security.UT12 | AC11 | Wrong password submitted to `POST /auth/login` | 401; `{ "error": "invalid_credentials" }`; no token issued |
| rbac-api-security.UT13 | AC12 | Login request missing the `password` field | 400; `{ "error": "validation_error", "fields": ["password"] }` |
| rbac-api-security.UT14 | AC13 | Login attempts for one email exceed the rate-limit threshold *(amended 2026-12-02)* | 429; `{ "error": "rate_limited", "retry_after": ... }` |
| rbac-api-security.UT15 | AC11 | Correct email and password of an inactive user | 401; same body as UT12; no token issued |
| rbac-api-security.UT16 | AC14 | Token issued, user then deactivated, then a protected endpoint is called with that token | 401 Unauthenticated; action not performed |
| rbac-api-security.UT17 | AC14 | Token issued as Employee, role then changed to Manager, then the old token is used | 401 Unauthenticated |
| rbac-api-security.UT18 | AC15 | Login with "A@X.com" for a user stored as "a@x.com" | 200; token issued |
| rbac-api-security.UT19 | AC13 | Threshold exceeded for "a@x.com", then a login attempt as "A@X.com" | 429 |
| rbac-api-security.UT20 | AC5 | HR manages a department; HR attempts to deactivate a Job Role | 200 (permitted); 403 |
| rbac-api-security.UT21 | AC4 | Manager evaluates a request for a posting where they are not the hiring manager | 403 Forbidden |

## Explicitly Out of Scope

- External identity/SSO/LDAP integration (BRD-007 Decided; SOW §9 Assumptions).
- Multi-factor authentication. Not named anywhere in the SOW or BRD.
- Password reset, account recovery, password change, temporary passwords and password policy. Not named in the SOW or BRD, and the sister project's password rules were not adopted on 2026-12-02. *(Amended 2026-12-02: change, temporary passwords and policy listed explicitly.)*
- Specific rate-limiting thresholds per endpoint. A plan-stage decision (constitution.md), not a spec-level acceptance criterion. The 429 contract shape is fixed (AC13); the number of attempts or the window that triggers it is not.
- Token refresh or re-authentication after `expires_in` elapses. Not specified by BRD/SOW, and ADR-0001 explicitly does not decide this.
- General token revocation before natural expiry, such as forced logout or a compromised token. Not specified by BRD/SOW, and ADR-0001 explicitly does not decide this. **Exception (2026-12-02):** tokens of users who become inactive or change role are refused under `AC14`. That is the only revocation this spec requires.
- Password storage/hashing implementation. A plan-stage detail, not a spec-level contract concern.
- **Resource-level checks**, e.g. "this request is routed to this Manager" or "this posting is visible to this Manager". This spec fixes which roles may attempt an action. The specs owning each resource enforce the per-record rules through this spec's 403 contract. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)

- **Server-side authorization.** Role-based authorization is enforced server-side, at the API layer, for every role. Client-side gating is never a substitute (Security Posture).
- **No personal data in logs.** No employee personal or organizational data may appear in logs at any level, including the email submitted at login (Security Posture). *(Amended 2026-12-02: email named.)*
- **Untrusted input.** MongoDB is the sole approved datastore. No client-supplied object, including the login `email`, may be passed unvalidated into a Mongoose query filter (Security Posture / Architectural Constraints).
- **No external integration.** No external identity or system integration in this phase (Security Posture).
- **ADR for the new check.** No new datastore without an ADR. The per-request user check in `AC14` must use MongoDB, the existing datastore, and its design must be recorded as an ADR update or a new ADR at plan stage (Architectural Constraints). *(New 2026-12-02)*
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency, availability, RPO or RTO targets yet. This spec does not invent one; any such target must be raised as an explicit Gate 1 question, not assumed (Non-Functional Baselines).
- **Contract stability.** API02's payload changes from `username` to `email`, and API01 gains a 401 condition. Under the Versioning Rules this needs a spec revision and a new Gate 1 pass, which this v1.1 is. *(New 2026-12-02)*
