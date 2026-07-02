import type { Heliport } from "@/services/heliport";
// 타입 전용 import — RouteMap(mapbox-gl 포함) 을 런타임 번들에 끌어들이지 않는다.
import type { RoutePoint } from "@/components/schedule/route-map";

export type { RoutePoint };

/** 헬리포트 코드를 좌표 있는 RoutePoint 로 변환. 좌표 없으면 null(지도에서 생략). */
export function toRoutePoint(
  code: string | undefined | null,
  heliports: Heliport[]
): RoutePoint | null {
  if (!code) return null;
  const h = heliports.find((hp) => hp.heliportCode === code);
  if (!h || typeof h.latitude !== "number" || typeof h.longitude !== "number")
    return null;
  return {
    code: h.heliportCode,
    name: h.heliportName ?? undefined,
    lat: h.latitude,
    lon: h.longitude,
  };
}
