import fs from "fs";
import path from "path";
import {
  officeLocations,
  locationSetupOptions,
  transferRequestStatuses,
  handoverRiskLevels,
  maxDeferralsPerRequest,
} from "@/shared/constants/referenceValues";

// Tests for application-constants-management.T04 (spec v1.1). The `location`
// tests from T02 are re-pointed at `officeLocations` here (UT01, AC4), per
// T04's task line — `location` itself stays exported until T05 removes it.
// QA rows: test_cases/application-constants-management.test_cases.md
// (QT08, QT12–QT15, QT17, QT18 frontend side). QT16 (time zone) is
// backend-only per the plan; QT02 is an Open QA Question; QT06 is a
// source-editing process, not a runtime check.

const PLACEHOLDER_OFFICE_LOCATIONS = [
  "Location A",
  "Location B",
  "Location C",
  "Location D",
  "Location E",
  "Location F",
  "Location G",
  "Location H",
];

const V1_1_STATUSES = [
  "Pending: Manager",
  "Pending: Receiving Manager",
  "On Hold",
  "Pending: HR",
  "Pending: Payroll, IT, Facilities",
  "Pending: Transfer",
  "Rejected",
  "Withdrawn",
  "Completed",
  "Cancelled – Employee Inactive",
];

describe("frontend referenceValues — officeLocations (application-constants-management.AC1/UT01, re-pointed 2026-12-03)", () => {
  it("exports the office-location set (UT01)", () => {
    expect(officeLocations).toEqual(PLACEHOLDER_OFFICE_LOCATIONS);
  });

  it("resolves to the identical value set wherever it is imported (QT08)", async () => {
    const importedAgain = await import("@/shared/constants/referenceValues");
    expect(Array.isArray(importedAgain.officeLocations)).toBe(true);
    expect(importedAgain.officeLocations).toBe(officeLocations);
  });
});

describe("frontend referenceValues — application-constants-management.AC3: never defines department or jobRole", () => {
  it("does not export a department or jobRole key", async () => {
    const referenceValuesModule: Record<string, unknown> = await import("@/shared/constants/referenceValues");
    expect(Object.prototype.hasOwnProperty.call(referenceValuesModule, "department")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(referenceValuesModule, "jobRole")).toBe(false);
  });
});

// Re-pointed from `location` 2026-12-03 (UT04 now names the office-location
// list).
describe("frontend referenceValues — application-constants-management.AC4", () => {
  it("officeLocations is a plain array (structural evidence that no separate registration step exists)", () => {
    expect(Array.isArray(officeLocations)).toBe(true);
  });
});

// AC5 ("each layer is independently authoritative... not generated from, or
// synchronized against, one shared definition") is a structural/architectural
// property, not a runtime behavior — verified by reading this module's own
// source text and confirming it contains no import of the backend module,
// rather than by any output the two modules produce (which currently happen
// to match, but that's incidental, not enforced).
describe("frontend referenceValues — application-constants-management.AC5/UT05: independently authoritative", () => {
  it("does not import from the backend constants module", () => {
    const sourcePath = path.join(__dirname, "referenceValues.ts");
    const source = fs.readFileSync(sourcePath, "utf8");
    // Matches an actual import/require statement referencing the backend
    // module's path, not a mere textual mention (e.g., in an explanatory
    // comment) — the file legitimately names that path in a comment.
    expect(source).not.toMatch(/(?:import|require)\s*\(?[^;\n]*services\/constants\/referenceValues/);
  });
});

describe("frontend referenceValues — application-constants-management.AC6/UT07", () => {
  it("location setup is exactly Onsite, Hybrid, Remote", () => {
    expect([...(locationSetupOptions ?? [])].sort()).toEqual(["Hybrid", "Onsite", "Remote"]);
  });

  it("transfer status list is exactly the ten v1.1 statuses", () => {
    expect([...(transferRequestStatuses ?? [])].sort()).toEqual([...V1_1_STATUSES].sort());
  });
});

describe("frontend referenceValues — application-constants-management.AC6/UT10 (frontend side)", () => {
  it("handover risk levels are exactly Low, Medium, High", () => {
    expect([...(handoverRiskLevels ?? [])].sort()).toEqual(["High", "Low", "Medium"]);
  });
});

// AC6 states the value (3); the plan places it in the frontend module too, so
// the evaluation screen can hide DEFER at the limit (receiving-manager-
// evaluation.AC17). No dedicated UT row names the frontend side.
describe("frontend referenceValues — application-constants-management.AC6: maximum deferrals (frontend side)", () => {
  it("maximum deferrals per request is the number 3 (AC6; QT15 frontend side)", () => {
    expect(typeof maxDeferralsPerRequest).toBe("number");
    expect(maxDeferralsPerRequest).toBe(3);
  });
});

describe("frontend referenceValues — application-constants-management.AC6 QA rows (QT12–QT14, QT17)", () => {
  it("the status list has ten distinct values, none repeated (QT12)", () => {
    expect(transferRequestStatuses?.length).toBe(10);
    expect(new Set(transferRequestStatuses ?? []).size).toBe(10);
  });

  it("uses the en-dash form of Cancelled – Employee Inactive, not a plain-hyphen variant (QT13)", () => {
    expect(transferRequestStatuses?.includes("Cancelled – Employee Inactive")).toBe(true);
    expect(transferRequestStatuses?.includes("Cancelled - Employee Inactive")).toBe(false);
  });

  it("the On Hold status label is exactly 'On Hold' (QT14)", () => {
    expect(transferRequestStatuses?.includes("On Hold")).toBe(true);
  });

  it("location setup and handover risk levels hold no values beyond the three listed (QT17)", () => {
    expect(locationSetupOptions?.length).toBe(3);
    expect(handoverRiskLevels?.length).toBe(3);
    expect(locationSetupOptions ?? []).not.toContain("Office");
    expect(handoverRiskLevels ?? []).not.toContain("Critical");
  });
});

describe("frontend referenceValues — application-constants-management.AC7 (UT08; QT18 frontend side)", () => {
  it("the office-location list is the labelled placeholders Location A to Location H (UT08)", () => {
    expect(officeLocations).toEqual(PLACEHOLDER_OFFICE_LOCATIONS);
  });

  it("the frontend office-location list holds exactly 8 entries (QT18)", () => {
    expect(officeLocations?.length).toBe(8);
  });
});
