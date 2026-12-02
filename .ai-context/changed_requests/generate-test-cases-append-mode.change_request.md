# Change Request: Append Mode for the `generate-test-cases` Workflow

## Status
**Implemented** — 2026-12-03, at the Product Owner's direct request. It changes methodology tooling only. No spec, plan, task, test case or code changed.

## Origin
Found on 2026-12-03 when the Product Owner asked whether `start-gen-test-cases` or `start-gen-tests` should run first. The answer is test cases first, because `generate-tests` reads their QA rows. But running `generate-test-cases` on any of the nine specs amended to v1.1 (change request `user-profile-department-alignment`) would have overwritten their existing test-case files. This is the same kind of risk `generate-tasks-append-mode` fixed for task lists.

## Problem
As written, `.agent/workflows/generate-test-cases.md` always produced a fresh `.ai-context/test_cases/<slug>.test_cases.md` from the spec. On an amended spec that would have:
- **Replaced rows that merged tests cite by ID,** e.g. `application-constants-management.QT04`, breaking that link;
- **Renumbered rows,** so an ID could come to mean a different scenario;
- **Lost the Open QA Questions,** including the record of which were answered and how;
- **Expanded ACs that haven't changed** all over again, adding noise for QA to re-review.

## Change Made
**File changed:** `.agent/workflows/generate-test-cases.md`.
- **Two modes, chosen only by whether the test-case file exists.** Create mode is unchanged. Append mode applies when the file already exists.
- **Append mode rules:**
  - existing rows and questions are read-only;
  - only new and amended ACs are expanded, and if it isn't clear whether an AC changed, the workflow stops and asks;
  - `QT` numbering continues from the highest existing number, and IDs are never reused;
  - new rows go under a dated `### Added` table;
  - rows now out of date are listed in a dated `### Row status` section (superseded, or replaced by a new row) instead of being edited;
  - answered questions go in a dated `### Resolved` list with their source, and new questions under a dated `### Added` heading.
- **Four new "Do not" rules** cover overwriting, reusing IDs, editing questions, and rows for unchanged or superseded ACs.

**File not changed:** the prompt file `prompts/start-gen-test-cases.md`. It defers entirely to the workflow by design.

**Summary updated:** `CLAUDE.md`'s workflow table row for `generate-test-cases`.

## Related
- `generate-tasks-append-mode.change_request.md`: the same fix for task lists.
- `user-profile-department-alignment.change_request.md`: the amended specs this protects.
- **Similar risk, still not addressed:** `generate-spec.md` and `generate-plan.md` still draft from scratch. That's avoided by amending specs and plans by hand.

## Not a defect in shipped code
No application behaviour is affected. It closes a process gap that would have broken the link between merged tests and their QA rows.
