import { metarCandidates } from "../metar-station";
import type { Heliport } from "@/services/heliport";

const hp = (h: Partial<Heliport>): Heliport => h as Heliport;

describe("metarCandidates — 브리핑 METAR 조회 관측소 후보", () => {
  test("헬기장 마스터의 icaoCode 를 최우선으로 쓴다", () => {
    const list = [hp({ heliportCode: "H001", icaoCode: "rkss", latitude: 37.55, longitude: 126.8 })];
    const c = metarCandidates("H001", list);
    expect(c[0]).toEqual({ icao: "RKSS", nearby: false });
  });

  test("ICAO 형식 헬기장 코드는 그대로 후보가 되고, 중복 관측소는 한 번만 나온다", () => {
    const list = [hp({ heliportCode: "RKSS", latitude: 37.5583, longitude: 126.7906 })];
    const c = metarCandidates("RKSS", list);
    expect(c[0]).toEqual({ icao: "RKSS", nearby: false });
    expect(c.filter((x) => x.icao === "RKSS")).toHaveLength(1);
  });

  test("관측소가 아닌 장외이착륙장은 좌표상 가장 가까운 공항 순으로 대체한다", () => {
    // 수원 비행장 인근 좌표
    const list = [hp({ heliportCode: "SWX", latitude: 37.25, longitude: 127.01 })];
    const c = metarCandidates("SWX", list);
    expect(c[0]).toEqual({ icao: "RKSW", nearby: true, label: { key: "lib.metar-station.rksw" } });
    expect(c).toHaveLength(3);
    expect(c.every((x) => x.nearby)).toBe(true);
  });

  test("마스터에 없거나 좌표가 없으면 ICAO 형식이 아닌 이상 후보가 없다", () => {
    expect(metarCandidates("SWX", [])).toEqual([]);
    expect(metarCandidates("SWX", [hp({ heliportCode: "SWX" })])).toEqual([]);
    expect(metarCandidates(undefined, [])).toEqual([]);
  });
});
