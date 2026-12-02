// Location values are placeholders pending real business confirmation — see
// discovery-analysis.md's tracked BRD-005 open item ("Location is implied but
// not confirmed"). Not real office/city names; a stand-in list only, until a
// real decision is made and this file is updated with actual values.
//
// Deliberately defined independently from src/services/constants/referenceValues.ts
// (the backend module) — per AC5, each layer is its own single source of
// truth; this file must never import from that one, and vice versa.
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

// Implements application-constants-management.T04 (spec v1.1, AC1/AC5/AC6/
// AC7). Every value below is written out here, independently of the backend
// module, per AC5. `location` above stays until T05 removes it; other merged
// client code still uses it.

// Office locations for user profiles and job postings (AC7). Still the
// labelled placeholders, until the Product Owner supplies real office names.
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

// Used by the evaluation screen to stop offering DEFER at the limit
// (receiving-manager-evaluation.AC17). The server enforces the same limit.
export const maxDeferralsPerRequest = 3;
