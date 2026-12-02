# Change Request: Bring `constitution.md` in Line with ADR-0001–0003 and the v1.1 Amendments

## Status
**Implemented** — approved by Test Reviewer, 2026-12-02, and applied to `constitution.md` word for word the same day, with a dated amendment note above the file's footer.

*History: drafted as Proposed 2026-12-02; `constitution.md` was left unedited until approval, per its footer and `sdd-methodology.md` #8.*

## Origin
Found on 2026-12-02 during a project-wide check for blocked or stale items, after both ADR-0002 and ADR-0003 were Accepted and all 12 v1.1 plans were reviewed.

## Problem
- **Two lines are wrong:**
  - line 16 says the authentication mechanism "is not yet decided anywhere", but ADR-0001 decided it;
  - line 15 says "all six roles", leaving out Admin, which every spec and the permission matrix treat as a seventh role.
- **Three lines are behind decisions that are now in force:**
  - the replica-set requirement from ADR-0003;
  - job postings as a database-backed entity (BRD-009);
  - the new kinds of state-changing action (evaluation, Sync, cancellation, handover, deactivate/reactivate).

  Every v1.1 plan already follows these. The constitution just doesn't say them.

Plans are checked against this file line by line. While it's out of date, a reviewer could reasonably flag a correct plan as violating it, for example a plan relying on JWT when line 16 says the mechanism is undecided.

## Proposed Changes

### Change 1 — Testing Discipline, line 7 (list of state-changing operations)
**Current:** "Test-first is mandatory for every API endpoint and every state-changing operation — this includes every workflow transition (submit, approve, reject, withdraw, parallel-task completion, final mapping) and every User/Department/Role CRUD operation. No exception for "simple" endpoints (sdd-methodology.md #5.3)."

**Proposed:** "Test-first is mandatory for every API endpoint and every state-changing operation — this includes every workflow transition (apply, approve, reject, Receiving Manager evaluation/deferral/hold lift, withdraw, parallel-task completion, final step, profile Sync, cancellation on deactivation, Manager handover), every User/Department/Job Role/job-posting create, edit, deactivate and reactivate operation, and every operation that writes more than one collection in a transaction. No exception for "simple" endpoints (sdd-methodology.md #5.3)."

**Why:** the v1.1 specs add these operations, and replace delete with deactivate/reactivate. The list is illustrative, but it should not read as complete while it misses most of them.

### Change 2 — Security Posture, line 14 (data never logged)
**Current:** "No employee personal or organizational data (name, department, role, or the salary/compensation/tax fields Payroll updates per BRD-001) may appear in application logs at any log level — only structured audit entries governed by BRD-006's audit trail requirement."

**Proposed:** "No employee personal or organizational data (name, email, phone, employee code, department, role, the salary/compensation/tax fields Payroll updates per BRD-001, or Receiving Manager scorecard content per BRD-010) may appear in application logs at any log level — only structured audit entries governed by BRD-006's audit trail requirement, which themselves never contain scorecard ratings or text."

**Why:** BRD-003's amendment adds email, phone and employee code to profiles, and BRD-010 adds assessment content. The v1.1 specs already forbid logging them (and `transfer-audit-trail.AC11` keeps scorecards out of audit entries). The constitution should say so.

### Change 3 — Security Posture, line 15 (number of roles)
**Current:** "Role-based authorization is enforced server-side, at the API layer, for all six roles (Employee, HR, Manager, Payroll, IT, Facilities) per BRD-007. Client-side role gating (hiding a button) is never a substitute for a server-side check."

**Proposed:** "Role-based authorization is enforced server-side, at the API layer, for all seven roles (Admin, HR, Employee, Manager, Payroll, IT, Facilities) per BRD-007 and BRD-003, and every authenticated request is refused once its user is inactive or their role has changed (ADR-0002). Client-side role gating (hiding a button) is never a substitute for a server-side check."

**Why:** Admin has always been a role in the specs and the permission matrix (`rbac-api-security.AC9`). ADR-0002 (Accepted) adds the per-request check.

### Change 4 — Security Posture, line 16 (authentication mechanism)
**Current:** "No external identity or system integration in this phase (no LDAP/SSO, no HRMS/Payroll system integration) — per the BRD-001/BRD-007 assumption carried from SOW §9. The specific internal authentication mechanism is not yet decided anywhere (BRD-007 open item) and must not be invented at plan stage without being raised as a Gate 1 question first."

**Proposed:** "No external identity or system integration in this phase (no LDAP/SSO, no HRMS/Payroll system integration) — per the BRD-001/BRD-007 assumption carried from SOW §9. The internal authentication mechanism is JWT bearer tokens, issued at email-and-password login (ADR-0001; BRD-007 amendment 2026-12-02), with the user's current status and role checked on every authenticated request (ADR-0002). Changing the mechanism requires a new ADR."

**Why:** ADR-0001 settled the mechanism at the spec stage of `rbac-api-security`, and BRD-007's open item is now marked resolved. The current text tells plan reviewers the opposite.

### Change 5 — Security Posture, line 17 (MongoDB deployment and transactions)
**Current:** "MongoDB is the sole approved datastore (`int-standards.nextjs.md` #1). No new datastore without an ADR."

**Proposed:** "MongoDB is the sole approved datastore (`int-standards.nextjs.md` #1). No new datastore without an ADR. MongoDB must run as a replica set (a single node is acceptable) in every environment, including the test harness, because operations that write more than one collection must do so atomically through the shared transaction helper (ADR-0003)."

**Why:** ADR-0003 (Accepted) makes this a deployment requirement for every environment. It belongs with the datastore rule so hosting decisions and plan reviews see it.

### Change 6 — Architectural Constraints, line 26 (database entities vs. constants)
**Current:** "Departments and Roles are database-backed CRUD entities (BRD-004); all other static reference values are codebase-defined constants, …"

**Proposed:** "Departments, Job Roles and job postings are database-backed entities (BRD-004, BRD-009), deactivated rather than deleted; all other static reference values (for example location setup, office locations, transfer statuses, rule values such as tenure and cooling-off days, and the organisation time zone) are codebase-defined constants, …" *(the rest of the sentence unchanged)*

**Why:** job postings are a new database entity, and BRD-005's amendment lists the new constants. Naming both keeps the distinction this rule protects clear for the new data. "Roles" becomes "Job Roles" to avoid confusion with the access-control roles in line 15, the same distinction `org-structure-management` already makes.

### Not changed
- **Coverage floor** (line 10): still not set.
- **Non-Functional Baselines** (lines 32–33): still no numbers, and audit retention stays indefinite.
- **Versioning Rules:** unchanged.
- **The amendment footer:** unchanged.

## Affected Artefacts
- **`constitution.md`:** lines 7, 14, 15, 16, 17 and 26. Applied only after approval, with an amendment note dated on the day of approval.
- **No spec or plan needs to change.** Every v1.1 plan's Constitution Check already follows the proposed wording, because it already cites ADR-0001–0003 and the v1.1 specs. This change aligns the constitution with them.

## Related
- ADR-0001, ADR-0002, ADR-0003.
- Change request `user-profile-department-alignment`.
- BRD-003, BRD-005, BRD-007, BRD-009 and BRD-010 amendments.
