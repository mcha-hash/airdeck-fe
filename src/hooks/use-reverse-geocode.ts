"use client";

import { useQuery } from "@tanstack/react-query";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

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
  language: "ko" | "en",
): Promise<ReverseGeocodeResult> {
  if (!MAPBOX_TOKEN) throw new Error("MAPBOX token missing");
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`,
  );
  url.searchParams.set("access_token", MAPBOX_TOKEN);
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
  language: "ko" | "en" = "en",
) {
  return useQuery<ReverseGeocodeResult>({
    queryKey: ["reverse-geocode", lat, lng, language],
    queryFn: () => fetchAddress(lat as number, lng as number, language),
    enabled:
      typeof lat === "number" &&
      typeof lng === "number" &&
      Boolean(MAPBOX_TOKEN),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}
