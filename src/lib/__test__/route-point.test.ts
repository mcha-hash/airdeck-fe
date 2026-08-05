import { toRoutePoint } from "../route-point";
import type { Heliport } from "@/services/heliport";

// 좌표만 갖고 있으면 되므로 실제 응답의 일부 필드만 채운 최소 픽스처.
const mk = (p: {
  heliportCode: string;
  heliportName?: string;
  latitude?: number;
  longitude?: number;
}): Heliport => ({ ...p }) as Heliport;

describe("toRoutePoint — 헬리포트 코드 → 지도 RoutePoint", () => {
  test("코드가 없으면(undefined·null·빈 문자열) null", () => {
    const list = [mk({ heliportCode: "RKSS", latitude: 37.5, longitude: 126.8 })];
    expect(toRoutePoint(undefined, list)).toBeNull();
    expect(toRoutePoint(null, list)).toBeNull();
    expect(toRoutePoint("", list)).toBeNull();
  });

  test("목록에 없는 코드는 null", () => {
    const list = [mk({ heliportCode: "RKSS", latitude: 37.5, longitude: 126.8 })];
    expect(toRoutePoint("RKPC", list)).toBeNull();
  });

  test("코드는 있지만 좌표가 없으면 null (지도에서 생략)", () => {
    const list = [mk({ heliportCode: "RKSS" })]; // latitude/longitude 미제공
    expect(toRoutePoint("RKSS", list)).toBeNull();
  });

  test("정상: 좌표가 있으면 code/name/lat/lon 을 채워 반환한다", () => {
    const list = [
      mk({ heliportCode: "RKSS", heliportName: "김포", latitude: 37.5, longitude: 126.8 }),
    ];
    expect(toRoutePoint("RKSS", list)).toEqual({
      code: "RKSS",
      name: "김포",
      lat: 37.5,
      lon: 126.8,
    });
  });

  test("이름이 없으면 name 은 undefined", () => {
    const list = [mk({ heliportCode: "RKSS", latitude: 37.5, longitude: 126.8 })];
    expect(toRoutePoint("RKSS", list)?.name).toBeUndefined();
  });

  test("적도·본초자오선(0, 0)도 유효한 좌표로 취급한다 — 0 은 falsy 지만 좌표 누락과 구분되어야 한다", () => {
    const list = [mk({ heliportCode: "EQ", latitude: 0, longitude: 0 })];
    expect(toRoutePoint("EQ", list)).toEqual({ code: "EQ", name: undefined, lat: 0, lon: 0 });
  });

  test("극점(±90)·180도선(±180) 좌표도 그대로 통과시킨다", () => {
    const list = [
      mk({ heliportCode: "NP", latitude: 90, longitude: 180 }),
      mk({ heliportCode: "SP", latitude: -90, longitude: -180 }),
    ];
    expect(toRoutePoint("NP", list)).toEqual({ code: "NP", name: undefined, lat: 90, lon: 180 });
    expect(toRoutePoint("SP", list)).toEqual({
      code: "SP",
      name: undefined,
      lat: -90,
      lon: -180,
    });
  });

  test("코드 대소문자가 다르면 다른 코드로 취급해 못 찾는다", () => {
    const list = [mk({ heliportCode: "RKSS", latitude: 37.5, longitude: 126.8 })];
    expect(toRoutePoint("rkss", list)).toBeNull();
  });
});
