import {
  countMissingCrewSeats,
  planDayAutoAssign,
  NO_CANDIDATE_REASON,
  HATECREW_EXHAUSTED_REASON,
  OVERRIDE_HATECREW_WARNING,
  OVERRIDE_DUPLICATE_SEAT_WARNING,
} from "../crew-auto-assign-day";
import type { Schedule } from "@/services/schedule";
import type { Crew } from "@/services/crew";

// 테스트용 최소 스케줄 팩토리 — planDayAutoAssign 판정에 쓰는 필드만 채운다.
function mk(p: {
  id: string;
  tripId?: string;
  legSequence?: number;
  date?: string;
  etd?: string;
  eta?: string;
  crew?: { crewId: string; mission: string; role?: string }[];
  status?: string;
}): Schedule {
  return {
    id: p.id,
    tripId: p.tripId,
    legSequence: p.legSequence,
    flightDate: p.date ?? "2026-07-01",
    etd: p.etd,
    eta: p.eta,
    crew: p.crew ?? [],
    callsign: p.id,
    status: p.status,
    departureHeliportId: "RKSS",
    arrivalHeliportId: "RKPC",
  } as unknown as Schedule;
}

function mkCrew(p: {
  employeeNo: string;
  availableMission?: string[];
  hatecrew?: string[];
  status?: string;
}): Crew {
  const availableMission = p.availableMission ?? ["C", "F"];
  return {
    employeeNo: p.employeeNo,
    crewName: p.employeeNo,
    // crewRole(자격) 은 배정 요청의 role 필드로 그대로 쓰이므로 첫 availableMission 을 기본값으로.
    crewRole: availableMission[0],
    availableMission,
    hatecrew: p.hatecrew ?? [],
    status: p.status ?? "ACTIVE",
  } as unknown as Crew;
}

describe("countMissingCrewSeats", () => {
  test("C/F 모두 있으면 결손 아님", () => {
    const s = mk({
      id: "S1",
      crew: [
        { crewId: "P1", mission: "C" },
        { crewId: "P2", mission: "F" },
      ],
    });
    expect(countMissingCrewSeats([s])).toBe(0);
  });

  test("C 또는 F 중 하나라도 없으면 결손 1건", () => {
    const s1 = mk({ id: "S1", crew: [{ crewId: "P1", mission: "C" }] });
    const s2 = mk({ id: "S2", crew: [] });
    expect(countMissingCrewSeats([s1, s2])).toBe(2);
  });

  test("CANCELED 편은 결손 집계에서 제외", () => {
    const s = mk({ id: "S1", crew: [], status: "CANCELED" });
    expect(countMissingCrewSeats([s])).toBe(0);
  });
});

describe("planDayAutoAssign — ① 단일 편 배정", () => {
  test("결손된 C/F 를 최상위 후보로 채운다", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "C1", availableMission: ["C"] }),
      mkCrew({ employeeNo: "C2", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", availableMission: ["F"] }),
    ];
    const plan = planDayAutoAssign({ daySchedules: [s], crewMaster });

    expect(plan.legs).toHaveLength(1);
    const leg = plan.legs[0];
    expect(leg.c).toMatchObject({ kind: "planned", employeeNo: "C1" });
    expect(leg.f).toMatchObject({ kind: "planned", employeeNo: "F1" });
    expect(plan.actions).toEqual(
      expect.arrayContaining([
        { scheduleId: "S1", crewId: "C1", role: "C", mission: "C" },
        { scheduleId: "S1", crewId: "F1", role: "F", mission: "F" },
      ]),
    );
    expect(plan.actions).toHaveLength(2);
  });
});

describe("planDayAutoAssign — ② 누적 상태 이월(같은 날 중복 배정 방지)", () => {
  test("첫 편 배정으로 늘어난 비행시간이 다음 편 랭킹에 반영되어 다른 사람이 뽑힌다", () => {
    // 겹치지 않는 시간대(busy 아님) — recentHours 로만 순위가 갈린다.
    const leg1 = mk({ id: "S1", etd: "08:00", eta: "10:00" }); // 2시간
    const leg2 = mk({ id: "S2", etd: "12:00", eta: "13:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "P1", availableMission: ["C"] }),
      mkCrew({ employeeNo: "P2", availableMission: ["C"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
    });

    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    const legS2 = plan.legs.find((l) => l.scheduleId === "S2");
    // 최초 랭킹(0시간 동률)은 사번 오름차순이라 P1 이 1편에 배정.
    expect(legS1?.c.employeeNo).toBe("P1");
    // P1 의 누적 비행시간이 반영돼 2편은 시간이 적은 P2 로 넘어간다 — 한 사람 몰림 방지.
    expect(legS2?.c.employeeNo).toBe("P2");
  });
});

describe("planDayAutoAssign — ③ cross-flight 동승 금지(hatecrew) 회피", () => {
  test("이미 확정된 인원과 hatecrew 인 후보는 다른 편에서도 배제된다", () => {
    const leg1 = mk({ id: "S1", etd: "08:00", eta: "10:00" }); // AAA 를 몰아줄 시간(비행시간 ↑)
    const leg2 = mk({ id: "S2", etd: "12:00", eta: "13:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "AAA", availableMission: ["C"], hatecrew: ["BBB"] }),
      mkCrew({ employeeNo: "BBB", availableMission: ["C"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
    });

    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    const legS2 = plan.legs.find((l) => l.scheduleId === "S2");
    expect(legS1?.c.employeeNo).toBe("AAA");
    // BBB 는 AAA 보다 누적시간이 적어 원래대로면 2편 1순위지만, AAA 와 hatecrew 라 배제되고
    // (BBB 를 제외한) 유일한 후보인 AAA 가 재배정된다 — BBB 는 어느 편에도 등장하지 않는다.
    expect(legS2?.c.employeeNo).toBe("AAA");
    expect(plan.legs.some((l) => l.c.employeeNo === "BBB" || l.f.employeeNo === "BBB")).toBe(
      false,
    );
  });
});

describe("planDayAutoAssign — ④ 후보 부족 시 사유와 함께 미배정", () => {
  test("애초에 자격을 가진 후보가 없으면 NO_CANDIDATE_REASON", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "C1", availableMission: ["C"] })];
    const plan = planDayAutoAssign({ daySchedules: [s], crewMaster });
    const leg = plan.legs[0];
    // toMatchObject — SeatPlanCell 에 candidates/committedSnapshot 등 UI 편집용 부가 필드가 있어 정확 일치 대신 부분 일치로 검증.
    expect(leg.f).toMatchObject({ kind: "unassignable", reason: NO_CANDIDATE_REASON });
  });

  test("hatecrew 충돌로 후보가 소진되면 HATECREW_EXHAUSTED_REASON", () => {
    // leg1 은 C 를 이미 채워 F 만 결손 상태로 둔다 — C/F 를 한 편에서 같이 채우면
    // 같은 유닛 내 hatecrew 가드가 함께 걸려 시나리오가 섞인다.
    const leg1 = mk({
      id: "S1",
      etd: "08:00",
      eta: "09:00",
      crew: [{ crewId: "C0", mission: "C" }],
    });
    const leg2 = mk({ id: "S2", etd: "10:00", eta: "11:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "X", availableMission: ["F"] }),
      mkCrew({ employeeNo: "Y", availableMission: ["C"], hatecrew: ["X"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
    });
    // 1편: F 후보는 X 뿐 → 확정. 2편: C 후보는 Y 뿐인데 X 와 hatecrew → 소진.
    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    const legS2 = plan.legs.find((l) => l.scheduleId === "S2");
    expect(legS1?.f.employeeNo).toBe("X");
    expect(legS2?.c).toMatchObject({ kind: "unassignable", reason: HATECREW_EXHAUSTED_REASON });
  });
});

describe("planDayAutoAssign — ⑤ 연결편 전파", () => {
  test("연결편 전체 레그가 결손이면 같은 후보를 모든 레그에 전파한다", () => {
    const leg1 = mk({ id: "L1", tripId: "T1", legSequence: 1, etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "L2", tripId: "T1", legSequence: 2, etd: "09:30", eta: "10:30" });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "Z", availableMission: ["C"] })];
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
    });

    expect(plan.legs).toHaveLength(2);
    for (const leg of plan.legs) {
      expect(leg.c).toMatchObject({ kind: "planned", employeeNo: "Z" });
    }
    expect(plan.actions).toEqual(
      expect.arrayContaining([
        { scheduleId: "L1", crewId: "Z", role: "C", mission: "C" },
        { scheduleId: "L2", crewId: "Z", role: "C", mission: "C" },
      ]),
    );
    expect(plan.actions).toHaveLength(2);
  });

  test("일부 레그만 결손이면 이미 채워진 레그는 건드리지 않고 결손 레그에만 전파한다", () => {
    // F 는 두 레그 모두 이미 채워둬 이번 테스트가 C 결손 전파에만 집중되게 한다.
    const leg1 = mk({
      id: "L1",
      tripId: "T1",
      legSequence: 1,
      etd: "08:00",
      eta: "09:00",
      crew: [
        { crewId: "W", mission: "C" },
        { crewId: "V1", mission: "F" },
      ],
    });
    const leg2 = mk({
      id: "L2",
      tripId: "T1",
      legSequence: 2,
      etd: "09:30",
      eta: "10:30",
      crew: [{ crewId: "V2", mission: "F" }],
    });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "W", availableMission: ["C"] }),
      mkCrew({ employeeNo: "Z", availableMission: ["C"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
    });

    // leg1 은 원래부터 C 가 채워져 있어 그 자체로는 결손이 없지만, 같은 트립(L2)이 결손이라
    // TripRail 인접 렌더를 위해 읽기 전용으로 동반 노출된다.
    expect(plan.legs).toHaveLength(2);
    const legL1 = plan.legs.find((l) => l.scheduleId === "L1");
    const legL2 = plan.legs.find((l) => l.scheduleId === "L2");
    expect(legL1?.readOnly).toBe(true);
    expect(legL1?.c).toMatchObject({ kind: "existing", employeeNo: "W" });
    expect(legL2?.readOnly).toBe(false);
    expect(legL2?.c).toMatchObject({ kind: "planned" });
    expect(plan.actions).toEqual([
      { scheduleId: "L2", crewId: legL2?.c.employeeNo, role: "C", mission: "C" },
    ]);
  });
});

describe("planDayAutoAssign — ⑥ 수동 override(좌석 편집)", () => {
  test("① override 가 해당 좌석에 즉시 반영된다", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "C1", availableMission: ["C"] }),
      mkCrew({ employeeNo: "C2", availableMission: ["C"] }),
    ];
    // 자동배정이면 사번 오름차순으로 C1 이 선택되지만, 사용자가 C2 를 직접 지정한다.
    const plan = planDayAutoAssign({
      daySchedules: [s],
      crewMaster,
      overrides: [{ unitKey: "S1", seat: "C", employeeNo: "C2" }],
    });
    const leg = plan.legs[0];
    expect(leg.c).toMatchObject({ kind: "planned", employeeNo: "C2", overridden: true });
    expect(plan.actions).toEqual(
      expect.arrayContaining([
        { scheduleId: "S1", crewId: "C2", role: "C", mission: "C" },
      ]),
    );
  });

  test("② override 이후 편의 누적 계산(비행시간)에 반영된다", () => {
    const leg1 = mk({ id: "S1", etd: "08:00", eta: "10:00" }); // 2시간
    const leg2 = mk({ id: "S2", etd: "12:00", eta: "13:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "P1", availableMission: ["C"] }),
      mkCrew({ employeeNo: "P2", availableMission: ["C"] }),
    ];
    // 자동배정이면 P1 이 1편에 배정되지만, 사용자가 명시적으로 P2 를 1편에 override.
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
      overrides: [{ unitKey: "S1", seat: "C", employeeNo: "P2" }],
    });
    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    const legS2 = plan.legs.find((l) => l.scheduleId === "S2");
    expect(legS1?.c.employeeNo).toBe("P2");
    // override 로 늘어난 P2 의 비행시간이 반영돼 2편은 시간이 적은 P1 로 자동 배정된다.
    expect(legS2?.c.employeeNo).toBe("P1");
  });

  test("③ 좌석을 비우면(override employeeNo=null) 배정하지 않는다", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "C1", availableMission: ["C"] })];
    const plan = planDayAutoAssign({
      daySchedules: [s],
      crewMaster,
      overrides: [{ unitKey: "S1", seat: "C", employeeNo: null }],
    });
    const leg = plan.legs[0];
    expect(leg.c).toMatchObject({ kind: "cleared" });
    expect(
      plan.actions.some((a) => a.scheduleId === "S1" && a.mission === "C"),
    ).toBe(false);
  });

  test("④ override 로 cross-flight 동승 금지가 생기면 경고를 노출한다", () => {
    const leg1 = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "S2", etd: "10:00", eta: "11:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "AAA", availableMission: ["C"], hatecrew: ["BBB"] }),
      mkCrew({ employeeNo: "BBB", availableMission: ["C"] }),
    ];
    // 1편은 자동배정으로 AAA 확정, 2편은 사용자가 (원래라면 배제됐을) BBB 로 강제 override.
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2],
      crewMaster,
      overrides: [{ unitKey: "S2", seat: "C", employeeNo: "BBB" }],
    });
    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    const legS2 = plan.legs.find((l) => l.scheduleId === "S2");
    expect(legS1?.c.employeeNo).toBe("AAA");
    expect(legS2?.c).toMatchObject({
      kind: "planned",
      employeeNo: "BBB",
      warning: OVERRIDE_HATECREW_WARNING,
    });
  });

  test("⑤ 자동 배정된 인원을 같은 편의 다른 좌석에 override 하면 중복 경고를 노출한다(배정은 유지)", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "X", availableMission: ["C", "F"] })];
    // X 는 C 후보가 자기뿐이라 자동으로 C 에 뽑힌다. 사용자가 이어서 같은 X 를 F 에 수동 지정.
    const plan = planDayAutoAssign({
      daySchedules: [s],
      crewMaster,
      overrides: [{ unitKey: "S1", seat: "F", employeeNo: "X" }],
    });
    const leg = plan.legs[0];
    expect(leg.c).toMatchObject({ kind: "planned", employeeNo: "X" });
    // 차단이 아니라 경고만 — 배정 자체(employeeNo)는 그대로 유지된다.
    expect(leg.f).toMatchObject({
      kind: "planned",
      employeeNo: "X",
      overridden: true,
      warning: OVERRIDE_DUPLICATE_SEAT_WARNING,
    });
    // role 은 좌석(mission)이 아니라 crewMaster.crewRole(=X 의 자격, "C") 을 그대로 따른다 —
    // pickedBySeat 의 role 필드 산출 규칙(기존 동작)과 동일.
    expect(plan.actions).toEqual(
      expect.arrayContaining([
        { scheduleId: "S1", crewId: "X", role: "C", mission: "C" },
        { scheduleId: "S1", crewId: "X", role: "C", mission: "F" },
      ]),
    );
  });

  test("⑥ 중복이 아닌 정상 수동 지정은 경고가 없다 (회귀 방지)", () => {
    const s = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "C1", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", availableMission: ["F"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [s],
      crewMaster,
      overrides: [{ unitKey: "S1", seat: "F", employeeNo: "F1" }],
    });
    const leg = plan.legs[0];
    expect(leg.f).toMatchObject({ kind: "planned", employeeNo: "F1", overridden: true });
    expect(leg.f.warning).toBeUndefined();
  });

  test("⑦ 중복과 hatecrew 충돌이 동시에 성립하면 중복 경고가 우선한다", () => {
    // leg0: 별도 편 — AAA 가 자동으로 C 에 뽑혀 당일 확정 인원(committedToday)에 들어간다.
    const leg0 = mk({
      id: "S0",
      etd: "06:00",
      eta: "07:00",
      crew: [{ crewId: "Q", mission: "F" }], // F 는 이미 채워둬 C 결손만 남긴다.
    });
    // leg1: 이번 테스트 대상 — C/F 모두 결손.
    const leg1 = mk({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "AAA", availableMission: ["C"] }),
      // ZZZ 는 AAA 와 hatecrew 관계 — committedToday(AAA) 와 충돌하지만, override 는
      // 자동 픽과 달리 이 충돌로 막히지 않고 배정 후 경고만 남긴다.
      mkCrew({ employeeNo: "ZZZ", availableMission: ["C", "F"], hatecrew: ["AAA"] }),
    ];
    const plan = planDayAutoAssign({
      daySchedules: [leg0, leg1],
      crewMaster,
      overrides: [
        { unitKey: "S1", seat: "C", employeeNo: "ZZZ" },
        { unitKey: "S1", seat: "F", employeeNo: "ZZZ" },
      ],
    });
    const legS1 = plan.legs.find((l) => l.scheduleId === "S1");
    // C 좌석: 같은 유닛 내 중복은 아직 없고(첫 좌석) committedToday(AAA) 와 hatecrew 충돌만 있어
    // hatecrew 경고가 뜬다 — 이 값 자체가 이번 검증 대상은 아니지만 전제 조건 확인.
    expect(legS1?.c).toMatchObject({
      kind: "planned",
      employeeNo: "ZZZ",
      warning: OVERRIDE_HATECREW_WARNING,
    });
    // F 좌석: 같은 유닛에서 ZZZ 가 이미 C 로 픽됐고(중복) + committedToday(AAA) 와도 hatecrew
    // 충돌 — 두 조건이 동시에 성립해도 중복 경고가 우선한다.
    expect(legS1?.f).toMatchObject({
      kind: "planned",
      employeeNo: "ZZZ",
      warning: OVERRIDE_DUPLICATE_SEAT_WARNING,
    });
  });
});

describe("planDayAutoAssign — ⑦ 트립 전 레그 노출(TripRail 인접 렌더용 읽기 전용 동반 표시)", () => {
  // 3레그 트립 — L2 만 C 결손, L1/L3 는 C/F 모두 이미 채워져 있다.
  function build3LegTrip() {
    const leg1 = mk({
      id: "L1",
      tripId: "T1",
      legSequence: 1,
      etd: "08:00",
      eta: "09:00",
      crew: [
        { crewId: "W", mission: "C" },
        { crewId: "V1", mission: "F" },
      ],
    });
    const leg2 = mk({
      id: "L2",
      tripId: "T1",
      legSequence: 2,
      etd: "09:30",
      eta: "10:30",
      crew: [{ crewId: "V2", mission: "F" }],
    });
    const leg3 = mk({
      id: "L3",
      tripId: "T1",
      legSequence: 3,
      etd: "11:00",
      eta: "12:00",
      crew: [
        { crewId: "W", mission: "C" },
        { crewId: "V3", mission: "F" },
      ],
    });
    const crewMaster: Crew[] = [
      mkCrew({ employeeNo: "W", availableMission: ["C"] }),
      mkCrew({ employeeNo: "Z", availableMission: ["C"] }),
    ];
    return { leg1, leg2, leg3, crewMaster };
  }

  test("① 트립 3레그 중 1개만 결손이어도 3레그 모두 계획에 포함되고, 결손 아닌 2개는 읽기 전용", () => {
    const { leg1, leg2, leg3, crewMaster } = build3LegTrip();
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2, leg3],
      crewMaster,
    });

    expect(plan.legs).toHaveLength(3);
    // legSequence 오름차순으로 인접 배치(TripRail 인접 판정 전제).
    expect(plan.legs.map((l) => l.scheduleId)).toEqual(["L1", "L2", "L3"]);

    const legL1 = plan.legs.find((l) => l.scheduleId === "L1");
    const legL2 = plan.legs.find((l) => l.scheduleId === "L2");
    const legL3 = plan.legs.find((l) => l.scheduleId === "L3");
    expect(legL1?.readOnly).toBe(true);
    expect(legL3?.readOnly).toBe(true);
    expect(legL1?.c).toMatchObject({ kind: "existing", employeeNo: "W" });
    expect(legL3?.c).toMatchObject({ kind: "existing", employeeNo: "W" });
    expect(legL2?.readOnly).toBe(false);
    expect(legL2?.c).toMatchObject({ kind: "planned", employeeNo: "Z" });
  });

  test("② 읽기 전용 레그는 적용 대상(actions)에 없음", () => {
    const { leg1, leg2, leg3, crewMaster } = build3LegTrip();
    const plan = planDayAutoAssign({
      daySchedules: [leg1, leg2, leg3],
      crewMaster,
    });

    expect(plan.actions).toEqual([
      { scheduleId: "L2", crewId: "Z", role: "C", mission: "C" },
    ]);
    expect(plan.actions.some((a) => a.scheduleId === "L1" || a.scheduleId === "L3")).toBe(
      false,
    );
  });

  test("③ countMissingCrewSeats 는 결손 편 수만 셈 — 읽기 전용 동반 레그로 늘지 않는다", () => {
    const { leg1, leg2, leg3 } = build3LegTrip();
    expect(countMissingCrewSeats([leg1, leg2, leg3])).toBe(1);
  });
});
