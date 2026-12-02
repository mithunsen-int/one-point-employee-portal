# Change Request: Align Users, Departments, Login and the Transfer Workflow with the Employee Internal Transfer Journey BRD

## Status
**Accepted** — by Test Reviewer, 2026-12-02. Not yet scheduled against any spec's `tasks.md`. All Product Owner decisions are recorded (see **Decision Log**), and no open items remain.

Acceptance confirms the scope of this change request. It is not a Gate 1 approval: each affected spec still needs its own Gate 1 re-confirmation (item 3 below).

**Scope of this change request: modifications to existing BRD entries and existing specs only.** Three requirements that came out of the same decisions are **new features**. Per `sdd-methodology.md` §25 ("genuine new requirement → new BRD entry, feeds a new spec through the normal lifecycle"), they are **not** part of this change request:

| New BRD entry (authored 2026-12-02) | Feature | New spec |
|---|---|---|
| BRD-009 | Internal job postings | `specs/internal-job-postings.spec.md` (Draft v1.0) |
| BRD-010 | Receiving Manager evaluation (scorecard, DEFER / On Hold) | `specs/receiving-manager-evaluation.spec.md` (Draft v1.0) |
| BRD-011 | Transfer eligibility rules (one active request, cooling-off, same-target block, eligibility panel) | `specs/transfer-eligibility-rules.spec.md` (Draft v1.0) |

Their decided content has been written into `BRD.md` as BRD-009 to BRD-011 (2026-12-02), and the appendix that held it has been removed.

Before anything in this change request is built:
1. ~~The Product Owner accepts it.~~ Accepted by Test Reviewer, 2026-12-02.
2. ~~BRD-001 through BRD-008 are amended as listed in **BRD Impact**.~~ Done 2026-12-02. BRD-009 to BRD-011 were added the same day.
3. Each affected spec passes Gate 1 again. *(Pending. All nine affected specs are amended to v1.1, In Peer Review, as of 2026-12-02.)*

Parts of section C depend on the new BRD-009/010/011 specs being Approved first (see **Proposed Sequencing**).

## Origin
- Raised by the Product Owner on 2026-12-02, after comparing this project's `BRD.md` with the BRD of the sister project `one-point-employee-portal-new`.
- Source requirements are marked "src BRD-00N" (the sister project's entries).
- Each was confirmed one by one for this project, so these are this project's own decisions. Where this project changed or narrowed a source rule, it is marked **(local decision)**.

## Problem
- **Thin user model.** Users hold only `username`, `passwordHash`, `role`, `dateOfJoining`, `managerId` and `deletedAt`. There is no name, email, phone, employee code, job title, department or work location.
- **Wrong tenure.** HR's 90-day eligibility rule (`internal-transfer-workflow.API03`) measures from `dateOfJoining`. BRD-001 requires "in current role ≥ 90 days", and the profile is never updated after a transfer, so tenure never restarts.
- **No field-format rules.** Case sensitivity and whitespace for usernames are an open question repeated across several `test_cases/` files.
- **HR authority over non-Employee roles is unresolved.** This is BRD-003's open item, excluded in `user-management-console.AC4`.
- **Unguarded promotion to Admin.** `PATCH /users/{id}` can set `role: "Admin"` with no guard. Accepted at `user-management-console.T04`'s Gate 2 and still tracked in that spec's `tasks.md` Open Items.
- **Departments aren't linked to people.** A department has only a `name` and no Manager, users aren't linked to departments, and a Manager is set by hand per Employee.
- **Final mapping can't keep the profile current.** HR's final mapping picks a Manager by hand and changes nothing else on the profile.
- **Narrow withdrawal and no deactivation handling.** Withdrawal is limited to `Pending: Manager`, and nothing defines what happens to an in-flight request when its employee is deactivated.

## Proposed Change

### A. Users (modifies `user-management-console`, `rbac-api-security`)

#### A1. Profile fields (src BRD-001)
Each user record holds:

| Field | Notes |
|---|---|
| `username` | Kept from today **(local decision)**. No longer the login identifier (see A6). |
| `passwordHash` | Kept from today. bcrypt, 12 rounds, per `user-management-console.plan.md`. |
| `employeeCode` | New |
| `name` | New |
| `email` | New. Now the login identifier. |
| `phone` | New |
| `role` | Unchanged: Admin, HR, Employee, Manager, Payroll, IT or Facilities. Exactly one per user. |
| Job title | Stored as a reference to an existing **Job Role** (`org-structure-management`), not free text **(local decision; the source uses free text)**. |
| `departmentId` | New. See B. |
| Current manager (`managerId`) | Set by the system, not entered by hand. See B. |
| `hireDate` | Replaces `dateOfJoining`. |
| `roleStartDate` | New. Drives tenure (see A7). |
| Active status | Replaces `deletedAt`. See A5. |
| `locationSetup` | New. Onsite, Hybrid or Remote (constants, see D). |
| `officeLocation` | New. Dropdown: one value from the office-location constant list (D). Changed 2026-12-02 from free text. |
| `roleOverview` | New. Optional. |
| `keyResponsibilities` | New. Optional list. |

#### A2. Field formats (src BRD-001 / Q-043)
- **Email:** standard address format, unique regardless of case, stored in lowercase.
- **Employee code:** 1–20 letters, digits or hyphens, unique regardless of case.
- **Phone:** 7–15 digits with an optional leading `+`.
- **Name:** 1–100 characters.
- **Office location:** one value from the office-location constant list (D).
- **Job title:** must reference an existing, active Job Role. Its length follows Job Role's own `title` rules.
- **Role overview:** up to 2,000 characters.
- **Key responsibilities:** up to 20 items, each up to 500 characters.
- **`locationSetup`:** one of Onsite, Hybrid or Remote.
- **`username`:** plain string, required, unique (as today) **(local decision, confirmed 2026-12-02)**.
- **`passwordHash`:** plain string holding the bcrypt hash. Never returned by any endpoint **(local decision, confirmed 2026-12-02)**.

#### A3. Required fields by role (src BRD-001 / Q-037, Q-040, plus local decisions)

| Field | Required for |
|---|---|
| `username`, password, `email`, `role`, `locationSetup`, `officeLocation` | Every user |
| `employeeCode`, `name`, `phone` | Every user **(local decision; the source states formats only)** |
| Job title (Job Role) | Every user **except the first Admin** created through `POST /admin/self-register`, who sets it later by editing their own profile **(local decision)** |
| `departmentId`, current manager, `hireDate`, `roleStartDate` | **Employee only** |
| `hireDate` and a department | Manager. The department must be an existing, active department that has no Manager yet, and creating the Manager assigns them to it (B). A Manager has no current manager. |
| `roleOverview`, `keyResponsibilities` | Optional for everyone |

Admin, HR, Payroll, IT and Facilities need none of department, current manager, hire date or role start date. This means the first Admin can be created before any department or Job Role exists.

`POST /admin/self-register` (`user-management-console.API06`) must therefore accept and validate every field required for every user (A3, first row and second row), but not job title.

#### A4. HR authority over user accounts (src BRD-001 / Q-008)
- HR may create, view, edit, deactivate and change the role of **Employee, Manager, Payroll, IT and Facilities** accounts. A role change by HR may only target one of those five roles.
- **Only Admin** manages HR accounts and the Admin account, including an HR user's own account.
- Supersedes `user-management-console.AC4`, `AC12` and `AC13`. The `role=Manager` list carve-out in `AC13` becomes unnecessary.
- **Where HR does this work (decision log item 10).** HR uses the Admin Panel's User, Department and Job Posting screens, limited to what HR may do: no HR or Admin accounts, and no Job Role management. Dashboard, Transfer Request Monitoring and Job Role management stay Admin-only. This supersedes `admin-panel-ui.AC8`'s Admin-only rule for those three screens.
- **Permission matrix.** `rbac-api-security.AC9` and `src/services/auth/permissions.ts` must grant HR user management (five roles), department management and posting management. They must also add actions for:
  - Receiving Manager evaluation (BRD-010)
  - Sync (C5)
  - the wider withdrawal window (C3). Today's action is literally `transfer.withdrawOwnPendingManager`.

#### A5. Deactivation instead of delete (src BRD-001 / Q-028)
- Users are never hard-deleted. Deactivation sets them Inactive, replacing `deletedAt`.
- An inactive user can't log in and doesn't appear in active lists, selectors or `transfer-admin-oversight`'s user counts. History and audit entries stay intact.
- For deactivating an Employee who has a request in flight, see C6.

#### A6. Login identifier switches to email (local decision; reopens `rbac-api-security`)
- `POST /auth/login` takes `email` + `password` instead of `username` + `password`.
- The email is matched regardless of case.
- Unknown email, wrong password and inactive user all return the same `401 invalid_credentials` response.
- The login rate limiter (5 attempts per 15 minutes) is keyed by normalised email.
- `rbac-api-security.AC10`–`AC13` and `UT11`–`UT14` change from `username` to `email`.
- **Inactive users lose access immediately (verified gap).** `src/services/auth/authenticate.ts` verifies the JWT without looking up the user. Today a deactivated user keeps access until their token expires (up to 15 minutes). Every authenticated request must now reject a user who is inactive, or whose role no longer matches the token's role. This is required by C6 and A5.

#### A7. Tenure uses role start date (src BRD-001 / BRD-006)
- The 90-day tenure rule measures days since `roleStartDate`, not `hireDate`.
- `roleStartDate` is reset by Sync (C5), so tenure restarts after each completed transfer.
- The rule itself moves into BRD-011 (see C2).

#### A8. Single, protected Admin (local decision; protections from src BRD-001 / Q-041)
- **Exactly one Admin** exists. The current invariant (`user-management-console.AC15`) is kept.
- That Admin **can't be deactivated, deleted or have their role changed**, by anyone.
- **No user can be promoted to Admin** through create or edit. This closes the open `PATCH role: "Admin"` item from `user-management-console.T04`.
- `POST /admin/self-register` works **only if no Admin account has ever been created, active or inactive**, and is permanently closed afterwards.
  - This replaces today's behaviour, where a soft-deleted Admin re-opens self-registration. That behaviour is pinned by a merged `user-management-console.T01` test, which must be revised, not silently deleted.

### B. Departments (modifies `org-structure-management`; src BRD-002, narrowed)
- **Fields:** `name` (kept), `code` (new) and active status (new), plus `managerId` (new). Cost center is **not** adopted **(local decision)**.
- **Department `code`:** required, 1–20 letters, digits or hyphens, unique regardless of case. Same rule as employee code **(local decision; the source PRD only says "required, unique")**.
- **Department first, then its Manager (decision log item 9).**
  - A department is created first, without a Manager. A department has **at most one** Manager.
  - A Manager is created into an existing, active department that has no Manager yet (A3). Each Manager belongs to **exactly one** active department at all times.
  - The assigned user must hold the Manager role and be active.
- **Until a department has its Manager**, Employees can't be created in it or moved into it (their current manager would be empty), and postings can't be created for it (no hiring manager, BRD-009).
- **Who manages departments.** **Admin and HR** may create, edit and deactivate departments. This supersedes today's Admin-only rule (`org-structure-management.AC2`).
- **Deactivate, don't delete.** Deactivation replaces `DELETE /departments/{id}`. Deactivated departments stay referenced by existing records and drop out of selection lists.
- **An Employee's current manager is always their department's Manager.** The system sets or validates it (src Q-009).
- **Deactivation is refused while a department is in use (local decision).**
  - A department can't be deactivated while it has active Employees, a Manager, any active transfer request referencing it, or ACTIVE job postings (src Q-010; postings depend on BRD-009).
  - Reassignment tooling (src US-1.2 AC2) is **not** adopted. Admin or HR move people first through the normal edit screens.
- **A Manager leaving without a replacement (decision log item 9b).** A Manager may be deactivated, or have their role changed, directly only when their department has:
  - no active Employees,
  - no ACTIVE postings, and
  - no active requests waiting on them, as current Manager or as hiring manager.

  The department is then left without a Manager, and can be deactivated or given a new Manager. Otherwise the Manager leaves through the replacement step below.
- **Replacing a department's Manager (decision log items 3, 3a and 9a).** In the same operation:
  - the outgoing Manager must be either:
    - moved to another active department that has no Manager,
    - given a different role (with every field that role requires, e.g. department and dates for Employee), or
    - deactivated.

    Nobody is left without a department;
  - every active Employee in the department gets the new Manager as current manager;
  - the hiring manager on all of the department's postings switches to the new Manager, even on locked postings (src Q-010; this depends on BRD-009);
  - every active transfer request waiting on the outgoing Manager for that department moves to the new Manager. This covers requests in `Pending: Manager` (as current Manager), and requests in `Pending: Receiving Manager` or On Hold (as hiring manager; this depends on BRD-010);
  - each moved request gets an audit entry (actor = the Admin/HR user; previous and new Manager recorded). Evaluations already submitted, including DEFERs, stay in history, and the deferral count carries over.

This is a narrow, automatic exception to the "refuse, don't change automatically" rule in C4. It exists so that no request is left waiting on someone who no longer manages the department.

### B2. Job Roles (modifies `org-structure-management`; local decision, decision log item 11)
- **Deactivate, don't delete.** Job Roles get an active status, and deactivation replaces `DELETE /job-roles/{id}` (`org-structure-management.API08`).
- **Existing references stay.** A deactivated Job Role stays on existing users, postings and transfer requests, but can't be picked for new users or postings.
- **Refusal rule.** Deactivation is refused while any ACTIVE posting uses the Job Role (BRD-009).
- **Who manages Job Roles.** Still Admin only.
- This resolves BRD-004's open item on the "referenced by in-flight or historical records" behaviour for Job Roles. B resolves it for departments.

### C. Transfer workflow (modifies `internal-transfer-workflow`, `transfer-audit-trail`)

#### C1. A transfer request is an application to a posting (local decision; depends on BRD-009)
- An employee can only request a transfer by applying to an ACTIVE posting.
- Target department, Job Role, `locationSetup`, `officeLocation`, `roleOverview` and `keyResponsibilities` come from the posting.
- The employee still enters the Effective Date and an optional Reason, as today.
- The free-choice target fields on today's request form (Department/BU, Location, Job Role) are removed.
- Only the Employee role may apply.

#### C2. Workflow sequence and statuses (depends on BRD-010 and BRD-011)
1. Employee applies to a posting. BRD-011's eligibility check runs here and replaces today's 90-day check at the HR stage (`internal-transfer-workflow.API03`'s 409 for tenure).
2. `Pending: Manager`: the current Manager approves or rejects (reason required), as today.
3. `Pending: Receiving Manager`: the posting's hiring manager evaluates, per BRD-010. This stage is new.
4. `Pending: HR`: HR approves or rejects (reason required), as today.
5. `Pending: Payroll, IT, Facilities`: three parallel tasks, as today.
6. `Pending: Transfer`: HR's final step (C5).
7. `Completed`.
8. Sync (C5).

Additional rules:
- **Same-department transfers.** The same Manager performs step 2 and then step 3 as two separate, sequential steps (src BRD-008; confirmed 2026-12-02).
- **Concurrent actions.** The first action wins; a later conflicting action is refused and the latest status is returned (src BRD-008; confirmed 2026-12-02).
- **Tenure check moves.** HR no longer re-checks tenure at step 4, and only sees it as information (C8). This was confirmed 2026-12-02.
- **New statuses.** `Pending: Receiving Manager`, an On Hold status (from BRD-010) and `Cancelled – Employee Inactive` (C6). Exact display labels are set at spec stage, following `internal-transfer-workflow.AC18`'s pattern.
- **Active and terminal statuses.**
  - **Active:** every `Pending: …` status plus On Hold.
  - **Terminal:** `Rejected`, `Withdrawn`, `Completed`, `Cancelled – Employee Inactive`.

#### C3. Withdrawal (src BRD-007 / Q-013)
- The employee may withdraw, with a **required** reason, while the request is in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`.
- Once HR approves, the request can't be withdrawn.
- Withdrawal counts as an exit for BRD-011's cooling-off.
- This supersedes today's `Pending: Manager`-only withdrawal with an optional reason (`internal-transfer-workflow.API09`).

#### C4. Guards while a request is active (src BRD-001 / Q-042, Q-044, narrowed)
- **Employee:** role and department can't be changed while they have an active request.
- **Manager:** role can't be changed while they are assigned to an active department. The two exceptions are both defined in B: the replacement step, and a Manager whose department is empty.
- **Refusal, not automatic change.** The change is refused with a clear reason. Nothing is cancelled or reassigned automatically. The only exceptions are B's Manager-replacement rule and C6.

#### C5. HR final step and profile Sync (local decision, modelled on src BRD-014)
- **Final step.** HR's final step on a `Pending: Transfer` request just moves it to `Completed`. HR no longer picks a Manager. This supersedes `internal-transfer-workflow.AC13`'s "employee's manager is updated".
  - `API08` no longer takes a Manager in its payload.
  - `TransferRequest.newManagerId` is removed.
  - `stakeholder-panel-ui.AC9`'s Manager selector is removed.
- **Sync button.** On a `Completed` request, HR sees a **"Sync employee info"** button beside the request.
  - It can be used **any time after `Completed`**, including before the Effective Date.
  - It can be used **only once**, and is permanently disabled after a successful sync.
  - It is unavailable if the employee is inactive or the request was cancelled (C6).
- **What one sync does, in a single atomic update:**
  - department ← posting's department
  - job title ← posting's Job Role
  - current manager ← that department's Manager (automatic)
  - `locationSetup`, `officeLocation`, `roleOverview`, `keyResponsibilities` ← the posting's values
  - `roleStartDate` ← the request's **Effective Date**
- **Recording.** The request is marked synced, and the action is written to its audit history.

#### C6. Deactivating an Employee with a request in flight (src BRD-013 / Q-014, Q-033)
- **Active request.** Deactivating an Employee moves any active request to the terminal status `Cancelled – Employee Inactive` and cancels any open Payroll, IT or Facilities tasks.
- **Unsynced Completed request.** A `Completed` request that hasn't been synced also moves to `Cancelled – Employee Inactive`, and the profile is never synced.
- **Cooling-off.** `Cancelled – Employee Inactive` counts as an exit for BRD-011's cooling-off.
- **Audit.** Each cancellation is audit-logged.
- **Sessions.** The employee's access stops on their next request (A6).

#### C7. New audit events (modifies `transfer-audit-trail`)
- Manager-replacement moves (B)
- Sync (C5)
- Auto-cancellation (C6)
- Evaluation and deferral events, defined by BRD-010 and recorded here

#### C8. What reviewers see about the applicant (src BRD-008 / US-4.1 AC1; decision log item 12)
- **Profile panel.** At `Pending: Manager` (current Manager) and `Pending: Receiving Manager` (hiring manager), the reviewer sees a read-only panel next to the request and the posting. It shows the applicant's employee code, name, email, phone, job title, department, hire date, role start date and computed tenure (days since `roleStartDate`, counted in IST).
- **HR.** HR sees the same panel at `Pending: HR`, with tenure shown as information only (C2).
- **No editing.** No reviewer can edit the application or its Effective Date.

#### C9. Queues and access for the new stage
- **Manager queue.** `internal-transfer-workflow.API10` / `AC21` must also return requests in `Pending: Receiving Manager` and On Hold where the caller is the posting's hiring manager. The same historical-actor carve-out that exists today applies.
- **Detail view.** `AC19`'s access rule must let the hiring manager open those requests.
- **On Hold expiry.** On Hold → `Pending: Receiving Manager` after 14 days needs a time-based transition, and this project has no scheduled background jobs today. Whether it is applied when the request is next read or by a scheduled job is decided at plan stage (BRD-010 spec). It must be visible to every role from the expiry day onward.

### D. Constants and time zone (modifies `application-constants-management`)
- **Add to both layers' constants modules:**
  - `locationSetup` values (Onsite, Hybrid, Remote)
  - the new transfer statuses
  - the organisation time zone **Asia/Kolkata (IST)**
- **Keep and rename** the placeholder `location` list in `src/services/constants/referenceValues.ts` (and its frontend counterpart) as the **office-location** list, used as the office-location dropdown for users and postings. Transfer requests no longer pick a location (C1). The values stay the labelled placeholders "Location A" to "Location H" until the Product Owner supplies real office names; replacing them is a constants-only change. *(Changed 2026-12-02 from "remove", decision log item 15.)*
- **Day-based rules.** Timestamps are stored in UTC, and every day-based rule is evaluated in IST **(local decision)**.
- **Constants for the new features.** The numeric values the new features need (14-day hold and 3-deferral limit from BRD-010; 90-day tenure and 5-day cooling-off from BRD-011) also live in these modules. Their meaning is owned by those new specs.

### E. Existing data (local decision)
- The project isn't in production, so existing records are test data.
- The `Users`, `Departments`, `JobRoles`, `TransferRequests` and `AuditLogs` collections are dropped and recreated. Data is re-entered through the new screens, starting with first-Admin setup.
- **No migration script.**

## BRD Impact

### Amend (this change request)
- **BRD-001:**
  - the posting-based application (C1)
  - the new workflow sequence and statuses (C2)
  - withdrawal until HR approval (C3)
  - the HR final step and Sync (C5)
  - Manager-replacement handover (B)
  - auto-cancellation on deactivation (C6)
  - the eligibility rule moves to BRD-011

  This closes BRD-001's open items on concurrent requests and on what "Manager" means.
- **BRD-002:** dashboard status breakdown gains the new statuses.
- **BRD-003:** A1–A5, A8. Closes its open items on HR authority and on hard vs. soft delete.
- **BRD-004:** department changes (B); Job Role deactivation (B2). Job Roles become the title of both profiles and postings. Closes both open items: the detail-view question stays as is, and the referential-behaviour question is resolved.
- **BRD-005:** new constants, and removal of the Location constant (D). Closes its Location open item.
- **BRD-006:** new audit events (C7).
- **BRD-007:**
  - email login (A6)
  - inactive-user rejection on every request (A6)
  - permission matrix changes (A4)
- **BRD-008:**
  - HR access to the Admin Panel's User, Department and Job Posting screens (A4)
  - reviewer profile panel (C8)
  - Sync button (C5)
  - apply-from-posting and withdraw changes (C1, C3)

### Author (new features, outside this change request)
BRD-009, BRD-010 and BRD-011, now in `BRD.md`.

## Affected Specs (revise; each needs Gate 1 again)
- **`user-management-console`:** A1–A5 (including the `API06` payload), A8, C4, and B's Manager rules.
- **`org-structure-management`:** B, B2; Job Role as posting title.
- **`rbac-api-security`:** A6 (email login; inactive-user check on every request); A4 (permission matrix, `AC9`, `permissions.ts`).
- **`internal-transfer-workflow`:** C1–C6, C8, C9 (including `API08`, `API09`, `API10`, `AC13`, `AC19`, `AC21`, and removal of `newManagerId`).
- **`transfer-audit-trail`:** C7.
- **`transfer-admin-oversight`:** new statuses in the breakdown; active status instead of `deletedAt`.
- **`application-constants-management`:** D.
- **`admin-panel-ui`:**
  - user, department and Job Role screens (new fields, deactivation)
  - HR access to the User and Department screens, scoped per A4 (replaces `AC8` for those screens)

  The posting screens belong to the BRD-009 spec, which uses the same HR access rule.
- **`stakeholder-panel-ui`:**
  - email login
  - the apply-from-posting entry point
  - extended withdraw options
  - the HR Sync button
  - removal of the Manager selector from final mapping
  - the reviewer profile panel (C8)

  The evaluation and eligibility screens belong to the BRD-010 and BRD-011 specs.
- Also: the `test_cases/` files for each of the above, `architecture.md` and `discovery-analysis.md`.

## Explicitly Not Part of This Change
- **The three new features** (BRD-009, BRD-010, BRD-011). Each has its own BRD entry and spec.
- Temporary passwords, forced password change at first login, the password complexity policy, Admin-configurable lockout settings and refresh tokens (src BRD-003)
- An Admin system-settings screen. All values are code constants per BRD-005.
- Reassignment tooling on Manager or department deactivation (src BRD-002 / US-1.2 AC2)
- Department cost center
- Overdue or SLA indicators, and effective-date blocking (src BRD-011, BRD-012)
- HR cancellation of approved transfers (src BRD-010)
- The employee editing a request before the Manager acts (src BRD-007 AC2)
- Changes to the Effective Date rules or to the optional Reason field
- Role-specific dashboards with 11 filters, and Admin analytics (src BRD-015, BRD-016)
- Audit purge and retention settings (src BRD-017)
- Bulk user import, SSO and MFA

## Decision Log (Product Owner, 2026-12-02)

| # | Question | Decision |
|---|---|---|
| — | User profile fields, formats, required-by-role, HR authority, delete, manager link, tenure | Same as source BRD-001, plus `username` / `passwordHash` (A1–A5, A7) |
| — | Login identifier | Email; reopens `rbac-api-security` (A6) |
| — | Admin model | Exactly one Admin, protected (A8) |
| — | Department–Manager relation | One Manager per department, from source BRD-002 (B) |
| — | Location fields | `officeLocation` free text + `locationSetup` enum (A1). Superseded by item 15: office location is now a dropdown |
| — | Posting-aligned profile fields | `roleOverview` and `keyResponsibilities` kept (A1) |
| — | Department link | Required for Employees (A3) |
| — | Department scope | Name + code + manager + active status; Admin and HR manage; deactivate, not delete; no cost center (B) |
| — | Job title | Reference to Job Role (A1) |
| — | Guards | Role and department guards only; no reassignment tooling (C4, B) |
| — | Required for every user | Employee code, name, phone, job title (A3) |
| — | First Admin and job title | Exempt; set later by editing own profile (A3) |
| 1 | Department code format | Same as employee code (B) |
| 2 | Active request definition | All pending statuses, plus On Hold (C2) |
| 3 | Manager replaced while `Pending: Manager` | Requests move to the new Manager, audit-logged (B) |
| 3a | …and while `Pending: Receiving Manager` / On Hold | Also move to the new Manager (B) |
| 4 | Final mapping | Final step only completes the request. Separate one-time Sync button, usable any time after `Completed` (C5) |
| 4a | Source of synced location | The job posting, so job postings are brought in (BRD-009, C1) |
| 4b | Request ↔ posting relation | Apply to a posting, plus the Receiving Manager stage (C1, C2, BRD-010) |
| 4c | Posting rules | Source BRD-005 as written, title = Job Role (BRD-009) |
| 4d | Evaluation scope | Full scorecard + DEFER (14 days, max 3); no overdue indicator (BRD-010) |
| 4e | Withdrawal window | Any stage until HR approves (C3) |
| 4f | Concurrent requests | One at a time, plus cooling-off and the same-target block (BRD-011) |
| 5 | Deactivating an Employee with a request in flight | Auto-cancel to `Cancelled – Employee Inactive` (C6) |
| 6 | Existing data | Reset dev data; no migration (E) |
| 7 | Time zone for day-based rules | Asia/Kolkata (IST); timestamps in UTC (D) |
| 8 | New features vs. modifications | Job postings, Receiving Manager evaluation and eligibility rules become new BRD entries and new specs. Everything else stays in this change request. |
| 9 | Manager without a department | Department is created first; a Manager is created into a department with no Manager. A department has at most one Manager; a Manager always belongs to exactly one department (A3, B) |
| 9a | Outgoing Manager on replacement | Moved to a Manager-less department, re-roled or deactivated in the same step (B) |
| 9b | Manager leaving without a replacement | Allowed only when their department has no active Employees, ACTIVE postings or waiting requests (B, C4) |
| 10 | Where HR manages users, departments, postings | The Admin Panel's screens, scoped to HR's rights; Dashboard, Monitoring and Job Roles stay Admin-only (A4) |
| 11 | Job Role delete | Becomes deactivate, like departments; still Admin-only (B2) |
| 12 | Reviewer view of the applicant | Profile + computed tenure for current Manager, hiring manager and HR (C8) |
| 13 | Rules added during drafting | Confirmed: `username` unique and `passwordHash` never returned (A2); same-department two-step and first-action-wins (C2); tenure checked when applying, not at HR (C2, BRD-011) |
| 14 | BRD-009: qualifications field | Dropped; postings have no qualifications field |
| 15 | BRD-009: posting fields required; dropdowns | All posting fields required. Office location becomes a dropdown from the constant list for postings **and** users (A1, A2, D); values stay placeholders for now |
| 16 | BRD-009: posting visibility for other roles | Managers see postings they hire for, and postings whose requests they reviewed as current Manager (ACTIVE or CLOSED, read-only). Payroll, IT and Facilities have no access |
| 17 | BRD-009: CLOSED postings | Final: no reopen, no edits |
| 18 | Incoming Manager on replacement | An existing user promoted, a new account created in the same operation, or another department's Manager (only if that department is empty) |
| 19 | Reactivation | Users, departments and Job Roles can all be reactivated within each role's usual rights. Departments come back without a Manager; users must pass today's rules again; cancelled requests are not restored |
| 20 | Which spec owns Manager replacement | `user-management-console`, so that `org-structure-management` only reads a department's Manager and the two specs don't depend on each other's approval at Gate 1 |
| 21 | BRD-010: scorecard text fields | Strengths, skill gaps, general comments up to 2,000 characters; handover risk = optional Low/Medium/High level plus optional note |
| 22 | BRD-010: ratings and average | Whole numbers 1–5; average to 1 decimal, rounded half up |
| 23 | BRD-010: hold expiry day | 00:00 IST on deferral date + 14 calendar days |
| 24 | BRD-010: early lift | Reason required (1–2,000 characters); deferral still counts |
| 25 | BRD-010: editing a scorecard | Final on submit; a new scorecard after each hold, all kept in history |
| 26 | Sync when the target has changed since completion | Refused with a clear 409 (department inactive / no Manager / Job Role inactive / no longer an Employee) until HR fixes it; stays available until it succeeds once |

## Proposed Sequencing (after acceptance)
1. ~~**BRD first.**~~ Done 2026-12-02: BRD-009 to BRD-011 authored, and BRD-001 to BRD-008 amended.
2. **Foundations.** Revise `org-structure-management` and `user-management-console` together (A, B; the posting-dependent parts of B can wait for step 4). Revise `rbac-api-security` (A6) and `application-constants-management` (D). Gate 1 for each.
3. **First new spec.** `@generate-spec.md for BRD-009` (job postings). Gate 1.
4. **The other new specs.** `@generate-spec.md for BRD-010` (evaluation) and `@generate-spec.md for BRD-011` (eligibility). Gate 1.
5. **Workflow revision.** Revise `internal-transfer-workflow` (C1–C6) and `transfer-audit-trail` (C7). This needs steps 3–4 Approved, so the "Related specs Approved" check holds. Gate 1.
6. **Downstream specs.** Revise `transfer-admin-oversight`, `admin-panel-ui` and `stakeholder-panel-ui`. Gate 1.
7. **Build.** For each spec, run plan → Constitution Check → tasks → Red → Green → Gate 2. Include a one-time task to drop and recreate the dev collections (E).

---

## Appendix: Decided Content for New BRD Entries
Removed 2026-12-02. The content was written into `BRD.md` as BRD-009 (Internal job postings), BRD-010 (Receiving Manager evaluation) and BRD-011 (Transfer eligibility rules), which are now the only source for it.
