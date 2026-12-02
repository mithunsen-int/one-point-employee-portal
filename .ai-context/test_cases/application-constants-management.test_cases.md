# Test Cases: Centralized Application Constants Management

## Derived From
.ai-context/specs/application-constants-management.spec.md

## QA-Expanded Test Cases

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| application-constants-management.QT01 | AC1 | Import the frontend module's `location` export from two different files in the same build | Both imports resolve to the identical value set — no per-import divergence |
| application-constants-management.QT02 | AC1 | A field key configured with zero values (empty array) | Open QA Question — see below |
| application-constants-management.QT03 | AC2 | Backend validates a submitted `location` value differing only in case from a configured value | Open QA Question — see below |
| application-constants-management.QT04 | AC2 | Backend validates a submitted value not present in the configured set at all | Rejected — per `internal-transfer-workflow.API01`'s 400 validation, which this module's export feeds |
| application-constants-management.QT05 | AC3 | Static inspection of both modules for a case-insensitive match on `department`/`jobRole` (e.g. `Department`, `JOBROLE`) | Absent — the spec's `AC3` intent is that these are never defined here regardless of casing, not just the exact-case string |
| application-constants-management.QT06 | AC4 | Frontend module edited and redeployed; backend module left unchanged | The two modules diverge (frontend offers a value the backend would reject) — confirms `AC5`'s "no automatic sync" is real, observable behavior, not just a documentation claim |
| application-constants-management.QT07 | AC5 | Structural check: neither module's file imports from the other | Confirmed — true independence, not just behavioral non-sync |

**Role-matrix sweep: not applicable.** This spec's Non-Functional Constraints explicitly state no authentication/authorization applies — there is no role dimension to expand against.

### Added 2026-12-03 — spec v1.1 (change request `user-profile-department-alignment`): new `AC6`–`AC8`, amended `AC1`/`AC2`

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| application-constants-management.QT08 | AC1 | Import the frontend module's office-location export from two different files in the same build | Both imports resolve to the identical value set — no per-import divergence *(replaces QT01)* |
| application-constants-management.QT09 | AC2 | Backend checks a submitted office location that is not in the backend module's office-location set | Not a member of the set, so the consuming endpoint rejects it (each consumer's own spec defines the response) *(replaces QT04)* |
| application-constants-management.QT10 | AC2 | Backend checks a submitted office location differing only in letter case from a configured value (e.g. "location a") | Open QA Question — see question 2 *(replaces QT03)* |
| application-constants-management.QT11 | AC2 | Backend checks a submitted office location with leading or trailing spaces (e.g. " Location A") | Open QA Question — see question 3 |
| application-constants-management.QT12 | AC6 | The transfer status list is checked for duplicates | Ten distinct values; no status appears twice |
| application-constants-management.QT13 | AC6 | The status `Cancelled – Employee Inactive` is compared with a variant using a plain hyphen (`Cancelled - Employee Inactive`) | Only the en-dash form (as written in `AC6`) is in the list; the hyphen variant is not |
| application-constants-management.QT14 | AC6 | The On Hold status label is read | Exactly `On Hold`, the label `receiving-manager-evaluation` uses (`AC6` defers the label to that spec) |
| application-constants-management.QT15 | AC6 | The four rule values (On Hold length, deferral limit, minimum tenure, cooling-off) are checked for type | Each is the number 14, 3, 90 and 5 respectively, not a string such as `"14"` |
| application-constants-management.QT16 | AC6 | The organisation time zone value is given to the built-in date formatting API as a time zone | Accepted as a valid time-zone identifier (`Asia/Kolkata`) — no error |
| application-constants-management.QT17 | AC6 | Location setup and handover risk levels are checked for extra values (e.g. `Office`, `Critical`) | Neither list contains any value beyond the three `AC6` lists |
| application-constants-management.QT18 | AC7 | Both modules' office-location lists are read and counted | Each holds exactly 8 entries, "Location A" to "Location H", still labelled placeholders |
| application-constants-management.QT19 | AC8 | Both modules are inspected for a key named `location` in any letter case | Absent from both, while `officeLocations` and `locationSetupOptions` remain |
| application-constants-management.QT20 | AC8 | The application source is searched for an import of `location` from either constants module | None remain — every former consumer has moved off it |

**Role-matrix sweep: still not applicable** for the new ACs — the spec has no API surface and no authorization dimension.

### Row status — 2026-12-03
- `application-constants-management.QT01` — replaced by `QT08`. `AC1`'s example is now the office-location list, and the `location` export is removed by `AC8`.
- `application-constants-management.QT03` — replaced by `QT10`. Same open question, now about office locations, since transfer requests no longer carry a Location.
- `application-constants-management.QT04` — replaced by `QT09`. `internal-transfer-workflow.API01` no longer accepts a Location (BRD-001 amendment), so the expected result can't point at it. The office-location set is now consumed by user profiles and job postings.
- `QT02`, `QT05`, `QT06`, `QT07` — still current; not affected by v1.1.

Merged tests that cite `QT01`, `QT03` or `QT04` are re-pointed by this spec's own v1.1 tasks (`T03`, `T04`), not by this file.

## Open QA Questions

1. **QT02 — is a field key with zero configured values valid, or must every field have at least one value?** Not stated anywhere in `application-constants-management.spec.md` or BRD-005. Routes back to a spec amendment.
2. **QT03 — is value matching (e.g. a submitted `location`) case-sensitive?** Same open-question class already logged in `rbac-api-security.test_cases.md` and `user-management-console.test_cases.md` for username matching, and `org-structure-management.test_cases.md` for name/title uniqueness — this project has no project-wide string-normalization rule stated anywhere. Worth resolving once, centrally, rather than per spec.

### Added 2026-12-03
3. **QT11 — are submitted values trimmed of leading and trailing spaces before matching against a constants list?** Not stated in `application-constants-management.spec.md` or BRD-005. It's the same project-wide whitespace question already logged in other specs' test-case files (and listed as out of scope in the v1.1 specs). Worth resolving once, centrally. Routes back to a spec amendment, not a QA-invented default.

*(Questions 1 and 2 above are still unanswered by the v1.1 amendment. Question 2 now applies to office locations, through `QT10`.)*
