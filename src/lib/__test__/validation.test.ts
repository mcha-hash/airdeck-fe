import {
  validateCrewQualification,
  validateAircraftAvailability,
  validateHeliportActive,
  timeRangesOverlap,
  validateCrewAvailability,
  validateAircraftSchedule,
  canTransitSchedule,
  nextScheduleStatuses,
  SCHEDULE_TRANSITIONS,
} from "../validation";

describe("validateCrewQualification (B-001)", () => {
  test("aircraftType 빈 문자열이면 통과", () => {
    expect(validateCrewQualification([], "").ok).toBe(true);
  });

  test("experiences 없으면 실패", () => {
    expect(validateCrewQualification([], "AW139").ok).toBe(false);
    expect(validateCrewQualification(undefined, "AW139").ok).toBe(false);
  });

  test("기종 일치 + verified !== false 이면 통과", () => {
    expect(
      validateCrewQualification(
        [{ aircraftType: "AW139", verified: true }],
        "AW139"
      ).ok
    ).toBe(true);
  });

  test("기종 불일치는 실패", () => {
    expect(
      validateCrewQualification(
        [{ aircraftType: "B412", verified: true }],
        "AW139"
      ).ok
    ).toBe(false);
  });

  test("endDate 가 과거면 실패 (자격 만료)", () => {
    const result = validateCrewQualification(
      [
        {
          aircraftType: "AW139",
          verified: true,
          endDate: "2000-01-01",
        },
      ],
      "AW139"
    );
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("lib.validation.qualificationExpired");
  });
});

describe("validateAircraftAvailability (B-004)", () => {
  test("AVAILABLE 은 통과", () => {
    expect(validateAircraftAvailability({ status: "AVAILABLE" }).ok).toBe(true);
  });

  test("MAINTENANCE / GROUNDED / IN_FLIGHT 는 실패", () => {
    expect(validateAircraftAvailability({ status: "MAINTENANCE" }).ok).toBe(false);
    expect(validateAircraftAvailability({ status: "GROUNDED" }).ok).toBe(false);
    expect(validateAircraftAvailability({ status: "IN_FLIGHT" }).ok).toBe(false);
  });

  test("소문자도 정규화해 판정", () => {
    expect(validateAircraftAvailability({ status: "available" }).ok).toBe(true);
  });

  test("status 누락은 실패", () => {
    expect(validateAircraftAvailability({}).ok).toBe(false);
  });
});

describe("validateHeliportActive (B-017)", () => {
  test("ACTIVE 은 통과, INACTIVE 는 실패", () => {
    expect(validateHeliportActive({ status: "ACTIVE" }).ok).toBe(true);
    expect(validateHeliportActive({ status: "INACTIVE" }).ok).toBe(false);
  });
});

describe("timeRangesOverlap", () => {
  const mk = (s: string, e: string) => ({ start: s, end: e });

  test("완전 분리는 false", () => {
    expect(
      timeRangesOverlap(mk("2026-05-01T09:00", "2026-05-01T10:00"), mk("2026-05-01T10:00", "2026-05-01T11:00"))
    ).toBe(false);
  });

  test("부분 겹침은 true", () => {
    expect(
      timeRangesOverlap(mk("2026-05-01T09:00", "2026-05-01T11:00"), mk("2026-05-01T10:00", "2026-05-01T12:00"))
    ).toBe(true);
  });

  test("완전 포함은 true", () => {
    expect(
      timeRangesOverlap(mk("2026-05-01T09:00", "2026-05-01T12:00"), mk("2026-05-01T10:00", "2026-05-01T11:00"))
    ).toBe(true);
  });
});

describe("validateCrewAvailability (B-002) / validateAircraftSchedule (B-005)", () => {
  const loaded = [
    { id: "s1", crewId: "C1", aircraftId: "A1", start: "2026-05-01T09:00", end: "2026-05-01T10:00" },
    { id: "s2", crewId: "C2", aircraftId: "A1", start: "2026-05-01T11:00", end: "2026-05-01T12:00" },
  ];

  test("충돌 없으면 ok=true, conflicts=[]", () => {
    const r = validateCrewAvailability(
      "C1",
      { start: "2026-05-01T13:00", end: "2026-05-01T14:00" },
      loaded
    );
    expect(r.ok).toBe(true);
    expect(r.conflicts).toHaveLength(0);
  });

  test("충돌 있으면 ok=false + conflicts 반환", () => {
    const r = validateCrewAvailability(
      "C1",
      { start: "2026-05-01T09:30", end: "2026-05-01T10:30" },
      loaded
    );
    expect(r.ok).toBe(false);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0].id).toBe("s1");
  });

  test("excludeScheduleId 로 자기 자신 제외", () => {
    const r = validateCrewAvailability(
      "C1",
      { start: "2026-05-01T09:00", end: "2026-05-01T10:00" },
      loaded,
      "s1"
    );
    expect(r.ok).toBe(true);
  });

  test("aircraft 중복 배정 검사", () => {
    const r = validateAircraftSchedule(
      "A1",
      { start: "2026-05-01T11:30", end: "2026-05-01T12:30" },
      loaded
    );
    expect(r.ok).toBe(false);
    expect(r.conflicts[0].id).toBe("s2");
  });
});

describe("nextScheduleStatuses / canTransitSchedule (B-010~B-014)", () => {
  test("SCHEDULE_TRANSITIONS 기본 전이 표", () => {
    expect(SCHEDULE_TRANSITIONS.PENDING).toContain("PLANNED");
    expect(SCHEDULE_TRANSITIONS.PLANNED).toContain("CONFIRMED");
    expect(SCHEDULE_TRANSITIONS.CONFIRMED).toContain("IN_FLIGHT");
    expect(SCHEDULE_TRANSITIONS.IN_FLIGHT).toContain("FINISHED");
  });

  test("nextScheduleStatuses 입력 정규화 (in-flight → IN_FLIGHT)", () => {
    expect(nextScheduleStatuses("in-flight")).toEqual(["FINISHED"]);
    expect(nextScheduleStatuses("PLANNED")).toEqual(["CONFIRMED", "CANCELED"]);
  });

  test("terminal 상태는 빈 배열", () => {
    expect(nextScheduleStatuses("FINISHED")).toEqual([]);
    expect(nextScheduleStatuses("CANCELED")).toEqual([]);
  });

  test("canTransitSchedule 정상 전이 허용", () => {
    expect(canTransitSchedule("PLANNED", "CONFIRMED")).toBe(true);
    expect(canTransitSchedule("planned", "confirmed")).toBe(true);
  });

  test("canTransitSchedule 역전이 금지", () => {
    expect(canTransitSchedule("CONFIRMED", "PLANNED")).toBe(false);
    expect(canTransitSchedule("FINISHED", "IN_FLIGHT")).toBe(false);
  });
});
