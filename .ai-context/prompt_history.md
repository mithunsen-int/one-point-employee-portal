# Prompt History

_Append-only agent audit trail, written per `.agent/rules/auto-log.md` after every task run from a `prompts/tasks/<feature-slug>.T0#.prompt.md` file. Never overwritten. No secrets or PII._

### 2026-12-03 — application-constants-management.T03
**Prompted from:** prompts/tasks/application-constants-management.T03.prompt.md
**Acceptance criteria targeted:** application-constants-management.AC2, AC6, AC7
**Summary of what was generated:** Added the nine v1.1 backend exports (office locations, location setup, ten transfer statuses, handover risk levels, organisation time zone, and the 14/3/90/5 rule values) to `src/services/constants/referenceValues.ts`, keeping `location` for T05.
**Tests:** Yes, confirmed Red before Green. 20 tests failed for the right reason (missing exports) on 2026-12-03, with the unchanged AC3 test passing. After implementation, 21/21 pass, the full suite is 666/666, and `tsc` and `eslint` are clean.
**Deviations from the prompt, if any:** none. (The prompt mentions re-pointing a backend-side UT05; no backend UT05 test existed, so there was nothing to re-point.)
**Status after this session:** In Review (Green, awaiting Gate 2)

### 2026-12-03 — application-constants-management.T04
**Prompted from:** prompts/tasks/application-constants-management.T04.prompt.md
**Acceptance criteria targeted:** application-constants-management.AC1, AC5, AC6, AC7
**Summary of what was generated:** Added the five v1.1 frontend exports (office locations, location setup, ten transfer statuses, handover risk levels, maximum deferrals) to `src/shared/constants/referenceValues.ts`, written out independently of the backend module, keeping `location` for T05.
**Tests:** Yes, confirmed Red before Green. 13 tests failed for the right reason (missing exports), with the unchanged AC3 and AC5 tests passing. After implementation, 15/15 pass, the full suite is 677/677, and `tsc` and `eslint` are clean.
**Deviations from the prompt, if any:** none.
**Status after this session:** In Review (Green, awaiting Gate 2)

### 2026-12-03 — user-management-console.T08
**Prompted from:** prompts/tasks/user-management-console.T08.prompt.md
**Acceptance criteria targeted:** user-management-console.AC5, AC6, AC15
**Summary of what was generated:** Extended `src/services/users/User.ts` with every v1.1 field, validator and index: lowercased unique email and case-insensitive unique employee code (both partial on presence), format validators, constants-checked location fields, `keyResponsibilities` limits, `active` default true, and the "one Admin ever" index. `dateOfJoining` made optional; `deletedAt` kept for T18.
**Tests:** Yes, confirmed Red before Green. 31 failing for the right reason (30 from `@generate-tests.md`, plus the `active`-default test added and confirmed failing before implementation). Now 37/37 pass; full suite 706 passed, 1 skipped; `tsc` and `eslint` clean.
**Deviations from the prompt, if any:** (1) The `active`-default test, required by the prompt but missed in the first Red pass, was added before implementation. (2) At the Product Owner's direction, the merged v1.0 `QT22` test in `src/app/api/admin/self-register/route.test.ts`, outside T08's allowed files, was marked `it.skip` with a note instead of rewritten, because T08's index correctly flips it to 409. T16 un-skips and rewrites it.
**Status after this session:** In Review (Green, awaiting Gate 2)

