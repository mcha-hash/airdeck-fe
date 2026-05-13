import {
  deriveFromSchedule,
  deriveFromAircraft,
  derivePilotInCommand,
  deriveFromWeightBalance,
  hasPicAssigned,
} from "@/lib/flightplan-derive";
import type { Schedule, ScheduleCrew } from "@/services/schedule";
import type { Aircraft } from "@/services/aircraft";
import type { Crew } from "@/services/crew";
import type { WeightBalance } from "@/services/weight-balance";

describe("deriveFromSchedule", () => {
  test("필드 7종을 schedule 응답에서 추출", () => {
    const schedule = {
      id: "s1",
      departureHeliportId: "RKSS",
      arrivalHeliportId: "RKPC",
      etd: "08:30:00",
      flightDate: "2026-05-11",
      aircraftId: "HL1234",
      flightTimeMinutes: 90,
      crew: [{ id: "c1" }, { id: "c2" }] as ScheduleCrew[],
      passengers: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
    } as Schedule;
    expect(deriveFromSchedule(schedule)).toEqual({
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      departureTime: "08:30:00",
      dof: "2026-05-11",
      regMark: "HL1234",
      totalEet: "0130",
      personsOnBoard: 5,
    });
  });

  test("flightTimeMinutes 0/60/90/null 변환", () => {
    expect(
      deriveFromSchedule({ id: "s", flightTimeMinutes: 60 } as Schedule).totalEet
    ).toBe("0100");
    expect(
      deriveFromSchedule({ id: "s", flightTimeMinutes: 0 } as Schedule).totalEet
    ).toBe("0000");
    expect(
      deriveFromSchedule({ id: "s", flightTimeMinutes: undefined } as Schedule)
        .totalEet
    ).toBeUndefined();
  });

  test("schedule null/undefined 안전", () => {
    expect(deriveFromSchedule(undefined)).toEqual({});
    expect(deriveFromSchedule(null)).toEqual({});
  });

  test("personsOnBoard 0 이면 결과에 포함 안 됨", () => {
    const r = deriveFromSchedule({ id: "s" } as Schedule);
    expect(r.personsOnBoard).toBeUndefined();
  });
});

describe("deriveFromAircraft", () => {
  test("cruiseSpeedKt → N+zero-pad(4)", () => {
    expect(
      deriveFromAircraft({ registrationNo: "HL1234", cruiseSpeedKt: 165 } as Aircraft)
    ).toEqual({ cruisingSpeed: "N0165" });
    expect(
      deriveFromAircraft({ registrationNo: "HL1234", cruiseSpeedKt: 80 } as Aircraft)
    ).toEqual({ cruisingSpeed: "N0080" });
  });

  test("cruiseSpeedKt 부재 또는 비양수 → 빈 객체", () => {
    expect(deriveFromAircraft({ registrationNo: "HL1234" } as Aircraft)).toEqual({});
    expect(
      deriveFromAircraft({ registrationNo: "HL1234", cruiseSpeedKt: 0 } as Aircraft)
    ).toEqual({});
    expect(deriveFromAircraft(undefined)).toEqual({});
    expect(deriveFromAircraft(null)).toEqual({});
  });
});

describe("derivePilotInCommand", () => {
  test("schedule.crew 에 crewName 이 이미 있으면 그대로 사용", () => {
    const crew = [
      { crewId: "EMP-001", role: "PIC", crewName: "홍길동" },
    ] as ScheduleCrew[];
    expect(derivePilotInCommand(crew, [])).toEqual({ pilotInCommand: "홍길동" });
  });

  test("schedule.crew 에 crewName 없으면 마스터에서 lookup", () => {
    const crew = [{ crewId: "EMP-001", role: "PIC" }] as ScheduleCrew[];
    const master = [
      { id: "EMP-001", employeeNo: "EMP-001", crewName: "김조종" } as Crew,
    ];
    expect(derivePilotInCommand(crew, master)).toEqual({
      pilotInCommand: "김조종",
    });
  });

  test("PIC 미배정 또는 lookup 실패 시 빈 객체", () => {
    expect(derivePilotInCommand([], [])).toEqual({});
    expect(derivePilotInCommand(undefined, [])).toEqual({});
    expect(
      derivePilotInCommand([{ role: "SIC", crewId: "EMP-002" }] as ScheduleCrew[], [])
    ).toEqual({});
    // 마스터에 없는 사번
    expect(
      derivePilotInCommand(
        [{ role: "PIC", crewId: "EMP-X" }] as ScheduleCrew[],
        [{ id: "EMP-001", employeeNo: "EMP-001", crewName: "김조종" } as Crew]
      )
    ).toEqual({});
  });
});

describe("deriveFromWeightBalance", () => {
  test("load.fuelKg 매핑 (새 nested 스키마)", () => {
    expect(
      deriveFromWeightBalance({ id: "wb1", load: { fuelKg: 800 } } as WeightBalance)
    ).toEqual({ takeoffFuel: 800 });
  });

  test("load.fuelKg 부재 시 빈 객체", () => {
    expect(deriveFromWeightBalance({ id: "wb1" } as WeightBalance)).toEqual({});
    expect(deriveFromWeightBalance({ id: "wb1", load: {} } as WeightBalance)).toEqual({});
    expect(deriveFromWeightBalance(undefined)).toEqual({});
    expect(deriveFromWeightBalance(null)).toEqual({});
  });
});

describe("hasPicAssigned", () => {
  test("PIC role 보유 여부 판정", () => {
    expect(
      hasPicAssigned([{ role: "PIC", crewId: "EMP-001" }] as ScheduleCrew[])
    ).toBe(true);
    expect(
      hasPicAssigned([{ role: "SIC", crewId: "EMP-001" }] as ScheduleCrew[])
    ).toBe(false);
    expect(hasPicAssigned([])).toBe(false);
    expect(hasPicAssigned(undefined)).toBe(false);
  });
});
