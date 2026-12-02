# Task: application-constants-management.T05

**Implements:** `application-constants-management.T05`, as listed in `.ai-context/tasks/application-constants-management.tasks.md`.

**Acceptance:** `application-constants-management.AC8`. Full text in `.ai-context/specs/application-constants-management.spec.md` (v1.1). Implementation detail: `.ai-context/plans/application-constants-management.plan.md`, Sequencing step 5.

**API Contract:** none. This spec has no API surface.

**Blocked until — check before starting:**
- the `internal-transfer-workflow` task for its plan step 19, which replaces the Location field in `src/app/api/transfer-requests/route.ts`, is Merged; and
- the `stakeholder-panel-ui` task for its plan step 13, which replaces `src/modules/stakeholder-panel-ui/components/SubmitRequestForm.tsx`, is Merged.

Then search `src/` and confirm that no file imports `location` from either constants module. If any still does, stop and report it. Don't remove the export, and don't edit that file.

**Scope — build only this:**
- Remove the `location` export from both `src/services/constants/referenceValues.ts` and `src/shared/constants/referenceValues.ts`.

**Tests this task adds:** `UT09` (neither module exports a transfer-request Location set).

By this point, `T03` and `T04` have already re-pointed every merged test that used `location`. If any test still imports it, re-point it at `officeLocations` within this task's Red/Green cycle. Never delete it silently.

**Do not touch:**
- `application-constants-management.T01`, `T02` (Merged), `T03`, `T04`, apart from removing `location` itself.
- `officeLocations`. It keeps the same placeholder values (`AC7`).
- Any other spec's files. If an import of `location` remains, that's a blocker to report, not something to fix here.

**Test-first:** do not write this task's implementation until `@start-gen-tests.md for application-constants-management.T05` has produced Red tests for it, confirmed failing for the right reason.
