import { aggregateCabinZones, type PaxWithZone } from "../cabin-zone";

describe("aggregateCabinZones — 존별 인원 집계", () => {
  test("존별 카운트 + 미지정 분리", () => {
    const pax: PaxWithZone[] = [
      { cabinZone: "FWD" },
      { cabinZone: "FWD" },
      { cabinZone: "MID" },
      { cabinZone: "AFT" },
      { cabinZone: null },
      {},
    ];
    expect(aggregateCabinZones(pax)).toEqual({
      fwd: 2,
      mid: 1,
      aft: 1,
      unassigned: 2,
    });
  });

  test("NO_SHOW / CANCELED 는 제외", () => {
    const pax: PaxWithZone[] = [
      { cabinZone: "FWD", boardingStatus: "BOARDED" },
      { cabinZone: "MID", boardingStatus: "NO_SHOW" },
      { cabinZone: "AFT", boardingStatus: "CANCELED" },
      { cabinZone: "AFT", boardingStatus: "BOOKED" },
    ];
    expect(aggregateCabinZones(pax)).toEqual({
      fwd: 1,
      mid: 0,
      aft: 1,
      unassigned: 0,
    });
  });

  test("빈 목록 → 전부 0", () => {
    expect(aggregateCabinZones([])).toEqual({
      fwd: 0,
      mid: 0,
      aft: 0,
      unassigned: 0,
    });
  });
});
