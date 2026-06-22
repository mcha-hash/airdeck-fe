import {
  reservationSchema,
  scheduleSchema,
  crewSchema,
  passengerSchema,
  dailyFlightLogSchema,
  flattenIssues,
} from "../form-validation";

describe("reservationSchema", () => {
  const valid = {
    companyId: "some-company-uuid",
    startDate: "2026-05-01",
    endDate: "2026-05-02",
  };

  test("valid payload passes", () => {
    expect(reservationSchema.safeParse(valid).success).toBe(true);
  });

  test("startDate > endDate fails with path=endDate", () => {
    const result = reservationSchema.safeParse({
      ...valid,
      startDate: "2026-05-10",
      endDate: "2026-05-01",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.endDate).toBeTruthy();
    }
  });

  test("missing companyId fails", () => {
    const result = reservationSchema.safeParse({
      ...valid,
      companyId: "   ",
    });
    expect(result.success).toBe(false);
  });
});

describe("scheduleSchema", () => {
  const valid = {
    flightDate: "2026-05-01",
    departureHeliportId: "dep-uuid",
    arrivalHeliportId: "arr-uuid",
    aircraftId: "aircraft-uuid",
    etd: "09:00",
    eta: "10:30",
  };

  test("valid payload passes", () => {
    expect(scheduleSchema.safeParse(valid).success).toBe(true);
  });

  test("ETA <= ETD fails with path=eta", () => {
    const result = scheduleSchema.safeParse({
      ...valid,
      etd: "10:00",
      eta: "09:00",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.eta).toBeTruthy();
    }
  });

  test("자정(00:00) 도착은 하루 끝으로 간주해 통과", () => {
    expect(
      scheduleSchema.safeParse({ ...valid, etd: "16:00", eta: "00:00" })
        .success,
    ).toBe(true);
  });

  test("missing arrivalHeliportId fails", () => {
    const result = scheduleSchema.safeParse({
      ...valid,
      arrivalHeliportId: "",
    });
    expect(result.success).toBe(false);
  });

  test("missing aircraftId fails (BE required)", () => {
    const result = scheduleSchema.safeParse({
      ...valid,
      aircraftId: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.aircraftId).toBeTruthy();
    }
  });

  test("etd/eta 비어 있으면 refine 통과", () => {
    const result = scheduleSchema.safeParse({
      flightDate: "2026-05-01",
      departureHeliportId: "dep",
      arrivalHeliportId: "arr",
      aircraftId: "aircraft",
    });
    expect(result.success).toBe(true);
  });
});

describe("crewSchema", () => {
  test("valid minimal payload passes", () => {
    expect(
      crewSchema.safeParse({
        employeeNo: "E001",
        crewName: "홍길동",
      }).success
    ).toBe(true);
  });

  test("invalid email fails", () => {
    const result = crewSchema.safeParse({
      employeeNo: "E001",
      crewName: "홍길동",
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.email).toBeTruthy();
    }
  });

  test("empty email/licenseExpiry 허용", () => {
    const result = crewSchema.safeParse({
      employeeNo: "E001",
      crewName: "홍길동",
      email: "",
      licenseExpiry: "",
    });
    expect(result.success).toBe(true);
  });

  test("BE 응답의 null optional 필드 허용", () => {
    const result = crewSchema.safeParse({
      employeeNo: "E001",
      crewName: "홍길동",
      nameEn: null,
      crewRole: null,
      licenseType: null,
      licenseNo: null,
      licenseExpiry: null,
      medicalExpiry: null,
      phone: null,
      email: null,
      birthDate: null,
      totalFlightHours: null,
      hireDate: null,
      weightKg: null,
    });
    expect(result.success).toBe(true);
  });
});

describe("passengerSchema", () => {
  const valid = {
    passengerName: "홍길동",
    email: "hong@example.com",
  };

  test("valid minimal payload passes", () => {
    expect(passengerSchema.safeParse(valid).success).toBe(true);
  });

  test("missing email fails (PK required)", () => {
    const result = passengerSchema.safeParse({ passengerName: "홍길동" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.email).toBeTruthy();
    }
  });

  test("empty email fails", () => {
    const result = passengerSchema.safeParse({ ...valid, email: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.email).toBeTruthy();
    }
  });

  test("invalid email format fails", () => {
    const result = passengerSchema.safeParse({
      ...valid,
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = flattenIssues(result.error.issues);
      expect(flat.email).toContain("형식");
    }
  });

  test("missing passengerName fails", () => {
    const result = passengerSchema.safeParse({
      ...valid,
      passengerName: "   ",
    });
    expect(result.success).toBe(false);
  });
});

describe("dailyFlightLogSchema", () => {
  test("valid payload passes", () => {
    expect(
      dailyFlightLogSchema.safeParse({
        date: "2026-05-01",
        modifier: "Captain Kim",
      }).success
    ).toBe(true);
  });

  test("empty date fails", () => {
    const result = dailyFlightLogSchema.safeParse({
      date: "",
      modifier: "Captain Kim",
    });
    expect(result.success).toBe(false);
  });
});

describe("flattenIssues", () => {
  test("동일 path 는 첫 메시지만 반영", () => {
    const flat = flattenIssues([
      { path: ["a"], message: "first" },
      { path: ["a"], message: "second" },
      { path: ["b"], message: "b-msg" },
    ]);
    expect(flat).toEqual({ a: "first", b: "b-msg" });
  });
});
