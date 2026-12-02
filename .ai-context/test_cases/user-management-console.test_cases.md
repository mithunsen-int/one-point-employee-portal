# Test Cases: User Management Console

## Derived From
.ai-context/specs/user-management-console.spec.md

## QA-Expanded Test Cases

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| user-management-console.QT01 | AC1 | Admin registers an Employee with `dateOfJoining` set to today | 201; record created |
| user-management-console.QT02 | AC1 | Admin registers an Employee with `dateOfJoining` set to a future date | Open QA Question — see below |
| user-management-console.QT03 | AC2 | Manager, Payroll, IT, and Facilities each independently attempt to register a new Employee | 403 Forbidden, for every role tested (full sweep beyond the spec's single Manager example) |
| user-management-console.QT04 | AC3 | Admin registers each of HR, Manager, Payroll, IT, Facilities individually | 201 for all five |
| user-management-console.QT05 | AC4 | Employee, Manager, Payroll, IT, and Facilities each independently attempt to register a new Manager user | 403 Forbidden, for every role tested |
| user-management-console.QT06 | AC4 | HR attempts to register a new Manager, Payroll, IT, or Facilities user | Open QA Question — see below (this is the pre-existing BRD-003 open item, now in test form) |
| user-management-console.QT07 | AC5 | Registration submitted with a `username` differing only in case from an existing user (e.g. `Admin` vs `admin`) | Open QA Question — see below |
| user-management-console.QT08 | AC6 | Registration missing `dateOfJoining` only | 400, `fields: ["dateOfJoining"]` |
| user-management-console.QT09 | AC6 | Registration for `role: "Employee"` missing `managerId` | 400, `fields: ["managerId"]` |
| user-management-console.QT10 | AC6 | Registration with `role` set to a value outside the six defined ones | 400, `fields: ["role"]` |
| user-management-console.QT11 | AC7 | Admin edits a user's `username` | 200; record updated (per API02's payload allowing username/role edits) |
| user-management-console.QT12 | AC7 | Admin edits a user's `role` from Employee to Manager | Open QA Question — see below |
| user-management-console.QT13 | AC8 | Admin deletes a user, then attempts to delete the same (now-deleted) user again | 404 — the record no longer matches "an existing, non-deleted user" per API03 |
| user-management-console.QT14 | AC9 | Admin requests the list view | Response includes the Admin account itself alongside the six other roles — no stated exclusion for this endpoint, unlike `transfer-admin-oversight`'s dashboard count which explicitly excludes Admin |
| user-management-console.QT15 | AC9 | Admin requests the list view after one user has been soft-deleted | Deleted user is absent from the results |
| user-management-console.QT16 | AC10 | Admin requests the detail view for a soft-deleted user's `id` | 404 |
| user-management-console.QT17 | AC11 | Registration `managerId` references an existing user whose role is Employee, not Manager | 404, `{ "error": "manager_not_found" }` |
| user-management-console.QT18 | AC11 | Registration `managerId` references a Manager who has since been soft-deleted | Open QA Question — see below |
| user-management-console.QT19 | AC12 | HR edits an Employee's `role` to Manager | Open QA Question — see below (same ambiguity as QT12, from HR's more restricted vantage point) |
| user-management-console.QT20 | AC13 | HR attempts to view, edit, and delete each of HR, Manager, Payroll, IT, Facilities, and Admin records individually | 403 Forbidden, for every role tested (full sweep beyond the spec's single Manager-view example) |
| user-management-console.QT21 | AC14 | Two simultaneous `POST /admin/self-register` calls when no Admin exists yet | Exactly one succeeds (201); the other fails — the database-level partial unique index (not just an application check-then-insert) is what must guarantee this under concurrency |
| user-management-console.QT22 | AC14 | The sole Admin account is soft-deleted, then `POST /admin/self-register` is called again | 201 — the partial unique index is scoped to `deletedAt: null`, so a soft-deleted Admin does not block a new self-registration |
| user-management-console.QT23 | AC15 | Exactly 5 self-registration requests from one IP within an hour, all after an Admin already exists | All 5 receive 409 (`admin_already_exists`) — none are rate-limited yet at exactly 5 |
| user-management-console.QT24 | AC15 | 6th self-registration request from the same IP within the same hour | 429 (rate-limited), distinct from the 409 an Admin-exists rejection would give |

### Added 2026-12-03 — spec v1.1 (change request `user-profile-department-alignment`): amended `AC1`–`AC3`, `AC5`–`AC10`, `AC14`, `AC15`; new `AC16`–`AC32`

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| user-management-console.QT25 | AC1 | Admin registers an Employee with `hireDate` and `roleStartDate` set to today, into an active department that has a Manager | 201; `managerId` equals that department's Manager; `active` true *(replaces QT01)* |
| user-management-console.QT26 | AC1 | Admin registers an Employee with a future `hireDate` or `roleStartDate` | Open QA Question — see question 1 *(replaces QT02)* |
| user-management-console.QT27 | AC1 | HR registers an Employee whose `roleStartDate` is earlier than their `hireDate` | Open QA Question — see question 6 |
| user-management-console.QT28 | AC2 | Employee, Manager, Payroll, IT and Facilities each attempt to register an HR, a Payroll and an Employee user | 403 for every role and target tested; nothing created |
| user-management-console.QT29 | AC3 | HR registers a Manager (into an active Manager-less department), a Payroll, an IT and a Facilities user | 201 for all four; the department now has that Manager |
| user-management-console.QT30 | AC3 | Admin registers an HR user | 201 |
| user-management-console.QT31 | AC5 | Registration with an `email` differing only in letter case from an existing user's (e.g. `A@X.com` vs `a@x.com`) | 409 `email_exists`; no duplicate; emails are stored lowercase |
| user-management-console.QT32 | AC5 | Registration with an `employeeCode` differing only in letter case from an existing one (e.g. `emp-01` vs `EMP-01`) | 409 `employee_code_exists` |
| user-management-console.QT33 | AC5 | Registration reusing the `username`, `email` or `employeeCode` of an **inactive** user | 409 for each — uniqueness covers inactive users too |
| user-management-console.QT34 | AC5 | Edit setting a user's `email` to another user's email in different letter case | 409 `email_exists`; no change |
| user-management-console.QT35 | AC6 | `phone` boundaries: 7 digits, 15 digits, `+` plus 15 digits (accepted); 6 digits, 16 digits, `++123…`, letters (rejected) | 201 for the accepted values; 400 `fields: ["phone"]` for each rejected one |
| user-management-console.QT36 | AC6 | `employeeCode` boundaries: 20 characters (accepted); 21 characters, an underscore, empty (rejected) | 201; 400 `fields: ["employeeCode"]` for each rejected one |
| user-management-console.QT37 | AC6 | `name` boundaries: 100 characters (accepted); 101 characters, empty (rejected) | 201; 400 `fields: ["name"]` |
| user-management-console.QT38 | AC6 | `roleOverview` of 2,000 characters (accepted) and 2,001 characters (rejected) | 201; 400 `fields: ["roleOverview"]` |
| user-management-console.QT39 | AC6 | `keyResponsibilities`: 20 items and an item of 500 characters (accepted); 21 items, an item of 501 characters, an empty item (rejected) | 201; 400 `fields: ["keyResponsibilities"]` for each rejected case |
| user-management-console.QT40 | AC6 | `locationSetup` of `Office`; `officeLocation` not on the office-location list | 400 naming `locationSetup`; 400 naming `officeLocation` |
| user-management-console.QT41 | AC6 | Malformed `email` (`a@`, `a.b`); and a request with three invalid fields at once | 400 naming `email`; 400 naming all three fields in one response |
| user-management-console.QT42 | AC6 | Create request with `role: "Admin"` | 400 `fields: ["role"]` — no endpoint but API06 creates an Admin |
| user-management-console.QT43 | AC6 | Employee registration that supplies `managerId` | 400 `fields: ["managerId"]` — `managerId` is never accepted *(replaces QT09)* |
| user-management-console.QT44 | AC6 | Employee registration missing `hireDate` | 400 `fields: ["hireDate"]` *(replaces QT08)* |
| user-management-console.QT45 | AC7 | Admin edits their own `phone` and `officeLocation`; then attempts to edit their own `role` | 200 for the profile fields; 409 `admin_protected` for the role |
| user-management-console.QT46 | AC8 | Admin deactivates a user, then deactivates the same user again | First: 200, `active` false. Second: 409 `already_inactive` *(replaces QT13)* |
| user-management-console.QT47 | AC8 | A deactivated user's record is read back | Record still exists with `active` false; nothing removed |
| user-management-console.QT48 | AC9 | Admin requests the list after deactivating one user | The deactivated user is **included**, with `active` false *(replaces QT15)* |
| user-management-console.QT49 | AC9 | Admin requests the list with `role` set to each of the seven role values in turn, then to `Manager-ish` | Only users of that role each time; `Manager-ish` gives 400 `fields: ["role"]` |
| user-management-console.QT50 | AC10 | Admin requests the detail of an inactive user | 200; full user object with `active` false *(replaces QT16)* |
| user-management-console.QT51 | AC14 | Self-registration missing `employeeCode`, `phone` and `officeLocation`; and one supplying `jobRoleId`, `departmentId` or `hireDate` | 400 naming the three missing fields; 400 naming each supplied field that isn't accepted |
| user-management-console.QT52 | AC14 | Successful first self-registration | 201; `role` Admin, `jobRoleId` null, `active` true |
| user-management-console.QT53 | AC15 | An Admin record exists but is inactive (e.g. set directly in the database), then self-registration is called | 409 `admin_already_exists` — an Admin that has ever existed blocks setup *(replaces QT22)* |
| user-management-console.QT54 | AC16 | A department's Manager is replaced; that department has three active Employees | All three Employees' `managerId` now equal the new Manager |
| user-management-console.QT55 | AC16 | `managerId` is read for an HR, Payroll, IT, Facilities and Manager user, and for an Employee re-roled to Payroll | Null in every case |
| user-management-console.QT56 | AC17 | HR creates, views, edits, deactivates and reactivates each of an Employee, Manager, Payroll, IT and Facilities user; then attempts each action on an HR and an Admin user | Permitted for the first five roles; 403 for every action on HR and Admin *(replaces QT20)* |
| user-management-console.QT57 | AC17 | HR edits their own record; HR changes a Payroll user's role to HR; HR changes it to Admin | 403; 403; 400 `fields: ["role"]` |
| user-management-console.QT58 | AC17 | HR requests the list with `role=HR` and with `role=Admin` | 400 `fields: ["role"]` for both |
| user-management-console.QT59 | AC18 | HR, Payroll, IT or Facilities registration that supplies `roleStartDate` or `departmentId` | 400 naming the supplied field |
| user-management-console.QT60 | AC18 | Manager registration without `hireDate`; without `departmentId` | 400 naming the missing field |
| user-management-console.QT61 | AC18 | Employee registration without `roleStartDate`; without `departmentId` | 400 naming the missing field |
| user-management-console.QT62 | AC18 | Registration omitting both optional fields (`roleOverview`, `keyResponsibilities`) | 201; `roleOverview` null, `keyResponsibilities` empty |
| user-management-console.QT63 | AC19 | Employee registration into an inactive department; into an active department with no Manager | 409 `department_inactive`; 409 `department_has_no_manager` |
| user-management-console.QT64 | AC19 | Manager registration into a department that already has a Manager; into an inactive department | 409 `department_already_has_manager`; 409 `department_inactive` |
| user-management-console.QT65 | AC19 | Two simultaneous Manager registrations into the same Manager-less department | Exactly one succeeds; the other gets 409 — guaranteed by the database index, not a check-then-write |
| user-management-console.QT66 | AC20 | Admin attempts to deactivate themselves; anyone attempts to change the Admin's role through API02 | 409 `admin_protected` for both |
| user-management-console.QT67 | AC21 | Employee with a request in each active status in turn (`Pending: Manager`, `Pending: Receiving Manager`, On Hold including an expired hold, `Pending: HR`, `Pending: Payroll, IT, Facilities`, `Pending: Transfer`) has their role or department changed | 409 `active_transfer_request` for every status |
| user-management-console.QT68 | AC21 | Employee whose only requests are `Rejected`, `Withdrawn` and `Completed` has their department changed | 200 — terminal requests don't block |
| user-management-console.QT69 | AC21 | Employee with an active request has their `phone` edited | 200 — only role and department are guarded |
| user-management-console.QT70 | AC22 | Manager whose department has no Employees but one ACTIVE posting; one with only a request waiting on them as hiring manager — each has their role changed | 409 `manager_department_not_empty` for both |
| user-management-console.QT71 | AC22 | Manager whose department is fully empty has their role changed; another moves into a different Manager-less department | 200 for both; the original department is left without a Manager |
| user-management-console.QT72 | AC22 | Manager with an empty department moves into a department that already has a Manager | 409 `department_already_has_manager` |
| user-management-console.QT73 | AC23 | An Employee is re-roled to Payroll | 200; `departmentId` and `managerId` become null; `roleStartDate` kept |
| user-management-console.QT74 | AC23 | A Payroll user is re-roled to Employee without `departmentId`/`roleStartDate`; then with them | 400 naming the missing fields; then 200 with `managerId` derived |
| user-management-console.QT75 | AC23 | A Payroll user is re-roled to Manager with a Manager-less department and `hireDate` | 200; that department now has this Manager |
| user-management-console.QT76 | AC24 | An Employee is moved into a department with no Manager; into an inactive department | 409 `department_has_no_manager`; 409 `department_inactive` |
| user-management-console.QT77 | AC25 | An Employee with no requests is deactivated; another with only a synced `Completed` request is deactivated | 200 for both; no request changes in either case |
| user-management-console.QT78 | AC25 | An Employee is deactivated while holding a valid token, then makes a request with it | The request is refused with 401 (`rbac-api-security.AC14`) |
| user-management-console.QT79 | AC26 | Reactivating an Employee whose department is still active with a Manager, without `departmentId`; a Manager without `departmentId`; a Payroll user with `departmentId` | 200; 400 `fields: ["departmentId"]`; 400 `fields: ["departmentId"]` |
| user-management-console.QT80 | AC26 | Reactivating an already active user; reactivating an Employee whose request was cancelled on deactivation | 409 `already_active`; 200 with the request still `Cancelled – Employee Inactive` |
| user-management-console.QT81 | AC27 | Replacement for a department with no Employees and no postings | 200; the department has the new Manager; nothing else changes |
| user-management-console.QT82 | AC27 | Replacement for a department with a CLOSED posting; another department has a `Pending: Manager` request | The CLOSED posting gets the new hiring manager; the other department's request is unchanged |
| user-management-console.QT83 | AC28 | `promote` an inactive user; the Admin; an existing Manager; an Employee with an active request; a Payroll user with no requests | 409 `user_inactive`; 409 `invalid_incoming_user`; 409 `invalid_incoming_user`; 409 `active_transfer_request`; 200 with the Payroll user now Manager of this department |
| user-management-console.QT84 | AC28 | `promote` a user with no `hireDate` on record, without supplying one | 400 `fields: ["incoming.hireDate"]` (or equivalent naming) |
| user-management-console.QT85 | AC28 | `new` incoming account with an email already in use; with no `jobRoleId` | 409 `email_exists`; 400 naming `jobRoleId` |
| user-management-console.QT86 | AC28 | `transfer` of another department's Manager whose department is empty | 200; that department is left without a Manager |
| user-management-console.QT87 | AC29 | Outgoing `move` to the same department; to an inactive department | 409 `invalid_outgoing_department`; 409 `department_inactive` |
| user-management-console.QT88 | AC29 | Outgoing `change_role` to Employee into this same department | 200; the outgoing user's `managerId` is the incoming Manager |
| user-management-console.QT89 | AC29 | Outgoing `change_role` to HR requested by HR; the same requested by Admin | 403; 200 |
| user-management-console.QT90 | AC29 | Outgoing `deactivate` | 200; the outgoing user is inactive and their token is refused on the next request |
| user-management-console.QT91 | AC30 | A replacement in which the last write fails (e.g. the audit append is made to fail) | Nothing changed anywhere: users, department, postings, requests and audit entries are all as before |
| user-management-console.QT92 | AC30 | Replacement for a department with no Manager; for an inactive department | 409 `department_has_no_manager`; 409 `department_inactive` |
| user-management-console.QT93 | AC31 | Every endpoint's responses inspected, including error responses (API01–API08) | No `password` or `passwordHash` field anywhere |
| user-management-console.QT94 | AC32 | An inactive user's role or department is edited | 409 `user_inactive` — not a guard error such as `active_transfer_request` |

**Role-matrix sweep:** covered for v1.1 by `QT28` (who may register anyone), `QT56`–`QT58` (HR against all seven roles) and `QT89` (HR vs Admin on a replacement). Admin's full authority is exercised throughout.

### Row status — 2026-12-03
- **Replaced by a new row:** `user-management-console.QT01` → `QT25`; `QT02` → `QT26`; `QT08` → `QT44`; `QT09` → `QT43`; `QT13` → `QT46`; `QT15` → `QT48`; `QT16` → `QT50`; `QT22` → `QT53` (v1.1: an Admin that has ever existed blocks setup).
- **Superseded with their AC, no longer apply:** `QT05`, `QT06` (`AC4`); `QT17`, `QT18` (`AC11`); `QT19` (`AC12`); `QT20` (`AC13`, replaced in substance by `QT56`); `QT12` (its role-change question is answered by `AC23`, now tested by `QT73`–`QT75`).
- **Still current:** `QT03`, `QT04`, `QT07`, `QT10`, `QT11`, `QT14`, `QT21`, `QT23`, `QT24`. `QT04`'s registrations now use v1.1 payloads.

Merged tests that cite a replaced or superseded row are rewritten by this spec's own v1.1 tasks (`T08`, `T10`–`T16`), not by this file.

## Open QA Questions

1. **QT02 — is a future `dateOfJoining` valid at registration time?** Not stated in `user-management-console.spec.md` or `internal-transfer-workflow.spec.md` (whose ≥90-day eligibility check consumes this field). Routes back to a spec amendment.
2. **QT06 — is HR authorized to register Manager, Payroll, IT, or Facilities users?** This is the pre-existing BRD-003 open item (`discovery-analysis.md`), not newly discovered here — surfaced in test form for QA traceability. Routes back to the same spec amendment already tracked.
3. **QT07 — is `username` uniqueness/lookup case-sensitive, and is whitespace trimmed?** Same open question as `rbac-api-security.test_cases.md`'s QT19/QT20 — cross-referenced, not duplicated as a separate decision.
4. **QT12/QT19 — what happens when a user's `role` is edited away from (or into) `"Employee"`?** Specifically: does `managerId` become irrelevant/get cleared when a role changes away from Employee, and does HR's Employee-scoped edit authority (`AC12`) still apply to an edit that changes the role field itself? Not stated anywhere. Routes back to a spec amendment.
5. **QT18 — does `managerId` validation (`AC11`) require the referenced Manager to be non-deleted, or does a soft-deleted Manager still count as "existing"?** Not stated. Routes back to a spec amendment.

### Resolved 2026-12-03
- **Question 2 (QT06) — can HR register Manager, Payroll, IT or Facilities users?** Yes, but not HR or Admin users. Source: `user-management-console.AC17` (v1.1) and BRD-003's 2026-12-02 amendment, which closed the BRD-003 open item.
- **Question 4 (QT12/QT19) — what happens when a role is edited away from or into Employee?** The new role's required fields must be present; `departmentId` and `managerId` become null when the new role is neither Employee nor Manager; HR may change roles only among the five non-HR roles; a Manager may change role only when their department is empty. Source: `AC23`, `AC17`, `AC22` (v1.1).
- **Question 5 (QT18) — must a referenced Manager be non-deleted?** The question no longer arises: `managerId` is never supplied and always comes from the department's current Manager, who must be active. Source: `AC16`, `AC19` (v1.1) and BRD-004's amendment.

### Added 2026-12-03
6. **QT27 — may an Employee's `roleStartDate` be earlier than their `hireDate`?** The v1.1 field rules require both as ISO dates but don't relate them. Routes back to a spec amendment, not a QA-invented default.

*(Question 1 is still unanswered by v1.1. It now applies to `hireDate` and `roleStartDate`, since `dateOfJoining` was replaced (QT26). Question 3, `username` letter case and trimming, is still open; v1.1 says only "unique" for `username`, while `email` and `employeeCode` are now explicitly case-insensitive.)*
