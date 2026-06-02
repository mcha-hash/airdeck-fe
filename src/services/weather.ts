import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

const TZ = "Asia/Seoul";

export interface HourlyWeatherPoint {
  hour: number; // 0..23 (Asia/Seoul)
  temperature: number; // °C
  precipitation: number; // mm
  windSpeed: number; // kt (10m)
  windDirection: number; // deg — 기상학적, 바람이 불어오는 방향 (북=0, 시계방향)
  windGust: number; // kt (10m gust)
}

export interface HourlyWeatherResult {
  points: HourlyWeatherPoint[];
  sunrise: string | null; // "HH:mm" (Asia/Seoul) — null 이면 미제공
  sunset: string | null; // "HH:mm" (Asia/Seoul)
}

interface OpenMeteoResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
    windspeed_10m?: number[];
    winddirection_10m?: number[];
    windgusts_10m?: number[];
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

export const weatherKeys = {
  all: ["weather"] as const,
  point: (lat: number, lon: number, date: string) =>
    [...weatherKeys.all, lat, lon, date] as const,
};

// Open-Meteo daily.sunrise/sunset 은 timezone 파라미터가 명시된 경우
// "YYYY-MM-DDTHH:mm" 형식. 시각부만 떼서 "HH:mm" 반환.
function extractClockTime(iso?: string): string | null {
  if (!iso) return null;
  const time = iso.split("T")[1];
  if (!time) return null;
  return time.slice(0, 5);
}

async function fetchHourly(
  lat: number,
  lon: number,
  date: string
): Promise<HourlyWeatherResult> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set(
    "hourly",
    "temperature_2m,precipitation,windspeed_10m,winddirection_10m,windgusts_10m"
  );
  url.searchParams.set("daily", "sunrise,sunset");
  url.searchParams.set("timezone", TZ);
  // 풍속/돌풍을 항공 표준 knots 로 직접 수신 (수동 변환 불필요).
  url.searchParams.set("wind_speed_unit", "kn");
  url.searchParams.set("start_date", date);
  url.searchParams.set("end_date", date);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as OpenMeteoResponse;

  const times = data.hourly?.time ?? [];
  const temps = data.hourly?.temperature_2m ?? [];
  const precs = data.hourly?.precipitation ?? [];
  const windSpeeds = data.hourly?.windspeed_10m ?? [];
  const windDirs = data.hourly?.winddirection_10m ?? [];
  const windGusts = data.hourly?.windgusts_10m ?? [];

  const points: HourlyWeatherPoint[] = times.map((t, i) => {
    const time = t.split("T")[1] ?? "00:00";
    const hour = Number.parseInt(time.slice(0, 2), 10) || 0;
    return {
      hour,
      temperature: temps[i] ?? 0,
      precipitation: precs[i] ?? 0,
      windSpeed: windSpeeds[i] ?? 0,
      windDirection: windDirs[i] ?? 0,
      windGust: windGusts[i] ?? 0,
    };
  });

  return {
    points,
    sunrise: extractClockTime(data.daily?.sunrise?.[0]),
    sunset: extractClockTime(data.daily?.sunset?.[0]),
  };
}

export function useHourlyWeather(lat: number, lon: number, date: string) {
  return useQuery({
    queryKey: weatherKeys.point(lat, lon, date),
    queryFn: () => fetchHourly(lat, lon, date),
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });
}

// ─── BE 외부 항공기상 / NOTAM (KMA 캐시) ──────────────────────────────────────
// 위 Open-Meteo (시간별 기온·바람) 와 별개. 브리핑 시트의 METAR/TAF·NOTAM 섹션용.
// BE: GET /api/v1/external/weather?icaoCode&dataType, GET /api/v1/external/notam?icaoCode.
// 외부 API 실패 시 rawText/notams=null 로 응답 → 404 아님, skipErrorToast 로 toast 억제.

export type WeatherResponse = components["schemas"]["WeatherResponse"];
export type NotamResponse = components["schemas"]["NotamResponse"];
export type NotamItem = components["schemas"]["NotamItem"];

export type WeatherDataType = "METAR" | "TAF";

// 항로 기상 고정 인근 공항 세트 (수도권 운항 기준). 출발/도착 외 항로상 METAR 표시용.
// 추후 운영자 설정화 가능 — 현재는 상수. 출발/도착과 중복되는 코드는 호출부에서 제외.
export const ENROUTE_WEATHER_STATIONS: ReadonlyArray<{
  icao: string;
  label: string;
}> = [
  { icao: "RKSM", label: "서울" },
  { icao: "RKSW", label: "수원" },
  { icao: "RKSO", label: "오산" },
  { icao: "RKTP", label: "서산" },
];

export const externalWeatherKeys = {
  all: ["external-weather"] as const,
  metarTaf: (icaoCode: string, dataType: WeatherDataType) =>
    [...externalWeatherKeys.all, icaoCode, dataType] as const,
  notam: (icaoCode: string) =>
    ["external-notam", icaoCode] as const,
};

export async function fetchAirportWeather(
  icaoCode: string,
  dataType: WeatherDataType
): Promise<WeatherResponse> {
  return apiClient.get<WeatherResponse>("/api/v1/external/weather", {
    query: { icaoCode, dataType },
    skipErrorToast: true,
  });
}

/** 공항 METAR/TAF 조회 — icaoCode (헬리포트 자연키) + dataType. */
export function useAirportWeather(
  icaoCode: string | null | undefined,
  dataType: WeatherDataType
) {
  return useQuery<WeatherResponse>({
    queryKey: externalWeatherKeys.metarTaf(icaoCode ?? "", dataType),
    queryFn: () => fetchAirportWeather(icaoCode as string, dataType),
    enabled: Boolean(icaoCode),
    staleTime: 10 * 60_000,
    retry: false,
  });
}

export async function fetchNotam(icaoCode: string): Promise<NotamResponse> {
  return apiClient.get<NotamResponse>("/api/v1/external/notam", {
    query: { icaoCode },
    skipErrorToast: true,
  });
}

/** NOTAM 조회 — icaoCode (공항/FIR 코드, 예: RKRR). */
export function useNotam(icaoCode: string | null | undefined) {
  return useQuery<NotamResponse>({
    queryKey: externalWeatherKeys.notam(icaoCode ?? ""),
    queryFn: () => fetchNotam(icaoCode as string),
    enabled: Boolean(icaoCode),
    staleTime: 10 * 60_000,
    retry: false,
  });
}
