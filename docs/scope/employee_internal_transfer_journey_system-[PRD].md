# Product Requirements Document (PRD) & Technical Architecture

**Project Name:** Employee Internal Transfer Journey System  
**Target Organization:** Single IT Organization (Initial: 500 employees; Long-term scale: 2,000 employees)  
**Supported Devices & Locale:** Desktop, Laptop, and Tablet viewports | English only  
**Tech Stack:** Next.js 14 (App Router — Full-Stack Frontend & Route Handlers), React 18, TypeScript, Tailwind CSS, MongoDB (Mongoose), JWT (Access + Refresh Tokens), OpenAPI 3.0 / Swagger, Jest & React Testing Library

---

## 1. Problem Statement & MVP Scope

### 1.1 Problem Statement
Internal mobility across an IT organization often stalls in ad-hoc emails, disconnected spreadsheets, and opaque approval chains. Employees lack visibility into open internal roles and eligibility guardrails, managers lack structured handover and technical evaluation workflows, and downstream operational teams (Payroll, IT, Facilities) miss SLA timelines when transitioning transferred staff into new roles and cost centers.

The **Employee Internal Transfer Journey System** provides a centralized web application for a single IT organization that enforces automated eligibility rules, orchestrates a strict sequential-then-parallel approval and fulfillment workflow with clear, self-explanatory statuses, and maintains a strict Admin-governed audit log from application submission to manual HR profile cutover.

### 1.2 MVP Scope & Exclusions

| Area | Included in MVP | Explicitly Excluded from MVP |
| :--- | :--- | :--- |
| **Organization Scope** | Single IT organization supporting **permanent** internal transfers across **both cross-department transfers and same-department role/job-title changes**. | Multi-tenant/multi-entity organizations, temporary assignments, project deputations, or headcount quotas. |
| **User & Department Management** | Exclusive Admin/HR user creation (`employeeCode`, `name`, `email`, `phone`, `role`, `jobTitle`, `departmentId`, `currentManagerId`, `hireDate`, `roleStartDate`, `location`, `status: Active/Inactive`). One Manager per Department (`1:1`). Reassignment tools when Managers/Departments deactivate. | Corporate SSO (Azure AD/Okta), external HRMS sync, or MFA. |
| **Job Postings & Dynamic Permissions** | Admin/HR create, edit (until first application is submitted, after which posting becomes read-only), and manually close/archive postings. Posting creation/edit/close permissions for HR are dynamically configurable by Admin via a **Permission Management** section. Maintains creation & closure history only. | Application deadlines, vacancy limits, or full field-level edit history on postings. |
| **Eligibility Engine** | Hard-block validation for `Employee` role only: (1) Single active journey, (2) Minimum tenure from `roleStartDate` (default `90` days, Admin/HR configurable), (3) Cooling-off period after rejection, withdrawal, or post-approval cancellation (default `5` days, Admin/HR configurable). | Tenure overrides, PIP checks, or draft applications (must submit in one session). |
| **Application, Edit & Withdrawal** | Employees apply with `requestedEffectiveDate` ($\ge 30$ days in future) and `coverNote`. Editable prior to Current Manager decision. **Withdrawable by Employee at any stage before final HR approval** with a mandatory reason (triggers 5-day cooling-off). Auto-cancelled if employee becomes `Inactive`. | File uploads/attachments or applications from non-`Employee` roles. |
| **Sequential Approvals & Deferral Hold** | **Current Manager Approval** $\rightarrow$ **Receiving Manager Evaluation** (4-criteria 1–5 ratings + auto-calculated average + separate overall rating + `generalComments` visible to all authorized stakeholders). Supports `DEFER` hold state (configurable default `14` days; auto-reopens on expiry or early manual lift by Receiving Manager) $\rightarrow$ **HR Final Approval** (with effective date override $\ge$ today). | Current Manager modifying effective dates or HR overriding Current/Receiving Manager rejections. |
| **Parallel Fulfillment & Effective-Date Blocking** | Independent parallel tasks for **Payroll**, **IT**, and **Facilities** (shared queues, optional completion notes, permanent completion—cannot be reopened). Global SLA overdue indicator (default `30` days, Admin configurable) + per-task due date overrides by Admin/HR. **Auto-blocks transfer if `effectiveDate` arrives while tasks remain incomplete**, locking task completion until HR revises `effectiveDate`. | Email/in-app notifications, file attachments on tasks, or automated SLA escalation emails. |
| **Post-Approval Cancellation & Profile Cutover** | HR/Admin can cancel an `IN_FULFILLMENT` transfer (`CANCELLED_BY_HR`) with mandatory reason (cancels open tasks + triggers 5-day cooling-off). Manual HR `"Update User Profile"` button enabled on/after `effectiveDate` when `COMPLETED`. | Automatic background updates to `User` records upon task completion. |
| **Analytics, Audit & Security** | Dashboards with 11 filter criteria (no data export). **Analytics & Audit Logs restricted strictly to Admin** (Admin can delete audit records and configure manual retention period). Strong password policy, configurable account lockout, immediate session invalidation on deactivation/role change, $\ge 80\%$ Jest/RTL coverage. | HR access to analytics or audit logs; automated CI/CD pipelines or DB backup automation. |

---

## 2. User Roles & Dynamic Permissions Matrix

Every user holds **exactly one role** (`Admin`, `HR`, `Employee`, `Manager`, `Payroll`, `IT`, or `Facilities`). Each Department has **one assigned Manager**, and each Manager manages **one Department**.

* **`Admin`**: Full system authority—manages users, departments, dynamic role permissions, all system configurations (`minTenureDays`, `coolingOffDays`, `deferralHoldDays`, `taskOverdueDays`, `maxFailedLoginAttempts`, `lockoutDurationMinutes`, `auditRetentionDays`), organizational analytics, and audit log viewing/deletion/retention.
* **`HR`**: Manages users, departments, manager/department reassignments, and job postings (subject to Admin's Permission Management toggles); configures eligibility policies (`minTenureDays`, `coolingOffDays`, `deferralHoldDays`); performs final HR approval/rejection (with effective date adjustment), post-approval cancellation (`CANCELLED_BY_HR`), effective-date unblocking, and manual `"Update User Profile"` cutover. **Explicitly restricted from viewing Analytical Reports, Audit Logs, and configuring `taskOverdueDays`.**
* **`Employee`**: Exclusively permitted to browse active job postings, submit one active transfer application at a time, edit pending applications prior to Current Manager action, withdraw applications prior to final HR approval, and view a simplified visual workflow tracker.
* **`Manager` (Dynamic Context Resolution)**:
  * *As Current Manager:* Reviews and approves/rejects transfer applications from direct reports (`applicant.currentManagerId === user._id`).
  * *As Receiving Manager:* Evaluates applicants for postings where `posting.hiringManagerId === user._id`.
  * *Same-Department Transfer Rule:* When an employee applies for a new job title within their current department, the same `Manager` executes **Stage 1 (Current Manager Decision)** and **Stage 2 (Receiving Manager Evaluation)** as two distinct sequential steps.
* **`Payroll` / `IT` / `Facilities`**: Shared global queues per function; any authorized user in the respective role can view tasks (`Pending`, `In Progress`, `Completed`, `Overdue`, `Blocked`, `Cancelled`) and permanently mark tasks `COMPLETED` (unless blocked or cancelled).

### RBAC Permission Matrix

| Capability / Resource | Admin | HR | Employee | Manager (Current) | Manager (Receiving) | Payroll / IT / Facilities |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Create/Edit/Deactivate Users & Reassign | Full | Full | Read (Self) | Read (Reports) | Read (Applicants) | Read (Applicants) |
| Create/Edit/Deactivate Departments | Full | Full | Read | Read | Read | Read |
| Permission Management (Toggle HR Posting Rights) | Full | No | No | No | No | No |
| Configure Tenure, Cooling-Off & Deferral Hold | Full | Full | Read | Read | Read | Read |
| Configure Task Overdue SLA & Security Lockout | Full | No | No | No | No | No |
| Create/Edit (pre-app)/Close Job Postings | Full | Configurable | Read (Active) | Read (Active) | Read (Active) | Read (Active) |
| Apply for Transfer & Edit (Pre-Current Mgr) | No | No | Yes | No | No | No |
| Withdraw Transfer (Pre-HR Approval) | No | No | Yes (Own) | No | No | No |
| Current Manager Approve/Reject | No | No | No | Yes (Reports) | No | No |
| Receiving Manager Evaluate / Defer / Lift Hold | No | No | No | No | Yes (Own Postings) | No |
| Final HR Approve/Reject & Adjust Effective Date | No | Yes | No | No | No | No |
| Override Individual Task Due Dates | Yes | Yes | No | No | No | No |
| Cancel Post-HR Transfer (`CANCELLED_BY_HR`) | Yes | Yes | No | No | No | No |
| Unblock Effective-Date Blocked Transfer | No | Yes | No | No | No | No |
| Complete Stakeholder Tasks (Permanent) | No | No | No | No | No | Yes (Own Queue) |
| Sync User Profile on Effective Date | No | Yes | No | No | No | No |
| View Organizational Analytics Dashboard | Yes | **No** | No | No | No | No |
| View / Delete / Configure Audit Logs | Yes | **No** | No | No | No | No |

---

## 3. Self-Explanatory Transfer Statuses & State Machine

Every transfer status code maps to a clear, self-explanatory human-readable label displayed consistently across dashboards, progress trackers, and API responses:

| Status Code | Self-Explanatory UI Label | Stage & Operational Meaning |
| :--- | :--- | :--- |
| `PENDING_CURRENT_MANAGER_APPROVAL` | **Pending Current Manager Approval** | Submitted by employee; awaiting Current Manager review. Employee may still edit or withdraw. |
| `REJECTED_BY_CURRENT_MANAGER` | **Rejected by Current Manager** | Final rejection by Current Manager with mandatory reason. Triggers 5-day cooling-off period. |
| `PENDING_RECEIVING_MANAGER_EVALUATION` | **Pending Receiving Manager Evaluation** | Approved by Current Manager; awaiting Receiving Manager interview and technical scorecard. Employee may still withdraw. |
| `ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER` | **On Hold – Deferred by Receiving Manager** | Receiving Manager selected `DEFER`; paused for configurable hold days (default 14d). Re-evaluation allowed once hold expires or is manually lifted early. |
| `REJECTED_BY_RECEIVING_MANAGER` | **Rejected by Receiving Manager** | Final rejection (`DO_NOT_RECOMMEND`) by Receiving Manager. Triggers 5-day cooling-off period. |
| `PENDING_HR_FINAL_APPROVAL` | **Pending HR Final Approval** | Recommended by Receiving Manager (`STRONG_APPROVE` or `APPROVE_WITH_PLAN`); awaiting HR eligibility validation and final sign-off. Employee may still withdraw. |
| `REJECTED_BY_HR` | **Rejected by HR** | Final rejection by HR with mandatory reason. Triggers 5-day cooling-off period. |
| `WITHDRAWN_BY_EMPLOYEE` | **Withdrawn by Employee** | Voluntarily withdrawn by the employee prior to HR approval with mandatory reason. Triggers 5-day cooling-off period. |
| `CANCELLED_DUE_TO_EMPLOYEE_INACTIVE` | **Cancelled – Employee Inactive** | Automatically cancelled by the system because the employee's account was deactivated/terminated while in progress. |
| `IN_PROGRESS_STAKEHOLDER_TASKS` | **In Progress – Stakeholder Fulfillment** | Approved by HR; Payroll, IT, and Facilities tasks are actively running in parallel. |
| `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION` | **Blocked – Effective Date Reached with Incomplete Tasks** | Effective date arrived while 1+ stakeholder tasks remained incomplete. Stakeholder task completion is locked until HR follows up and revises `effectiveDate` to a future date. |
| `CANCELLED_BY_HR` | **Cancelled by HR** | Post-approval cancellation executed by HR/Admin with mandatory reason. Open stakeholder tasks are marked `CANCELLED`, and 5-day cooling-off applies. |
| `COMPLETED` | **Completed – Ready for Profile Cutover / Synced** | All 3 stakeholder tasks (`Payroll`, `IT`, `Facilities`) are permanently completed. HR can execute `"Update User Profile"` on or after `effectiveDate`. |

### State Transition Diagram

```
[PENDING_CURRENT_MANAGER_APPROVAL]
   ├── (Employee Withdraws + Reason) ───────────────────> [WITHDRAWN_BY_EMPLOYEE] (5d cooling-off)
   ├── (Employee Deactivated) ──────────────────────────> [CANCELLED_DUE_TO_EMPLOYEE_INACTIVE]
   ├── (Current Mgr Rejects + Reason - Final) ──────────> [REJECTED_BY_CURRENT_MANAGER] (5d cooling-off)
   └── (Current Mgr Approves)
          ▼
[PENDING_RECEIVING_MANAGER_EVALUATION] <────────────────┐
   ├── (Employee Withdraws / Deactivated) ──────────────┤ (Terminal exit states)
   ├── (Rec. Mgr: DO_NOT_RECOMMEND - Final) ────────────> [REJECTED_BY_RECEIVING_MANAGER] (5d cooling-off)
   ├── (Rec. Mgr: DEFER) ───────────────────────────────> [ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER]
   │                                                          └── (Hold Period Expires OR Rec. Mgr Lifts Hold Early) ──┘
   └── (Rec. Mgr: STRONG_APPROVE / APPROVE_WITH_PLAN)
          ▼
[PENDING_HR_FINAL_APPROVAL]
   ├── (Employee Withdraws / Deactivated) ──────────────> (Terminal exit states)
   ├── (HR Rejects + Reason - Final) ───────────────────> [REJECTED_BY_HR] (5d cooling-off)
   └── (HR Approves + Sets Effective Date >= Today)
          ▼
[IN_PROGRESS_STAKEHOLDER_TASKS] ◄───────────────────────┐ (HR Revises Effective Date > Today)
   ├── (HR/Admin Cancels + Reason) ─────────────────────> [CANCELLED_BY_HR] (Cancels open tasks + 5d cooling-off)
   ├── (Today >= Effective Date & Tasks Incomplete) ────> [BLOCKED_PENDING_EFFECTIVE_DATE_REVISION] (Tasks Locked) ──┘
   └── (All 3 Tasks: Payroll, IT, Facilities == COMPLETED)
          ▼
[COMPLETED] ──(On/After Effective Date: HR clicks "Update User Profile")──> User Record Updated (profileUpdated = true)
```

---

## 4. User Stories & Acceptance Criteria

### Epic 1: Organization, User, Department & Permission Management
* **US-1.1 (Admin/HR User Management):** As an Admin or HR user, I want to create, update, and activate/deactivate employee and staff profiles (`employeeCode`, `name`, `email`, `phone`, `role`, `jobTitle`, `departmentId`, `currentManagerId`, `hireDate`, `roleStartDate`, `location`, `isActive`) so the system serves as the single source of truth.
  * *AC1:* Users cannot self-register; accounts are created exclusively by `Admin` or `HR`.
  * *AC2:* Each user has exactly one role. `Employee` accounts require a valid `departmentId`, `currentManagerId`, `hireDate`, and `roleStartDate`.
  * *AC3:* When an `Employee` is deactivated (`isActive: false`), any active transfer request in `PENDING_*`, `ON_HOLD_*`, `IN_PROGRESS_*`, or `BLOCKED_*` status is automatically transitioned to `CANCELLED_DUE_TO_EMPLOYEE_INACTIVE`, and any open `StakeholderTask` records are marked `CANCELLED`.
* **US-1.2 (Department & Manager 1:1 Governance & Reassignment):** As an Admin or HR user, I want to manage departments (`1 Manager : 1 Department`) and reassign employees or active transfer requests when a Manager or Department is deactivated.
  * *AC1:* Creating or editing a Department enforces that its assigned `managerId` has role `Manager` and is not already managing another active department.
  * *AC2:* If a Manager or Department is deactivated while employees or pending transfer approvals are linked to them, HR/Admin can bulk- or individually reassign affected employees' `currentManagerId`/`departmentId` and active transfers' `currentManagerId` or `receivingManagerId`.
* **US-1.3 (Dynamic Permission Management & System Config):** As an Admin, I want to configure global SLA/security settings and toggle whether `HR` can create, edit, and close job postings.
  * *AC1:* Admin manages a `PermissionConfig` flag (`hrCanManagePostings: boolean`, default `true`) in the Permission Management UI. When set to `false`, HR has read-only access to job postings.
  * *AC2:* Both `Admin` and `HR` can configure `minTenureDays` (default `90`), `coolingOffDays` (default `5`), and `deferralHoldDays` (default `14`).
  * *AC3:* **Only `Admin`** can configure `taskOverdueDays` (default `30`), `maxFailedLoginAttempts` (default `5`), `lockoutDurationMinutes` (default `15`), and `auditRetentionDays` (default `365`).

### Epic 2: Internal Job Postings
* **US-2.1 (Job Posting Creation, Read-Only Lock & Manual Closure):** As an authorized Admin or HR user, I want to publish internal job postings without vacancy limits or deadlines, lock edits once an application arrives, and manually close postings when needed.
  * *AC1:* Posting captures `title`, `departmentId`, `hiringManagerId` (must be the Manager of `departmentId`), `locationSetup` (`Onsite`, `Hybrid`, `Remote`), `officeLocation`, `roleOverview`, `keyResponsibilities[]`, `qualifications`, and `status` (`ACTIVE` | `CLOSED`).
  * *AC2:* Once the first `TransferRequest` is submitted against a posting (`applicationCount >= 1`), all content fields become permanently **read-only** (`409 Conflict` on edit attempts); only `status` (`ACTIVE` $\rightarrow$ `CLOSED`) can still be toggled.
  * *AC3:* Closing a posting blocks new applications while allowing existing applications to proceed normally.
  * *AC4:* The posting records creation metadata (`createdBy`, `createdAt`) and closure metadata (`closedBy`, `closedAt`) only.

### Epic 3: Eligibility Engine, Application, Editing & Withdrawal
* **US-3.1 (Pre-Application Eligibility Check):** As an Employee, I want to browse active postings (both cross-department and within my current department) and have my eligibility validated before applying.
  * *AC1:* Only users with `role === 'Employee'` can apply (`403 Forbidden` for `Manager`, `HR`, `Admin`, `Payroll`, `IT`, `Facilities`).
  * *AC2:* Hard-blocks application (no overrides) if:
    1. **Active Journey Exists:** Employee has a transfer in any non-terminal status (`PENDING_*`, `ON_HOLD_*`, `IN_PROGRESS_*`, `BLOCKED_*`).
    2. **Minimum Tenure Not Met:** $(\text{Today}_{\text{UTC}} - \text{user.roleStartDate}) < \text{config.minTenureDays}$ (`90` days default).
    3. **Cooling-Off Period Active:** Employee's most recent terminal exit (`REJECTED_BY_CURRENT_MANAGER`, `REJECTED_BY_RECEIVING_MANAGER`, `REJECTED_BY_HR`, `WITHDRAWN_BY_EMPLOYEE`, or `CANCELLED_BY_HR`) occurred less than `config.coolingOffDays` (`5` days default) ago.
* **US-3.2 (Single-Session Application, Pre-Approval Edit & Withdrawal):** As an Employee, I want to submit an application in one session, edit it before my Current Manager acts, or withdraw it any time before final HR approval.
  * *AC1:* No draft saving; submitting requires `requestedEffectiveDate` ($\ge \text{Today}_{\text{UTC}} + 30\text{ days}$) and `coverNote` (1–2000 chars). Status becomes `PENDING_CURRENT_MANAGER_APPROVAL`.
  * *AC2:* While status is `PENDING_CURRENT_MANAGER_APPROVAL`, the employee can update `requestedEffectiveDate` ($\ge \text{Today}_{\text{UTC}} + 30\text{ days}$) and `coverNote`.
  * *AC3:* At any stage before HR approval (`PENDING_CURRENT_MANAGER_APPROVAL`, `PENDING_RECEIVING_MANAGER_EVALUATION`, `ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER`, or `PENDING_HR_FINAL_APPROVAL`), the employee can withdraw with a mandatory `withdrawalReason`, transitioning to `WITHDRAWN_BY_EMPLOYEE` and starting the 5-day cooling-off timer.

### Epic 4: Sequential Approvals & Deferral Hold Workflow
* **US-4.1 (Current Manager Approval/Rejection):** As a Current Manager, I want to approve or reject my direct report's transfer request.
  * *AC1:* Current Manager views linked employee profile details (`employeeCode`, `name`, `email`, `phone`, `jobTitle`, `department`, `hireDate`, `roleStartDate`, computed tenure) and application details (`requestedEffectiveDate`, `coverNote`). Cannot edit application fields or effective date.
  * *AC2:* Approving transitions to `PENDING_RECEIVING_MANAGER_EVALUATION`. Rejecting requires a mandatory `rejectionReason`, transitions to `REJECTED_BY_CURRENT_MANAGER` (final—HR cannot override), and starts the 5-day cooling-off period.
  * *AC3:* Pending Current Manager review tracks against `config.taskOverdueDays` (default 30 days) and displays an overdue indicator if exceeded.
* **US-4.2 (Receiving Manager Evaluation & Deferral Hold):** As a Receiving Manager, I want to submit the candidate evaluation scorecard, defer the candidate for a hold period, or recommend/decline the transfer.
  * *AC1:* If the transfer is within the same department (`currentManagerId === receivingManagerId`), the Manager performs this step separately after completing Current Manager approval.
  * *AC2:* Form captures:
    * 4 criteria ratings (`1–5`): `techSkills`, `problemSolving`, `learningAgility`, `collaboration`, plus auto-calculated `averageScore` and a separate required `overallRating` (`1–5`).
    * Text fields: `strengths` (required), `skillGaps` (optional), `handoverRisk` (optional), and `generalComments` (optional, visible to all authorized transfer stakeholders).
    * `recommendation`: `STRONG_APPROVE`, `APPROVE_WITH_PLAN`, `DEFER`, or `DO_NOT_RECOMMEND`.
  * *AC3:* Outcomes:
    * `STRONG_APPROVE` or `APPROVE_WITH_PLAN` (with recorded `skillGaps` & development plan) $\rightarrow$ `PENDING_HR_FINAL_APPROVAL`.
    * `DO_NOT_RECOMMEND` $\rightarrow$ `REJECTED_BY_RECEIVING_MANAGER` (final—HR cannot approve; triggers 5-day cooling-off).
    * `DEFER` $\rightarrow$ `ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER`, setting `deferralHoldUntil = Today + config.deferralHoldDays` (default 14 days). Once `now >= deferralHoldUntil` **or** when the Receiving Manager clicks `"Lift Hold & Re-Evaluate"` early, status returns to `PENDING_RECEIVING_MANAGER_EVALUATION` so a new evaluation can be submitted (preserving prior evaluation in audit history).
* **US-4.3 (HR Final Validation, Effective Date Adjustment & Post-Approval Cancellation):** As an HR user, I want to perform final approval (adjusting `effectiveDate` to any date $\ge$ today), reject transfers, or cancel approved transfers if business needs change.
  * *AC1:* HR cannot approve a transfer that was rejected or deferred by Current/Receiving Manager.
  * *AC2:* During `PENDING_HR_FINAL_APPROVAL`, HR can set `effectiveDate` to any date $\ge \text{Today}_{\text{UTC}}$. Approving transitions to `IN_PROGRESS_STAKEHOLDER_TASKS` and spawns 3 independent `StakeholderTask` records (`Payroll`, `IT`, `Facilities`) with default due date `assignedAt + config.taskOverdueDays`.
  * *AC3:* Rejecting transitions to `REJECTED_BY_HR` (final; triggers 5-day cooling-off).
  * *AC4:* While in `IN_PROGRESS_STAKEHOLDER_TASKS` or `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION`, HR or Admin can cancel the transfer with a mandatory reason (`CANCELLED_BY_HR`), automatically marking all open `StakeholderTask` records `CANCELLED` (read-only) and triggering the 5-day cooling-off period.

### Epic 5: Parallel Tasks, Effective-Date Blocking & Manual Profile Cutover
* **US-5.1 (Parallel Stakeholder Tasks & Due Date Overrides):** As a Payroll, IT, or Facilities user, I want to manage tasks in my shared department queue, add optional completion notes, and permanently mark tasks complete.
  * *AC1:* Dashboard categorizes tasks into `Pending`, `In Progress` (acknowledged/active), `Completed`, `Overdue`, `Blocked`, and `Cancelled`.
  * *AC2:* Tasks default to `dueDate = assignedAt + config.taskOverdueDays` (30 days), which Admin or HR can override per individual task. Past-due incomplete tasks display a visual `Overdue` badge.
  * *AC3:* Marking a task `COMPLETED` is **permanent and irreversible** (no reopen/undo). Completion notes are optional; no attachments are supported.
  * *AC4:* When all 3 tasks are `COMPLETED`, the parent transfer atomically transitions to `COMPLETED`.
* **US-5.2 (Effective-Date Blocking & HR Resolution):** As the system, if `Today_UTC >= transfer.effectiveDate` while any of the 3 stakeholder tasks remain incomplete, I must block the transfer until HR revises the effective date.
  * *AC1:* When $\text{Today}_{\text{UTC}} \ge \text{effectiveDate}$ and status is `IN_PROGRESS_STAKEHOLDER_TASKS`, the transfer transitions to `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION`.
  * *AC2:* While blocked, the `"Mark Complete"` buttons on all incomplete `StakeholderTask` records for that transfer are **disabled/locked** in both UI and API (`423 Locked` / `409 Conflict`).
  * *AC3:* HR follows up offline and uses `"Revise Effective Date"` to set a new future `effectiveDate > Today_UTC`, which immediately transitions the transfer back to `IN_PROGRESS_STAKEHOLDER_TASKS` and unlocks the stakeholder tasks.
* **US-5.3 (HR Manual User Profile Cutover):** As an HR user, I want to click `"Update User Profile"` on a `COMPLETED` transfer once its `effectiveDate` arrives to update the employee's MongoDB user profile.
  * *AC1:* On `COMPLETED` transfers, HR sees an `"Update User Profile"` button that remains **disabled** until $\text{Today}_{\text{UTC}} \ge \text{transfer.effectiveDate}$ and is permanently disabled once `profileUpdated === true`.
  * *AC2:* Clicking `"Update User Profile"` atomically updates the employee's `User` document (`departmentId`, `jobTitle`, `currentManagerId`, and `roleStartDate = transfer.effectiveDate`), sets `transfer.profileUpdated = true`, and logs the transition.

### Epic 6: Dashboards, Filtering, Analytics & Admin Audit Governance
* **US-6.1 (Role-Specific Dashboards & 11-Criteria Filtering):**
  * *Employees:* Simplified progress tracker, own applications/history, active job postings, and real-time eligibility status.
  * *Managers:* Pending approvals/evaluations + historical approved/rejected applications.
  * *Payroll / IT / Facilities:* Shared department queues segmented by `Pending`, `In Progress`, `Completed`, and `Overdue` tasks.
  * *HR:* All applications, stakeholder tasks, and operational statistics (**no analytical charts/reports**).
  * *Admin:* All applications, stakeholder tasks, organizational statistics, and **Analytical Reports** (transfer volume, cycle times, rejection rates, SLA compliance).
  * *Filters (All 11 supported on application/report views, no export feature):* (1) Application status, (2) Employee name / employee code, (3) Current department, (4) Target department, (5) Current Manager, (6) Receiving Manager, (7) Job title, (8) Application submission date range, (9) Requested/approved effective date range, (10) Stakeholder task status, (11) Overdue tasks flag.
* **US-6.2 (Admin-Only Audit Trail & Retention):**
  * *AC1:* Records all application workflow status transitions and approval/rejection/deferral/withdrawal/cancellation decisions (`previousStatus`, `newStatus`, `actorId`, `actorRole`, `timestamp`, `reason`).
  * *AC2:* **Admin only** can view audit logs, delete specific audit records (`HR` gets `403 Forbidden`), and configure the manual retention period (`auditRetentionDays`) with a manual purge action.

---

## 5. Core Data Models (MongoDB / Mongoose)

### 5.1 `User` Schema
```typescript
export enum UserRole {
  ADMIN = 'Admin',
  HR = 'HR',
  EMPLOYEE = 'Employee',
  MANAGER = 'Manager',
  PAYROLL = 'Payroll',
  IT = 'IT',
  FACILITIES = 'Facilities',
}

// Collection: users
{
  _id: ObjectId,
  employeeCode: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: Object.values(UserRole), required: true }, // Single role per user
  jobTitle: { type: String, required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  currentManagerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  hireDate: { type: Date, required: true },
  roleStartDate: { type: Date, required: true }, // UTC midnight; governs 90-day tenure check
  location: { type: String, required: true },
  isActive: { type: Boolean, default: true },
  
  // Security & Session Governance
  tokenVersion: { type: Number, default: 0 }, // Incremented on deactivation or role/permission change to immediately invalidate active JWTs
  refreshTokenHash: { type: String, select: false },
  failedLoginAttempts: { type: Number, default: 0 },
  lockoutUntil: { type: Date, default: null },
  mustChangePassword: { type: Boolean, default: false }, // Set true only on password reset/compromise
  
  createdAt: Date,
  updatedAt: Date
}
// Indexes: { email: 1 }, { employeeCode: 1 }, { currentManagerId: 1 }, { departmentId: 1, role: 1 }
```

### 5.2 `Department` & `SystemConfig` Schemas
```typescript
// Collection: departments
{
  _id: ObjectId,
  name: { type: String, required: true, unique: true },
  code: { type: String, required: true, unique: true },
  costCenter: { type: String, required: true },
  managerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, // Enforces 1 Manager : 1 Department
  isActive: { type: Boolean, default: true },
  createdAt: Date,
  updatedAt: Date
}

// Collection: systemconfigs (Singleton document)
{
  _id: ObjectId,
  key: { type: String, default: 'GLOBAL_CONFIG', unique: true },
  
  // Admin & HR Configurable Policies
  minTenureDays: { type: Number, default: 90, min: 0 },
  coolingOffDays: { type: Number, default: 5, min: 0 },
  deferralHoldDays: { type: Number, default: 14, min: 1 },
  
  // Admin-Only Configurations
  taskOverdueDays: { type: Number, default: 30, min: 1 },
  hrCanManagePostings: { type: Boolean, default: true }, // Permission Management toggle
  maxFailedLoginAttempts: { type: Number, default: 5, min: 1 },
  lockoutDurationMinutes: { type: Number, default: 15, min: 1 },
  auditRetentionDays: { type: Number, default: 365, min: 1 },
  
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  updatedAt: Date
}
```

### 5.3 `JobPosting` Schema
```typescript
// Collection: jobpostings
{
  _id: ObjectId,
  title: { type: String, required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  hiringManagerId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // Must match Department.managerId
  locationSetup: { type: String, enum: ['Onsite', 'Hybrid', 'Remote'], required: true },
  officeLocation: { type: String, required: true },
  postingDate: { type: Date, default: Date.now },
  roleOverview: { type: String, required: true },
  keyResponsibilities: [{ type: String, required: true }],
  qualifications: { type: String, required: true },
  status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
  hasApplications: { type: Boolean, default: false }, // Locks posting content to read-only once true
  
  // Creation & Closure History Only
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  closedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  closedAt: { type: Date, default: null },
  
  createdAt: Date,
  updatedAt: Date
}
```

### 5.4 `TransferRequest` & `StakeholderTask` Schemas
```typescript
export enum TransferStatus {
  PENDING_CURRENT_MANAGER_APPROVAL = 'PENDING_CURRENT_MANAGER_APPROVAL',
  REJECTED_BY_CURRENT_MANAGER = 'REJECTED_BY_CURRENT_MANAGER',
  PENDING_RECEIVING_MANAGER_EVALUATION = 'PENDING_RECEIVING_MANAGER_EVALUATION',
  ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER = 'ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER',
  REJECTED_BY_RECEIVING_MANAGER = 'REJECTED_BY_RECEIVING_MANAGER',
  PENDING_HR_FINAL_APPROVAL = 'PENDING_HR_FINAL_APPROVAL',
  REJECTED_BY_HR = 'REJECTED_BY_HR',
  WITHDRAWN_BY_EMPLOYEE = 'WITHDRAWN_BY_EMPLOYEE',
  CANCELLED_DUE_TO_EMPLOYEE_INACTIVE = 'CANCELLED_DUE_TO_EMPLOYEE_INACTIVE',
  IN_PROGRESS_STAKEHOLDER_TASKS = 'IN_PROGRESS_STAKEHOLDER_TASKS',
  BLOCKED_PENDING_EFFECTIVE_DATE_REVISION = 'BLOCKED_PENDING_EFFECTIVE_DATE_REVISION',
  CANCELLED_BY_HR = 'CANCELLED_BY_HR',
  COMPLETED = 'COMPLETED',
}

// Collection: transferrequests
{
  _id: ObjectId,
  requestNumber: { type: String, required: true, unique: true },
  employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  jobPostingId: { type: Schema.Types.ObjectId, ref: 'JobPosting', required: true },

  // Origin & Target Snapshots (Supports both Cross-Department and Same-Department transfers)
  fromDepartmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  fromJobTitle: { type: String, required: true },
  currentManagerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  toDepartmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  toJobTitle: { type: String, required: true },
  receivingManagerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },

  requestedEffectiveDate: { type: Date, required: true },
  effectiveDate: { type: Date, required: true },
  coverNote: { type: String, required: true, maxlength: 2000 },

  status: { type: String, enum: Object.values(TransferStatus), default: TransferStatus.PENDING_CURRENT_MANAGER_APPROVAL },
  stageAssignedAt: { type: Date, default: Date.now }, // Tracks Current Manager SLA

  // Stage 1: Current Manager Decision
  currentManagerDecision: {
    status: { type: String, enum: ['APPROVED', 'REJECTED'] },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
    rejectionReason: String,
  },

  // Stage 2: Receiving Manager Evaluation & Deferral Hold
  receivingEvaluation: {
    techSkills: { type: Number, min: 1, max: 5 },
    problemSolving: { type: Number, min: 1, max: 5 },
    learningAgility: { type: Number, min: 1, max: 5 },
    collaboration: { type: Number, min: 1, max: 5 },
    averageScore: { type: Number, min: 1, max: 5 }, // System-calculated mean of 4 criteria
    overallRating: { type: Number, min: 1, max: 5 }, // Separate rating entered by Receiving Manager
    strengths: String,
    skillGaps: String,
    handoverRisk: String,
    generalComments: String, // Visible to all authorized transfer stakeholders
    recommendation: {
      type: String,
      enum: ['STRONG_APPROVE', 'APPROVE_WITH_PLAN', 'DEFER', 'DO_NOT_RECOMMEND'],
    },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    evaluatedAt: Date,
  },
  deferralHold: {
    holdStartedAt: Date,
    holdUntil: Date,
    liftedEarlyBy: { type: Schema.Types.ObjectId, ref: 'User' },
    liftedEarlyAt: Date,
  },

  // Stage 3: HR Final Decision
  hrDecision: {
    status: { type: String, enum: ['APPROVED', 'REJECTED'] },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
    rejectionReason: String,
    tenureDaysAtApproval: Number,
  },

  // Terminal Exit / Withdrawal / Cancellation Metadata
  coolingOffStartsAt: { type: Date, default: null }, // Set on Rejection, Withdrawal, or CANCELLED_BY_HR
  terminationReason: { type: String, default: null },

  // Post-Completion Manual Profile Cutover
  profileUpdated: { type: Boolean, default: false },
  profileUpdatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  profileUpdatedAt: { type: Date, default: null },

  // Workflow Transition & Approval Audit History (Viewable/Deletable by Admin ONLY)
  auditTrail: [{
    previousStatus: String,
    newStatus: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    reason: String,
    timestamp: { type: Date, default: Date.now }
  }],

  createdAt: Date,
  updatedAt: Date
}
// Partial Unique Index on { employeeId: 1 } for all non-terminal statuses

// Collection: stakeholdertasks
{
  _id: ObjectId,
  transferRequestId: { type: Schema.Types.ObjectId, ref: 'TransferRequest', required: true },
  departmentType: { type: String, enum: ['Payroll', 'IT', 'Facilities'], required: true },
  status: { type: String, enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'], default: 'PENDING' },
  assignedAt: { type: Date, default: Date.now },
  dueDate: { type: Date, required: true }, // Defaults to assignedAt + config.taskOverdueDays; overridable by HR/Admin
  completedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  completedAt: { type: Date, default: null },
  notes: { type: String, default: '' }
}
```

---

## 6. System Architecture & REST API Design

### 6.1 Full-Stack Next.js 14 Architecture & Session Security
* **Single Next.js 14 Application:** Frontend React 18 Server/Client Components (Tailwind CSS) and Backend REST API Route Handlers (`/src/app/api/v1/...`) deployed together manually across environments.
* **Authentication & Immediate Session Invalidation:**
  * Application-managed email/password authentication enforcing a strict password policy: **minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character**.
  * Failed logins increment `failedLoginAttempts`; reaching `config.maxFailedLoginAttempts` temporarily locks the account until `lockoutUntil`.
  * JWT Access Token (`15m`) + `HttpOnly`/`Secure`/`SameSite=Strict` Refresh Token (`7d`) both embed `tokenVersion`. Whenever an Admin/HR deactivates a user or changes their role/permissions, `user.tokenVersion` is incremented in MongoDB, immediately invalidating all active sessions on the very next API request.
* **Effective-Date Blocking Evaluator:** Evaluated both via a lightweight server-side check on transfer/task reads and updates: if `status === 'IN_PROGRESS_STAKEHOLDER_TASKS'` and $\text{Today}_{\text{UTC}} \ge \text{effectiveDate}$, the transfer transitions to `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION` and rejects task completion attempts until HR calls `PATCH /api/v1/transfers/:id/revise-effective-date`.

### 6.2 Core REST API Endpoints

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| **Auth** | | | |
| `POST` | `/api/v1/auth/login` | Public | Email/password login with lockout tracking; issues JWT + refresh cookie. |
| `POST` | `/api/v1/auth/refresh` | Public (Cookie) | Validates `tokenVersion` and rotates access/refresh tokens. |
| `POST` | `/api/v1/auth/change-password` | Authenticated | Enforces password complexity; clears `mustChangePassword` flag. |
| **Admin, Users & Org** | | | |
| `GET / PATCH` | `/api/v1/config` | `Admin`, `HR` (PATCH) | Update policies (`taskOverdueDays`, lockout, retention, `hrCanManagePostings` restricted to `Admin`). |
| `GET / POST` | `/api/v1/users` | `Admin`, `HR` | List or create users (enforces single role & manager/department rules). |
| `PATCH` | `/api/v1/users/:id` | `Admin`, `HR` | Update profile/status; deactivating an Employee auto-cancels active transfers and increments `tokenVersion`. |
| `POST` | `/api/v1/org/reassign` | `Admin`, `HR` | Reassign employees or active transfers when a Manager or Department is deactivated. |
| `GET / POST / PATCH` | `/api/v1/departments` | `Admin`, `HR` | Manage departments (`1 Manager : 1 Department`). |
| **Job Postings** | | | |
| `GET` | `/api/v1/postings` | Authenticated | List postings (`Employee` sees `ACTIVE`; `Admin`/`HR` see all). |
| `POST` | `/api/v1/postings` | `Admin`, `HR` (if permitted) | Create internal job posting. |
| `PATCH` | `/api/v1/postings/:id` | `Admin`, `HR` (if permitted) | Edit posting (blocked with `409` if `hasApplications === true`) or close posting (`status: CLOSED`). |
| **Transfer Journey** | | | |
| `GET` | `/api/v1/transfers/eligibility` | `Employee` | Validate active journey, 90-day tenure from `roleStartDate`, and 5-day cooling-off period. |
| `GET / POST` | `/api/v1/transfers` | Authenticated / `Employee` | Filter transfers using the 11 filter parameters; submit new single-session application. |
| `PATCH` | `/api/v1/transfers/:id` | `Employee` (Owner) | Edit `requestedEffectiveDate` & `coverNote` while `PENDING_CURRENT_MANAGER_APPROVAL`. |
| `POST` | `/api/v1/transfers/:id/withdraw` | `Employee` (Owner) | Withdraw prior to HR approval with mandatory reason (`WITHDRAWN_BY_EMPLOYEE` + 5d cooling-off). |
| `POST` | `/api/v1/transfers/:id/current-manager-decision` | `Manager` (Current) | Approve (`PENDING_RECEIVING_MANAGER_EVALUATION`) or Reject (`REJECTED_BY_CURRENT_MANAGER`). |
| `POST` | `/api/v1/transfers/:id/receiving-evaluation` | `Manager` (Receiving) | Submit 4-criteria scores, average, overall rating, `generalComments`, and recommendation (`APPROVE*`, `DEFER`, `DO_NOT_RECOMMEND`). |
| `POST` | `/api/v1/transfers/:id/lift-deferral` | `Manager` (Receiving) | Manually lift `ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER` early to re-evaluate. |
| `POST` | `/api/v1/transfers/:id/hr-decision` | `HR` | Validate tenure, adjust `effectiveDate` ($\ge$ today), Approve (`IN_PROGRESS_STAKEHOLDER_TASKS` + spawn 3 tasks) or Reject (`REJECTED_BY_HR`). |
| `POST` | `/api/v1/transfers/:id/cancel` | `HR`, `Admin` | Post-approval cancellation (`CANCELLED_BY_HR`) with mandatory reason; cancels open tasks + 5d cooling-off. |
| `PATCH` | `/api/v1/transfers/:id/revise-effective-date` | `HR` | Unblock `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION` by setting a future `effectiveDate`. |
| `POST` | `/api/v1/transfers/:id/sync-profile` | `HR` | Enabled only when `COMPLETED` and $\text{Today}_{\text{UTC}} \ge \text{effectiveDate}$; updates `User` record. |
| **Tasks, Analytics & Audit** | | | |
| `GET` | `/api/v1/tasks` | `Payroll`, `IT`, `Facilities`, `HR`, `Admin` | Shared department task queues with `Pending`, `In Progress`, `Completed`, `Overdue`, `Blocked`, `Cancelled` statuses. |
| `PATCH` | `/api/v1/tasks/:id` | `Payroll`, `IT`, `Facilities`, `HR`, `Admin` | Operational roles mark `IN_PROGRESS` or permanently `COMPLETED` (unless transfer is `BLOCKED` or `CANCELLED`); HR/Admin can override `dueDate`. |
| `GET` | `/api/v1/analytics` | `Admin` **ONLY** | Organizational transfer analytics (`403 Forbidden` for HR). |
| `GET / DELETE` | `/api/v1/audit-logs` | `Admin` **ONLY** | View, delete, or run manual retention purge on workflow/decision audit logs (`403 Forbidden` for HR). |

---

## 7. Edge Cases, Security & Testing Checklist

### 7.1 Concurrency & Edge-Case Mitigations
1. **Concurrent Approvals / Rejections (First-Action-Wins):**
   * *Mitigation:* Every state transition uses optimistic concurrency / atomic conditional updates (`findOneAndUpdate({ _id, status: expectedCurrentStatus }, ...)`). If two users act at nearly the same millisecond, the first succeeds and the second receives `409 Conflict` along with the latest transfer status.
2. **Same-Department Transfer Dual-Approval:**
   * *Mitigation:* When `fromDepartmentId === toDepartmentId`, `currentManagerId` and `receivingManagerId` reference the same `Manager`. The state machine still enforces two distinct sequential transitions (`PENDING_CURRENT_MANAGER_APPROVAL` $\rightarrow$ `PENDING_RECEIVING_MANAGER_EVALUATION` $\rightarrow$ `PENDING_HR_FINAL_APPROVAL`) so both handover impact and technical evaluation are explicitly recorded.
3. **Effective-Date Arrival While Tasks Are Pending:**
   * *Mitigation:* A central `resolveEffectiveDateLock(transfer)` guard runs on read/write operations. Once $\text{Today}_{\text{UTC}} \ge \text{transfer.effectiveDate}$ while status is `IN_PROGRESS_STAKEHOLDER_TASKS`, the status transitions to `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION` and task completion endpoints return `423 Locked` until HR sets a new future `effectiveDate`.
4. **Simultaneous Completion of the 3rd Stakeholder Task:**
   * *Mitigation:* Atomic update on `StakeholderTask` followed by `countDocuments({ transferRequestId, status: { $ne: 'COMPLETED' } }) === 0` and conditional `findOneAndUpdate({ _id, status: 'IN_PROGRESS_STAKEHOLDER_TASKS' }, { status: 'COMPLETED' })` ensures `COMPLETED` is recorded exactly once.
5. **Employee Deactivation Mid-Journey:**
   * *Mitigation:* Deactivating an employee in `PATCH /api/v1/users/:id` triggers a transactional cascade that sets any active `TransferRequest` to `CANCELLED_DUE_TO_EMPLOYEE_INACTIVE`, marks open `StakeholderTask` records `CANCELLED`, and increments `tokenVersion`.

### 7.2 Security & Testing Checklist ($\ge 80\%$ Coverage)
* [ ] **Password & Lockout Enforcement:** Verify passwords require $\ge 8$ chars, upper, lower, digit, and special char; verify temporary lockout after `maxFailedLoginAttempts` and immediate JWT invalidation when `tokenVersion` increments.
* [ ] **Strict Admin vs. HR Isolation:** Integration tests confirming `HR` receives `403 Forbidden` on `/api/v1/analytics`, `/api/v1/audit-logs` (`GET`/`DELETE`), `taskOverdueDays`, and job posting mutations when `hrCanManagePostings === false`.
* [ ] **State Machine & Cooling-Off Tests:** Verify 5-day cooling-off triggers on all 5 exit paths (`REJECTED_BY_CURRENT_MANAGER`, `REJECTED_BY_RECEIVING_MANAGER`, `REJECTED_BY_HR`, `WITHDRAWN_BY_EMPLOYEE`, and `CANCELLED_BY_HR`).
* [ ] **Deferral & Blocking Tests:** Verify `ON_HOLD_DEFERRED_BY_RECEIVING_MANAGER` auto-reopens after `deferralHoldDays` and via manual early lift; verify `BLOCKED_PENDING_EFFECTIVE_DATE_REVISION` locks task completion until HR updates `effectiveDate`.
* [ ] **Permanent Task Completion & HR Profile Cutover:** Verify completed tasks cannot be reopened, and `"Update User Profile"` remains disabled until `COMPLETED` + $\text{Today}_{\text{UTC}} \ge \text{effectiveDate}$.