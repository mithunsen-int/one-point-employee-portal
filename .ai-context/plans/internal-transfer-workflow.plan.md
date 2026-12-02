# Plan: Internal Transfer Workflow

## Derived From
.ai-context/specs/internal-transfer-workflow.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–13 are implemented and Merged (`T01`–`T13` and the 2026-09-21 hotfix). The new steps start at 14.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap. ADR-0003 was **Accepted** separately by Test Reviewer, 2026-12-02.

## Architecture Approach

- **Workflow Engine Service** (existing module, `architecture.md`) is this plan's sole home. It owns the `TransferRequests` state machine end to end.
- **Cross-service reads are direct Mongoose queries against the owning collection, not internal HTTP calls.** This is consistent with the pattern already established in `rbac-api-security.plan.md` (reads `Users` directly) and `application-constants-management.plan.md` (direct module import, not an API call). Concretely:
  - ~~`departmentId`/`jobRoleId` validation (`API01`) — direct query against the `Departments`/`JobRoles` collections owned by `org-structure-management`.~~ *(Superseded 2026-12-02: both are copied from the posting.)*
  - ~~`location` validation (`API01`) — direct import from `application-constants-management`'s backend constants module.~~ *(Superseded 2026-12-02: requests no longer carry a Location.)*
  - ~~Eligibility check (`API04`) and Manager routing (`API03`) — direct query against the `Users` collection, reading `dateOfJoining` and `managerId`.~~ *(Amended 2026-12-02: Manager routing still reads `managerId`; the HR eligibility check is removed.)*
  - **Audit logging.** Every successful transition calls `transfer-audit-trail.API01` (an internal, non-HTTP call per that spec's own design) to append one entry, through the existing `recordTransitionAudit` helper. *(Amended 2026-12-02: the helper also passes the optional `reason`, `fromUserId` and `toUserId`.)*
  - **(New 2026-12-02) v1.1 reads:**
    - `JobPostings`: status, department, Job Role and `hiringManagerId`, for apply, access, queues and Sync.
    - `Users`: the applicant panel, Sync refusals and the profile update.
    - `Departments` and `JobRoles`: `active` and the department's `managerId`, for Sync (`AC29`).
- **No new module is introduced.** Authorization is enforced by the existing Auth/RBAC middleware (`rbac-api-security.plan.md`) for role-level checks. *(Amended 2026-12-02.)* Record-level rules ("this request is assigned to you", "you are this posting's hiring manager") stay in this module, through the request-access helper below, as `rbac-api-security`'s spec leaves resource-level checks to the owning spec.
- **(New 2026-12-02) Shared helpers this plan provides to other plans**, all in `src/services/workflow/`:
  - **`activeStatuses.ts`:** `ACTIVE_STATUSES` (every `Pending: …` status plus On Hold), `TERMINAL_STATUSES`, `isActiveStatus(status)`, and `terminalTransitionFields(now)` → `{ isActive: false, endedAt: now }`. Used by `org-structure-management` step 5, `user-management-console` steps 11–12, `transfer-eligibility-rules`, and `receiving-manager-evaluation`'s DO_NOT_RECOMMEND path.
  - **`requestAccess.ts`:** `canViewTransferRequest(identity, request, now)`. This moves the `AC19` rules now written inline in `GET /transfer-requests/{id}` into one function, and adds the v1.1 clauses: the posting's current hiring manager while the request is `Pending: Receiving Manager` or On Hold, and HR while it's `Completed` and not yet synced. Used by `API02` here and by `receiving-manager-evaluation`'s `API03`.
  - **`cancelEmployeeRequests(employeeId, actor, session)`** (`API12`), called by `user-management-console` step 12 inside its transaction.
  - **`handOverRequests({ departmentId, outgoingManagerId, incomingManagerId, actor }, session)`** (`API13`), called by `user-management-console` step 15 inside its transaction.
- **(New 2026-12-02) Atomic transitions (`AC33`).** Every state change becomes one conditional `findOneAndUpdate` whose filter includes the expected status (and, for tasks, the task's own `Pending` value). If no document matches, the handler re-reads the request and returns 409 `invalid_status` with the current status. Today the handlers read, check in memory, then `.save()`, so two concurrent actions can both pass the check.
  - **Existing defect this fixes:** the `AC25` move to `Pending: Transfer` is currently decided in memory by `allParallelTasksCompleted`. If the last two tasks complete at the same moment, each sees the other as still pending, and the request never leaves `Pending: Payroll, IT, Facilities`.
  - **The fix:** each task completion is its own conditional update. It's followed by an idempotent conditional update to `Pending: Transfer`, filtered on all three tasks being `Completed`, so whichever completion lands last moves the request exactly once.
- **(New 2026-12-02) Hold expiry.** `API02`, `API09` and `API10` read status through `receiving-manager-evaluation`'s `effectiveStatus` and filter helpers (`AC37`), never the raw `status`, so an expired hold behaves as `Pending: Receiving Manager`. `API09`'s conditional update accepts an expired On Hold request as withdrawable.
- **(New 2026-12-02) Transactions (ADR-0003, Accepted 2026-12-02 by Test Reviewer)** are used where one operation writes more than one document:
  - **Apply:** request created, posting's `hasApplications` set, audit entry.
  - **Sync:** user profile updated, request marked synced, audit entry.
  - **`API12`/`API13`:** run inside the caller's transaction.

  Single-request transitions stay as one atomic document update followed by the audit append, the existing pattern.

## Data Model

**New collection: `TransferRequests`** (first plan to introduce it). It's a new collection within the already-approved MongoDB datastore, not a new datastore, so no ADR is triggered.

| Field | Type | Notes |
|---|---|---|
| `employeeId` | ObjectId (ref `Users`) | The requesting Employee |
| `departmentId` | ObjectId (ref `Departments`) | ~~Validated to exist at submission (`API01`, 404 otherwise)~~ *(Amended 2026-12-02: copied from the posting at apply time; the target department.)* |
| `jobRoleId` | ObjectId (ref `JobRoles`) | ~~Validated to exist at submission~~ *(Amended 2026-12-02: copied from the posting at apply time.)* |
| ~~`location`~~ | ~~String~~ | *(Removed 2026-12-02 by step 27; requests no longer carry a Location.)* |
| `effectiveDate` | Date | |
| `reason` | String, optional | |
| `status` | String enum | ~~`Pending: Manager` \| `Pending: HR` \| `Pending: Payroll, IT, Facilities` \| `Pending: Transfer` \| `Rejected` \| `Withdrawn` \| `Completed`~~ *(Amended 2026-12-02: the ten values of the constants module's `transferRequestStatuses`, imported, not redefined here. Adds `Pending: Receiving Manager`, `On Hold` and `Cancelled – Employee Inactive`.)* |
| `assignedManagerId` | ObjectId (ref `Users`), snapshotted | Copied from the Employee's `managerId` **at submission time** (see the decision below). *(Amended 2026-12-02: changed only by `API13` handover, `AC32`.)* |
| `managerDecisionReason` | String, optional | Required at the application layer when `decision: "reject"` (see Constitution Check). |
| `hrDecisionReason` | String, optional | Same conditional-required pattern. |
| `payrollTaskStatus`, `itTaskStatus`, `facilitiesTaskStatus` | String enum | ~~(`Pending` \| `Completed`)~~ *(Amended 2026-12-02: `Pending` \| `Completed` \| `Cancelled`. `Cancelled` is set only by `API12`.)* Independent per `AC10`–`AC12`. |
| ~~`newManagerId`~~ | ~~ObjectId, optional~~ | *(Removed 2026-12-02 by step 27; the final step no longer picks a Manager.)* |
| `submittedAt`, `completedAt` | Date | |

**(New 2026-12-02) v1.1 fields and indexes.** Every rule is a Mongoose validator or index, an application-layer guarantee per `int-standards.nextjs.md`, and each gets a test proving it is enforced.

| Field / index | Type | Rule / used by |
|---|---|---|
| `postingId` | ObjectId ref `JobPosting`, required | The posting applied to. Read by `internal-job-postings` (Manager visibility), `transfer-eligibility-rules`, `receiving-manager-evaluation`. |
| `isActive` | Boolean, default `true` | `false` in the same write as every move to a terminal status, via `terminalTransitionFields`. Read by `transfer-eligibility-rules` rule 1 and the active-request guards. |
| `endedAt` | Date, default `null` | Set in the same write as every move to a terminal status. Read by `transfer-eligibility-rules` rule 3. |
| `synced` / `syncedAt` / `syncedBy` | Boolean default `false` / Date / ObjectId | Set once by Sync (`AC28`). |
| `evaluations`, `deferralCount`, `holdUntil`, `holdReleaseAt` | per `receiving-manager-evaluation.plan.md` | Added by that plan's step 1. This plan keeps them and does not redefine them. |
| **Partial unique index `{ employeeId: 1 }` where `isActive: true`** | | At most one active request per employee, guaranteed by the database. This is `transfer-eligibility-rules.AC7`'s race guard. Its duplicate-key error on apply becomes `409 not_eligible` (`active_request`). |
| `{ assignedManagerId: 1, status: 1 }` | | Manager queue (`AC21`), handover (`AC32`). |
| `{ postingId: 1 }` | | Hiring-manager queue and access, Manager posting visibility. |
| `{ departmentId: 1, isActive: 1 }` | | `org-structure-management`'s in-use check. |
| `{ status: 1, synced: 1 }` | | HR queue: `Completed` and not synced (`AC22`). |

**Decision — `assignedManagerId` is snapshotted at submission, not looked up live on every subsequent check.** Rationale: `internal-transfer-workflow.spec.md`'s Context defines "the assigned Manager" as the employee's `managerId` at the point the term is used. Snapshotting avoids the request's approver silently changing mid-flight if the employee's manager is reassigned elsewhere while a request is pending, which can be indefinite under this project's no-SLA constraint. This is a plan-level decision, not stated in the spec, and flagged here explicitly rather than left for implementation to decide silently (#13). *(Amended 2026-12-02: the snapshot now changes in exactly one case, a department Manager replacement, through `API13` (`AC32`), with an audit entry per request.)*

**Conditional-required fields are application-layer, not Mongoose-schema-enforced.** `managerDecisionReason`/`hrDecisionReason` are required only when the corresponding `decision` is `"reject"`. Mongoose has no native cross-field conditional-required equivalent to a relational check-constraint, so this is validated in the route handler, not the schema, per `int-standards.nextjs.md`'s Database Layer guidance. Documented here explicitly, not left implicit. *(Note, 2026-12-02: the required withdrawal reason (`AC16`) follows the same pattern. It's validated in the handler and stored in the audit entry, not on the request.)*

**(New 2026-12-02) Sync's profile update (`AC28`)** writes these `Users` fields, which `user-management-console` owns:
- `departmentId` ← the posting's department
- `jobRoleId` ← the posting's Job Role
- `managerId` ← that department's current `managerId`
- `locationSetup`, `officeLocation`, `roleOverview`, `keyResponsibilities` ← the posting's values
- `roleStartDate` ← the request's `effectiveDate`

All of it happens in one transaction with marking the request synced. The write bypasses `user-management-console`'s HTTP guards on purpose, because Sync has its own refusal rules (`AC29`), but it still runs the `User` schema validators.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | All endpoints, plus the new Sync, `API12` and `API13`, get Red tests before implementation, and every race in `AC33`/`AC26` gets a concurrency test. Merged tests contradicted by v1.1 (listed in the spec's Status note) are rewritten in the step that changes the behaviour. *(Amended 2026-12-02)* |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan; Jest covers it. RTL is N/A, because no UI component is built by this plan. The v1.1 screens belong to `stakeholder-panel-ui`. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | The `status` and task-status enums (now including `Cancelled`), `postingId` required, and the partial unique active-request index are tested at schema level. The conditional-required reasons are tested at the route-handler level, per the Data Model note above. *(Amended 2026-12-02)* |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | Payroll's salary/compensation/tax fields (`API05`) are never logged, only the fact that the task completed. The applicant panel data returned by `API02` is never logged either. *(Amended 2026-12-02)* |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Role-level checks through the `rbac-api-security` middleware. Record-level rules through `canViewTransferRequest` and each action's own eligibility, all server-side. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | `TransferRequests` stays in MongoDB. Transactions (ADR-0003) need a replica set, which is a deployment mode of the approved datastore. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | Every lookup (`postingId`, `employeeId`, request `id`) is a typed, single-field or id query on a validated value, never a spread of raw request content into a filter. Conditional updates build their filters from server-side constants. *(Amended 2026-12-02)* |
| Parallel Payroll/IT/Facilities tasks are independently completable (Architectural Constraints) | ✓ | Three separate status fields, three separate endpoints (`API05`–`API07`), each updating only its own field, which implements `AC10`–`AC12` directly. *(Amended 2026-12-02: each completion is now an atomic conditional update on its own field, and `API12` cancels only tasks still `Pending`, so a completed task is never undone.)* |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. The one new architectural dependency, multi-document transactions, has **ADR-0003 (Accepted 2026-12-02 by Test Reviewer)**. The precondition on steps 19, 24, 25 and 26 is met. *(Amended 2026-12-02)* |
| Codebase constants (Architectural Constraints) | ✓ | The status list comes from `transferRequestStatuses` in the backend constants module. The time zone (for the applicant panel's `tenureDays`) comes from the shared `organisationDate` helper. *(New 2026-12-02)* |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:** one blanket justification, stated per endpoint as required.
- **`API01`–`API11`:** Rate limit: **none, deferred.** Every one of these endpoints is authenticated and role-gated (through `rbac-api-security`). Each is performed by internal staff (Employee, Manager, HR, Payroll, IT, Facilities, Admin) acting on their own or an assigned request. None is a public-facing or credential-guessing surface like `rbac-api-security.API02`'s login, so no brute-force or enumeration risk profile applies the same way. If abuse patterns emerge in practice, that's a future plan revision, not invented here. *(Amended 2026-12-02: `API11` (Sync) added on the same reasoning.)*
- **`API12`, `API13`:** Rate limit: **N/A.** They are internal functions called inside `user-management-console`'s operations, not HTTP endpoints. *(New 2026-12-02)*

## Explicitly Deferred

- **Failure or correction path for Payroll/IT/Facilities tasks** beyond "No Action Needed." Per spec's Explicitly Out of Scope, this plan builds only the happy-path completion for each.
- **Notification behavior on Manager/HR rejection.** Per spec's Explicitly Out of Scope, no notification mechanism is built here.
- ~~Enforcement (or non-enforcement) of one-active-request-per-Employee.~~ *(Resolved 2026-12-02: enforced by the partial unique index, for `transfer-eligibility-rules`.)*
- **HR assignment/routing logic** (which specific HR user reviews a request). Per spec's Explicitly Out of Scope, `API04` is callable by any authenticated HR user, not routed to a specific one.
- **SLA/escalation, and notifications beyond in-app confirmation.** Out of scope project-wide.
- **Owned by other specs** *(New 2026-12-02)*:
  - eligibility rules (`transfer-eligibility-rules`; this plan only calls `evaluateEligibility`);
  - scorecards, deferral, lift and the expiry mechanism (`receiving-manager-evaluation`);
  - posting management (`internal-job-postings`);
  - the deactivation and replacement operations themselves (`user-management-console`);
  - the screens (`stakeholder-panel-ui`).
- **Not adopted:** Effective Date rules such as a minimum lead time, editing a request before the Manager acts, HR cancellation of approved transfers, and effective-date blocking. *(New 2026-12-02)*
- **Wrapping single-request transitions in transactions.** Not needed, since each is one atomic document update followed by the existing audit append. Revisit only if a later plan revision requires an audit entry to be strictly atomic with the transition. *(New 2026-12-02)*

## Sequencing

1. ~~`TransferRequests` Mongoose schema/model — all fields and enums per the Data Model above.~~ *(Done — Merged; extended by step 14.)*
2. ~~`POST /transfer-requests` (`API01`) — submission, with `departmentId`/`jobRoleId`/`location` validation and `assignedManagerId` snapshot.~~ *(Done — Merged; reworked by step 19.)*
3. ~~`GET /transfer-requests/{id}` (`API02`) — status/history/pending-stakeholders view, scoped to the requesting Employee.~~ *(Done — Merged; reworked by steps 15 and 22.)*
4. ~~`POST /transfer-requests/{id}/manager-decision` (`API03`).~~ *(Done — Merged; reworked by steps 16–17.)*
5. ~~`POST /transfer-requests/{id}/hr-decision` (`API04`) — ≥90-day eligibility check against `dateOfJoining`, approve/reject, spawns the three parallel task records on approve.~~ *(Done — Merged; reworked by steps 16 and 18.)*
6. ~~`POST .../payroll-task`, `.../it-task`, `.../facilities-task` (`API05`–`API07`).~~ *(Done — Merged; made atomic by step 16.)*
7. ~~`POST /transfer-requests/{id}/hr-final-mapping` (`API08`) — sets `newManagerId`, status `Completed`.~~ *(Done — Merged; reworked by step 20.)*
8. ~~`POST /transfer-requests/{id}/withdraw` (`API09`) — Employee-only, `Pending: Manager`-only.~~ *(Done — Merged; reworked by step 21.)*
9. ~~Audit-trail integration — a shared helper invoked at the end of every successful transition.~~ *(Done — Merged; extended by step 21.)*
10. ~~`GET /transfer-requests/mine` (`API10`).~~ *(Done — Merged; extended by step 23.)*
11. ~~`API02` carve-out for the assigned Manager.~~ *(Done — Merged; moved into the helper by step 15.)*
12. ~~`API02` carve-out, part 2 — HR/Payroll/IT/Facilities.~~ *(Done — Merged; moved into the helper by step 15.)*
13. ~~**`Pending: Transfer` status (`AC25`).**~~ *(Done — Merged; its concurrency defect is fixed by step 16.)*
14. **(New 2026-12-02) Request schema v1.1 and active-status helpers.**
    - `status` imports `transferRequestStatuses`, and task statuses gain `Cancelled`.
    - Add `postingId`, `isActive`, `endedAt` and `synced`/`syncedAt`/`syncedBy`, plus the partial unique active-request index and the other indexes.
    - Make `location`, `departmentId`/`jobRoleId` validation and `newManagerId` tolerant, keeping them until step 27.
    - Add `activeStatuses.ts`.
    - Schema tests, including the index refusing a second active request.
    - **Do this step first:** `transfer-eligibility-rules` step 2, `receiving-manager-evaluation` steps 1 and 3, `internal-job-postings` step 6, `org-structure-management` step 5 and `user-management-console` step 11 depend on it.
    - **Depends on** `application-constants-management` step 3.
15. **(New 2026-12-02) Request-access helper.**
    - Move `AC19`'s rules from the `API02` route into `requestAccess.ts` unchanged, keeping the hotfix's historical-actor clause.
    - Add the hiring-manager clause (reads `JobPostings.hiringManagerId`) and the HR-before-Sync clause.
    - Use `effectiveStatus` for On Hold.
    - Re-point `UT19`/`UT19a`, and add `UT19b`.
    - **Depends on** `internal-job-postings` step 1 and `receiving-manager-evaluation` step 2.
16. **(New 2026-12-02) Atomic transitions and terminal fields (`AC33`).**
    - Convert `API03`–`API09`'s read-check-save handlers into conditional `findOneAndUpdate`s, each returning 409 `invalid_status` with the current status on no match.
    - Every move to a terminal status sets `terminalTransitionFields`.
    - Replace `allParallelTasksCompleted`'s in-memory decision with the idempotent conditional update to `Pending: Transfer`.
    - No other behaviour change in this step. Add `UT36`, plus a concurrent last-two-tasks test proving `Pending: Transfer` is reached exactly once.
17. **(New 2026-12-02) Manager approval leads to `Pending: Receiving Manager`** (`AC4`, `AC34`). Rewrite `UT04`, and add `UT37`.
18. **(New 2026-12-02) Remove the HR tenure check** (`AC7`; `transfer-eligibility-rules.AC8`). `API04` no longer reads `dateOfJoining`. Rewrite `UT07`. **Unblocks** `user-management-console` step 16.
19. **(New 2026-12-02) Apply to a posting (`API01` v1.1).** In one transaction:
    - validate `postingId`/`effectiveDate`, and refuse `departmentId`/`jobRoleId`/`location` with 400;
    - 404 `posting_not_found`, or 409 `posting_closed`;
    - call `evaluateEligibility` and return 409 `not_eligible` with its reasons;
    - copy `departmentId`/`jobRoleId` from the posting, and set `assignedManagerId` to the employee's `managerId`;
    - create the request;
    - set the posting's `hasApplications` with a conditional update (`AC27`);
    - append the audit entry.

    A duplicate-key error on the active-request index also becomes `not_eligible`/`active_request` (`AC26`). Rewrite `UT01`/`UT02`, and add `UT26`–`UT28`, plus `transfer-eligibility-rules.UT11`/`UT12`.
    - **Precondition:** ADR-0003 Accepted. *(Met 2026-12-02: ADR-0003 Accepted by Test Reviewer.)*
    - **Depends on** `transfer-eligibility-rules` step 2, `internal-job-postings` step 1, and `user-management-console` step 9 (transaction helper).
    - **Unblocks** `application-constants-management` step 5 (server side).
20. **(New 2026-12-02) Final step (`API08` v1.1).** No payload (400 if any field is supplied). `Pending: Transfer` → `Completed`, with `completedAt` and the terminal fields set, and no profile change (`AC13`, `AC14`). Rewrite `UT13`.
21. **(New 2026-12-02) Withdraw (`API09` v1.1).**
    - Reason required (400).
    - Allowed in `Pending: Manager`, `Pending: Receiving Manager`, On Hold (including an expired hold) and `Pending: HR`, through one conditional update. The terminal fields are set, and the reason goes in the audit entry (`AC16`, `AC17`, `AC37`).
    - Switch to `transfer.withdrawOwn`. Rewrite `UT16`/`UT17`, and add `UT40`.
    - **Depends on** `transfer-audit-trail`'s schema step (`reason`) and `rbac-api-security` step 10.
22. **(New 2026-12-02) Request detail (`API02` v1.1).** Access through `canViewTransferRequest`. The response adds:
    - the `posting` object;
    - `deferralCount` and the effective `holdUntil`;
    - the Sync fields and task statuses including `Cancelled`;
    - the `applicant` object, only for the assigned Manager, the hiring manager or HR, with `tenureDays` from `organisationDate` (`AC19`, `AC35`–`AC37`).

    Add `UT38`, `UT39`. **Depends on** step 15 and `transfer-eligibility-rules` step 1 (date helper).
23. **(New 2026-12-02) Queues (`API10` v1.1).**
    - Manager also gets `Pending: Receiving Manager` and effective On Hold requests for postings they hire for.
    - HR also gets `Completed` requests not yet synced.
    - The response adds `postingId`/`synced` (`AC21`, `AC22`, `AC37`).
    - Add `UT21b`, `UT22b`.
24. **(New 2026-12-02) Sync (`API11`).** HR only (`transfer.syncProfileAsHR`). In one transaction:
    - the refusal checks in order (`AC29`);
    - the profile update described in Data Model;
    - mark the request synced;
    - append the audit entry (`AC28`–`AC30`).

    Add `UT29`–`UT32`.
    - **Precondition:** ADR-0003 Accepted. *(Met 2026-12-02: ADR-0003 Accepted by Test Reviewer.)*
    - **Depends on** `user-management-console` step 8, `org-structure-management` steps 3–4, and `rbac-api-security` step 10.
25. **(New 2026-12-02) `cancelEmployeeRequests` (`API12`).** Using the caller's session:
    - active requests, and `Completed` requests not yet synced, move to `Cancelled – Employee Inactive`, with the terminal fields set;
    - `Pending` tasks become `Cancelled`;
    - one audit entry per request, with the deactivating user as actor (`AC31`).

    Add `UT33`, `UT34`. **Precondition:** ADR-0003 Accepted *(Met 2026-12-02: ADR-0003 Accepted by Test Reviewer.)*. **Must be Merged before** `user-management-console` step 12.
26. **(New 2026-12-02) `handOverRequests` (`API13`).** Using the caller's session:
    - `Pending: Manager` requests of the department's employees assigned to the outgoing Manager are reassigned;
    - one audit entry per affected request (including `Pending: Receiving Manager`/On Hold requests for the department's postings), with `fromUserId`/`toUserId` (`AC32`).

    Add `UT35`. **Precondition:** ADR-0003 Accepted *(Met 2026-12-02: ADR-0003 Accepted by Test Reviewer.)*. **Depends on** `transfer-audit-trail`'s schema step. **Must be Merged before** `user-management-console` step 15.
27. **(New 2026-12-02) Clean-up.** Remove `location` and `newManagerId` from the schema, and remove `allParallelTasksCompleted` if it's no longer used. **Blocked until** step 19 has removed the server-side Location validation and `stakeholder-panel-ui`'s task replacing the old Submit form is Merged. Before starting, search `src/` for both field names to confirm.
