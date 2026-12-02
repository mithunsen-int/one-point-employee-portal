# Plan: Centralized Application Constants Management

## Derived From
.ai-context/specs/application-constants-management.spec.md (Status: Approved — v1.1, Gate 1 re-confirmed by Test Reviewer, 2026-12-02)

*(Amended in place on 2026-12-02 for the spec's v1.1 amendment (change request `user-profile-department-alignment`). v1.0 content is kept; changes are marked "Amended 2026-12-02" or "New 2026-12-02". v1.0 Sequencing steps 1–2 are already implemented and Merged as `T01`–`T02`. The new steps start at 3.)*

**Plan review:** Reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed line by line, no open gap.

## Architecture Approach

- **No existing or new service module applies.** This is a codebase-organization requirement, not an API-layer feature, as the spec confirms (no API Contract section).
- **Two plain TypeScript modules, one per layer, per `int-standards.nextjs.md`'s project structure** (both existing; Merged in `T01`/`T02`):
  - **Backend:** `src/services/constants/referenceValues.ts`, imported by API route handlers and Mongoose schemas for server-side validation and rule values.
  - **Frontend:** `src/shared/constants/referenceValues.ts`, imported by client components for dropdowns, labels and UI rules.
- **Deliberately two separate files, not one shared module imported by both sides**, even though Next.js's single-codebase structure would technically allow one shared file to be imported by both client and server code. The spec's `AC5` already decided the two modules are independently authoritative, per BRD-005's "dedicated... modules within each layer" wording. This plan does not silently collapse that decision into a simpler shared-file design.
- **(New 2026-12-02) Exports added for v1.1** (`AC6`–`AC8`). Each value is defined in the module of every layer that uses it:

  | Export | Value | Backend | Frontend | Consumers (their own specs wire the imports) |
  |---|---|---|---|---|
  | `locationSetupOptions` | `["Onsite", "Hybrid", "Remote"]` | ✓ | ✓ | `user-management-console`, `internal-job-postings`, `admin-panel-ui` |
  | `officeLocations` | `"Location A"` … `"Location H"` (labelled placeholders, `AC7`) | ✓ | ✓ | same as above |
  | `transferRequestStatuses` | the ten statuses in `AC6`, with On Hold labelled `"On Hold"` as `receiving-manager-evaluation` names it | ✓ | ✓ | `internal-transfer-workflow` (schema enum), `transfer-admin-oversight`, both panels (labels) |
  | `handoverRiskLevels` | `["Low", "Medium", "High"]` | ✓ | ✓ | `receiving-manager-evaluation` (validation and form) |
  | `organisationTimeZone` | `"Asia/Kolkata"` | ✓ | — | `receiving-manager-evaluation`, `transfer-eligibility-rules`, `internal-transfer-workflow` (tenure) |
  | `onHoldDays` | `14` | ✓ | — | `receiving-manager-evaluation` |
  | `maxDeferralsPerRequest` | `3` | ✓ | ✓ | `receiving-manager-evaluation` (API rule; the frontend hides DEFER at the limit, its `AC17`) |
  | `minimumTenureDays` | `90` | ✓ | — | `transfer-eligibility-rules` |
  | `coolingOffDays` | `5` | ✓ | — | `transfer-eligibility-rules` |

  The time zone and three of the numbers are backend-only, because eligibility, expiry and tenure are computed server-side and returned by APIs. They are not computed in the browser.
- **(New 2026-12-02) Renaming `location` without breaking the build.** The existing `location` export is still imported by `src/app/api/transfer-requests/route.ts` (owned by `internal-transfer-workflow`) and `src/modules/stakeholder-panel-ui/components/SubmitRequestForm.tsx` (owned by `stakeholder-panel-ui`). Both imports are removed by those specs' v1.1 tasks (apply-from-posting replaces the Location field).
  - This plan therefore **adds** `officeLocations` first, and keeps `location` until those two imports are gone.
  - It then **removes** `location` in a final step (`AC8`), sequenced to run only after those consumers' tasks are Merged.
  - The two lists hold the same values in the meantime. This short overlap is deliberate and is cleared by step 5.

## Data Model

**N/A.** No MongoDB collection, no Mongoose schema, no database interaction of any kind, as the spec's Non-Functional Constraints confirm ("No new datastore or service is introduced"). The two constants modules are plain exported objects/arrays, not persisted data.

*(Note, 2026-12-02: `internal-transfer-workflow`'s `TransferRequest` schema will import `transferRequestStatuses` for its `status` enum. That schema change belongs to that spec's plan. This plan defines no schema.)*

## Constitution Check

| Rule | ✓ | Justification |
|---|---|---|
| Test-first (Testing Discipline) | ✓ | No API endpoint or state-changing operation exists here, so the literal rule doesn't apply. Jest tests for `AC1`–`AC8` are still written and confirmed Red before each module change, per this project's standing test-first flow. *(Amended 2026-12-02: `AC6`–`AC8` added.)* |
| Jest + RTL (Testing Discipline) | ✓ | Jest covers both modules' exports. RTL is N/A, because this plan introduces no UI component; the modules are imported by other specs' components. |
| Mongoose schema validators tested (Testing Discipline) | N/A | No schema exists in this plan. |
| Coverage floor (Testing Discipline) | ✓ | constitution.md states none is set yet, and this plan doesn't invent one. |
| No PII/personal data in logs (Security Posture) | N/A | No logging occurs. Static constant exports have no runtime logic to log, and none of the values is personal data. |
| Role-based authorization enforced server-side (Security Posture) | N/A | No API surface exists for `rbac-api-security` to gate, as the spec's Non-Functional Constraints confirm. |
| MongoDB sole datastore (Architectural Constraints) | ✓ | No datastore introduced at all. |
| Departments/Roles vs. codebase-constants distinction (Architectural Constraints) | ✓ | Neither module defines `department` or `jobRole` keys (`AC3`), and a unit test enforces this. The new exports (location setup, office locations, statuses, risk levels, time zone, rule numbers) are all static reference values, which belong in code under this rule. |
| No new datastore/state lib/external integration without ADR (Architectural Constraints) | ✓ | None introduced. The time zone is a string constant; no date/time-zone library is added by this plan. Whether a consumer needs one is that consumer's plan decision. *(New 2026-12-02)* |
| No numeric latency/availability/RPO/RTO targets invented (Non-Functional Baselines) | ✓ | None stated in constitution.md, and none invented here. 14/3/90/5 are business-rule values from BRD-005/010/011, not NFR targets. *(Amended 2026-12-02)* |

**Rate limit decisions:** Rate limit: N/A, because this spec defines zero API endpoints, so there is nothing to rate-limit. Stated explicitly rather than silently omitted, per this workflow's own requirement. *(Unchanged in v1.1; the spec still has no API Contract.)*

## Explicitly Deferred

- **Synchronization/generation tooling** between the two modules. Per spec's Explicitly Out of Scope (`AC5`), this plan builds two independently maintained files, not a shared-source build step.
- **Lint/validation tooling** to catch a hardcoded duplicate value elsewhere in the codebase. Per spec's Explicitly Out of Scope, this is a future tooling decision, not built here.
- ~~The complete field catalog beyond Location.~~ *(Resolved 2026-12-02 by the spec's `AC6`.)*
- **Wiring consumers to these exports.** This includes `internal-transfer-workflow`'s schema switching to `transferRequestStatuses`, and user, posting, evaluation and eligibility code importing the new values. Each consumer's own plan and tasks own that wiring; this plan only names it for traceability. *(Amended 2026-12-02: v1.0 named only the Location wiring.)*
- **Payroll/IT/Facilities task statuses** (`Pending`/`Completed`/`Cancelled`). They aren't listed in `AC6`, so this plan doesn't move them out of `TransferRequest.ts`. Moving them would be an extra change the spec didn't ask for. *(New 2026-12-02)*
- **Real office-location names.** Not yet supplied (`AC7`). Replacing the placeholders later is an edit to these modules only. *(New 2026-12-02)*
- **How the numeric values are applied** (hold expiry, cooling-off counting). Owned by the BRD-010 and BRD-011 specs' plans. *(New 2026-12-02)*

## Sequencing

1. ~~Create the backend constants module (`src/services/constants/referenceValues.ts`) with the initial `location` field and its values.~~ *(Done — `T01`, Merged.)*
2. ~~Create the frontend constants module (`src/shared/constants/referenceValues.ts`) with the same `location` field and values, defined independently — not imported from the backend module.~~ *(Done — `T02`, Merged.)*
3. **(New 2026-12-02)** Add the v1.1 backend exports to `src/services/constants/referenceValues.ts`:
   - `locationSetupOptions`, `officeLocations`, `transferRequestStatuses`, `handoverRiskLevels`;
   - `organisationTimeZone`, `onHoldDays`, `maxDeferralsPerRequest`, `minimumTenureDays`, `coolingOffDays`.

   Keep `location` for now. Re-point the existing backend tests (`UT02`, `UT04`, `UT05`) at `officeLocations`, and add `UT06`, `UT08`, `UT10` (backend side). Covers `AC2`, `AC6`, `AC7`.
4. **(New 2026-12-02)** Add the v1.1 frontend exports to `src/shared/constants/referenceValues.ts`: `locationSetupOptions`, `officeLocations`, `transferRequestStatuses`, `handoverRiskLevels` and `maxDeferralsPerRequest`. Define them independently of the backend module (`AC5`). Keep `location` for now. Re-point `UT01` at `officeLocations`, and add `UT07` and the frontend side of `UT08`/`UT10`. Covers `AC1`, `AC5`, `AC6`, `AC7`.
5. **(New 2026-12-02)** Remove the `location` export from both modules, and add `UT09` (`AC8`). **Blocked until** the `internal-transfer-workflow` task that replaces the Location field in `src/app/api/transfer-requests/route.ts`, and the `stakeholder-panel-ui` task that replaces `SubmitRequestForm.tsx`, are both Merged. Before starting, check that no file imports `location` from either constants module.
