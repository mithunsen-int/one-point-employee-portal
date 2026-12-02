# Workflow: /generate-test-cases

> **Methodology reference:** sdd-methodology.md **#19.1** ("A single master test_cases.md was workable for a handful of features; past roughly a dozen active specs, it becomes an unreviewable monolith... split it" — per-feature `test_cases/<feature-slug>.test_cases.md`, largely a QA-expanded version of the spec's own Unit Test Cases table, same IDs, more scenario coverage), **#19.2** (standing rules: "test cases derive from acceptance criteria, not from reading finished code"; "generated tests are a starting point QA validates, not a substitute for QA judgement").

**Purpose:** Expands a spec's Unit Test Cases table into the QA-owned `.ai-context/test_cases/<feature-slug>.test_cases.md` file: data variations, negative paths, boundary cases, and role-matrix sweeps the spec's own AC didn't spell out. This is a separate workflow from `/generate-tests` — different purpose, different output. This workflow produces documentation rows for QA to validate; `/generate-tests` writes executable test code. Do not conflate them.

**Usage:** `/generate-test-cases <feature-slug>` — or, since this project does not use slash commands, via its prompt file: `@generate-test-cases.md for <feature-slug>`.

**Modes (added 2026-12-03, change request `generate-test-cases-append-mode`).** The mode is decided only by whether a test-case file already exists. It is never chosen by the invoker.
- **Create mode:** `.ai-context/test_cases/<feature-slug>.test_cases.md` does **not** exist. The workflow runs exactly as originally written (Steps 1–5).
- **Append mode:** that file **already exists**, for example because the spec was amended in place after its test cases were written and merged tests already cite its `QT` IDs. The workflow then **adds** coverage for the spec's new and amended ACs, following the "Append mode" section below instead of Steps 1–5. It never rewrites, renumbers or deletes an existing row or Open QA Question.

## Preconditions

1. `.ai-context/specs/<feature-slug>.spec.md` does not exist, or its Unit Test Cases table is empty — stop; there is nothing to expand. (A feature with no API/AC-testable surface legitimately has no table to expand; that is not an error, just nothing for this workflow to do.)
2. This workflow is being invoked to produce executable test code — stop and redirect to `/generate-tests` instead; this workflow never writes code.

## Steps

1. Read every Acceptance Criterion and its corresponding Unit Test Cases row from the spec, not from reading any existing implementation — expansion derives from acceptance criteria only, per **#19.2**.
2. For each AC, expand coverage:
   - Data-volume / data-shape variations
   - Negative and invalid-input paths the AC didn't spell out
   - Boundary cases (exact threshold values, off-by-one conditions)
   - Role-matrix sweeps — does this behavior differ per role named in the spec or constitution.md?
3. Assign each expanded scenario a row keyed to its originating AC ID — never a disconnected, orphaned ID scheme.
4. Where the correct expected behavior for an expanded scenario is genuinely ambiguous — the spec doesn't say, and a reasonable engineer could defend two different correct answers — do not guess. Record it under a distinct "Open QA Questions" section, phrased as a specific, answerable question, and note explicitly that it routes back toward a spec amendment, not a QA-invented default.
5. Confirm every row traces to a real AC ID present in the spec.

## Append mode (when `.ai-context/test_cases/<feature-slug>.test_cases.md` already exists)

Use these steps instead of Steps 1–5 above. The Preconditions still apply, and the same standing rules hold: derive from acceptance criteria only, never from code, and never guess an ambiguous result.

1. **Read the existing file in full.** Record:
   - every existing row's Test ID, mapped AC and expected result;
   - the highest existing `QT` number;
   - every Open QA Question.

   All of these are read-only for the rest of this workflow.
2. **Identify which ACs need work.** Compare the spec's current ACs with what the file covers:
   - **New ACs** (no existing row maps to them);
   - **Amended ACs** (marked amended in the spec since the file was written);
   - **Superseded ACs** (struck through in the spec).

   ACs that are unchanged and already covered get no new rows. If it isn't clear whether an AC changed, stop and ask. Never guess.
3. **Expand the new and amended ACs** exactly as Create mode Step 2 describes (data variations, invalid input, boundaries, role sweeps), using the AC's **current** wording.
4. **Number new rows by continuing the existing numbering:** `QT(n+1)`, `QT(n+2)`, and so on. Never reuse an ID, including one that belonged to a row now out of date.
5. **Append the new rows** under a dated sub-heading after the existing table, with its own table header, e.g. `### Added <date> — <change request or reason>`. **Every existing row stays byte for byte unchanged**: its ID, text and position.
6. **Record which existing rows are now out of date**, without editing them. Add a dated `### Row status — <date>` sub-section listing:
   - each row whose AC is now superseded, as "`QTxx` — superseded with `ACy`; no longer applies";
   - each row whose expected result the amended AC now contradicts, as "`QTxx` — replaced by `QTzz`", where the replacement row is written in step 5.

   Merged tests that cite a listed row are rewritten by their spec's own v1.x tasks, never by this workflow.
7. **Handle Open QA Questions without rewriting them:**
   - an existing question the amended spec now answers goes in a dated `### Resolved <date>` list under Open QA Questions, quoting the answer's source (the spec AC, BRD decision or change request);
   - new genuinely ambiguous questions go under a dated `### Added <date>` heading in the same section.

   Existing question text is never edited or deleted.
8. **Confirm every new row traces to a real, current (non-superseded) AC ID** in the spec, and that every new or amended AC now has at least one row.

## Output

`.ai-context/test_cases/<feature-slug>.test_cases.md`:
```
# Test Cases: <feature-name>
## Derived From
.ai-context/specs/<feature-slug>.spec.md

## QA-Expanded Test Cases
| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|

## Open QA Questions
<one row per genuinely ambiguous scenario, or "None identified" — the section header is always present so its emptiness is visibly deliberate>
```

**Append mode output:** the existing file gains, and nothing else in it changes:
- a dated `### Added` table of new rows;
- a dated `### Row status` list;
- under Open QA Questions, a dated `### Resolved` list and a dated `### Added` list.

A short report lists:
- the new `QT` IDs and their ACs;
- the rows now marked out of date and why;
- the questions resolved or added;
- any new or amended AC still without a row.

## Do not

1. Do not write executable test code — that is `/generate-tests`'s responsibility.
2. Do not guess an expected result for a genuinely ambiguous scenario — record it as an Open QA Question instead.
3. Do not derive expanded scenarios by reading an existing implementation instead of the spec's acceptance criteria.
4. Do not duplicate the spec's own Unit Test Cases table verbatim without adding genuinely expanded coverage.
5. Do not invent a scenario disconnected from any AC in the spec.
6. Do not overwrite, regenerate, renumber, reorder or delete an existing test-case file or any row in it. When the file exists, use Append mode.
7. Do not reuse a `QT` ID, even one belonging to a row that is now out of date.
8. Do not edit or delete an existing Open QA Question. Record its resolution separately, with its source.
9. Do not add rows for ACs that are unchanged and already covered, or write rows against a superseded AC.
