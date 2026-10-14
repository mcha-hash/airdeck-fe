import {
  deriveFromSchedule,
  deriveFromAircraft,
  derivePilotInCommand,
  deriveFromWeightBalance,
  hasPicAssigned,
  previousFlightplanCandidates,
  currentFlightOverride,
} from "@/lib/flightplan-derive";
import type { Flightplan } from "@/services/flightplan";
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
      { crewId: "EMP-001", role: "C", crewName: "홍길동" },
    ] as ScheduleCrew[];
    expect(derivePilotInCommand(crew, [])).toEqual({ pilotInCommand: "홍길동" });
  });

  test("schedule.crew 에 crewName 없으면 마스터에서 lookup", () => {
    const crew = [{ crewId: "EMP-001", role: "C" }] as ScheduleCrew[];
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
      derivePilotInCommand([{ role: "F", crewId: "EMP-002" }] as ScheduleCrew[], [])
    ).toEqual({});
    // 마스터에 없는 사번
    expect(
      derivePilotInCommand(
        [{ role: "C", crewId: "EMP-X" }] as ScheduleCrew[],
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
      hasPicAssigned([{ role: "C", crewId: "EMP-001" }] as ScheduleCrew[])
    ).toBe(true);
    expect(
      hasPicAssigned([{ role: "F", crewId: "EMP-001" }] as ScheduleCrew[])
    ).toBe(false);
    expect(hasPicAssigned([])).toBe(false);
    expect(hasPicAssigned(undefined)).toBe(false);
  });
});

describe("previousFlightplanCandidates", () => {
  const fpl = (p: Partial<Flightplan>) => p as Flightplan;
  const current = { scheduleId: "now", departure: "RKSS", destination: "RKBE" };

  test("출발·도착이 같은 다른 스케줄만, 스케줄당 최신 버전 1건, 운항일 최신순", () => {
    const list = [
      fpl({ scheduleId: "a", version: 1, dof: "2026-09-01", departureAerodrome: "RKSS", destinationAerodrome: "RKBE", route: "OLD" }),
      fpl({ scheduleId: "a", version: 2, dof: "2026-09-01", departureAerodrome: "RKSS", destinationAerodrome: "RKBE", route: "NEW" }),
      fpl({ scheduleId: "b", version: 1, dof: "2026-09-05", departureAerodrome: "RKSS", destinationAerodrome: "RKBE" }),
      fpl({ scheduleId: "c", version: 1, dof: "2026-09-09", departureAerodrome: "RKSS", destinationAerodrome: "RKPC" }),
      fpl({ scheduleId: "now", version: 1, dof: "2026-09-10", departureAerodrome: "RKSS", destinationAerodrome: "RKBE" }),
    ];
    const result = previousFlightplanCandidates(list, current);
    expect(result.map((f) => f.scheduleId)).toEqual(["b", "a"]);
    expect(result[1].route).toBe("NEW");
  });

  test("최대 20건까지만 돌려준다", () => {
    const list = Array.from({ length: 25 }, (_, i) =>
      fpl({
        scheduleId: `s${i}`,
        dof: `2026-09-${String(i + 1).padStart(2, "0")}`,
        departureAerodrome: "RKSS",
        destinationAerodrome: "RKBE",
      }),
    );
    const result = previousFlightplanCandidates(list, current);
    expect(result).toHaveLength(20);
    expect(result[0].scheduleId).toBe("s24");
  });

  test("현재 출발·도착을 모르면 후보 없음", () => {
    expect(
      previousFlightplanCandidates(
        [fpl({ scheduleId: "a", departureAerodrome: "RKSS", destinationAerodrome: "RKBE" })],
        { ...current, destination: undefined },
      ),
    ).toEqual([]);
  });
});

describe("currentFlightOverride", () => {
  test("호기·출발시각·운항일·비행규칙·기장을 현재 스케줄 값으로 준다", () => {
    const schedule = {
      aircraftId: "HL9610",
      etd: "14:20:00",
      flightDate: "2026-10-14",
      flightRule: "V",
      crew: [{ role: "C", crewName: "홍길동" }] as ScheduleCrew[],
    } as Schedule;
    expect(currentFlightOverride(schedule, [])).toEqual({
      regMark: "HL9610",
      departureTime: "14:20:00",
      dof: "2026-10-14",
      flightRules: "V",
      pilotInCommand: "홍길동",
    });
  });

  test("기장 미배정이면 이전 기장을 남기지 않도록 undefined 로 비운다", () => {
    const override = currentFlightOverride({ aircraftId: "HL9610" } as Schedule, []);
    expect(override).toHaveProperty("pilotInCommand", undefined);
    expect({ pilotInCommand: "이전 기장", ...override }.pilotInCommand).toBeUndefined();
  });
});
