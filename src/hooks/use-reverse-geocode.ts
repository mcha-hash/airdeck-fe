"use client";

import type { Lang } from "@/components/layout/language-provider";
import { useQuery } from "@tanstack/react-query";

// 토큰은 모듈 로드 시점에 캡처하지 않고 호출할 때마다 읽는다 — 캡처하면 테스트가 주입할 수
// 없어 실행 환경의 .env 유무에 결과가 좌우된다(.env 는 git 미추적이라 CI 에는 없다).
// Next 는 `process.env.NEXT_PUBLIC_*` 리터럴을 빌드 타임에 치환하므로 함수 안이어도 동일하다.
function mapboxToken(): string | undefined {
  return process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
}

export interface ReverseGeocodeResult {
  address: string;
}

interface MapboxFeature {
  place_name?: string;
}

interface MapboxResponse {
  features?: MapboxFeature[];
}

async function fetchAddress(
  lat: number,
  lng: number,
  language: Lang,
): Promise<ReverseGeocodeResult> {
  const token = mapboxToken();
  if (!token) throw new Error("MAPBOX token missing");
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`,
  );
  url.searchParams.set("access_token", token);
  url.searchParams.set("language", language);
  url.searchParams.set("limit", "1");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Mapbox ${res.status}`);
  const json = (await res.json()) as MapboxResponse;
  return { address: json.features?.[0]?.place_name ?? "" };
}

// 좌표가 거의 불변이라 staleTime/gcTime 모두 Infinity — 세션 동안 한 좌표당 1회 호출.
// 외부 의존(Mapbox token) 미설정 시 query disabled 로 silent skip.
export function useReverseGeocode(
  lat: number | undefined,
  lng: number | undefined,
  language: Lang = "en",
) {
  return useQuery<ReverseGeocodeResult>({
    queryKey: ["reverse-geocode", lat, lng, language],
    queryFn: () => fetchAddress(lat as number, lng as number, language),
    enabled:
      typeof lat === "number" &&
      typeof lng === "number" &&
      Boolean(mapboxToken()),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}
