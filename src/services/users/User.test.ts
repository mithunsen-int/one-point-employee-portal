import { startTestDatabase, stopTestDatabase, clearTestDatabase } from "@/test-utils/mongoServer";
import { User } from "@/services/users/User";

beforeAll(async () => {
  await startTestDatabase();
  await User.init(); // Mongoose builds indexes asynchronously; wait so uniqueness is actually enforced below.
}, 60000);

afterEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

// Base fields valid under both the v1.0 and v1.1 schemas, so the tests below
// fail only on the v1.1 rule they target. `dateOfJoining` stays here until
// user-management-console.T18 removes the field.
function baseUser(overrides: Record<string, unknown> = {}) {
  return {
    username: `user-${Math.random().toString(36).slice(2, 10)}`,
    passwordHash: "hash",
    role: "HR",
    dateOfJoining: new Date(),
    ...overrides,
  };
}

describe("Users schema — required fields (plan Data Model)", () => {
  // Rewritten 2026-12-03 by user-management-console.T08: v1.0 required
  // `dateOfJoining`; v1.1 replaces it with `hireDate`/`roleStartDate`, so it is
  // optional until T18 removes it (spec Status note; plan step 8).
  it("does not require dateOfJoining (v1.1)", async () => {
    const user = new User({ username: "jane.doe", passwordHash: "hash", role: "HR" });
    await expect(user.validate()).resolves.toBeUndefined();
  });

  it("requires managerId when role is Employee", async () => {
    const user = new User({
      username: "jane.doe",
      passwordHash: "hash",
      role: "Employee",
      dateOfJoining: new Date(),
    });
    await expect(user.validate()).rejects.toThrow();
  });

  it("does not require managerId for a non-Employee role", async () => {
    const user = new User({
      username: "jane.doe",
      passwordHash: "hash",
      role: "HR",
      dateOfJoining: new Date(),
    });
    await expect(user.validate()).resolves.toBeUndefined();
  });

  it("rejects a role outside the 7 known values (QT10)", async () => {
    const user = new User({
      username: "jane.doe",
      passwordHash: "hash",
      role: "SuperAdmin",
      dateOfJoining: new Date(),
    });
    await expect(user.validate()).rejects.toThrow();
  });
});

describe("Users schema — username uniqueness (user-management-console.AC5/UT06)", () => {
  it("rejects a second user with a duplicate username at the database level", async () => {
    await User.create({ username: "jane.doe", passwordHash: "hash1", role: "HR", dateOfJoining: new Date() });

    await expect(
      User.create({ username: "jane.doe", passwordHash: "hash2", role: "IT", dateOfJoining: new Date() }),
    ).rejects.toThrow();
  });
});

describe("Users schema — email and employee code uniqueness (user-management-console.AC5)", () => {
  it("stores email in lowercase (UT21; QT31)", async () => {
    const created = await User.create(baseUser({ email: "Jane.Doe@Example.com" }));
    const stored = await User.findById(created._id).lean<{ email?: string }>();
    expect(stored?.email).toBe("jane.doe@example.com");
  });

  it("rejects an email differing only in letter case from an existing one (UT21; QT31)", async () => {
    await User.create(baseUser({ email: "a@x.com" }));
    await expect(User.create(baseUser({ email: "A@X.com" }))).rejects.toThrow();
  });

  it("rejects an employee code differing only in letter case from an existing one (QT32)", async () => {
    await User.create(baseUser({ employeeCode: "EMP-01" }));
    await expect(User.create(baseUser({ employeeCode: "emp-01" }))).rejects.toThrow();
  });

  it("rejects reusing the email of an inactive user (QT33)", async () => {
    await User.create(baseUser({ email: "former@x.com", active: false }));
    await expect(User.create(baseUser({ email: "former@x.com" }))).rejects.toThrow();
  });

  it("rejects editing a user's email to another user's email in different letter case (QT34)", async () => {
    await User.create(baseUser({ email: "taken@x.com" }));
    const other = await User.create(baseUser({ email: "mine@x.com" }));
    await expect(
      User.updateOne({ _id: other._id }, { $set: { email: "TAKEN@x.com" } }, { runValidators: true }),
    ).rejects.toThrow();
  });
});

describe("Users schema — field formats (user-management-console.AC6)", () => {
  it.each(["1234567", "123456789012345", "+123456789012345"])("accepts and saves phone %s (QT35)", async (phone) => {
    const created = await User.create(baseUser({ phone }));
    const stored = await User.findById(created._id).lean<{ phone?: string }>();
    expect(stored?.phone).toBe(phone);
  });

  it.each(["123456", "1234567890123456", "++1234567", "12345abc"])("rejects phone %s (QT35)", async (phone) => {
    await expect(new User(baseUser({ phone })).validate()).rejects.toThrow();
  });

  it("accepts and saves a 20-character employee code (QT36)", async () => {
    const employeeCode = "A1-B2-C3-D4-E5-F6-G7".slice(0, 20);
    const created = await User.create(baseUser({ employeeCode }));
    const stored = await User.findById(created._id).lean<{ employeeCode?: string }>();
    expect(stored?.employeeCode).toBe(employeeCode);
  });

  it.each(["A".repeat(21), "EMP_01", ""])("rejects employee code %p (QT36)", async (employeeCode) => {
    await expect(new User(baseUser({ employeeCode })).validate()).rejects.toThrow();
  });

  it("accepts and saves a 100-character name (QT37)", async () => {
    const name = "N".repeat(100);
    const created = await User.create(baseUser({ name }));
    const stored = await User.findById(created._id).lean<{ name?: string }>();
    expect(stored?.name).toBe(name);
  });

  it.each(["N".repeat(101), ""])("rejects name of length %#: 101 characters, then empty (QT37)", async (name) => {
    await expect(new User(baseUser({ name })).validate()).rejects.toThrow();
  });

  it("accepts and saves a 2,000-character role overview, rejects 2,001 (QT38)", async () => {
    const roleOverview = "R".repeat(2000);
    const created = await User.create(baseUser({ roleOverview }));
    const stored = await User.findById(created._id).lean<{ roleOverview?: string }>();
    expect(stored?.roleOverview).toBe(roleOverview);
    await expect(new User(baseUser({ roleOverview: "R".repeat(2001) })).validate()).rejects.toThrow();
  });

  it("accepts and saves 20 key responsibilities with a 500-character item (QT39)", async () => {
    const keyResponsibilities = [...Array.from({ length: 19 }, (_, i) => `Item ${i + 1}`), "K".repeat(500)];
    const created = await User.create(baseUser({ keyResponsibilities }));
    const stored = await User.findById(created._id).lean<{ keyResponsibilities?: string[] }>();
    expect(stored?.keyResponsibilities).toEqual(keyResponsibilities);
  });

  it.each([
    ["21 items", Array.from({ length: 21 }, (_, i) => `Item ${i + 1}`)],
    ["an item of 501 characters", ["K".repeat(501)]],
    ["an empty item", [""]],
  ])("rejects key responsibilities with %s (QT39)", async (_label, keyResponsibilities) => {
    await expect(new User(baseUser({ keyResponsibilities })).validate()).rejects.toThrow();
  });

  it("accepts and saves a listed location setup and office location (QT40)", async () => {
    const created = await User.create(baseUser({ locationSetup: "Onsite", officeLocation: "Location A" }));
    const stored = await User.findById(created._id).lean<{ locationSetup?: string; officeLocation?: string }>();
    expect(stored?.locationSetup).toBe("Onsite");
    expect(stored?.officeLocation).toBe("Location A");
  });

  it("rejects a location setup of 'Office' and an office location not on the list (QT40)", async () => {
    await expect(new User(baseUser({ locationSetup: "Office" })).validate()).rejects.toThrow();
    await expect(new User(baseUser({ officeLocation: "Mars" })).validate()).rejects.toThrow();
  });

  it.each(["a@", "a.b"])("rejects malformed email %s (QT41)", async (email) => {
    await expect(new User(baseUser({ email })).validate()).rejects.toThrow();
  });
});

// Added 2026-12-03, before T08's implementation: T08's prompt lists the
// `active` default among its schema tests (plan Data Model: `active`, default
// true, replacing `deletedAt`). Missed in the first Red pass, added here so it
// is still written and seen failing before the implementation.
describe("Users schema — active flag (plan Data Model; spec AC8's active status)", () => {
  it("defaults active to true for a new user", async () => {
    const created = await User.create(baseUser());
    const stored = await User.findById(created._id).lean<{ active?: boolean }>();
    expect(stored?.active).toBe(true);
  });
});

describe("Users schema — at most one Admin, ever (user-management-console.AC15)", () => {
  it("rejects creating a second Admin while one already exists (UT18)", async () => {
    await User.create({ username: "admin1", passwordHash: "hash1", role: "Admin", dateOfJoining: new Date() });

    await expect(
      User.create({ username: "admin2", passwordHash: "hash2", role: "Admin", dateOfJoining: new Date() }),
    ).rejects.toThrow();
  });

  // Rewritten 2026-12-03 by user-management-console.T08. v1.0 allowed a new
  // Admin once the previous one was soft-deleted; amended AC15 says an Admin
  // that has ever existed, active or inactive, blocks another (QT53, which
  // replaces QT22).
  it("rejects a second Admin even when the existing Admin record is inactive (QT53)", async () => {
    await User.create({
      username: "admin1",
      passwordHash: "hash1",
      role: "Admin",
      dateOfJoining: new Date(),
      active: false,
      deletedAt: new Date(),
    });

    await expect(
      User.create({ username: "admin2", passwordHash: "hash2", role: "Admin", dateOfJoining: new Date() }),
    ).rejects.toThrow();
  });

  it("lets exactly one of two simultaneous Admin creations succeed (QT21)", async () => {
    const results = await Promise.allSettled([
      User.create({ username: "admin1", passwordHash: "hash1", role: "Admin", dateOfJoining: new Date() }),
      User.create({ username: "admin2", passwordHash: "hash2", role: "Admin", dateOfJoining: new Date() }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
});
