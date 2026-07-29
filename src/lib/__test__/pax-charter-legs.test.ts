import {
  buildCharterLegs,
  type CharterLegInput,
  type CharterPassengerInput,
} from "@/lib/pax-charter-legs";

const HELIPORTS: Record<string, string> = {
  RKSW: "수원",
  RKTH: "구미",
  RKPC: "제주",
  RKJB: "무안",
};

function leg(id: string, dep: string, arr: string): CharterLegInput {
  return { id, departureHeliportId: dep, arrivalHeliportId: arr };
}

function pax(name: string, baggageWeight?: number): CharterPassengerInput {
  return { passengerName: name, baggageWeight };
}

describe("buildCharterLegs", () => {
  it("1구간 — 표 1개, 구간 1개", () => {
    const result = buildCharterLegs({
      legs: [leg("L1", "RKSW", "RKTH")],
      passengersByLegId: { L1: [pax("홍길동", 12)] },
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("수원-구미");
    expect(result.segmentPairs).toHaveLength(1);
    expect(result.segmentPairs[0]).toHaveLength(1);
    expect(result.segmentPairs[0][0]).toEqual({
      label: "수원-구미",
      rows: [{ name: "홍길동", baggageKg: 12 }],
    });
  });

  it("2구간 — 표 1개에 구간 2개, 왕복 체인", () => {
    const result = buildCharterLegs({
      legs: [leg("L1", "RKSW", "RKTH"), leg("L2", "RKTH", "RKSW")],
      passengersByLegId: {
        L1: [pax("홍길동", 12), pax("김철수")],
        L2: [pax("홍길동", 12)],
      },
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("수원-구미-수원");
    expect(result.segmentPairs).toHaveLength(1);
    expect(result.segmentPairs[0].map((s) => s.label)).toEqual([
      "수원-구미",
      "구미-수원",
    ]);
    // 수화물 미입력은 null
    expect(result.segmentPairs[0][0].rows).toEqual([
      { name: "홍길동", baggageKg: 12 },
      { name: "김철수", baggageKg: null },
    ]);
    expect(result.segmentPairs[0][1].rows).toHaveLength(1);
  });

  it("3구간 — 표 2개 (2 + 1) 로 분할", () => {
    const result = buildCharterLegs({
      legs: [
        leg("L1", "RKSW", "RKTH"),
        leg("L2", "RKTH", "RKPC"),
        leg("L3", "RKPC", "RKSW"),
      ],
      passengersByLegId: {},
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("수원-구미-제주-수원");
    expect(result.segmentPairs).toHaveLength(2);
    expect(result.segmentPairs[0].map((s) => s.label)).toEqual([
      "수원-구미",
      "구미-제주",
    ]);
    expect(result.segmentPairs[1].map((s) => s.label)).toEqual(["제주-수원"]);
    // 탑승객 정보가 없는 leg 는 빈 행 목록
    expect(result.segmentPairs[0][0].rows).toEqual([]);
  });

  it("4구간 — 표 2개 (2 + 2) 로 분할", () => {
    const result = buildCharterLegs({
      legs: [
        leg("L1", "RKSW", "RKTH"),
        leg("L2", "RKTH", "RKPC"),
        leg("L3", "RKPC", "RKJB"),
        leg("L4", "RKJB", "RKSW"),
      ],
      passengersByLegId: { L4: [pax("이영희", 8)] },
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("수원-구미-제주-무안-수원");
    expect(result.segmentPairs).toHaveLength(2);
    expect(result.segmentPairs[0]).toHaveLength(2);
    expect(result.segmentPairs[1]).toHaveLength(2);
    expect(result.segmentPairs[1][1]).toEqual({
      label: "무안-수원",
      rows: [{ name: "이영희", baggageKg: 8 }],
    });
  });

  it("마스터에 없는 코드는 코드 그대로 노출한다", () => {
    const result = buildCharterLegs({
      legs: [leg("L1", "RKSW", "ZZZZ")],
      passengersByLegId: {},
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("수원-ZZZZ");
    expect(result.segmentPairs[0][0].label).toBe("수원-ZZZZ");
  });

  it("leg 이 없으면 빈 결과", () => {
    const result = buildCharterLegs({
      legs: [],
      passengersByLegId: {},
      heliportNameByCode: HELIPORTS,
    });

    expect(result.routeChain).toBe("");
    expect(result.segmentPairs).toEqual([]);
  });
});
