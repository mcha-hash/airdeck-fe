import { collectTripLegs, collectTripChains , filterLegsWithoutCrew } from "../trip-legs";
import type { Schedule } from "@/services/schedule";

// 테스트용 최소 스케줄 팩토리 — collectTripLegs/collectTripChains 판정에 쓰는 필드만 채운다.
let seq = 0;
function mk(p: {
  id?: string;
  tripId?: string;
  legSequence?: number;
}): Schedule {
  return {
    id: p.id ?? `S${++seq}`,
    tripId: p.tripId,
    legSequence: p.legSequence,
  } as unknown as Schedule;
}

describe("collectTripLegs", () => {
  test("schedule 에 tripId 가 없으면 빈 배열(단독편)", () => {
    const schedules = [mk({ id: "A" }), mk({ id: "B" })];
    expect(collectTripLegs(schedules, schedules[0])).toEqual([]);
  });

  test("schedule 이 null/undefined 면 빈 배열", () => {
    const schedules = [mk({ id: "A", tripId: "T1" })];
    expect(collectTripLegs(schedules, null)).toEqual([]);
    expect(collectTripLegs(schedules, undefined)).toEqual([]);
  });

  test("같은 tripId 레그가 자기 자신 1개뿐이면 빈 배열(연결편 아님)", () => {
    const a = mk({ id: "A", tripId: "T1", legSequence: 1 });
    const other = mk({ id: "B", tripId: "T2", legSequence: 1 });
    expect(collectTripLegs([a, other], a)).toEqual([]);
  });

  test("같은 tripId 레그 2개 이상 → legSequence 오름차순 정렬", () => {
    const leg2 = mk({ id: "L2", tripId: "T1", legSequence: 2 });
    const leg1 = mk({ id: "L1", tripId: "T1", legSequence: 1 });
    const leg3 = mk({ id: "L3", tripId: "T1", legSequence: 3 });
    // 입력 순서는 뒤섞여 있어도 legSequence 순으로 반환.
    const result = collectTripLegs([leg2, leg3, leg1], leg1);
    expect(result.map((l) => l.id)).toEqual(["L1", "L2", "L3"]);
  });

  test("다른 tripId 레그는 섞이지 않는다", () => {
    const leg1 = mk({ id: "L1", tripId: "T1", legSequence: 1 });
    const leg2 = mk({ id: "L2", tripId: "T1", legSequence: 2 });
    const other = mk({ id: "X1", tripId: "T2", legSequence: 1 });
    const result = collectTripLegs([leg1, leg2, other], leg1);
    expect(result.map((l) => l.id)).toEqual(["L1", "L2"]);
  });

  test("id 없는 스케줄은 제외", () => {
    const leg1 = mk({ id: "L1", tripId: "T1", legSequence: 1 });
    const leg2 = mk({ id: "L2", tripId: "T1", legSequence: 2 });
    const noId = { tripId: "T1", legSequence: 3 } as unknown as Schedule;
    const result = collectTripLegs([leg1, leg2, noId], leg1);
    expect(result.map((l) => l.id)).toEqual(["L1", "L2"]);
  });
});

describe("collectTripChains", () => {
  test("tripId 없는 편은 어떤 체인에도 포함되지 않는다", () => {
    const solo = mk({ id: "S1" });
    expect(collectTripChains([solo])).toEqual([]);
  });

  test("같은 tripId 1개뿐이면(레그 1개) 체인에서 제외", () => {
    const solo = mk({ id: "S1", tripId: "T1", legSequence: 1 });
    expect(collectTripChains([solo])).toEqual([]);
  });

  test("tripId 별로 레그 2개 이상인 trip 만 legSequence 순 체인으로 반환", () => {
    const t1leg2 = mk({ id: "T1L2", tripId: "T1", legSequence: 2 });
    const t1leg1 = mk({ id: "T1L1", tripId: "T1", legSequence: 1 });
    const t2solo = mk({ id: "T2L1", tripId: "T2", legSequence: 1 });
    const chains = collectTripChains([t1leg2, t1leg1, t2solo]);
    expect(chains).toHaveLength(1);
    expect(chains[0].map((l) => l.id)).toEqual(["T1L1", "T1L2"]);
  });
});

describe("filterLegsWithoutCrew", () => {
  const legs = [
    { id: "L1", crew: [{ crewId: "E1" }, { crewId: "E2" }] },
    { id: "L2", crew: [{ crewId: "E2" }] },
    { id: "L3", crew: [] },
  ] as unknown as Schedule[];

  test("이미 배정된 레그는 제외한다", () => {
    expect(filterLegsWithoutCrew(legs, ["L1", "L2", "L3"], "E2")).toEqual([
      "L3",
    ]);
  });

  test("배정 안 된 승무원이면 전 레그 유지", () => {
    expect(filterLegsWithoutCrew(legs, ["L1", "L2", "L3"], "E9")).toEqual([
      "L1",
      "L2",
      "L3",
    ]);
  });

  test("keepLegId 는 이미 배정돼 있어도 유지한다 — 현재 편은 부모가 별도 처리", () => {
    expect(filterLegsWithoutCrew(legs, ["L1", "L2", "L3"], "E2", "L2")).toEqual([
      "L2",
      "L3",
    ]);
  });

  test("목록에 없는 leg id 는 미배정으로 보고 유지", () => {
    expect(filterLegsWithoutCrew(legs, ["LX"], "E1")).toEqual(["LX"]);
  });
});
