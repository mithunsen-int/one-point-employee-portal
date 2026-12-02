# ADR-0003: Use MongoDB multi-document transactions for operations that span collections

## Status
**Accepted** — by Test Reviewer, 2026-12-02 (recorded as the accepting Architect-role reviewer at the Product Owner's instruction, as for ADR-0002).

*History: Proposed 2026-12-02, drafted with `user-management-console.plan.md`'s v1.1 amendment; acceptance was required before any task relying on it could start (sdd-methodology.md #13, #22).*

## Context
Several v1.1 acceptance criteria require one operation to change documents in more than one collection, all together or not at all:
- **`user-management-console.AC27`/`AC30` (Manager replacement):** writes `Users` (incoming and outgoing Manager, every Employee's `managerId`), `Departments` (`managerId`), `JobPostings` (`hiringManagerId`), `TransferRequests` (`assignedManagerId`) and `AuditLogs`. `AC30` requires that nothing changes if any check fails.
- **`user-management-console.AC25` (deactivating an Employee):** writes `Users` and, through `internal-transfer-workflow.API12`, `TransferRequests` and `AuditLogs`.
- **`user-management-console.AC19`/`AC22` (creating, moving or re-roling a Manager):** `Users.departmentId` and `Departments.managerId` must change together, or a Manager could end up linked to a department that doesn't link back.
- **`internal-transfer-workflow.AC28` (Sync):** writes the employee's `Users` record and marks the `TransferRequests` record synced. **`AC31`/`AC32`** (`API12`/`API13`) and **`AC27`** (application sets the posting's `hasApplications`) have the same pattern.

MongoDB guarantees atomicity only within a single document unless multi-document transactions are used, and those require the server to run as a **replica set** (a single-node replica set is enough).

No code in this project uses transactions today. The test harness (`src/test-utils/mongoServer.ts`) starts a standalone `MongoMemoryServer`, which can't run them. Production hosting isn't decided anywhere in this project's BRD or constitution. Reversing this choice later would touch every one of the operations above, plus the test harness, so it clears the #13 significance bar.

## Decision
- **Use transactions for the operations listed above.** Each runs inside a Mongoose session transaction (`connection.transaction(...)` / `session.withTransaction(...)`). Every read and write in the operation uses that session, and any thrown error aborts the whole transaction.
- **Require MongoDB to run as a replica set** in every environment: development, test and any future staging or production. A single-node replica set is acceptable.
- **Switch the shared test harness** from `MongoMemoryServer` to `MongoMemoryReplSet` (same `mongodb-memory-server` package already installed, so no new dependency).
- **Shared helper.** Add `runInTransaction(fn)` in `src/services/db/`, next to `connect.ts`. Every spec's code uses it, rather than each module opening sessions its own way.
- **Single-document writes stay as they are.** They are already atomic and need no transaction.

**Alternatives considered:**
- **Ordered writes with compensating rollback** (undo earlier writes if a later one fails). Rejected: it isn't atomic for concurrent readers, a crash midway leaves inconsistent data, and every operation would need hand-written undo logic. `AC30`'s "changes nothing" can't be guaranteed this way.
- **Restructuring data so each operation touches one document.** Rejected: the data really belongs to different collections owned by different specs (users, departments, postings, requests, audit). Merging them would break module ownership and the existing schemas.
- **Accepting partial failure.** Rejected: contradicts `AC30` and the "one operation" wording in `AC25`, `AC27` and `internal-transfer-workflow.AC28`.

## Consequences
- **Still MongoDB.** No new datastore, consistent with constitution.md. A replica set is a deployment mode of the approved datastore.
- **New deployment requirement:** whoever decides hosting must provide MongoDB as a replica set. This should be added to `architecture.md` and to any deployment notes once hosting is chosen.
- **The test harness changes for the whole project.** All existing tests run against a single-node in-memory replica set. Behaviour of non-transactional code is unchanged, but the harness switch is its own task and must keep the full suite green.
- **Transactions can abort on write conflicts** under concurrency. Operations using the helper must treat an aborted transaction as a refused request (409 or a retry, decided per operation in its own plan), never as a partial success.
- **Partial unique indexes still apply inside transactions.** For example, one Manager per department, and at most one Admin ever. They remain the last line of defence against races.
- **Relationship to other ADRs:** independent of ADR-0001 and ADR-0002.
