# Gate 2 Evidence — application-constants-management

One running file per feature for this gate. Each task gets one appended row below, plus its full findings report in this same file. Never overwritten or removed.

## Summary Table

| Task ID | Date | Reviewer (named human) | Verdict | Blocking findings | Reference |
|---|---|---|---|---|---|
| application-constants-management.T01 | 2026-09-19 | Test Reviewer | Merged | None | [Full report](#application-constants-managementt01--full-report) |
| application-constants-management.T02 | 2026-09-19 | Test Reviewer | Merged | None | [Full report](#application-constants-managementt02--full-report) |
| application-constants-management.T03 | 2026-12-03 | Test Reviewer | Merged | None (dependency-scan exception signed off for T03 only; see report) | [Full report](#application-constants-managementt03--full-report) |
| application-constants-management.T04 | 2026-12-03 | Test Reviewer | Merged | None (dependency-scan exception signed off for T04 only; see report) | [Full report](#application-constants-managementt04--full-report) |

---

## application-constants-management.T01 — Full Report

**Diff reviewed:** `src/services/constants/referenceValues.ts` (new), `src/services/constants/referenceValues.test.ts` (new).

**Acceptance:** `application-constants-management.AC2`, `AC3`, `AC4`.

### AC verification (by ID)

- **`AC2`** — **Pass.** The backend `location` export is a single, dedicated source; membership validation (`.includes()`) correctly accepts a value in the set and rejects one outside it (`UT02`).
- **`AC3`** — **Pass.** Verified via `hasOwnProperty` on the actual imported module object that no `department` or `jobRole` key exists — a real structural check, not a text search of the source file.
- **`AC4`** — **Pass, by structural evidence.** `AC4` describes a source-edit action ("editing the relevant module's source and redeploying"), which a runtime test cannot literally execute. The test instead confirms the property that makes `AC4` true: `location` is a plain `readonly string[]`, not a TypeScript union type or a value requiring registration in a second location — so adding an entry genuinely only requires editing this one file.

### Gate 2 Checklist

| Item | Verdict | Justification |
|---|---|---|
| Each AC verified individually, by ID | Pass | See above, including the honest framing of how `AC4` was verified. |
| No AI-attribution in comments/commit messages | Pass | The one comment in `referenceValues.ts` flags the values as placeholders pending real business confirmation — a real, load-bearing caveat, not attribution. No commit exists yet (see Note below). |
| Security checklist passed | Pass | See Security Checklist below. |
| `architecture.md`/ADR updated if warranted | Pass (N-A) | Confirmed by the spec itself: no service/API module, no architectural surface — a plain codebase-organization module. |
| Tests were written first, confirmed Red before Green, not retrofitted | Pass | Cross-checked against the recorded Red-confirmation: all 4 tests failed with `Cannot find module './referenceValues'` before the file existed. |
| `status.md` and spec Status updated same day | Pass | Both updated same session (2026-09-19); spec Status moved `Tasks Generated` → `In Development` in the same edit as this task's work. |
| Readability, naming, DRY, consistency with codebase patterns | Pass | Minimal, single-purpose module; no unrelated exports. |

### Security Checklist

| Item | Verdict | Justification |
|---|---|---|
| No PII in logs at any level | Pass (N-A) | No logging, no runtime logic at all — a static export. |
| No secrets/credentials/tokens hardcoded or logged | Pass (N-A) | No secret/credential handling — reference data only. |
| New/changed endpoints have an explicit rate-limit decision | Pass (N-A) | No endpoint introduced; the spec itself has no API surface. |
| New dependencies vetted | Pass (N-A) | No new dependency introduced. |
| Auth boundaries / least-privilege checked | Pass (N-A) | No authentication/authorization applies to this feature, per the spec's own Non-Functional Constraints — confirmed as an explicit absence there, not an oversight here. |
| Data-at-rest / in-transit matches `constitution.md` | Pass (N-A) | No datastore, no data at rest — a codebase constant. |
| No client-supplied object into a MongoDB filter unvalidated | Pass (N-A) | No MongoDB interaction anywhere in this spec. |
| SAST/DAST and dependency scan run and clean | Pass | `npm audit`: 0 vulnerabilities (no new packages). Same project-wide gap already noted, not new here. |

### Findings

**Note (worth explicit reviewer/product attention, non-blocking for this task's own scope) — Location values are placeholders, not real business data.** `discovery-analysis.md` already tracks this as an open BRD-005 item; nowhere in the SOW/BRD/spec/plan is the actual list stated. The user explicitly provided 8 placeholder values ("Location A"–"Location H") for now, clearly flagged in the code comment, this Gate 2 report, and `status.md`. This diff correctly implements the *mechanism* (`AC2`/`AC3`/`AC4`); the *content* remains a real open item that should be resolved with an actual product decision before this feature is considered functionally complete, not just structurally correct.

**Note (non-blocking) — commit message, for whenever this is actually committed.** No commit exists yet for this diff. When committed, reference `Implements application-constants-management.T01`.

### Outcome

No Blocking findings. One finding flagged for explicit attention (placeholder Location values, a real content gap distinct from this task's own correctness) and one routine Note.

---

This review may be drafted by an AI agent, but only a named human reviewer can mark `application-constants-management.T01` Merged.

---

## application-constants-management.T02 — Full Report

**Diff reviewed:** `src/shared/constants/referenceValues.ts` (new), `src/shared/constants/referenceValues.test.ts` (new).

**Acceptance:** `application-constants-management.AC1`, `AC3`, `AC4`, `AC5`.

### AC verification (by ID)

- **`AC1`** — **Pass.** The frontend `location` export returns the expected, complete set of values (`UT01`).
- **`AC3`** — **Pass.** Verified via `hasOwnProperty` on the actual imported module — no `department`/`jobRole` key, same real structural check as `T01`.
- **`AC4`** — **Pass, by structural evidence.** Same reasoning as `T01`: `location` is a plain array, not a union type or separately-registered value.
- **`AC5`** — **Pass.** Verified by reading this module's own source file and confirming no `import`/`require` of the backend module's path — a genuine structural/architectural check, not an incidental comparison of the two modules' current (matching) output, which `AC5` explicitly says is not guaranteed or enforced.

### Gate 2 Checklist

| Item | Verdict | Justification |
|---|---|---|
| Each AC verified individually, by ID | Pass | See above. |
| No AI-attribution in comments/commit messages | Pass | The file's comments flag the placeholder values and explain the deliberate independence from the backend module — real, load-bearing notes, not attribution. No commit exists yet (see Note below). |
| Security checklist passed | Pass | See Security Checklist below. |
| `architecture.md`/ADR updated if warranted | Pass (N-A) | Same as `T01` — no service/API module, confirmed by the spec itself. |
| Tests were written first, confirmed Red before Green, not retrofitted | Pass | Cross-checked against the recorded Red-confirmation: all 4 tests failed with `Cannot find module './referenceValues'` before the file existed. One genuine test-authoring bug was caught and fixed *before* declaring Green: the `AC5` check's first regex was too broad and flagged the file's own explanatory comment (which legitimately names the backend path) as a false-positive import — tightened to match only a real `import`/`require` statement. This was a test-quality fix, not a retrofit of the implementation to a wrong test. |
| `status.md` and spec Status updated same day | Pass | Updated same session (2026-09-19); spec Status remains correctly `In Development` pending this Merge decision. |
| Readability, naming, DRY, consistency with codebase patterns | Pass | Mirrors `T01`'s structure and comment style exactly, as expected for two intentionally-parallel, intentionally-independent modules. |

### Security Checklist

| Item | Verdict | Justification |
|---|---|---|
| No PII in logs at any level | Pass (N-A) | No logging, no runtime logic — a static export, same as `T01`. |
| No secrets/credentials/tokens hardcoded or logged | Pass (N-A) | No secret/credential handling. |
| New/changed endpoints have an explicit rate-limit decision | Pass (N-A) | No endpoint introduced; no API surface exists for this spec. |
| New dependencies vetted | Pass (N-A) | No new dependency introduced. |
| Auth boundaries / least-privilege checked | Pass (N-A) | No authentication/authorization applies to this feature, per the spec's own Non-Functional Constraints. |
| Data-at-rest / in-transit matches `constitution.md` | Pass (N-A) | No datastore, no data at rest. |
| No client-supplied object into a MongoDB filter unvalidated | Pass (N-A) | No MongoDB interaction anywhere in this spec. |
| SAST/DAST and dependency scan run and clean | Pass | `npm audit`: 0 vulnerabilities (no new packages). Same project-wide gap already noted, not new here. |

### Findings

**Note (restated, worth explicit reviewer/product attention, not new here) — Location values remain placeholders in both modules now.** Same open item as `T01`'s review: 8 explicit placeholder values ("Location A"–"Location H"), not real business data. With both modules now built, this is the natural point to actually resolve it with a real product decision, since the *mechanism* for both layers is now complete and only the *content* remains open.

**Note (non-blocking) — commit message, for whenever this is actually committed.** No commit exists yet for this diff. When committed, reference `Implements application-constants-management.T02`.

### Outcome

No Blocking findings. One finding restated for attention (placeholder Location values, now doubly relevant since both modules are built) and one routine Note.

---

This review may be drafted by an AI agent, but only a named human reviewer can mark `application-constants-management.T02` Merged.

---

## application-constants-management.T03 — Full Report

**Drafted:** 2026-12-03, by `@code-review.md`. **Not a merge decision.** Only a named human reviewer can mark this task Merged.

**Diff reviewed:** no git history exists in this workspace, so the review covers the changed files directly, against T03's recorded scope:
- `src/services/constants/referenceValues.ts`: nine exports added after the existing `location`, plus a task-reference comment. `location` is unchanged.
- `src/services/constants/referenceValues.test.ts`: rewritten in T03's Red phase. T01's `location` tests are re-pointed at `officeLocations`, as T03's task line allows, and the v1.1 tests are added.
- Confirmed **not** changed: `src/shared/constants/referenceValues.ts` (last modified 2026-09-19), `package.json` and `package-lock.json` (2026-09-20), and every consumer of these exports.

**Acceptance:** `application-constants-management.AC2`, `AC6`, `AC7` (spec v1.1).

### AC verification (by ID)

- **`AC2`** — **Pass (backend layer).** `officeLocations` is the single backend source for office-location values. The membership check accepts a listed value and gives no match for an unlisted one (`UT02`, `QT09`). No route, schema or service defines its own copy.
- **`AC6`** — **Pass for T03's scope (backend layer).**
  - Exact values: location setup (Onsite, Hybrid, Remote); the ten statuses, with the en-dash in `Cancelled – Employee Inactive`; the time zone `Asia/Kolkata`; On Hold 14, deferrals 3, tenure 90, cooling-off 5; risk levels Low, Medium, High (`UT06`, `UT10`, `QT12`–`QT17`).
  - The four rule values are numbers, and the time zone is accepted by the built-in date formatter.
  - The frontend side of `AC6` is `T04`. `AC6` is complete across both layers only once `T04` is Merged.
- **`AC7`** — **Pass (backend layer).** `officeLocations` holds exactly the 8 labelled placeholders "Location A"–"Location H" (`UT08`, `QT18` backend side). The frontend side is `T04`.

### Gate 2 Checklist

| Item | Verdict | Justification |
|---|---|---|
| Each AC verified individually, by ID | Pass | See above. Each is verified for the backend layer, which is T03's scope; the frontend layer is T04. |
| No AI-attribution in comments/commit messages | Pass | A scan of both files found no attribution wording. The only references are `Implements application-constants-management.T03` and `Tests for application-constants-management.T03`: task-ID traceability, explicitly permitted (#14). No commit exists yet. |
| Security checklist passed | **Fail, pending sign-off** | Every item passes except the dependency scan. That's a pre-existing, project-wide condition, not introduced by this diff. See Security Checklist and Findings. |
| `architecture.md`/ADR updated if warranted | Pass (N-A) | No architectural change. `architecture.md` already describes the constants modules, and no new module, datastore or library was introduced. |
| Tests written first, confirmed Red before Green, not retrofitted | Pass | Cross-checked with the recorded Red run in `status.md` and `tasks.md` (2026-12-03): 20 tests failed on missing exports (`Received: undefined`, an empty list, or `typeof` reading `"undefined"`), with the unchanged `AC3` test passing. That was before `referenceValues.ts` was edited. A first Red run on 2026-12-02 was undone at the Product Owner's request and redone after the QA test cases were updated; both runs preceded the implementation. Now 21/21 pass. |
| `status.md` and spec Status updated same day | Pass | Both updated 2026-12-03: spec Status `Tasks Generated` → `In Development`, T03 marked Green in `tasks.md`, and a `prompt_history.md` entry written per `auto-log.md`. |
| Readability, naming, DRY, consistency with codebase patterns | Pass, with Notes | Names follow the plan's exports table. `readonly string[]` matches the existing `location` export. Comments explain the placeholders and the rule-value owners. There are two deliberate, temporary duplications (see Notes); both are scheduled for removal by planned tasks. |

### Security Checklist

| Item | Verdict | Justification |
|---|---|---|
| No PII in logs at any level | Pass (N-A) | No logging and no runtime logic: static exports only. None of the values is personal data. |
| No secrets/credentials/tokens hardcoded or logged | Pass (N-A) | No `process.env`, credential or token handling. Reference data only. |
| New/changed endpoints have an explicit rate-limit decision | Pass (N-A) | No endpoint. The plan states "Rate limit: N/A" because the spec has no API surface. |
| New dependencies vetted | Pass | No dependency added: `package.json` and the lockfile are unchanged since 2026-09-20. The time zone is a plain string, with no date library added. |
| Auth boundaries / least-privilege checked | Pass (N-A) | No authentication or authorization applies to this feature, per the spec's Non-Functional Constraints (an explicit absence). |
| Data-at-rest / in-transit matches `constitution.md` | Pass (N-A) | No datastore and no data in transit: codebase constants, as `constitution.md` requires for static reference values. |
| No client-supplied object into a MongoDB filter unvalidated | Pass (N-A) | No MongoDB interaction. |
| SAST/DAST and dependency scan run and clean, or exceptions explicitly signed off | **Fail, needs explicit sign-off** | `npm audit` (2026-12-03): **44 advisories** (2 critical, 11 high, 31 moderate). **19 affect production dependencies**, including `next` (critical: remote code execution in `next/og` image handling, among others) and `mongoose` (high: connection-level `sanitizeFilter` not applied, among others). None is introduced by this diff, since no dependency changed; they are advisories published since T01's clean audit on 2026-09-19. No SAST/DAST tool is configured in this project, a gap already noted at earlier reviews. |

### Findings

**Should-Fix (exception requiring the reviewer's explicit sign-off; not caused by this diff) — the dependency scan is not clean.** The Security checklist only allows a non-clean scan with an explicitly signed-off exception. Two of the production advisories are directly relevant to this application: `next` (critical) and `mongoose` (high, a query-filter sanitisation issue, which touches the NoSQL-injection rule in `constitution.md`). Recommendation: the reviewer either signs off the exception for T03, whose diff adds no dependency, or holds T03 until a separate dependency-upgrade change is raised. Upgrading packages is outside T03's scope and was not attempted here.

**Note (non-blocking) — temporary duplicate of the office-location values.** `officeLocations` and `location` hold the same eight values. This is intentional: `location` stays until `T05` removes it, once the workflow and Stakeholder Panel tasks that still import it are Merged (plan step 5).

**Note (non-blocking) — temporary second status list.** `transferRequestStatuses` (ten v1.1 values) now sits alongside `TRANSFER_REQUEST_STATUSES` (seven v1.0 values) in `src/services/workflow/TransferRequest.ts`. Switching that schema to import the constants list is `internal-transfer-workflow`'s plan step 14, not T03 (T03's prompt forbids touching consumers).

**Note (non-blocking) — `AC6`/`AC7` are complete per layer only.** The frontend constants module gets its values in `T04`. The feature's v1.1 ACs are fully met only when `T04` is Merged.

**Note (carried from T01, still open) — office-location values are placeholders.** They are labelled as such in the code. Replacing them with real office names needs a Product Owner decision, and changes only the constants modules (`AC4`, `AC7`).

**Note (non-blocking) — commit message.** No commit exists yet. When committed, reference `Implements application-constants-management.T03`, with no attribution suffix.

### Outcome

**No Blocking findings in T03's diff.** One Should-Fix needs the named reviewer's explicit sign-off: the pre-existing, project-wide dependency-scan exception. There are five non-blocking Notes.

This review may be drafted by an AI agent, but only a named human reviewer can mark `application-constants-management.T03` Merged.

### Reviewer decision — 2026-12-03
**Reviewer:** Test Reviewer. **Verdict:** **Merged** — no changes requested.

**Dependency-scan exception:** the merge decision was given with the Should-Fix on the record, so it is recorded as the reviewer's sign-off of that exception **for T03 only**. T03's diff adds no dependency. The exception does not carry over to later tasks. The 44 `npm audit` advisories, including `next` (critical) and `mongoose` (high) in production dependencies, remain an open project-wide item. A separate dependency-upgrade change is recommended.

---

## application-constants-management.T04 — Full Report

**Drafted:** 2026-12-03, by `@code-review.md`. **Not a merge decision.** Only a named human reviewer can mark this task Merged.

**Diff reviewed:** no git history exists in this workspace, so the review covers the changed files directly, against T04's recorded scope:
- `src/shared/constants/referenceValues.ts`: five exports added after the existing `location`, plus a task-reference comment. `location` and the file's original header comment are unchanged.
- `src/shared/constants/referenceValues.test.ts`: rewritten in T04's Red phase. T02's `location` tests are re-pointed at `officeLocations`, as T04's task line allows. The `AC3` and `AC5` tests are unchanged, and the v1.1 tests are added.
- Confirmed **not** changed by T04:
  - the backend module `src/services/constants/referenceValues.ts` (last modified earlier on 2026-12-03 by T03, which is already Merged);
  - `package.json` and `package-lock.json` (2026-09-20);
  - consumers such as `SubmitRequestForm.tsx` (2026-09-21).

**Acceptance:** `application-constants-management.AC1`, `AC5`, `AC6`, `AC7` (spec v1.1).

### AC verification (by ID)

- **`AC1`** — **Pass.** `officeLocations` is the single frontend source for office-location values. The same array is returned wherever the module is imported (`UT01`, `QT08`). No component defines its own copy.
- **`AC5`** — **Pass.** The frontend module has **no imports at all**, and the `AC5` source check (`UT05`/`QT07`) passes unchanged. The new comments were worded so they can't trip that check falsely. `QT06` (edit one module, observe divergence) is a manual check with no runtime test, as flagged when the tests were written.
- **`AC6`** — **Pass for the frontend layer.** Exact values: location setup; ten statuses, with the en-dash `Cancelled – Employee Inactive` and the `On Hold` label; risk levels Low, Medium, High; and `maxDeferralsPerRequest` as the number 3 (`UT07`, `UT10` frontend, `QT12`–`QT15`, `QT17`). The time zone and the other three rule values are backend-only by the plan's layer placement, which matches `AC6`'s "in the module of every layer that uses it". With T03 Merged, `AC6` is now met on both layers.
- **`AC7`** — **Pass.** The frontend `officeLocations` holds exactly the 8 labelled placeholders (`UT08`, `QT18` frontend side). With T03 Merged, `AC7` is met on both layers.

### Gate 2 Checklist

| Item | Verdict | Justification |
|---|---|---|
| Each AC verified individually, by ID | Pass | See above. |
| No AI-attribution in comments/commit messages | Pass | A scan of both files found no attribution wording. The only references are `Implements application-constants-management.T04` and `Tests for application-constants-management.T04`: task-ID traceability, explicitly permitted (#14). No commit exists yet. |
| Security checklist passed | **Fail, pending sign-off** | Every item passes except the dependency scan, the same pre-existing, project-wide condition recorded at T03, whose sign-off covered T03 only. See Security Checklist and Findings. |
| `architecture.md`/ADR updated if warranted | Pass (N-A) | No architectural change: no new module, datastore or library. |
| Tests written first, confirmed Red before Green, not retrofitted | Pass | Cross-checked with the recorded Red run in `status.md` and `tasks.md` (2026-12-03): 13 tests failed on missing frontend exports, with the unchanged `AC3`/`AC5` tests passing. That was before `referenceValues.ts` was edited. Now 15/15 pass. |
| `status.md` and spec Status updated same day | Pass | Both updated 2026-12-03 (T04 Green in `tasks.md`, the spec Status note, `status.md`), plus a `prompt_history.md` entry per `auto-log.md`. The spec stays `In Development` while T04/T05 remain. |
| Readability, naming, DRY, consistency with codebase patterns | Pass, with Notes | Names match the plan's exports table and the backend module. `readonly string[]` matches `location` and T03. The duplicated values across layers are required by `AC5`, not a DRY failure. There is one temporary duplicate inside the file (see Notes). |

### Security Checklist

| Item | Verdict | Justification |
|---|---|---|
| No PII in logs at any level | Pass (N-A) | No logging and no runtime logic: static exports only. |
| No secrets/credentials/tokens hardcoded or logged | Pass (N-A) | No `process.env`, credential or token handling. |
| New/changed endpoints have an explicit rate-limit decision | Pass (N-A) | No endpoint. The plan states "Rate limit: N/A". |
| New dependencies vetted | Pass | No dependency added: `package.json` and the lockfile are unchanged since 2026-09-20. |
| Auth boundaries / least-privilege checked | Pass (N-A) | No authentication or authorization applies to this feature (an explicit absence in the spec's Non-Functional Constraints). These values are not sensitive: the same values the server enforces, shown in the browser by design. |
| Data-at-rest / in-transit matches `constitution.md` | Pass (N-A) | Codebase constants, as `constitution.md` requires for static reference values. |
| No client-supplied object into a MongoDB filter unvalidated | Pass (N-A) | No MongoDB interaction. Frontend code only. |
| SAST/DAST and dependency scan run and clean, or exceptions explicitly signed off | **Fail, needs explicit sign-off** | `npm audit` (2026-12-03): unchanged since T03's review. **44 advisories** (2 critical, 11 high, 31 moderate); **19 in production dependencies**, including `next` (critical) and `mongoose` (high). None introduced by this diff, since no dependency changed. T03's sign-off was recorded as covering T03 only, so it doesn't extend here. No SAST/DAST tool is configured in this project (a project-wide gap noted at earlier reviews). |

### Findings

**Should-Fix (exception requiring the reviewer's explicit sign-off; not caused by this diff) — the dependency scan is not clean.** It's the same 44 advisories as at T03, with no change. The reviewer either signs off the exception for T04, whose diff adds no dependency and contains no server code, or holds T04 until a separate dependency-upgrade change is raised (`next`, then `mongoose`). Upgrading packages is outside T04's scope and was not attempted.

**Note (non-blocking) — temporary duplicate inside the module.** `officeLocations` and `location` hold the same eight values, until `T05` removes `location` once its last consumers are replaced (plan step 5). Same as the backend module after T03.

**Note (non-blocking) — `QT06` stays a manual check.** "Edit the frontend module only and observe divergence" is a source-editing process that a test can't perform at runtime. `AC5`'s structural test, no import, is the automated evidence.

**Note (non-blocking) — the frontend `maxDeferralsPerRequest` test** rests on `AC6`'s stated value plus the plan's layer placement (for `receiving-manager-evaluation.AC17`), not on a dedicated spec UT row. This was flagged when the test was written and is recorded here so the reviewer sees it.

**Note (carried, still open) — office-location values are placeholders,** pending a Product Owner decision. They change only the constants modules (`AC4`, `AC7`).

**Note (non-blocking) — commit message.** No commit exists yet. When committed, reference `Implements application-constants-management.T04`, with no attribution suffix.

### Outcome

**No Blocking findings in T04's diff.** One Should-Fix needs the named reviewer's explicit sign-off: the pre-existing dependency-scan exception, not covered by T03's sign-off. There are five non-blocking Notes. With T03 Merged and T04 Green, `AC1`–`AC7` are met on both layers. Only `AC8` remains, for T05, which is blocked.

This review may be drafted by an AI agent, but only a named human reviewer can mark `application-constants-management.T04` Merged.

### Reviewer decision — 2026-12-03
**Reviewer:** Test Reviewer. **Verdict:** **Merged** — no changes requested.

**Dependency-scan exception:** the merge decision was given with the Should-Fix on the record, so it is recorded as the reviewer's sign-off of that exception **for T04 only**. T04 adds no dependency and no server code. It doesn't carry over to later tasks. The 44 `npm audit` advisories remain an open project-wide item.
