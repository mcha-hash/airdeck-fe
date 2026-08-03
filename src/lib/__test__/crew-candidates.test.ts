import {
  computeBusyEmployeeNos,
  computeCandidatesByRole,
} from "../crew-candidates";
import type { Schedule } from "@/services/schedule";
import type { Crew } from "@/services/crew";

// 테스트용 최소 스케줄 팩토리 — busy/candidate 판정에 쓰는 필드만 채운다.
let seq = 0;
function mk(p: {
  id?: string;
  date?: string;
  etd?: string;
  eta?: string;
  crewIds?: string[];
  status?: string;
}): Schedule {
  return {
    id: p.id ?? `S${++seq}`,
    flightDate: p.date ?? "2026-07-01",
    etd: p.etd,
    eta: p.eta,
    status: p.status,
    crew: (p.crewIds ?? []).map((cid) => ({ crewId: cid })),
  } as unknown as Schedule;
}

function mkCrew(p: { employeeNo: string; availableMission?: string[] }): Crew {
  return {
    id: p.employeeNo,
    employeeNo: p.employeeNo,
    crewName: p.employeeNo,
    crewRole: "C",
    availableMission: p.availableMission ?? ["C"],
    status: "ACTIVE",
  } as unknown as Crew;
}

describe("computeBusyEmployeeNos — 단일 레그(기존 로직, tripLegs 미지정)", () => {
  test("같은 날 겹치는 다른 운항에 배정된 크루는 busy", () => {
    const me = mk({ id: "ME", etd: "08:00", eta: "09:00" });
    const other = mk({ id: "OTHER", etd: "08:30", eta: "09:30", crewIds: ["P1"] });
    const busy = computeBusyEmployeeNos([me, other], me);
    expect(busy.has("P1")).toBe(true);
  });

  test("겹치지 않는 시간대는 busy 아님", () => {
    const me = mk({ id: "ME", etd: "08:00", eta: "09:00" });
    const other = mk({ id: "OTHER", etd: "10:00", eta: "11:00", crewIds: ["P1"] });
    const busy = computeBusyEmployeeNos([me, other], me);
    expect(busy.has("P1")).toBe(false);
  });
});

describe("computeBusyEmployeeNos — 연결편(trip) 전체 구간(tripLegs 지정)", () => {
  test("trip 전체 구간(첫 레그 ETD~마지막 레그 ETA)과 겹치면 busy — 단일 레그 기준으로는 누락되던 케이스", () => {
    const leg1 = mk({ id: "LEG1", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "LEG2", etd: "09:30", eta: "10:30" });
    // leg1 만 보면(08:00-09:00) 안 겹치지만, trip 전체(08:00-10:30) 로 보면 겹친다.
    const other = mk({ id: "OTHER", etd: "09:15", eta: "09:20", crewIds: ["P2"] });
    const tripLegs = [leg1, leg2];

    const busyLegOnly = computeBusyEmployeeNos([leg1, leg2, other], leg1);
    expect(busyLegOnly.has("P2")).toBe(false);

    const busyTripWide = computeBusyEmployeeNos([leg1, leg2, other], leg1, tripLegs);
    expect(busyTripWide.has("P2")).toBe(true);
  });

  test("trip 자체에 속한 레그끼리는 겹침으로 보지 않는다 — 자기 자신 예외 없으면 전원 busy 가 됨", () => {
    const leg1 = mk({ id: "LEG1", etd: "08:00", eta: "09:00", crewIds: ["P3"] });
    const leg2 = mk({ id: "LEG2", etd: "09:30", eta: "10:30", crewIds: ["P3"] });
    const tripLegs = [leg1, leg2];
    // P3 는 같은 trip 의 다른 레그(leg2)에 배정되어 있을 뿐 — busy 로 보면 안 된다.
    const busy = computeBusyEmployeeNos([leg1, leg2], leg1, tripLegs);
    expect(busy.has("P3")).toBe(false);
  });

  test("trip 밖의 진짜 시간대 겹침은 여전히 busy 로 잡힌다", () => {
    const leg1 = mk({ id: "LEG1", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "LEG2", etd: "09:30", eta: "10:30" });
    const conflict = mk({ id: "CONFLICT", etd: "08:15", eta: "08:45", crewIds: ["P4"] });
    const busy = computeBusyEmployeeNos([leg1, leg2, conflict], leg1, [leg1, leg2]);
    expect(busy.has("P4")).toBe(true);
  });

  test("tripLegs 가 1개 이하면 기존 단일 레그 로직으로 폴백", () => {
    const me = mk({ id: "ME", etd: "08:00", eta: "09:00" });
    const other = mk({ id: "OTHER", etd: "08:30", eta: "09:30", crewIds: ["P1"] });
    const busy = computeBusyEmployeeNos([me, other], me, [me]);
    expect(busy.has("P1")).toBe(true);
  });
});

describe("computeCandidatesByRole — tripLegs 파라미터 배선", () => {
  test("trip 전체 구간과 겹치는 크루는 tripLegs 전달 시 busy 로 표시된다(단일 레그 기준으로는 누락)", () => {
    const leg1 = mk({ id: "LEG1", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "LEG2", etd: "09:30", eta: "10:30" });
    const conflict = mk({ id: "CONFLICT", etd: "09:15", eta: "09:20", crewIds: ["P1"] });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "P1" }), mkCrew({ employeeNo: "P2" })];

    const withoutTrip = computeCandidatesByRole({
      crewMaster,
      crews: [],
      allSchedules: [leg1, leg2, conflict],
      schedule: leg1,
      targetRoles: ["C"],
    });
    expect(withoutTrip["C"].find((c) => c.employeeNo === "P1")?.busy).toBe(false);

    const withTrip = computeCandidatesByRole({
      crewMaster,
      crews: [],
      allSchedules: [leg1, leg2, conflict],
      schedule: leg1,
      targetRoles: ["C"],
      tripLegs: [leg1, leg2],
    });
    expect(withTrip["C"].find((c) => c.employeeNo === "P1")?.busy).toBe(true);
  });

  test("같은 trip 의 다른 레그에 배정된 크루는 tripLegs 전달 시에도 busy 로 표시되지 않는다(자기 자신 예외)", () => {
    const leg1 = mk({ id: "LEG1", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "LEG2", etd: "09:30", eta: "10:30", crewIds: ["P1"] });
    const crewMaster: Crew[] = [mkCrew({ employeeNo: "P1" }), mkCrew({ employeeNo: "P2" })];

    const withTrip = computeCandidatesByRole({
      crewMaster,
      crews: [],
      allSchedules: [leg1, leg2],
      schedule: leg1,
      targetRoles: ["C"],
      tripLegs: [leg1, leg2],
    });
    const p1 = withTrip["C"].find((c) => c.employeeNo === "P1");
    expect(p1).toBeDefined();
    expect(p1?.busy).toBe(false);
  });
});
