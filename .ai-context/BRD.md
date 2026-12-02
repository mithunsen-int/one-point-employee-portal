# Business Requirements Document

_Source: InternalTransferJourney–[SOW].md, generated 2026-09-09_
_Amended 2026-12-02: BRD-001 to BRD-008 amended and BRD-009 to BRD-011 added, per `changed_requests/user-profile-department-alignment.change_request.md` (Product Owner decisions, 2026-12-02). Rules adopted from the sister project's BRD are cited there as "src BRD-00N"._

### BRD-001: End-to-end digital internal transfer workflow

**Raised by:** SOW — not specified
**Business need:** Employees, managers, and HR currently lack a single system to initiate, approve, and execute an internal transfer through its full lifecycle — manager approval, HR eligibility validation, parallel execution by Payroll/IT/Facilities, and final org mapping. The underlying need is to replace ad hoc, uncoordinated handling of transfers with one governed, sequenced process (§1 Project Overview, §2 Objectives: "Digitize the internal employee transfer process," §4 Workflow Summary).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — this is the system's core transactional purpose; every other in-scope capability exists to support it.
**Decided:**

- Sequence: Employee submits → Manager approve/reject → HR eligibility validation + approve/reject → parallel Payroll/IT/Facilities execution → HR final manager mapping → completion confirmation (§3.1.B, §4).
- Employee request fields: new Department/BU, new Location, new Role/Job Position, Effective Date, optional Reason (§3.1.B.1).
- HR eligibility rule: employee must be in current role ≥ 90 days (§3.1.B.3).
- Manager rejection requires a mandatory reason; manager approval reason is optional (§3.1.B.2).
- Rejection (by Manager or HR) closes the request permanently; a rejected request cannot be resumed — the employee must create a new request (§3.1.B.2–3, §5).
- Payroll/IT/Facilities tasks are parallel, independent execution tasks, not approval gates; Payroll may be marked "No Action Needed" (§3.1.B.4).
- Employee may withdraw a request only while it is in "Pending Manager Approval" state (§3.1.A "Post-submission capabilities," §5).
- No SLA or escalation mechanism; a request may remain pending indefinitely (§5).
- Status is displayed in the form `Pending: [Stakeholder]` (§5).
- Completion: employee receives confirmation of a successful transfer (§3.1.B.6).
  **Open at BRD stage:**
- No failure/correction path is defined for the parallel Payroll/IT/Facilities tasks beyond Payroll's "No Action Needed" option — what happens if IT or Facilities cannot complete their task (e.g., a device/workspace is unavailable) is unstated.
- No notification behavior is defined for a Manager or HR rejection — §3.1.B.6 only describes a confirmation on successful completion; whether/how the employee is informed of a rejection is unstated (Notifications generally are Out of Scope per §10, but even an in-app status update path for rejection isn't described).
- ~~Whether an employee can have more than one active transfer request at a time is unstated.~~ **Resolved 2026-12-02:** one active request at a time (BRD-011).
- ~~Whether "Manager" in the Manager Workflow always means the employee's current manager (as opposed to a manager of the destination department) is unstated.~~ **Resolved 2026-12-02:** it means the employee's current manager, who is always the Manager of the employee's department (BRD-004). The destination side is evaluated separately by the posting's hiring manager (BRD-010).
  **Notes:** The parallel Payroll/IT/Facilities workflow (§3.1.B.4) is treated as part of this single end-to-end process rather than a separate BRD entry, since it is one stage of the same request lifecycle, not an independent business need. Out-of-scope items explicitly named in the SOW (notifications beyond basic confirmation, SLA/escalation, advanced eligibility rules) are carried into "Decided"/"Open" above rather than treated as gaps, since the SOW is explicit about excluding them (§9, §10).

**Amended 2026-12-02** (change request `user-profile-department-alignment`, sections C1–C9). These items supersede the matching "Decided" items above where they conflict.

- **Application to a posting.** An employee requests a transfer only by applying to an ACTIVE internal job posting (BRD-009).
  - Target department, Job Role, location setup, office location, role overview and key responsibilities come from the posting.
  - The employee still enters the Effective Date and an optional Reason.
  - The free-choice fields (new Department/BU, new Location, new Role/Job Position) are removed.
  - Only the Employee role may apply.
- **New sequence:**
  1. Employee applies.
  2. `Pending: Manager`: the current Manager approves or rejects (reason required on reject).
  3. `Pending: Receiving Manager`: the posting's hiring manager evaluates (BRD-010).
  4. `Pending: HR`: HR approves or rejects (reason required on reject).
  5. `Pending: Payroll, IT, Facilities`: parallel tasks.
  6. `Pending: Transfer`: HR's final step.
  7. `Completed`.
  8. HR Sync.
- **Eligibility moves to the moment of applying (BRD-011).** HR no longer validates the ≥ 90-day rule at approval. HR sees tenure as information only.
- **Statuses.**
  - **Active:** every `Pending: …` status and On Hold (BRD-010).
  - **Terminal:** `Rejected`, `Withdrawn`, `Completed`, `Cancelled – Employee Inactive`.
  - Rejection by the current Manager, the Receiving Manager or HR still closes the request permanently. Re-applying is governed by BRD-011.
- **Withdrawal.** The employee may withdraw, with a **required** reason, in `Pending: Manager`, `Pending: Receiving Manager`, On Hold or `Pending: HR`. Once HR approves, withdrawal is no longer possible. This supersedes the "Pending Manager Approval only" item.
- **Final step and Sync.**
  - HR's final step on `Pending: Transfer` only moves the request to `Completed`. HR no longer maps a manager by hand. This supersedes the "HR final manager mapping" step.
  - On a `Completed` request, HR has a one-time **"Sync employee info"** action, usable any time after completion.
  - In one atomic update, Sync sets:
    - the employee's department and Job Role (from the posting),
    - current manager (that department's Manager),
    - location setup, office location, role overview and key responsibilities (from the posting),
    - role start date = the request's Effective Date.
  - Sync is unavailable if the employee is inactive or the request was cancelled. It is audit-logged.
  - **Refused until fixed** *(decided 2026-12-02, during spec amendment)*. Sync is refused, changing nothing, if any of these applies:
    - the posting's department is inactive or has no Manager;
    - its Job Role is inactive;
    - the person is no longer an Employee.

    HR fixes the cause first. Sync stays available until it succeeds once.
- **Same-department transfers.** The same Manager performs the current-Manager step and then the Receiving Manager step, as two separate steps.
- **Concurrent actions.** The first action wins; a later conflicting action is refused and the latest status is returned.
- **Manager replacement handover.** When a department's Manager is replaced (BRD-004), every active request waiting on the outgoing Manager for that department moves to the new Manager in the same operation, with an audit entry for each. This covers requests where the outgoing Manager is the current Manager, and requests where they are the hiring manager.
- **Deactivating an Employee with a request in flight.**
  - Any active request, and any `Completed` request not yet synced, moves to `Cancelled – Employee Inactive`.
  - Open Payroll, IT and Facilities tasks are cancelled.
  - Each cancellation is audit-logged and counts as a cooling-off exit (BRD-011).
- **Reviewer view.** The current Manager, the hiring manager and HR see a read-only applicant panel: employee code, name, email, phone, job title, department, hire date, role start date, and computed tenure (days since role start date, in IST). No reviewer can edit the application or its Effective Date.
- **Still open:** the parallel-task failure path and rejection notification (above) are not affected by this amendment.

---

### BRD-002: Centralized transfer visibility and administrative oversight

**Raised by:** SOW — not specified
**Business need:** Whoever administers the transfer process needs a consolidated view of organizational headcounts and transfer volume/status, and the ability to inspect any individual request's full history, rather than having to track this manually. This is stated directly as a project objective: "Provide end-to-end visibility of transfer requests" (§2), realized through the Admin Panel's Dashboard and Transfer Request Monitoring (§3.1.A.1, §3.1.A.5).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — named explicitly as a project objective (§2), distinct from the transactional workflow itself (BRD-001).
**Decided:**

- Dashboard displays counts of Employees, HRs, Managers, Payroll users, IT users, and Facilities users (§3.1.A.1).
- Dashboard displays total internal transfer requests and a status-wise breakdown (§3.1.A.1).
- Transfer Request Monitoring shows all employee transfer requests with status tracking, and a detailed view including request data and full action history (who, what, when) (§3.1.A.5).
- Reporting/analytics beyond these basic counts is explicitly Out of Scope (§10).
  **Open at BRD stage:**
- ~~The full set of statuses making up the "status-wise breakdown" is not enumerated beyond the `Pending: [Stakeholder]` pattern (§5) — whether Approved/Rejected/Completed are also tracked as distinct dashboard-visible statuses is unstated.~~ **Resolved 2026-12-02:** see the amendment below.
- Whether the monitoring view supports filtering or search (e.g., by department, status, date range) is unstated — SOW only says "View all employee transfer requests."
- Refresh behavior (real-time vs. on-demand/periodic) for dashboard counts is unstated.
  **Notes:** Bundled as one entry because both capabilities serve the same underlying need (administrative oversight of the same data) and are adjacent items under Admin Panel §3.1.A. Depends on BRD-001 (the workflow that generates the requests/statuses being monitored) and BRD-006 (the audit data backing "full action history").

**Amended 2026-12-02** (change request `user-profile-department-alignment`):
- **Status breakdown.** The breakdown covers every status:
  - `Pending: Manager`, `Pending: Receiving Manager`, On Hold, `Pending: HR`, `Pending: Payroll, IT, Facilities`, `Pending: Transfer`
  - `Rejected`, `Withdrawn`, `Completed`, `Cancelled – Employee Inactive`
- **User counts** include active users only (BRD-003 deactivation).
- **Access.** The Dashboard and Transfer Request Monitoring stay Admin-only (BRD-008).

---

### BRD-003: Centralized user management across all roles

**Raised by:** SOW — not specified
**Business need:** The business needs one controlled place to create and maintain accounts for every role in the process (Employee, HR, Manager, Payroll, IT, Facilities), since access to the system and to workflow actions is role-gated, and this is called out as a specific constraint rather than a generic CRUD ask: only Admin and HR may register employees (§3.1.A.2, §5).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** Medium — a supporting/enabling capability for BRD-001, not itself the transactional core, but explicitly in scope with a named business rule.
**Decided:**

- Roles: Employee, HR, Manager, Payroll, IT, Facilities (§3.1.A.2).
- Features: Add / Edit / Delete users, list view, detailed user profile view (§3.1.A.2).
- Only Admin and HR can register/create Employee users (§3.1.A.2, §5).
- No external identity integration (e.g., LDAP) in this phase (§9).
  **Open at BRD stage:**
- ~~Who is authorized to register non-Employee roles (HR, Manager, Payroll, IT, Facilities users) is unstated — the SOW's restriction is scoped specifically to "for Employees," leaving the other five roles' registration authority unspecified.~~ **Resolved 2026-12-02:** Admin registers all roles. HR registers Employee, Manager, Payroll, IT and Facilities. See the amendment below.
- Authentication mechanism (credentials, password policy, session handling) is not described anywhere in the SOW. *(Mechanism resolved earlier: JWT, ADR-0001. Login identifier set 2026-12-02 in BRD-007. Password policy is still not described.)*
- ~~Whether "Delete" is a hard delete or a deactivation is unstated — this matters directly against BRD-006's immutable-audit-history requirement, since removing a user could otherwise orphan or weaken historical action records.~~ **Resolved:** soft delete (2026-09-10), restated 2026-12-02 as deactivation (Inactive status).
  **Notes:** This is the literal feature the SOW asks for ("User Management") and also appears to match the real underlying need (controlled account provisioning tied to role-based process participation) — no divergence flagged.

**Amended 2026-12-02** (change request `user-profile-department-alignment`, sections A1–A8 and C4). These items supersede the matching "Decided" items above where they conflict.

- **Profile fields:**
  - `username`, `passwordHash`
  - employee code, name, email, phone
  - role (exactly one)
  - job title, as a reference to an active Job Role (BRD-004)
  - department
  - current manager (system-set: the department's Manager)
  - hire date, role start date
  - active status
  - location setup (Onsite/Hybrid/Remote), office location (both dropdowns)
  - role overview, key responsibilities
- **Field formats:**
  - Email: standard format, unique regardless of case, stored in lowercase.
  - Employee code: 1–20 letters, digits or hyphens, unique regardless of case.
  - Phone: 7–15 digits with an optional leading `+`.
  - Name: 1–100 characters.
  - Office location: one value from the office-location constant list (BRD-005). This changed on 2026-12-02 from free text, so users and postings use the same list.
  - Role overview: up to 2,000 characters.
  - Key responsibilities: up to 20 items, each up to 500 characters.
  - `username`: string, required, unique.
  - `passwordHash`: string holding the bcrypt hash, never returned by any endpoint.
- **Required by role:**
  - **Every user:** username, password, email, role, location setup, office location, employee code, name, phone.
  - **Every user except the first Admin:** job title. The first Admin sets it later by editing their own profile.
  - **Employee only:** department, current manager, hire date, role start date.
  - **Manager:** hire date, plus a department that is active and has no Manager yet. A Manager has no current manager.
  - **Optional for everyone:** role overview, key responsibilities.
- **HR authority.** HR may create, view, edit, deactivate and change the role of Employee, Manager, Payroll, IT and Facilities accounts. A role change by HR may only target those five roles. Only Admin manages HR accounts and the Admin account, including an HR user's own account. HR works on the Admin Panel's User screen (BRD-008).
- **Deactivation.** Users are never hard-deleted. Deactivation sets them Inactive. An inactive user can't log in or act (BRD-007), and doesn't appear in active lists or selectors. Their history is kept.
- **Reactivation (decided 2026-12-02, during spec amendment).** Admin and HR, within their usual rights, may reactivate an inactive user.
  - The user must pass today's rules again. For example, an Employee needs an active department that has a Manager, and a Manager needs an active department without one.
  - Requests that were cancelled when the user was deactivated are not restored.
- **Single, protected Admin.** Exactly one Admin exists.
  - The Admin can't be deactivated, deleted or have their role changed.
  - Nobody can be promoted to Admin.
  - First-Admin self-registration works only if no Admin has ever existed (active or inactive), and it validates every field required for every user except job title.
- **Guards while a request is active (BRD-001):**
  - An Employee's role and department can't be changed while they have an active request.
  - A Manager's role can't be changed while they are assigned to a department, except through BRD-004's replacement step or when their department is empty.
  - Nothing is cancelled or reassigned automatically, apart from the cases BRD-001 and BRD-004 define.
- **Not adopted:** temporary passwords and forced change, password complexity policy, configurable lockout, bulk import, SSO, MFA.

---

### BRD-004: Organizational structure management (Departments/BUs and Roles/Jobs)

**Raised by:** SOW — not specified
**Business need:** The business needs its department/business-unit and role/job taxonomy to stay current and admin-editable, since these are the values employees select as the destination of a transfer request (§3.1.B.1) and are explicitly carved out from the codebase-defined constants approach used for other static values (§5).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** Medium — a supporting/enabling capability for BRD-001; explicitly in scope but not called out as a standalone objective.
**Decided:**

- Department/Business Unit Management: Add / Edit / Delete, list view, optional detailed view (§3.1.A.3).
- Role/Job Management: Add / Edit / Delete, list view, optional detailed view (§3.1.A.4).
- Departments and roles are explicitly excluded from the codebase-defined constants approach — they are managed as live, database-backed entities instead (§5).
  **Open at BRD stage:**
- The SOW marks the "detailed view" for both Department/BU and Role/Job as "Optional" (§3.1.A.3–4) without saying who decides whether it's built — whether this is in scope for the current phase is unresolved.
- ~~Behavior when a Department/BU or Role/Job referenced by an in-flight or historical transfer request is later edited or deleted is unstated.~~ **Resolved 2026-12-02:** both become deactivate-only, and stay referenced by existing records. See the amendment below.
  **Notes:** Related to BRD-005 (Centralized Application Constants Management) by contrast — the SOW explicitly treats Departments and Roles as the exception to that rule, so the two entries should be read together at spec time to avoid the two reference-data-management approaches being conflated.

**Amended 2026-12-02** (change request `user-profile-department-alignment`, sections B and B2). These items supersede the matching "Decided" items above where they conflict.

#### Departments
- **Fields:** name, code, Manager and active status. Cost center is not adopted.
  - **Code:** required, 1–20 letters, digits or hyphens, unique regardless of case.
- **Who manages them.** Admin **and HR** create, edit and deactivate departments.
- **Deactivate, don't delete.** Deactivated departments stay on existing records and drop out of selection lists.
- **Reactivation (decided 2026-12-02, during spec amendment).** Admin and HR may reactivate a department. It comes back without a Manager.
- **Department first, then its Manager.**
  - A department is created without a Manager. A department has **at most one** Manager.
  - A Manager is created into an active department that has no Manager. A Manager always belongs to **exactly one** active department.
  - Until a department has its Manager, no Employee can be placed in it and no posting can be created for it.
- **An Employee's current manager is always their department's Manager**, set by the system.
- **Deactivation refused while in use.** A department can't be deactivated while it has active Employees, a Manager, active transfer requests referencing it, or ACTIVE postings (BRD-009). There is no reassignment tooling: people are moved through the normal edit screens.
- **A Manager leaving without a replacement.** A Manager may be deactivated, or have their role changed, directly only when their department has no active Employees, no ACTIVE postings and no active requests waiting on them. The department is then left without a Manager.
- **Replacing a department's Manager is one operation:**
  - the incoming Manager is one of these *(decided 2026-12-02, during spec amendment)*:
    - an existing active user promoted to Manager (an Employee with an active request can't be promoted),
    - a new account created in the same operation, or
    - another department's Manager, allowed only if that department is empty under the rule above;
  - the outgoing Manager is moved to another Manager-less department, given another role (with that role's required fields), or deactivated;
  - the department's active Employees get the new Manager as current manager;
  - the department's postings get the new hiring manager, even when locked;
  - waiting requests move to the new Manager (BRD-001), each with an audit entry.

#### Job Roles
- **Active status added.** Delete becomes deactivate.
- **Deactivated Job Roles** stay on existing users, postings and requests, but can't be picked for new ones.
- **Refusal rule.** Deactivation is refused while an ACTIVE posting uses the Job Role.
- **Reactivation (decided 2026-12-02, during spec amendment).** Admin may reactivate a Job Role.
- **Who manages them.** Still Admin only. HR can read the Job Role list, because it needs it for user and posting forms.
- **Used as job title.** A Job Role is the job title of both user profiles (BRD-003) and postings (BRD-009).

#### Still open
The "optional detailed view" question above is not affected.

---

### BRD-005: Centralized Application Constants Management

**Raised by:** SOW — not specified
**Business need:** The system requires a centralized and standardized approach for managing application-wide constants to ensure consistency, reduce duplication, and simplify maintainability across both frontend and backend systems.

All reference values (e.g., dropdown options, statuses, workflow constants) should be defined in dedicated, single-source JavaScript modules within each layer (frontend and backend). This ensures that all parts of the application consume a consistent set of values and prevents discrepancies caused by scattered or hardcoded definitions.

These constants are considered application-level configuration, meaning:
- They are controlled through the codebase (not via runtime or admin updates)
- Any changes follow the standard development lifecycle
- Updates require code modification and redeployment to take effect

**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** Medium — named directly as a Maintainability non-functional requirement (§7) and a Business Rule (§5), but narrower in scope than the core workflow.
**Decided:**

- All static reference values except Departments and Roles are application-level constants, controlled entirely through the codebase (§5; Business Need above).
- Each layer (frontend, backend) maintains its own dedicated, single-source JavaScript module for these constants — not a shared runtime file, not a database record, not an admin-editable screen.
- Updates follow the standard development lifecycle: code change plus redeployment. No runtime or admin-accessible update path exists for these values.
- This is also referenced as a Maintainability NFR: "Config-driven dropdowns" (§7) and appears as a Core Module: "Configuration Management (JSON-driven dropdowns)" (§6.1) — the SOW's own wording there ("JSON config file") is superseded by this entry's Business Need, which specifies per-layer JavaScript modules instead (see Notes).
  **Open at BRD stage:**
- ~~The SOW does not enumerate which fields count as reference values under this rule. The Employee request form includes a "New Location" field (§3.1.B.1); since Location isn't named as an exception alongside Departments and Roles, it's implied to be one of these application-level constants, but this should be confirmed rather than assumed before spec drafting — Location management isn't otherwise described anywhere (no "Location Management" admin section exists, unlike Departments and Roles).~~ **Resolved 2026-12-02:** the request's "New Location" field is removed (BRD-001 amendment). The existing location list becomes the **office-location** constant list, used as a dropdown for the office location of users (BRD-003) and postings (BRD-009). Its values are still placeholders (see the amendment below).
- Whether the frontend and backend modules are two independently maintained, single-source files (each authoritative for its own layer) or are meant to be generated/shared from one common definition is not specified by the Business Need text — read here as the former (one dedicated module per layer) unless confirmed otherwise before spec drafting.
  **Notes:** This entry supersedes the SOW's literal "JSON config file" instruction (§5) with the Business Need's more specific architectural direction — codebase-defined JavaScript modules per layer, not a runtime-read file and not an admin-editable screen. Related to BRD-004 by contrast — the SOW explicitly treats Departments and Roles as the exception to this rule, so the two entries should be read together at spec time to avoid the two reference-data-management approaches being conflated.

**Amended 2026-12-02** (change request `user-profile-department-alignment`, section D):
- **Add to both layers' constants modules:**
  - location setup values: Onsite, Hybrid, Remote
  - the full transfer status list (BRD-002 amendment)
  - the organisation time zone, **Asia/Kolkata (IST)**
  - the On Hold length (14 days), deferral limit (3) and handover risk levels (Low, Medium, High), from BRD-010
  - the tenure minimum (90 days) and cooling-off period (5 days), from BRD-011
- **Time zone rule.** Timestamps are stored in UTC, and every day-based rule is evaluated in IST.
- **Office-location list.** Keep the existing location list, renamed as the office-location list, as the dropdown values for office location on users and postings.
  - Its values stay the labelled placeholders "Location A" to "Location H" until the Product Owner supplies real office names.
  - Replacing them is a constants change only. It needs no BRD or spec change, because rules refer to "a value from the list", not to specific values.
- There is no Admin settings screen for any of these values. Changing one follows the standard development lifecycle, per this entry.

---

### BRD-006: Complete audit trail of all workflow actions

**Raised by:** SOW — not specified
**Business need:** The literal ask is "audit logging" (§6.1, §6.2), but reading it against §5's explicit statement that there is no SLA/escalation mechanism and requests can remain indefinitely pending, the underlying business need looks like a compensating control: since the system won't enforce timeliness, it must at least guarantee complete, tamper-proof traceability of who did what and when, for accountability purposes. This divergence (literal "audit logging" vs. the accountability/compliance need behind it) is flagged per Discovery Rules.
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — named as both a Core Module (§6.1) and a dedicated requirements subsection (§6.2), and is a stated Acceptance Criterion: "Audit history is complete and accurate" (§12).
**Decided:**

- Every action is tracked with actor (user), action performed, and timestamp (§6.2).
- Request history is immutable (§6.2).
- Employees can view the action history (stakeholder + timestamp) and pending stakeholders for their own requests (§3.1.B.1).
- Admins can view full action history (who, what, when) in the detailed request view (§3.1.A.5).
  **Open at BRD stage:**
- No retention period is stated for audit records.
- Whether roles other than Admin and the requesting Employee (e.g., the approving Manager or HR) can view a request's full audit history, versus only their own action, is unstated.
- Whether audit data can be exported is unstated — the SOW excludes "Reporting & analytics dashboards beyond basic counts" (§10), which suggests audit access is view-only inside the system, but this isn't stated explicitly enough to treat as decided.
  **Notes:** Depends on BRD-001 (the workflow actions being logged) and feeds BRD-002 (the detailed request view surfaces this data).

**Amended 2026-12-02** (change request `user-profile-department-alignment`, section C7). New transfer-request events to record:
- Receiving Manager evaluations, deferrals and early hold lifts (BRD-010)
- the move of a waiting request to a new Manager on Manager replacement, recording the previous and new Manager (BRD-001, BRD-004)
- HR Sync (BRD-001)
- `Cancelled – Employee Inactive` auto-cancellations (BRD-001)
- withdrawals, which now always carry a reason

Audit scope stays transfer-request events only. The open question on wider scope (`discovery-analysis.md`) is not affected.

---

### BRD-007: Role-based access control and API security

**Raised by:** SOW — not specified
**Business need:** With six distinct roles performing materially different and sometimes sensitive actions (HR approving eligibility, Payroll updating salary/compensation/tax, IT provisioning system access), the business needs assurance that each role can only perform the actions appropriate to it, and that the underlying APIs enforcing this cannot be bypassed. Stated as a Core Module ("Authentication & Role-based Access," §6.1) and a Security NFR (§7).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — a security non-functional requirement with no stated opt-out, and a precondition for every role-specific workflow action in BRD-001.
**Decided:**

- Core module: Authentication & Role-based Access (§6.1).
- Security NFR: role-based authorization; secure APIs (§7).
- Stated Acceptance Criterion: "Role-based actions enforced correctly" (§12).
- No external identity/auth integration (e.g., LDAP) in this phase (§9).
  **Open at BRD stage:**
- ~~No authentication mechanism (session-based, token-based, SSO) is specified.~~ **Resolved:** JWT bearer tokens, per ADR-0001 (decided while completing `rbac-api-security.spec.md`). Login by email and the per-request user check were added on 2026-12-02 (amendment below; ADR-0002). *(Marked resolved 2026-12-02; the item had stayed listed as open after it was settled.)*
- No password policy, session timeout, or account-lockout behavior is specified.
- "Secure APIs" is not decomposed into concrete requirements (e.g., transport encryption, rate limiting, input validation) anywhere in the SOW — left as a bare aspiration at this stage.
  **Notes:** Cuts across every other entry (BRD-001 through BRD-006) as an enforcement layer rather than a standalone feature; kept as its own entry because the SOW names it as a distinct Core Module and NFR, not because it's functionally separable from the others.

**Amended 2026-12-02** (change request `user-profile-department-alignment`, sections A4 and A6):
- **Login by email.** Login uses email + password; `username` is no longer used to log in.
  - Email is matched regardless of case.
  - Unknown email, wrong password and inactive user all give the same response.
  - The login rate limit is counted per email.
- **Immediate loss of access.** Every authenticated request is refused for a user who is inactive, or whose role no longer matches the role in their token. Today's JWT check does not look up the user. Adding this check changes ADR-0001's stateless design, so the plan must record how in an ADR update or a new ADR.
- **Permission matrix changes:**
  - HR gains user management (Employee, Manager, Payroll, IT, Facilities), department management and posting management.
  - New actions for Receiving Manager evaluation (hiring manager), HR Sync and the wider withdrawal window.
  - Job Role management, the Dashboard and Transfer Request Monitoring stay Admin-only.

---

### BRD-008: Admin Panel UI and Stakeholder Panel UI

**Raised by:** SOW — not specified
**Business need:** Every capability decided in BRD-001 through BRD-007 (submit/approve/reject a transfer, monitor requests, manage users, manage org structure, view audit history, role-gated actions) is currently only reachable via a REST API — no human user, in any of the six roles, has a way to actually use the system. The underlying need is a working UI surface for each of the two named audiences: Admins (oversight, user/org-structure management) and everyone else (submitting and acting on transfer requests). Stated directly in §1 ("web-based portal"), §7 ("intuitive, responsive UI" as a Usability NFR), and §8 (Admin Panel UI and Stakeholder Panel UI both named as Deliverables).
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — without it, none of BRD-001 through BRD-007's already-Merged capabilities are actually usable by a human.
**Decided:**

- Two audience-scoped panels, matching the SOW's own naming: Admin Panel UI (Admin-only: dashboard, transfer-request monitoring + detail view, user management, org-structure management) and Stakeholder Panel UI (Employee/Manager/HR/Payroll/IT/Facilities: submit a request, act on a request per role, view own-request status) (§8).
- Stack already decided in `architecture.md` ahead of any UI spec existing: Next.js App Router, React functional components only, TypeScript strict mode, Tailwind CSS + shadcn/ui, Zustand for client/global state, TanStack Query for all server-state fetching (`constitution.md`'s Architectural Constraints) — consuming the REST APIs BRD-001 through BRD-007 already define and that are already implemented.
- No new backend capability is implied by this entry — every screen is a consumption layer over an already-Merged API.
  **Open at BRD stage:**
- ~~Whether this decomposes into one spec or two (mirroring the Admin/Stakeholder split named in §8) is left to spec drafting, not decided here — see Notes.~~ **Resolved:** two specs, `admin-panel-ui.spec.md` and `stakeholder-panel-ui.spec.md`, drafted 2026-09-19 (`discovery-analysis.md`). *(Marked resolved 2026-12-02; the item had stayed listed as open after it was settled.)*
- ~~Login/session UI (token storage, redirect-on-401 behavior) is implied by BRD-007's JWT decision (ADR-0001) but not described anywhere in the SOW at the UI level.~~ **Resolved:** token and computed `expiresAt` stored in `localStorage`; force-logout once `expiresAt` passes or on any 401 (`stakeholder-panel-ui.AC1`/`AC2b`, 2026-09-19, per `discovery-analysis.md`). *(Marked resolved 2026-12-02; the item had stayed listed as open after it was settled.)*
- No wireframe, page-by-page layout, or navigation structure exists anywhere in the SOW — only the two panel names and their constituent modules (§8) are given.
  **Notes:** This entry was deliberately not written at project kickoff — `BRD.md`'s original Coverage Note treated §8's Deliverables list (including Admin Panel UI) as tracing back into BRD-001–007 rather than standing alone, since a deliverable isn't itself a business need. That call stands for every *other* §8 item (APIs, database schema, deployment setup), which are still not separate entries. The UI is written up here as the one exception, because unlike those other deliverables, it was never actually built as part of any of the 7 specs it was assumed to trace into (`discovery-analysis.md`'s Open Questions table, entry dated 2026-09-19) — leaving it unentered any longer would mean no spec ever owns it. Given the natural Admin/Stakeholder audience split named directly in §8, this is expected to produce two specs, not one — analogous to BRD-004/BRD-005's "read together, decompose separately" relationship — but that split is a spec-drafting decision, not fixed here.

**Amended 2026-12-02** (change request `user-profile-department-alignment`). These items supersede the matching "Decided" items above where they conflict.

- **Admin Panel.**
  - HR may open the User, Department and Job Posting screens, limited to HR's rights (BRD-003, BRD-004, BRD-009).
  - The Dashboard, Transfer Request Monitoring and Job Role screens stay Admin-only.
  - The user, department and Job Role screens gain the new fields and deactivation.
- **Stakeholder Panel:**
  - email login
  - browsing ACTIVE postings and applying to one, with the eligibility panel (BRD-009, BRD-011)
  - the Receiving Manager evaluation screen (BRD-010)
  - withdrawal in every allowed status
  - the read-only applicant panel for reviewers
  - HR's one-time Sync action on completed requests
  - removal of the manager selector from HR's final step
- **Spec ownership.** Screens that belong to a new feature (postings, evaluation, eligibility) are owned by that feature's spec. Changes to existing screens are owned by `admin-panel-ui` and `stakeholder-panel-ui`.

---

### BRD-009: Internal job postings

**Raised by:** Product Owner, 2026-12-02 (change request `user-profile-department-alignment`; adapted from the sister project's src BRD-005)
**Business need:** Employees have no visibility into open internal roles, and today they describe the target of a transfer by hand. The organisation needs one place where open roles are published with stable content, so that:
- every applicant is assessed against the same posting, and
- the details a completed transfer writes onto the employee's profile (department, Job Role, location, role description) come from a single, agreed source.

**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — every transfer request now starts as an application to a posting (BRD-001 amendment), so no transfer can happen without this.
**Decided:**
- **Who manages postings.** Admin and HR create, edit and close postings, on an Admin Panel screen HR can open (BRD-008).
- **Fields:**
  - title: a reference to an active Job Role (BRD-004)
  - department: must be active and have a Manager
  - hiring manager: always that department's Manager, set automatically
  - location setup (Onsite/Hybrid/Remote, dropdown)
  - office location (dropdown from the office-location constant list, BRD-005)
  - role overview and key responsibilities, in BRD-003's formats
  - status ACTIVE/CLOSED
  - **All of these are required.** *(Decided 2026-12-02, spec-drafting gap 2.)*
  - There is **no qualifications field**. *(Decided 2026-12-02, spec-drafting gap 1.)*
- **Locked after the first application.** All content fields become permanently read-only once the first application is submitted, and only closing is still possible. The exception is the hiring manager, which follows a department Manager replacement (BRD-004).
- **Closing** blocks new applications; existing applications continue.
- **Closing is final.** A CLOSED posting can't be reopened or edited, even if it has no applications. To advertise the role again, create a new posting. *(Decided 2026-12-02, spec-drafting gap 4.)*
- **History.** Only creation (who/when) and closure (who/when) are kept.
- **Visibility.** *(Manager, Payroll, IT and Facilities rules decided 2026-12-02, spec-drafting gap 3.)*
  - **Employees** see ACTIVE postings, both cross-department and in their own department.
  - **Admin and HR** see all postings.
  - **Managers** see, read-only and whether ACTIVE or CLOSED:
    - every posting where they are the hiring manager, and
    - every posting referenced by a transfer request where they are or were the assigned current Manager.
  - **Payroll, IT and Facilities** have no access to postings. They see a posting's details only inside a transfer request they work on.
- **Constraints.** A department with ACTIVE postings can't be deactivated. A Job Role used by an ACTIVE posting can't be deactivated (BRD-004).
- **Not adopted:** application deadlines, vacancy limits, headcount quotas.
  **Open at BRD stage:** None
  **Notes:** The four gaps found when first running `generate-spec` for this entry were resolved by the Product Owner on 2026-12-02 and are marked above. Depends on BRD-004 (departments, Job Roles), BRD-003 (formats) and BRD-007 (permissions). Feeds BRD-001, BRD-010 and BRD-011.

---

### BRD-010: Receiving Manager evaluation

**Raised by:** Product Owner, 2026-12-02 (change request `user-profile-department-alignment`; adapted from the sister project's src BRD-009)
**Business need:** Today the receiving side of a transfer never assesses the candidate. The organisation needs every candidate evaluated against the posting through a consistent scorecard and recommendation, with the option to pause a candidate for a limited time instead of rejecting them outright.
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — a mandatory stage between current-Manager approval and HR approval for every transfer (BRD-001 amendment).
**Decided:**
- **Who evaluates.** The posting's hiring manager, at `Pending: Receiving Manager`, after the current Manager approves. For a same-department transfer, the same Manager performs both steps separately.
- **Scorecard:**
  - four 1–5 ratings (tech skills, problem solving, learning agility, collaboration), plus a system-calculated average
  - a separate, required overall rating (1–5)
  - strengths (required)
  - skill gaps, handover risk and general comments
  - **Formats** *(decided 2026-12-02, spec-drafting gaps 1–2)*:
    - All five ratings are whole numbers from 1 to 5.
    - The average of the four is shown to one decimal place, rounded half up (e.g. 3, 4, 4, 4 → 3.8).
    - Strengths, skill gaps and general comments are free text, up to 2,000 characters each.
    - Handover risk is an optional level (Low / Medium / High, a code constant per BRD-005), plus an optional note of up to 2,000 characters.
- **Recommendation:** STRONG_APPROVE, APPROVE_WITH_PLAN, DEFER or DO_NOT_RECOMMEND. For APPROVE_WITH_PLAN, skill gaps and general comments are both required.
- **Final on submit** *(decided 2026-12-02, spec-drafting gap 5)*. A submitted scorecard can't be edited or withdrawn. After a hold ends, the hiring manager submits a new scorecard, and every scorecard is kept in history.
- **Outcomes:**
  - STRONG_APPROVE or APPROVE_WITH_PLAN → `Pending: HR`.
  - DO_NOT_RECOMMEND → `Rejected`. Final, and counts as a cooling-off exit (BRD-011).
  - DEFER → On Hold for **14 days**. The request returns to `Pending: Receiving Manager` when the hold expires (counted in IST), or earlier if the hiring manager lifts it. Earlier evaluations are kept in history.
    - **Expiry** *(decided 2026-12-02, gap 3)*: at 00:00 IST on the calendar day 14 days after the deferral date. Deferred on 2 Dec at any time → back on 16 Dec from 00:00 IST.
    - **Early lift** *(decided 2026-12-02, gap 4)*: requires a reason of 1–2,000 characters, kept with the lift and in its audit entry. The deferral still counts toward the limit.
- **Deferral limit:** at most **3** per request. After that, DEFER is unavailable. If the hiring manager is replaced, the count carries over.
- **Constants.** 14 days and 3 deferrals are code constants (BRD-005); there is no settings screen.
- **Visibility:** the applicant sees the four ratings, the average, the overall rating and the recommendation, but no text fields. Everyone else with access to the request sees the full scorecard.
- **Reviewer view.** The hiring manager sees the read-only applicant panel (BRD-001 amendment).
- **Queue and access.** The hiring manager's queue and request access include requests in `Pending: Receiving Manager` and On Hold for their postings, plus requests they have acted on before.
- **Audit.** Evaluations, deferrals and early lifts are audit-logged (BRD-006).
- **Not adopted:** overdue or SLA indicators (BRD-001's "no SLA" rule stands). Interviews happen outside the system.
  **Open at BRD stage:** None
  **Notes:** How the 14-day expiry is applied (when the request is next read, or by a scheduled job) is a plan-stage design decision. This project has no scheduled background jobs today. Whichever is chosen, every role must see the request back in evaluation from the expiry day. The five gaps found when first running `generate-spec` for this entry were resolved by the Product Owner on 2026-12-02 and are marked above. Depends on BRD-009 and BRD-001.

---

### BRD-011: Transfer eligibility rules

**Raised by:** Product Owner, 2026-12-02 (change request `user-profile-department-alignment`; adapted from the sister project's src BRD-006)
**Business need:** Eligibility is checked late (at HR approval) and only on tenure. Employees could hold several requests at once and re-apply straight after a rejection. The organisation needs objective rules, enforced automatically, that stop ineligible applications at the moment of applying and show employees where they stand beforehand.
**Sponsor:** Engineering assessment owner (acting as Product Owner for this exercise).
**Priority:** High — replaces the ≥ 90-day HR check in BRD-001 and governs every application.
**Decided:**
- **Who may apply.** Only the Employee role.
- **Hard blocks, no overrides.** An application to a posting is blocked when any of these applies:
  1. The employee already has an active request (any `Pending: …` status or On Hold).
  2. Fewer than **90** days have passed since the employee's role start date.
  3. Cooling-off applies: the employee's most recent exit through rejection (by the current Manager, the Receiving Manager or HR), withdrawal, or `Cancelled – Employee Inactive` was less than **5** days ago.
  4. The posting's department and Job Role match those of the employee's most recent `Completed` transfer, whether it is the same posting or a different one. Re-applying after a rejection, withdrawal or cancellation is allowed once cooling-off ends.
- **Eligibility panel.** Employees see their eligibility status, updated in real time, before applying.
- **Day counting.** Day counts are evaluated in IST. 90 and 5 are code constants (BRD-005).
- **HR stage.** HR no longer re-checks eligibility at approval and sees tenure as information only (BRD-001 amendment).
  **Open at BRD stage:** None
  **Notes:** Role start date is reset by HR Sync to the request's Effective Date (BRD-001), which restarts the tenure clock. Depends on BRD-003 (role start date), BRD-009 and BRD-001.

---

## Coverage Note

The following parts of the SOW did not translate into a BRD entry:

- **§8 Deliverables** — the remaining build artifacts (APIs, database schema, deployment setup, etc.) not already covered by BRD-008 above, none of which is a business need in itself; each traces back to one or more of BRD-001 through BRD-007 rather than standing alone.
- **§9 Assumptions** — single-org context, no external integrations, no notification system beyond basic confirmation, no SLA/escalation. These are constraints on scope, not requirements themselves; they've been folded into the relevant entries' "Decided" fields (chiefly BRD-001 and BRD-007) rather than listed separately.
- **§10 Out of Scope** and **§11 Future Enhancements** — notifications (Email/SMS/Push), SLA tracking/escalation, advanced eligibility rules, reporting/analytics dashboards, external system integrations, an SLA/escalation engine, an HR rules engine, HRMS/Payroll integration, and an analytics dashboard. These are explicitly excluded or deferred by the SOW itself, so per the Discovery Rules they are not written into any BRD entry as in-scope needs; they are referenced only as boundaries within relevant entries' "Open"/"Notes" fields where the exclusion affects an in-scope item's meaning (e.g., BRD-001's rejection-notification gap, BRD-006's no-export note).
- **§12 Acceptance Criteria** — a restatement, at a high level, of requirements already captured individually across BRD-001, BRD-002, BRD-006, BRD-007, and BRD-003/004; not a distinct business need, so referenced from those entries ("Priority" and "Decided" fields) instead of duplicated as its own entry.
- **Purely commercial/contractual terms and timelines** — none are present in this SOW; there is no pricing, payment, or delivery-date section to exclude.
- **Sister-project requirements not adopted (2026-12-02).** The comparison with `one-point-employee-portal-new` brought in only what is recorded in the 2026-12-02 amendments and BRD-009 to BRD-011. Everything else was deliberately left out, as listed in the change request's "Explicitly Not Part of This Change" section. That includes password policy and temporary passwords, Admin settings, reassignment tooling, SLA/overdue indicators, effective-date blocking, HR cancellation, dashboards with filters, analytics, and audit purge.
