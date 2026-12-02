import {
  officeLocations,
  locationSetupOptions,
  transferRequestStatuses,
  handoverRiskLevels,
  organisationTimeZone,
  onHoldDays,
  maxDeferralsPerRequest,
  minimumTenureDays,
  coolingOffDays,
} from "@/services/constants/referenceValues";

// Tests for application-constants-management.T03 (spec v1.1). The `location`
// tests from T01 are re-pointed at `officeLocations` here (UT02, AC4), per
// T03's task line — `location` itself stays exported until T05 removes it.
// QA rows: test_cases/application-constants-management.test_cases.md
// (QT09, QT12–QT18). QT10/QT11 are Open QA Questions and are not tested.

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

describe("backend referenceValues — officeLocations (application-constants-management.AC2/UT02, re-pointed 2026-12-03)", () => {
  it("exports the office-location set (UT02)", () => {
    expect(officeLocations).toEqual(PLACEHOLDER_OFFICE_LOCATIONS);
  });

  it("accepts a value that is a member of the set (UT02)", () => {
    expect(officeLocations?.includes("Location A")).toBe(true);
  });

  it("does not contain a value outside the set, so a consumer can reject it (UT02; QT09)", () => {
    expect(officeLocations?.includes("Not A Real Location")).toBe(false);
  });
});

describe("backend referenceValues — application-constants-management.AC3: never defines department or jobRole", () => {
  it("does not export a department or jobRole key", async () => {
    const referenceValuesModule: Record<string, unknown> = await import("@/services/constants/referenceValues");
    expect(Object.prototype.hasOwnProperty.call(referenceValuesModule, "department")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(referenceValuesModule, "jobRole")).toBe(false);
  });
});

// AC4 ("adding a value requires only editing this module's source and
// redeploying — no other change required") isn't a runtime action a test can
// execute; this test instead confirms the structural property that makes it
// true: `officeLocations` is a plain array, not a type union or a value
// requiring separate registration elsewhere. Re-pointed from `location`
// 2026-12-03 (UT04 now names the office-location list).
describe("backend referenceValues — application-constants-management.AC4", () => {
  it("officeLocations is a plain array (structural evidence that no separate registration step exists)", () => {
    expect(Array.isArray(officeLocations)).toBe(true);
  });
});

describe("backend referenceValues — application-constants-management.AC6/UT06", () => {
  it("location setup is exactly Onsite, Hybrid, Remote", () => {
    expect([...(locationSetupOptions ?? [])].sort()).toEqual(["Hybrid", "Onsite", "Remote"]);
  });

  it("transfer status list is exactly the ten v1.1 statuses", () => {
    expect([...(transferRequestStatuses ?? [])].sort()).toEqual([...V1_1_STATUSES].sort());
  });

  it("organisation time zone is Asia/Kolkata", () => {
    expect(organisationTimeZone).toBe("Asia/Kolkata");
  });

  it("On Hold length is 14 days", () => {
    expect(onHoldDays).toBe(14);
  });

  it("maximum deferrals per request is 3", () => {
    expect(maxDeferralsPerRequest).toBe(3);
  });

  it("minimum tenure in current role is 90 days", () => {
    expect(minimumTenureDays).toBe(90);
  });

  it("cooling-off period is 5 days", () => {
    expect(coolingOffDays).toBe(5);
  });
});

describe("backend referenceValues — application-constants-management.AC6 QA rows (QT12–QT17)", () => {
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

  it("the four rule values are numbers, not strings (QT15)", () => {
    expect(typeof onHoldDays).toBe("number");
    expect(typeof maxDeferralsPerRequest).toBe("number");
    expect(typeof minimumTenureDays).toBe("number");
    expect(typeof coolingOffDays).toBe("number");
  });

  it("the time zone is a string accepted by the built-in date formatting API (QT16)", () => {
    expect(typeof organisationTimeZone).toBe("string");
    expect(() => new Intl.DateTimeFormat("en-US", { timeZone: organisationTimeZone })).not.toThrow();
  });

  it("location setup and handover risk levels hold no values beyond the three listed (QT17)", () => {
    expect(locationSetupOptions?.length).toBe(3);
    expect(handoverRiskLevels?.length).toBe(3);
    expect(locationSetupOptions ?? []).not.toContain("Office");
    expect(handoverRiskLevels ?? []).not.toContain("Critical");
  });
});

describe("backend referenceValues — application-constants-management.AC6/UT10 (backend side)", () => {
  it("handover risk levels are exactly Low, Medium, High", () => {
    expect([...(handoverRiskLevels ?? [])].sort()).toEqual(["High", "Low", "Medium"]);
  });
});

describe("backend referenceValues — application-constants-management.AC7 (UT08; QT18 backend side)", () => {
  it("the office-location list is the labelled placeholders Location A to Location H (UT08)", () => {
    expect(officeLocations).toEqual(PLACEHOLDER_OFFICE_LOCATIONS);
  });

  it("the backend office-location list holds exactly 8 entries (QT18)", () => {
    expect(officeLocations?.length).toBe(8);
  });
});
