import { Schema, model, models, Types } from "mongoose";
import { locationSetupOptions, officeLocations } from "@/services/constants/referenceValues";

export type UserRole = "Employee" | "HR" | "Manager" | "Payroll" | "IT" | "Facilities" | "Admin";

export const USER_ROLES: readonly UserRole[] = ["Employee", "HR", "Manager", "Payroll", "IT", "Facilities", "Admin"];

export interface UserAttributes {
  username: string;
  passwordHash: string;
  role: UserRole;
  // v1.0 field, optional since user-management-console.T08; removed by T18.
  dateOfJoining?: Date | null;
  managerId?: Types.ObjectId | null;
  // v1.0 soft delete, kept until T18; `active` replaces it.
  deletedAt?: Date | null;
  // v1.1 fields (user-management-console.T08).
  email?: string;
  employeeCode?: string;
  name?: string;
  phone?: string;
  jobRoleId?: Types.ObjectId | null;
  departmentId?: Types.ObjectId | null;
  hireDate?: Date | null;
  roleStartDate?: Date | null;
  locationSetup?: string;
  officeLocation?: string;
  roleOverview?: string | null;
  keyResponsibilities?: string[];
  active: boolean;
}

// Field formats from user-management-console.spec.md v1.1 (AC6). Custom
// validators are used instead of Mongoose's `match`, because `match` lets an
// empty string through.
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPLOYEE_CODE_FORMAT = /^[A-Za-z0-9-]{1,20}$/;
const PHONE_FORMAT = /^\+?\d{7,15}$/;

function optionalMatching(format: RegExp) {
  return (value: string | null | undefined) => value == null || format.test(value);
}

const userSchema = new Schema<UserAttributes>({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true, enum: USER_ROLES },
  dateOfJoining: { type: Date },
  managerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: function (this: UserAttributes) {
      return this.role === "Employee";
    },
  },
  deletedAt: { type: Date, default: null },

  // Implements user-management-console.T08 (plan step 8, Data Model). Additive:
  // which fields are required for which role is enforced by the route handlers
  // from T10, and at schema level only from T18, so existing records and
  // other specs' code keep working until then.
  email: {
    type: String,
    lowercase: true,
    validate: { validator: optionalMatching(EMAIL_FORMAT), message: "email is not a valid address" },
  },
  employeeCode: {
    type: String,
    validate: { validator: optionalMatching(EMPLOYEE_CODE_FORMAT), message: "employeeCode must be 1–20 letters, digits or hyphens" },
  },
  name: { type: String, minlength: 1, maxlength: 100 },
  phone: {
    type: String,
    validate: { validator: optionalMatching(PHONE_FORMAT), message: "phone must be 7–15 digits with an optional leading +" },
  },
  jobRoleId: { type: Schema.Types.ObjectId, ref: "JobRole", default: null },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", default: null },
  hireDate: { type: Date, default: null },
  roleStartDate: { type: Date, default: null },
  locationSetup: { type: String, enum: [...locationSetupOptions] },
  officeLocation: { type: String, enum: [...officeLocations] },
  roleOverview: { type: String, maxlength: 2000, default: null },
  keyResponsibilities: {
    type: [String],
    validate: {
      validator: (items: string[]) =>
        items.length <= 20 && items.every((item) => typeof item === "string" && item.length >= 1 && item.length <= 500),
      message: "keyResponsibilities allows up to 20 items of 1–500 characters each",
    },
  },
  active: { type: Boolean, default: true },
});

// Uniqueness regardless of case (AC5). `email` is stored lowercase, so a plain
// unique index is enough for it; `employeeCode` keeps its case and uses a
// case-insensitive collation. Both indexes apply only where the field is
// present, so records created before v1.1 (and other specs' tests that create
// users without these fields) don't collide on a missing value.
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
userSchema.index(
  { employeeCode: 1 },
  {
    unique: true,
    collation: { locale: "en", strength: 2 },
    partialFilterExpression: { employeeCode: { $type: "string" } },
  },
);

// At most one Admin record ever, active or inactive (amended AC15). Replaces
// the v1.0 index scoped to `deletedAt: null`.
userSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: "Admin" } });

export const User = models.User || model<UserAttributes>("User", userSchema);
