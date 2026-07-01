import {
  computeConnectedFlights,
  type FlightChain,
} from "../connected-flights";
import type { Schedule } from "@/services/schedule";

// 테스트용 최소 스케줄 팩토리 — 연결편 판정에 쓰는 필드만 채운다.
let seq = 0;
function mk(p: {
  id?: string;
  aircraftId?: string;
  crewIds?: string[];
  date?: string;
  dep?: string;
  arr?: string;
  etd?: string;
  eta?: string;
  status?: string;
}): Schedule {
  return {
    id: p.id ?? `S${++seq}`,
    aircraftId: p.aircraftId,
    flightDate: p.date ?? "2026-07-01",
    departureHeliportId: p.dep,
    arrivalHeliportId: p.arr,
    etd: p.etd,
    eta: p.eta,
    status: p.status,
    crew: (p.crewIds ?? []).map((cid) => ({ crewId: cid })),
  } as unknown as Schedule;
}

const byAircraft = { keyOf: (s: Schedule) => (s.aircraftId ? [s.aircraftId] : []) };
const byCrew = {
  keyOf: (s: Schedule) => (s.crew ?? []).map((c) => c.crewId).filter(Boolean) as string[],
};

function chainKeys(chains: FlightChain[]): string[][] {
  return chains.map((c) => c.legs.map((l) => l.id as string));
}

describe("computeConnectedFlights — fleet(기체) 축", () => {
  test("단일 편 → 길이1 체인, isMultiLeg=false", () => {
    const s = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const chains = computeConnectedFlights([s], byAircraft);
    expect(chains).toHaveLength(1);
    expect(chains[0].isMultiLeg).toBe(false);
    expect(chains[0].legs).toHaveLength(1);
    expect(chains[0].firstDeparture).toBe("08:00");
    expect(chains[0].lastArrival).toBe("09:00");
  });

  test("공간 연속 2편(A→B, B→C 같은 날) → 1체인 길이2", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30" });
    const chains = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id, b.id]]);
    expect(chains[0].isMultiLeg).toBe(true);
    expect(chains[0].firstDeparture).toBe("08:00");
    expect(chains[0].lastArrival).toBe("10:30");
  });

  test("입력 순서 무관 — (flightDate, etd) 로 정렬 후 이어짐", () => {
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30" });
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const chains = computeConnectedFlights([b, a], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id, b.id]]);
  });

  test("공간 불연속(도착≠출발) → 별개 2체인", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "GUM", arr: "PUS", etd: "09:30", eta: "10:30" });
    const chains = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id], [b.id]]);
    expect(chains.every((c) => !c.isMultiLeg)).toBe(true);
  });

  test("시간 겹침(이중배정) → 이어짐 아님, 별개 체인", () => {
    // 도착 09:00 이지만 다음 편이 08:30 출발 → gap<0
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "08:30", eta: "09:30" });
    const chains = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id], [b.id]]);
  });

  test("다른 날짜 → 이어지지 않음", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00", date: "2026-07-01" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30", date: "2026-07-02" });
    const chains = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id], [b.id]]);
  });

  test("3편 연속 → 1체인 길이3", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30" });
    const c = mk({ aircraftId: "HL9610", dep: "GUM", arr: "GMP", etd: "11:00", eta: "12:00" });
    const chains = computeConnectedFlights([a, b, c], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id, b.id, c.id]]);
  });

  test("연속-단절-연속 → 2체인(길이2 + 길이1)", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30" });
    // c 는 GUM 아닌 PUS 출발 → 단절
    const c = mk({ aircraftId: "HL9610", dep: "PUS", arr: "GMP", etd: "13:00", eta: "14:00" });
    const chains = computeConnectedFlights([a, b, c], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id, b.id], [c.id]]);
  });

  test("CANCELED 편은 제외", () => {
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30", status: "CANCELED" });
    const chains = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(chains)).toEqual([[a.id]]);
  });

  test("키 없는 편(aircraftId 없음) → 어떤 체인에도 없음", () => {
    const a = mk({ dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const chains = computeConnectedFlights([a], byAircraft);
    expect(chains).toHaveLength(0);
  });

  test("maxGapMin 초과 지상대기 → 별개 체인", () => {
    // 도착 09:00, 다음 출발 12:00 → gap 180분
    const a = mk({ aircraftId: "HL9610", dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const b = mk({ aircraftId: "HL9610", dep: "SWN", arr: "GUM", etd: "12:00", eta: "13:00" });
    const within = computeConnectedFlights([a, b], byAircraft);
    expect(chainKeys(within)).toEqual([[a.id, b.id]]); // 기본(무제한) 은 이어짐

    const capped = computeConnectedFlights([a, b], { ...byAircraft, maxGapMin: 120 });
    expect(chainKeys(capped)).toEqual([[a.id], [b.id]]); // 120분 초과 → 분리
  });
});

describe("computeConnectedFlights — crew(승무원) 축", () => {
  test("한 편이 여러 크루에 속하면 각 크루 그룹에 등장", () => {
    // P1·P2 가 함께 A→B, 이어서 P1 만 B→C
    const leg1 = mk({ id: "L1", crewIds: ["P1", "P2"], dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    const leg2 = mk({ id: "L2", crewIds: ["P1"], dep: "SWN", arr: "GUM", etd: "09:30", eta: "10:30" });
    const chains = computeConnectedFlights([leg1, leg2], byCrew);
    // P1: L1→L2 이어짐 (길이2), P2: L1 단독
    const p1 = chains.find((c) => c.key === "P1");
    const p2 = chains.find((c) => c.key === "P2");
    expect(p1?.legs.map((l) => l.id)).toEqual(["L1", "L2"]);
    expect(p1?.isMultiLeg).toBe(true);
    expect(p2?.legs.map((l) => l.id)).toEqual(["L1"]);
    expect(p2?.isMultiLeg).toBe(false);
  });

  test("크루 없는 편 → 어떤 체인에도 없음", () => {
    const s = mk({ dep: "GMP", arr: "SWN", etd: "08:00", eta: "09:00" });
    expect(computeConnectedFlights([s], byCrew)).toHaveLength(0);
  });
});
