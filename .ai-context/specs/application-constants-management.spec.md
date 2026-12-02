# Spec: Centralized Application Constants Management

## Spec ID

application-constants-management

## Status

In Development

*(v1.1: `T03` and `T04` Merged 2026-12-03 (Gate 2, Test Reviewer); `AC1`–`AC7` met on both layers. `T05` (`AC8`) Not Started, blocked until the `internal-transfer-workflow` step-19 and `stakeholder-panel-ui` step-13 tasks are Merged.)*

*(v1.1 tasks `T03`–`T05` appended 2026-12-02 in Append mode — `tasks/application-constants-management.tasks.md`.)*

*(Plan reviewed 2026-12-02 by Test Reviewer — Constitution Check confirmed, no open gap. `plans/application-constants-management.plan.md`.)*

*(v1.1 plan amendment drafted 2026-12-02 — `plans/application-constants-management.plan.md`, Sequencing steps 3–5. Awaiting plan review.)*

*(v1.1 amendment Gate 1 re-confirmed: Approved by Test Reviewer, 2026-12-02 — see `gate-reviews/gate1-review-application-constants-management.md`, Round 2.)*

*(Reopened `In QA` → `In Peer Review` on 2026-12-02 for change request `user-profile-department-alignment`, following the 2026-12-02 amendment of BRD-005. Everything marked "Amended 2026-12-02" or "New 2026-12-02" below needs Gate 1 re-confirmation by a named reviewer. Unmarked items are unchanged from v1.0.*

*Merged `T01`–`T02` stay as they are until new tasks implement v1.1. Merged behaviour that v1.1 changes, which new tasks must update along with its tests: the `location` export is renamed to the office-location list, and is no longer used by transfer requests.)*

## Linked BRD

.ai-context/BRD.md#BRD-005

## Intent

Every static reference value in the system, except Department/BU and Job Role (owned by `org-structure-management`), must be defined in exactly one place per layer: a dedicated, single-source JavaScript module in the frontend codebase and a separate dedicated module in the backend codebase.
- **No duplication.** No reference value is ever hardcoded or duplicated across files.
- **Code change only.** Changing a value requires only a code change and redeployment, never a runtime or admin action.
- **What's in them now.** As of the BRD-005 amendment, the modules hold:
  - the location setup values and the office-location list;
  - the full transfer status list;
  - the organisation time zone;
  - the numeric rule values (On Hold length, deferral limit, minimum tenure, cooling-off period).

*(Amended 2026-12-02. v1.0 named only Location, as an implied example.)*

## Context

- **Builds on:** `.ai-context/architecture.md`. There is no service or API module; this is a codebase-organization requirement realized as plain JavaScript modules in each layer, not a runtime component.
- **Non-blocking contrast note** (no functional dependency either way): `.ai-context/specs/org-structure-management.spec.md` — Departments/BUs and Job Roles are the explicit exception, owned there instead. Neither spec's implementation depends on the other; this note exists only so the two aren't conflated.
- **Consumers (Amended 2026-12-02)** — each imports the modules directly, never through an API:
  - `user-management-console` — location setup and office location on user profiles.
  - `internal-job-postings` — the same two values on postings.
  - `internal-transfer-workflow` — the status list and the time zone.
  - the specs still to be drafted for BRD-010 (On Hold length, deferral limit) and BRD-011 (minimum tenure, cooling-off period, time zone).

  The transfer request's Location field, v1.0's only named consumer, is removed by the BRD-001 amendment. None of these consumers blocks this spec.
- **API contract (if consuming an external one):** None. This feature exposes no API and consumes none.

No API Contract section is included, because this feature has no API surface (per #11.3's conditional rule). Consumers import the modules directly, in-process.

## Acceptance Criteria

1. application-constants-management.AC1 — Given a reference value used anywhere in the frontend (e.g., location setup or office-location options), it is defined in exactly one dedicated frontend constants module, and never hardcoded or duplicated in a component, hook or another file.
   *(Amended 2026-12-02: example changed from Location.)*
2. application-constants-management.AC2 — Given a reference value used anywhere in the backend (e.g., validating a submitted office location, or the 90-day minimum tenure), it is defined in exactly one dedicated backend constants module, and never hardcoded or duplicated in a route handler, service, schema or another file.
   *(Amended 2026-12-02: example changed from Location; "schema" added, since status lists currently live in a Mongoose schema file.)*
3. application-constants-management.AC3 — Given Department/BU or Job Role values, they are never defined in either constants module. Those remain owned exclusively by `org-structure-management`.
4. application-constants-management.AC4 — Given a reference value needs to change (add, remove, or edit an option), the only required action is editing the relevant module's source and redeploying. No database migration, no runtime config file edit, and no admin-facing UI action exists for this.
5. application-constants-management.AC5 — Given the frontend and backend constants modules, each is independently authoritative for its own layer. This spec does not require them to be generated from, or synchronized against, one shared definition. _(Per BRD-005's own open item, this is the assumed reading absent confirmation otherwise.)_
6. application-constants-management.AC6 — Given the constants modules, they define these values, each in the module of every layer that uses it *(New 2026-12-02)*:
   - **location setup:** exactly `Onsite`, `Hybrid`, `Remote`;
   - **the office-location list** (see `AC7`);
   - **the transfer status list:** exactly `Pending: Manager`, `Pending: Receiving Manager`, On Hold, `Pending: HR`, `Pending: Payroll, IT, Facilities`, `Pending: Transfer`, `Rejected`, `Withdrawn`, `Completed`, `Cancelled – Employee Inactive` (On Hold's exact label is set by the BRD-010 spec);
   - **the organisation time zone:** `Asia/Kolkata`;
   - **On Hold length:** 14 days;
   - **maximum deferrals per request:** 3;
   - **handover risk levels:** exactly `Low`, `Medium`, `High` *(added 2026-12-02 from BRD-010's resolved gaps)*;
   - **minimum tenure in current role:** 90 days;
   - **cooling-off period:** 5 days.
7. application-constants-management.AC7 — Given the office-location list, it is the existing `location` list, renamed. Its values stay the labelled placeholders "Location A" to "Location H" until the Product Owner supplies real office names. Replacing them changes only the constants modules, under `AC4`. *(New 2026-12-02)*
8. application-constants-management.AC8 — Given the constants modules, they no longer define a transfer-request Location value set, because transfer requests no longer carry a Location (BRD-001 amendment). *(New 2026-12-02)*

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
| --- | --- | --- | --- |
| application-constants-management.UT01 | AC1 | Import the frontend constants module's office-location export *(amended 2026-12-02: was Location)* | Returns the expected, complete set of values |
| application-constants-management.UT02 | AC2 | Import the backend constants module's office-location export and validate a submitted value against it *(amended 2026-12-02)* | Valid value accepted; value outside the set rejected |
| application-constants-management.UT03 | AC3 | Inspect both constants modules for `department` or `jobRole` keys | Absent from both |
| application-constants-management.UT04 | AC4 | Add a new office-location option by editing the module source *(amended 2026-12-02)* | New value available after redeploy; no other change required |
| application-constants-management.UT05 | AC5 | Compare frontend and backend office-location sets after independently editing only one module *(amended 2026-12-02)* | No automatic sync occurs |
| application-constants-management.UT06 | AC6 | Import the backend module's location setup, status list, time zone and the four numeric values | Exactly the values listed in AC6 |
| application-constants-management.UT07 | AC6 | Import the frontend module's location setup and status list | Exactly the values listed in AC6 |
| application-constants-management.UT08 | AC7 | Import the office-location list | "Location A" to "Location H" |
| application-constants-management.UT09 | AC8 | Inspect both modules for a transfer-request Location export | Absent |
| application-constants-management.UT10 | AC6 | Import both modules' handover risk levels | Exactly `Low`, `Medium`, `High` |

## Explicitly Out of Scope

- **Departments/BUs and Job Roles.** Explicitly excluded; owned entirely by `org-structure-management` (BRD-004/BRD-005 contrast).
- **Any runtime or admin-facing update path** for these values. Explicitly excluded by BRD-005's Business Need, and confirmed by its 2026-12-02 amendment (no Admin settings screen). All changes go through code change and redeployment.
- **Synchronization or generation tooling** to keep the frontend and backend modules consistent. Not stated in BRD-005. Per `AC5`, each module is independently authoritative, and this spec does not build a mechanism to stop the two from drifting apart.
- ~~The complete enumerated list of which reference values belong in these modules beyond Location.~~ *(Resolved 2026-12-02 by BRD-005's amendment; see `AC6`. Future additions still follow `AC1`, `AC2` and `AC4`.)*
- **Lint/validation tooling** to detect a hardcoded duplicate value outside these modules. Not stated in BRD-005; a plan-stage/tooling decision, not a spec-level acceptance criterion.
- **The real office-location names.** Not yet supplied by the Product Owner (`AC7`). *(New 2026-12-02)*
- **How the numeric values are applied** (e.g. how a 14-day hold expires, or how cooling-off is counted). This spec only fixes where the values are defined. Their rules are owned by the BRD-010 and BRD-011 specs. *(New 2026-12-02)*

## Non-Functional Constraints (from constitution.md)

- **Database vs. code.** Departments/BUs and Job Roles are DB-backed CRUD entities; all other static reference values are codebase-defined constants. A plan may not blur this distinction (Architectural Constraints).
- **No new datastore or service.** The constants live in code, not MongoDB or a runtime file (Architectural Constraints).
- **No personal data.** No employee personal data is involved, so there is no PII-in-logs concern (Security Posture).
- **No authorization.** No authentication or authorization applies to this feature, because there is no API surface for `rbac-api-security` to gate (Security Posture — an explicit absence, not an oversight).
- **No invented numbers.** constitution.md states no numeric coverage floor and no numeric latency or availability targets yet, and this spec does not invent any (Non-Functional Baselines). The numeric values in `AC6` are business rule values from BRD-005/010/011, not NFR targets.
