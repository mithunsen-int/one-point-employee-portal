# Plan: Transfer Request Audit Trail

## Derived From
.ai-context/specs/transfer-audit-trail.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–3 are implemented and Merged (`T01`–`T04`). The new steps start at 4.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **Audit Logging Service** (existing module, `architecture.md`) is this plan's sole home.
- **`API01` (append) is invoked internally, in-process,** not as an HTTP call, consistent with this project's established cross-service pattern (direct calls and queries, not internal HTTP hops). *(Amended 2026-12-02: v1.0 had one caller, `internal-transfer-workflow`'s shared audit-log helper. v1.1 adds more callers, all in-process:)*
  - `internal-transfer-workflow`, through `recordTransitionAudit`: apply, decisions, tasks, final step, withdraw, Sync, and the `API12`/`API13` cancel and handover functions;
  - `receiving-manager-evaluation`: scorecard submission and early lift.
- **`API02` (read) authorizes the "requesting Employee" case** with a direct Mongoose query against `TransferRequests.employeeId` (owned by `internal-transfer-workflow`), comparing it with the caller's identity from their JWT claims. Admin's authorization is a simple role check, with no cross-query needed. *(Unchanged 2026-12-02.)*
- **(New 2026-12-02) Append function signature.** `appendAuditLogEntry(transferRequestId, actor, action, options?)` gains an optional `options` object `{ reason?, fromUserId?, toUserId?, session? }`.
  - `session` lets the entry be written inside the caller's transaction (ADR-0003), for the apply, Sync, cancel and handover operations.
  - Existing three-argument calls keep working unchanged.
  - `recordTransitionAudit` forwards the same options.
- **(New 2026-12-02) No scorecard content in entries (`AC11`).** This is the calling code's obligation: `receiving-manager-evaluation` passes only the event and recommendation in `action`, and never a rating or text. This plan keeps `action` a plain string and adds no field that could carry scorecard data. The obligation is checked by `UT13`, which inspects the entries written by a real evaluation submission.

## Data Model

**New collection: `AuditLogs`.**

| Field | Type | Notes |
|---|---|---|
| `transferRequestId` | ObjectId (ref `TransferRequests`), indexed | Indexed for efficient per-request lookup (`API02`). |
| `actorId` | ObjectId (ref `Users`) | |
| `actorRole` | String, snapshotted | The actor's role **at the time of the action**, not looked up live from `Users`. If a user's role changes later, the historical entry must still show the role they held when they acted. This is the same snapshotting principle `internal-transfer-workflow.plan.md` applied to `assignedManagerId`, for the same reason: an audit trail that silently reinterprets history isn't one. |
| `action` | String | One of a fixed set matching `internal-transfer-workflow`'s transitions (e.g. `submitted`, `manager_approved`, `manager_rejected`, `hr_approved`, `hr_rejected`, `payroll_task_completed`, `it_task_completed`, `facilities_task_completed`, `hr_final_mapping`, `withdrawn`). *(Amended 2026-12-02: v1.1 adds the actions listed below.)* |
| `timestamp` | Date | |

**(New 2026-12-02) v1.1 fields:**

| Field | Type | Rule |
|---|---|---|
| `reason` | String, default `null` | Set for withdrawals and early hold lifts (`AC8`). Manager and HR rejection reasons stay on the request, as in v1.0. |
| `fromUserId` | ObjectId ref `User`, default `null` | The outgoing Manager on a handover (`AC10`). |
| `toUserId` | ObjectId ref `User`, default `null` | The incoming Manager on a handover (`AC10`). |

Plus an index on `{ fromUserId: 1 }`, so `internal-job-postings` can efficiently find requests handed over from a Manager (its `AC13` "was the assigned current Manager" rule).

**(New 2026-12-02) v1.1 actions.** The strings are written by the calling plans and listed here as the reference set:
- `submitted` (apply, unchanged name);
- `evaluated: STRONG_APPROVE` / `evaluated: APPROVE_WITH_PLAN` / `evaluated: DO_NOT_RECOMMEND`;
- `deferred`;
- `hold lifted early`;
- `hr_final_step` (replaces `hr_final_mapping` for v1.1 final steps);
- `synced`;
- `cancelled: employee inactive`;
- `manager handover`.

The automatic return from hold writes no entry (`AC12`).

**Decision — append-only is enforced at the model layer, not just by omission.** Beyond simply not exposing an update or delete route (`AC2`), the Mongoose model registers `pre('findOneAndUpdate')` and `pre('deleteOne')`/`pre('deleteMany')` hooks that throw. A future engineer therefore can't accidentally introduce a mutation path without deliberately removing an explicit guard first. This is a plan-level decision beyond what the spec strictly requires. It was made because "no code path may update or delete an existing entry" (constitution.md) is exactly the kind of rule that's cheap to enforce defensively and expensive to violate by accident later. *(Unchanged 2026-12-02. The new optional fields are set only at creation, and the existing hooks still block every update.)*

**No TTL/expiry index is added.** Retention period is unstated anywhere (the spec's own Explicitly Out of Scope), so records are retained indefinitely by default. Stated explicitly so a future reader doesn't assume an index was simply forgotten.

**Existing data:** the new fields default to `null`, and the change request resets dev data anyway (§E). No backfill.

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | The extended append function and `API02`'s new fields get Red tests before implementation (`UT09`, `UT10`). The cross-spec event checks (`UT08`, `UT11`–`UT14`) are written Red against the other specs' operations as those land. *(Amended 2026-12-02)* |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan; Jest covers it. RTL is N/A, since no UI component is built by this plan. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | The update/delete-blocking hooks are tested directly (an attempted mutation must throw), not just documented. *(Amended 2026-12-02:)* the new fields' defaults and storage are tested too, and the existing hook tests are re-run against an entry with the new fields set. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| Audit records immutable, append-only (Security Posture) | ✓ | This is the plan's core deliverable, enforced at the model layer per the Data Model decision above. |
| Actor identified by ID/role, not raw personal data (Security Posture) | ✓ | `actorId`/`actorRole` only, with no name, email or other personal fields stored in an entry. *(Amended 2026-12-02:)* `fromUserId`/`toUserId` are ids, and scorecard content never enters an entry (`AC11`). |
| Role-based authorization enforced server-side (Security Posture) | ✓ | `API02` is gated by the existing `rbac-api-security` middleware, plus the request-ownership check above. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | `AuditLogs` is a new collection, not a new datastore. *(Amended 2026-12-02:)* writing inside a caller's transaction uses ADR-0003's MongoDB transactions. This plan works without a session too, so it doesn't depend on ADR-0003 being accepted. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | `API02`'s lookup is a typed, single-field `transferRequestId` query. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here, including no retention period, per the Data Model note above. |

**Rate limit decisions:**
- `API01` (append): N/A. It's an internal, in-process call, not a client-facing endpoint at all.
- `API02` (`GET /transfer-requests/{id}/audit-log`): Rate limit: **none, deferred.** An authenticated read gated by ownership or role, not a public-facing surface. *(Unchanged 2026-12-02.)*

## Explicitly Deferred

- **Audit scope beyond transfer requests.** Whether audit logging extends to `user-management-console`/`org-structure-management` actions, or stays limited to transfer-request lifecycle actions, is still a genuinely open architectural question per the spec's Explicitly Out of Scope. This plan builds only transfer-request logging. Extending it later would be a spec amendment and a new plan section, not something this plan silently anticipates. *(Note, 2026-12-02: the cancellation and handover entries are transfer-request events triggered by user-management, not user audit.)*
- **Retention period and export tooling.** Per spec, out of scope: no TTL index, no export endpoint.
- **Full audit-log access for the Manager or HR reviewer**, as opposed to only the requesting Employee and Admin. Per spec, out of scope. `API02`'s authorization is exactly Employee-owns-request-or-Admin, nothing broader.
- **Hiding the early-lift reason from the applicant.** Not hidden, per the spec's Out of Scope. The requesting Employee sees every entry, including that reason. *(New 2026-12-02)*
- **Consolidating the duplicated actor-name lookup** across the audit, request-detail and admin-detail routes. Already tracked as change request `consolidate-action-history-resolution`, and not taken on here. *(New 2026-12-02)*
- **Changing `API02`'s `actor` display** from username to the new `name` field. Not required by the v1.1 spec, so `API02` keeps returning the username as v1.0 does. *(New 2026-12-02)*

## Sequencing

1. ~~`AuditLogs` Mongoose schema — fields per the Data Model above, `transferRequestId` index, and the update/delete-blocking middleware guards.~~ *(Done — Merged; extended by step 4.)*
2. ~~Internal append function (`API01`).~~ *(Done — Merged; extended by step 4.)*
3. ~~`GET /transfer-requests/{id}/audit-log` (`API02`) — Employee-owns-request-or-Admin authorization, returns all entries for that request.~~ *(Done — Merged; extended by step 4.)*
4. **(New 2026-12-02) Audit schema and append v1.1.**
   - Add `reason`, `fromUserId` and `toUserId` (default `null`) and the `fromUserId` index to `AuditLog.ts`.
   - Extend `appendAuditLogEntry` with the optional `{ reason, fromUserId, toUserId, session }`, and have `recordTransitionAudit` forward them.
   - `API02` returns the three new fields.
   - Add `UT09`, plus tests that an entry with the new fields is still blocked from update and delete, and that a write with a session is rolled back when the session's transaction aborts. That last test only applies once `user-management-console` step 9's replica-set harness exists; until then it is skipped with a note.
   - Covers `AC7`, and the storage side of `AC8`–`AC10`.
   - **Do this step first:** `internal-transfer-workflow` steps 21 and 26, `receiving-manager-evaluation` step 4 and `internal-job-postings` step 6 depend on it.
5. **(New 2026-12-02) Cross-spec event coverage.** Add `UT08`, `UT10`–`UT14`. Each one drives the real operation in another spec and checks the entry it writes:
   - Sync writes `synced`;
   - withdrawal writes its reason;
   - deactivation writes the cancellation, with the deactivating user as actor;
   - Manager replacement writes `fromUserId`/`toUserId`;
   - a scorecard submission writes no ratings or text;
   - hold expiry writes nothing.

   Covers `AC1` (amended), `AC8`–`AC12`. **Blocked until** `internal-transfer-workflow` steps 21, 24, 25 and 26 and `receiving-manager-evaluation` steps 2–4 are Merged. Each test can be added as soon as its own operation exists.
