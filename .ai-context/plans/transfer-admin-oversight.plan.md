# Plan: Transfer Administrative Oversight

## Derived From
.ai-context/specs/transfer-admin-oversight.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–3 are implemented and Merged (`T01`–`T03`). The new steps start at 4.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **No new service module,** as the spec itself confirms. This plan implements three read-only aggregation endpoints directly against collections owned elsewhere: `Users` (`user-management-console`), `TransferRequests` (`internal-transfer-workflow`), `AuditLogs` (`transfer-audit-trail`). *(Amended 2026-12-02: plus `JobPostings` (`internal-job-postings`), for the posting shown in `API03`.)*
- **All cross-service reads are direct Mongoose queries or aggregations, not internal HTTP calls,** the same established pattern as every other plan in this project. Concretely, `API03`'s action history is a direct `AuditLogs.find({ transferRequestId })` query, not an internal call to `transfer-audit-trail.API02`'s HTTP route. That route carries its own Employee-owns-request-or-Admin authorization, which doesn't apply here; this endpoint is Admin-only by its own contract.
- **(New 2026-12-02) Shared helpers reused, not re-derived:**
  - **Status list:** the constants module's `transferRequestStatuses`, replacing the import of `TRANSFER_REQUEST_STATUSES` from `TransferRequest.ts`.
  - **Expired holds:** `receiving-manager-evaluation`'s hold-expiry filter helpers, so an expired On Hold request is counted under `Pending: Receiving Manager` (`AC2`), and `effectiveStatus` for `API02`/`API03`.
  - **The `posting` summary object** built by `internal-transfer-workflow` step 22 for its `API02`, so Admin's detail shows the posting in exactly the same shape.
- **(New 2026-12-02) Scorecards in `API03`.** The detail returns the request's `evaluations` array in full, text fields included (`AC6`). Scorecards are stored inside the request document (`receiving-manager-evaluation.plan.md`), so this is the same document read, with no extra query and no use of that spec's `API03` (which doesn't serve Admin).

## Data Model

**N/A — no new collection.** These are purely read and aggregate queries against existing collections; nothing is written by this plan.

~~**Decision — dashboard `userCounts` (`API01`) excludes soft-deleted users.**~~ *(Superseded 2026-12-02 by the spec's amended `AC1`: counts include **active** users only, `active: true`, replacing the v1.0 plan-level `deletedAt: null` decision. That's now the spec's own rule, not a plan decision.)*

**Decision — `totalTransferRequests` and `statusBreakdown` (`API01`) count every request regardless of terminal status.** `AC2` says "total transfer request count" without qualification. It's read here as literally every document in `TransferRequests`, including `Rejected`, `Withdrawn`, `Completed` and *(v1.1)* `Cancelled – Employee Inactive`. That's consistent with "a breakdown across every status" implying the total is the sum across all of them, not just in-flight ones. *(Amended 2026-12-02: ten statuses, with expired holds counted under `Pending: Receiving Manager`, so the ten counts still sum to the total.)*

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | All 3 endpoints get Red tests before implementation, even though none changes state (read-only). *(Amended 2026-12-02:)* the rewritten `UT01`, `UT02` and `UT06` too. |
| Jest + RTL (Testing Discipline) | ✓ | Backend-only plan; Jest covers it. RTL is N/A, since no UI component is built by this plan. |
| Mongoose schema validators tested (Testing Discipline) | N/A | No new schema is introduced by this plan. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data beyond what's already exposed (Security Posture) | ✓ | `API03` surfaces only what `internal-transfer-workflow`, `receiving-manager-evaluation` and `transfer-audit-trail` already expose, to Admin, who those specs allow to see it. *(Amended 2026-12-02:)* scorecard content returned here is never logged. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | All 3 endpoints are Admin-only through the existing `rbac-api-security` middleware (`admin.transferMonitoring`), not reimplemented here. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | No new collection; reads existing ones only. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | `API03`'s lookup is a typed, single-field `id` query. `API01`/`API02` take no client-supplied filter at all. |
| Codebase constants (Architectural Constraints) | ✓ | The status list comes from the constants module, no longer from a schema file. *(New 2026-12-02)* |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:** `API01`–`API03`: Rate limit: **none, deferred.** All three are Admin-only, authenticated internal dashboard and monitoring actions, not a public-facing surface. *(Unchanged 2026-12-02.)*

## Explicitly Deferred

- **Filtering/search on `API02`'s monitoring list.** Per spec, out of scope; this plan implements an unfiltered `find({})`.
- **Real-time/push refresh for `API01`'s dashboard counts.** Per spec, out of scope; this plan implements a plain pull-based aggregation on each request, with no caching or streaming layer.
- **Export of monitoring/dashboard data.** Per spec, out of scope.
- **HR access to the dashboard or monitoring, and counts of postings, departments or Job Roles.** Per spec's amended Out of Scope. *(New 2026-12-02)*

## Sequencing

1. ~~`GET /admin/dashboard` (`API01`) — `userCounts` aggregation (grouped by role, excluding Admin per `AC1` and excluding soft-deleted users), `totalTransferRequests` + `statusBreakdown` aggregation over `TransferRequests.status`.~~ *(Done — Merged; reworked by step 4.)*
2. ~~`GET /admin/transfer-requests` (`API02`) — unfiltered list of all transfer requests.~~ *(Done — Merged; extended by step 5.)*
3. ~~`GET /admin/transfer-requests/{id}` (`API03`) — request detail plus its full audit history, via a direct `AuditLogs` query.~~ *(Done — Merged; extended by step 5.)*
4. **(New 2026-12-02) Dashboard v1.1 (`API01`).**
   - `userCounts` counts `active: true` per role, no longer `deletedAt: null`.
   - `statusBreakdown` loops over the constants module's ten `transferRequestStatuses`. It counts On Hold through the "effectively On Hold" filter, and adds expired holds to `Pending: Receiving Manager`, so the ten counts sum to `totalTransferRequests`.
   - Rewrite `UT01`, `UT02`. Covers `AC1`–`AC3`.
   - **Depends on** `user-management-console` step 8 (`active`), `application-constants-management` step 3, and `receiving-manager-evaluation` step 2 (expiry filters).
   - **Unblocks** `user-management-console` step 16 (removing `deletedAt`).
5. **(New 2026-12-02) Monitoring list and detail v1.1 (`API02`/`API03`).**
   - `API02` adds `postingId`.
   - `API03` adds the `posting` summary, `deferralCount`, the effective `holdUntil`, `synced`/`syncedAt`, the three task statuses (including `Cancelled`) and the full `evaluations`, next to the existing `actionHistory`.
   - Rewrite `UT04`, `UT06`. Covers `AC4`, `AC6`.
   - **Depends on** `internal-transfer-workflow` steps 14 and 22 (schema, and the posting summary), and `receiving-manager-evaluation` steps 1–2.
