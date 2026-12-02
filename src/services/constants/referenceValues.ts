// Location values are placeholders pending real business confirmation — see
// discovery-analysis.md's tracked BRD-005 open item ("Location is implied but
// not confirmed"). Not real office/city names; a stand-in list only, until a
// real decision is made and this file is updated with actual values.
export const location: readonly string[] = [
  "Location A",
  "Location B",
  "Location C",
  "Location D",
  "Location E",
  "Location F",
  "Location G",
  "Location H",
];

// Implements application-constants-management.T03 (spec v1.1, AC2/AC6/AC7).
// `location` above stays until T05 removes it; other merged code still
// imports it.

// Office locations for user profiles and job postings (AC7). Still the
// labelled placeholders, until the Product Owner supplies real office names;
// replacing them is an edit to this module only (AC4).
export const officeLocations: readonly string[] = [
  "Location A",
  "Location B",
  "Location C",
  "Location D",
  "Location E",
  "Location F",
  "Location G",
  "Location H",
];

export const locationSetupOptions: readonly string[] = ["Onsite", "Hybrid", "Remote"];

export const transferRequestStatuses: readonly string[] = [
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

export const handoverRiskLevels: readonly string[] = ["Low", "Medium", "High"];

// Every day-based rule is evaluated in this time zone; timestamps are stored
// in UTC (BRD-005 amendment).
export const organisationTimeZone = "Asia/Kolkata";

// Rule values (BRD-010, BRD-011). Their rules are owned by
// receiving-manager-evaluation and transfer-eligibility-rules.
export const onHoldDays = 14;
export const maxDeferralsPerRequest = 3;
export const minimumTenureDays = 90;
export const coolingOffDays = 5;
