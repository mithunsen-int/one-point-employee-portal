# Plan: Internal Job Postings

## Derived From
.ai-context/specs/internal-job-postings.spec.md (Status: Approved — Gate 1 by Test Reviewer, 2026-12-02)

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **Module home: Org Structure Service** (existing module, `architecture.md`), extended.
  - A posting is an organisational record built entirely on that module's Departments and Job Roles, so it belongs with them.
  - The spec's Context said the plan "must add" a module. This plan instead extends an existing one, because this workflow forbids inventing module names. `architecture.md`'s Org Structure Service row is updated to name job postings, and its Data Layer row to list `JobPostings`.
  - Code lives in its own folder, `src/services/job-postings/`, so its files stay separate from the `org-structure-management` spec's files even though both sit in the same module.
- **API routes (new):**
  - `src/app/api/job-postings/route.ts`: `POST` = `API01`, `GET` = `API04`.
  - `src/app/api/job-postings/[id]/route.ts`: `PATCH` = `API02`, `GET` = `API05`.
  - `src/app/api/job-postings/[id]/close/route.ts`: `POST` = `API03`.
- **Authorization:** actions from `rbac-api-security`'s v1.1 plan.
  - `API01`–`API03` use `withAuthorization("posting.manage", …)` (Admin, HR).
  - `API04`/`API05` serve three roles with different results, so they call `authenticateRequest` and branch on role inside the handler, the same pattern existing multi-role routes use:
    - `posting.viewActive` (Employee): ACTIVE only;
    - `posting.viewScoped` (Manager): the scoped set;
    - `posting.manage` (Admin, HR): everything.

    Any other role gets 403 (`AC14`).
- **Cross-module reads,** all direct Mongoose queries (the project pattern), all read-only:
  - `Departments` (`active`, `managerId`) and `JobRoles` (`active`): `AC1`, `AC5`, `AC6`.
  - `Users`: `hiringManagerName`, and the creator and closer ids.
  - `TransferRequests` (`postingId`, `assignedManagerId`) and `AuditLogs` (handover entries' `fromUserId`): the Manager visibility rule in `AC13`.
- **Exported functions other plans call:**
  - `reassignHiringManager(departmentId, newManagerId, session?)` (`AC16`), called by `user-management-console`'s `API08` inside its transaction (ADR-0003). One `updateMany` over every posting of the department, ACTIVE or CLOSED, changing only `hiringManagerId`.
  - `hasActivePostings({ departmentId | jobRoleId })`, read by `org-structure-management` steps 5–6 and `user-management-console` step 11.
  - Setting `hasApplications` on first application is **not** done here. `internal-transfer-workflow`'s apply runs an atomic conditional update on this collection inside its own transaction (its `AC27`), against the field this plan defines.
- **Frontend (new screens, `AC18`/`AC19`):**
  - **Admin Panel:** `src/app/(admin)/job-postings/page.tsx`, with list, create/edit form and close action components in `src/modules/admin-panel-ui/components/`, and TanStack Query hooks in `src/modules/admin-panel-ui/hooks/`. Admin and HR use it; the HR route permission itself is `admin-panel-ui`'s amended `AC8`.
  - **Stakeholder Panel:** `src/app/(stakeholder)/job-postings/page.tsx` (list) and `.../job-postings/[id]/page.tsx` (read-only detail), with components and hooks in `src/modules/stakeholder-panel-ui/`. The detail page leaves a placeholder where `stakeholder-panel-ui`'s Apply form and `transfer-eligibility-rules`' eligibility panel go. This plan builds neither.
  - Dropdowns for location setup and office location are imported from the frontend constants module. The Job Role and department dropdowns read `GET /job-roles` and `GET /departments`, showing active records only. The department selector shows departments without a Manager as unavailable, matching the server's 409.

## Data Model

**`JobPostings` collection** (new collection in the approved MongoDB datastore, not a new datastore). Every rule is a Mongoose validator or index, an application-layer guarantee per `int-standards.nextjs.md`'s Database Layer section, and each gets a test proving it is enforced.

| Field | Type | Rule |
|---|---|---|
| `jobRoleId` | ObjectId ref `JobRole`, required | Existence and `active` are checked in the handler (a ref doesn't guarantee them). |
| `departmentId` | ObjectId ref `Department`, required | Existence, `active`, and having a Manager are checked in the handler. |
| `hiringManagerId` | ObjectId ref `User`, required | Always set by the server to the department's `managerId`, at create, at department change (`AC6`), and by `reassignHiringManager`. Never accepted from a payload (`AC3`). |
| `locationSetup` | String, required | One of the backend constants module's `locationSetupOptions`. |
| `officeLocation` | String, required | One of `officeLocations`. |
| `roleOverview` | String, required | Length 1–2,000. |
| `keyResponsibilities` | [String], required | 1–20 items, each 1–500 characters (validator on the array and on each item). |
| `status` | String enum `ACTIVE` \| `CLOSED`, default `ACTIVE` | Changed only by `API03`; there is no way back (`AC10`). |
| `hasApplications` | Boolean, default `false` | Set to `true` only by `internal-transfer-workflow`'s apply. Never accepted from this spec's payloads. |
| `createdBy` / `createdAt` | ObjectId ref `User` / Date, required | Set at create. |
| `closedBy` / `closedAt` | ObjectId ref `User` / Date, default `null` | Set at close. These four fields are the only history kept (`AC17`). |

**Indexes:**

| Index | Used for |
|---|---|
| `{ status: 1 }` | Employee list (`AC11`) |
| `{ departmentId: 1, status: 1 }` | `hasActivePostings` for departments, and `reassignHiringManager` |
| `{ jobRoleId: 1, status: 1 }` | `hasActivePostings` for Job Roles |
| `{ hiringManagerId: 1 }` | Manager list (`AC13`) |

**Locked-edit race (`AC7`).** `API02` writes with one atomic `findOneAndUpdate` filtered on `{ _id, status: "ACTIVE", hasApplications: false }`. If no document matches, the handler re-reads the posting to return the right error: 404 `posting_not_found`, 409 `posting_closed` or 409 `posting_locked`. An application recorded between the request arriving and the write therefore always wins, with no check-then-write gap. `API03` uses the same pattern with `{ _id, status: "ACTIVE" }`.

**Manager visibility (`AC13`).** A Manager sees the union of:
- postings where `hiringManagerId` is the Manager;
- postings referenced by `TransferRequests` where `assignedManagerId` is the Manager (currently assigned);
- postings referenced by `TransferRequests` that have a handover audit entry with `fromUserId` equal to the Manager (formerly assigned, before a replacement; `transfer-audit-trail.AC10`).

The union is computed with indexed `distinct` queries. That relies on `TransferRequests.postingId` (added by `internal-transfer-workflow`'s v1.1 plan) and the audit `fromUserId` field (added by `transfer-audit-trail`'s v1.1 plan).

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first for every endpoint/state-changing op (Testing Discipline) | ✓ | `API01`–`API05`, `reassignHiringManager` and both screens get Red tests before implementation. |
| Jest + RTL (Testing Discipline) | ✓ | Jest for the schema, routes and functions. RTL for the Admin Panel and Stakeholder Panel screens (`AC18`, `AC19`), with no snapshot-only tests for logic-bearing components. |
| Mongoose schema validators tested (Testing Discipline) | ✓ | Every validator in the Data Model has a direct test: required fields, the constants checks, the length and item limits, the `status` enum, and the defaults. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | ✓ | Posting content and the names returned (hiring manager) are never logged, per the spec's NFR. |
| Role-based authorization enforced server-side (Security Posture) | ✓ | Middleware actions plus the role branch in `API04`/`API05`. The client-side redirects in `AC18`/`AC19` are UX only. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | One new collection in the approved MongoDB datastore. `reassignHiringManager` runs inside the caller's transaction per ADR-0003, which is a deployment mode of MongoDB, not a new datastore. |
| No client-supplied object into a Mongoose filter unvalidated (Security Posture) | ✓ | `{id}`, `jobRoleId` and `departmentId` are validated as ObjectIds before use. Payload fields are validated one by one and never spread into a filter or update. Disallowed fields (`hiringManagerId`, `status`, `hasApplications`, the history fields) are rejected with 400 before any query. |
| Codebase constants vs. DB entities (Architectural Constraints) | ✓ | Location setup and office location come from the constants modules. Departments and Job Roles are referenced by id from `org-structure-management`, never copied into constants. |
| TanStack Query for all server-state fetching (Architectural Constraints) | ✓ | Both screens fetch through custom TanStack Query hooks. No component fetches directly or uses `useEffect` for API calls. |
| Approved stack (Architectural Constraints) | ✓ | Next.js App Router pages, React functional components, TypeScript strict, Tailwind + shadcn/ui. Zustand only for the existing session state. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. The only dependency on a pending ADR is that `reassignHiringManager` is designed to accept the session from ADR-0003's helper. It works without a session too, so this plan doesn't depend on ADR-0003 being accepted. |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. |

**Rate limit decisions:**
- `API01` (create): Rate limit: **none, deferred.** Authenticated, Admin/HR-only administrative action, low volume, not a public surface.
- `API02` (edit): Rate limit: **none, deferred.** Same reasoning as `API01`.
- `API03` (close): Rate limit: **none, deferred.** Same reasoning as `API01`.
- `API04` (list): Rate limit: **none, deferred.** Authenticated read, limited by role, internal user base. No abuse vector beyond what authentication already gates.
- `API05` (detail): Rate limit: **none, deferred.** Same reasoning as `API04`.

## Explicitly Deferred

- **Applying to a posting, the apply action, and setting `hasApplications`.** Owned by `internal-transfer-workflow` (its v1.1 plan), with eligibility from `transfer-eligibility-rules`. The detail page only leaves a slot.
- **The Manager-replacement operation.** Owned by `user-management-console` (`API08`), which calls `reassignHiringManager`.
- **Refusing deactivation of a department or Job Role that has ACTIVE postings.** Owned by `org-structure-management` steps 5–6. This plan only provides `hasActivePostings`.
- **Not supported:** reopening, editing a CLOSED or locked posting, and deleting.
- **Not adopted:** a qualifications field, deadlines, vacancy limits and headcount quotas.
- **Edit history and audit entries for postings.** Not required (`AC17`).
- **List filtering, search, sorting and pagination.** Not in the spec. The list returns every visible posting.
- **Whitespace trimming and case rules for text fields.** A project-wide open question, not decided here.
- **Real office-location names.** Placeholders in the constants module until supplied.
- **Notifications** on create or close. Out of scope project-wide.

## Sequencing

1. **`JobPostings` schema, indexes and `hasActivePostings`.**
   - Add `src/services/job-postings/JobPosting.ts` with every field, validator and index from the Data Model, plus the `hasActivePostings` query function.
   - Schema tests for every rule.
   - **Do this step first:** `org-structure-management` steps 5–6, `user-management-console` step 11 and `internal-transfer-workflow`'s apply depend on this model.
   - **Depends on** `application-constants-management` step 3 (backend exports).
2. **`reassignHiringManager(departmentId, newManagerId, session?)`.** It updates every posting of the department, ACTIVE or CLOSED and locked or not, changing only `hiringManagerId` (`AC16`). Add `UT22`. **Must be Merged before** `user-management-console` step 15.
3. **`POST /job-postings` (`API01`).**
   - Payload validation, including rejected system fields.
   - Job Role and department existence (404) and `active`/Manager checks (409).
   - Hiring manager derived from the department, and history fields set.
   - Add `UT01`–`UT09`. Covers `AC1`–`AC5`.
   - **Depends on** `rbac-api-security` step 10 (`posting.manage`), `org-structure-management` steps 3–4 (department `managerId`/`active`, Job Role `active`), and `user-management-console` step 8 (for `hiringManagerName`).
4. **`PATCH /job-postings/{id}` (`API02`).** Field validation, a department change re-deriving the hiring manager, and the atomic locked/closed refusal. Add `UT10`–`UT13`. Covers `AC3`–`AC8`.
5. **`POST /job-postings/{id}/close` (`API03`).** Atomic close from ACTIVE with `closedBy`/`closedAt`, 409 when already closed, and no reopen endpoint. Add `UT14`, `UT15`, `UT23`. Covers `AC9`, `AC10`, `AC17`.
6. **`GET /job-postings` and `GET /job-postings/{id}` (`API04`/`API05`).**
   - Role-scoped results: Employee sees ACTIVE; Admin and HR see all; a Manager sees the union in Data Model; Payroll, IT and Facilities get 403.
   - Detail returns 200, 403 or 404 per `AC15`, and the object includes resolved names.
   - Add `UT16`–`UT21`. Covers `AC11`–`AC15`.
   - **Depends on** `internal-transfer-workflow`'s schema step (`postingId` on requests) and `transfer-audit-trail`'s schema step (`fromUserId`), for the Manager rule.
7. **Admin Panel Job Postings screen (`AC18`).** List with status, create and edit form (edit hidden for CLOSED or locked postings, close hidden for CLOSED), and API errors shown on screen. TanStack Query hooks. Add `UT24`. **Depends on** `admin-panel-ui`'s task that lets HR open Admin Panel screens (its amended `AC8`) and adds the navigation link (`AC12`).
8. **Stakeholder Panel Job Postings screens (`AC19`).** List and read-only detail for Employees and Managers, with a placeholder for the Apply form and eligibility panel, and no link or access for Payroll, IT and Facilities. Add `UT25`. **Depends on** `stakeholder-panel-ui`'s navigation task (its amended `AC13`).
