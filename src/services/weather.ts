import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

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

export const weatherKeys = {
  all: ["weather"] as const,
  point: (lat: number, lon: number, date: string) =>
    [...weatherKeys.all, lat, lon, date] as const,
  // 여러 지점을 한 요청(다중좌표)으로 조회할 때의 키 — 코드 집합(순서 무관)+날짜.
  batch: (codes: string[], date: string) =>
    [...weatherKeys.all, "batch", [...codes].sort().join(","), date] as const,
};

// BE /aip/weather/hourly 응답(HourlyWeatherResponse, 이미 파싱된 HourEntry[]) → HourlyWeatherResult.
function beHourlyToResult(
  data: components["schemas"]["HourlyWeatherResponse"]
): HourlyWeatherResult {
  const points: HourlyWeatherPoint[] = (data.hourly ?? []).map((h) => {
    // time = "YYYY-MM-DDTHH:mm" (로컬) → 시각부만 떼어 hour 추출.
    const hour = Number.parseInt(h.time?.split("T")[1]?.slice(0, 2) ?? "", 10);
    return {
      hour: Number.isFinite(hour) ? hour : 0,
      temperature: h.temperature ?? 0,
      precipitation: h.precipitation ?? 0,
      windSpeed: h.windSpeed ?? 0,
      windDirection: h.windDirection ?? 0,
      windGust: h.windGusts ?? 0,
    };
  });
  return {
    points,
    // BE 는 이미 "HH:mm" (로컬) 로 내려줌.
    sunrise: data.sunrise ?? null,
    sunset: data.sunset ?? null,
  };
}

// 단일 지점 hourly 조회 (useHourlyWeather 가 사용). BE /aip/weather/hourly 경유 (Open-Meteo 프록시).
export async function fetchHourly(
  lat: number,
  lon: number,
  date: string
): Promise<HourlyWeatherResult> {
  const data = await apiClient.get<
    components["schemas"]["HourlyWeatherResponse"]
  >("/api/v1/aip/weather/hourly", {
    query: { latitude: lat, longitude: lon, date },
    skipErrorToast: true,
  });
  return beHourlyToResult(data);
}

// 여러 지점 hourly 를 지점별 BE /aip/weather/hourly 조회로 병렬 수집 (BE 단일지점 전용이라 N 회 호출).
// allSettled 로 한 지점 실패가 보드 전체를 막지 않게 하고, 성공분만 code 로 매핑해 반환.
// 지점 수 N 은 호출부에서 코드 dedup 되어 소수 + BE 캐시(same-origin)라 호출 부담 작음.
export async function fetchHourlyBatch(
  points: { code: string; lat: number; lon: number }[],
  date: string
): Promise<Record<string, HourlyWeatherResult>> {
  if (points.length === 0) return {};
  const settled = await Promise.allSettled(
    points.map((p) => fetchHourly(p.lat, p.lon, date))
  );
  const out: Record<string, HourlyWeatherResult> = {};
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") out[points[i].code] = r.value;
  });
  return out;
}

export function useHourlyWeather(
  lat: number,
  lon: number,
  date: string,
  // 패널 등 lazy 컨텍스트에서 열기 전 fetch 억제용. 기본 true (대시보드 기존 동작 유지).
  enabled = true,
) {
  return useQuery({
    queryKey: weatherKeys.point(lat, lon, date),
    queryFn: () => fetchHourly(lat, lon, date),
    enabled: enabled && Boolean(date),
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });
}

// ─── 바람 격자 (지도 viewport 위 파티클 애니메이션용) ─────────────────────────
// Open-Meteo 다중 좌표 한 번에 조회 → N×N 격자, 시각별(0~23h) 풍속·풍향 보관.
// 시각 스크럽은 refetch 없이 시간 인덱스만 바꿔 cell.speed[hour]/dir[hour] 사용.
// 고도 레벨(AGL 10~180m / 기압면 850·700hPa) 선택 가능 — 변수명만 동적 구성.

// 노출 고도 레벨. suffix = Open-Meteo 변수 접미사(현행 `wind_speed_*` 규칙).
export type WindLevelId =
  | "agl10"
  | "agl80"
  | "agl120"
  | "agl180"
  | "p850"
  | "p700";

export interface WindLevel {
  id: WindLevelId;
  suffix: string;
  label: { ko: string; en: string };
}

// 라벨은 고도(높이)로만 표기 — 850/700hPa 는 대략 고도 1.5km/3km 로 노출.
export const WIND_LEVELS: WindLevel[] = [
  { id: "agl10", suffix: "_10m", label: { ko: "10m", en: "10m" } },
  { id: "agl80", suffix: "_80m", label: { ko: "80m", en: "80m" } },
  { id: "agl120", suffix: "_120m", label: { ko: "120m", en: "120m" } },
  { id: "agl180", suffix: "_180m", label: { ko: "180m", en: "180m" } },
  { id: "p850", suffix: "_850hPa", label: { ko: "1.5km", en: "1.5km" } },
  { id: "p700", suffix: "_700hPa", label: { ko: "3km", en: "3km" } },
];

const levelSuffix = (id: WindLevelId): string =>
  WIND_LEVELS.find((l) => l.id === id)?.suffix ?? "_10m";

// BE /aip/weather/grid 의 level 파라미터 값 (선행 언더스코어 없는 형태: 10m/80m/.../850hPa).
const levelParam = (id: WindLevelId): string => levelSuffix(id).replace(/^_/, "");

export interface ForecastGridCellHourly {
  lat: number;
  lon: number;
  speed: number[]; // m/s, index=로컬 시각. windLevel 없으면 빈 배열
  dir: number[]; // deg(불어오는 방향)
  precip: number[]; // mm, index=로컬 시각. precip=false 면 빈 배열
}

export interface ForecastGridResult {
  cells: ForecastGridCellHourly[];
}

type Bbox = [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]

interface OpenMeteoGridLoc {
  latitude?: number;
  longitude?: number;
  // 변수명이 레벨별로 동적이라 인덱스 시그니처로 받는다 (time 은 string[]).
  hourly?: { time?: string[] } & Record<string, number[] | undefined>;
}

// 바람(선택 고도) + 강수를 한 격자 요청으로 — 둘 다 켜지면 호출 1회(429 완화).
// BE /aip/weather/grid 경유 (Open-Meteo raw 응답 passthrough → 아래 파서는 open-meteo 원본 키를 그대로 읽음).
async function fetchForecastGrid(
  bbox: Bbox,
  date: string,
  level: WindLevelId | null,
  precip: boolean,
  gridN: number,
): Promise<ForecastGridResult> {
  // passthrough 응답에서 읽을 open-meteo 원본 변수명 (요청이 아닌 파싱용).
  const suffix = level ? levelSuffix(level) : "";
  const speedVar = level ? `wind_speed${suffix}` : "";
  const dirVar = level ? `wind_direction${suffix}` : "";
  if (!level && !precip) return { cells: [] };

  const [minLon, minLat, maxLon, maxLat] = bbox;
  const n = Math.max(2, Math.min(10, gridN));
  const lats: number[] = [];
  const lons: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      lats.push(minLat + ((maxLat - minLat) * j) / (n - 1));
      lons.push(minLon + ((maxLon - minLon) * i) / (n - 1));
    }
  }

  const json = await apiClient.get<OpenMeteoGridLoc | OpenMeteoGridLoc[]>(
    "/api/v1/aip/weather/grid",
    {
      query: {
        latitude: lats.map((v) => v.toFixed(4)).join(","),
        longitude: lons.map((v) => v.toFixed(4)).join(","),
        date,
        level: level ? levelParam(level) : undefined,
        wind: Boolean(level),
        precip,
      },
      skipErrorToast: true,
    },
  );
  const arr = Array.isArray(json) ? json : [json];

  const cells: ForecastGridCellHourly[] = arr
    .map((loc) => {
      const times = loc.hourly?.time ?? [];
      const sp = level ? (loc.hourly?.[speedVar] ?? []) : [];
      const dr = level ? (loc.hourly?.[dirVar] ?? []) : [];
      const pr = precip ? (loc.hourly?.["precipitation"] ?? []) : [];
      // timezone 지정 시 time[i] = "YYYY-MM-DDTHH:00" → index 가 로컬 시각.
      const speed: number[] = [];
      const dir: number[] = [];
      const precipArr: number[] = [];
      times.forEach((tStr, i) => {
        const hour = Number.parseInt(tStr.split("T")[1]?.slice(0, 2) ?? "", 10);
        if (!Number.isFinite(hour)) return;
        if (level) {
          speed[hour] = sp[i] ?? 0;
          dir[hour] = dr[i] ?? 0;
        }
        if (precip) precipArr[hour] = pr[i] ?? 0;
      });
      return {
        lat: loc.latitude ?? 0,
        lon: loc.longitude ?? 0,
        speed,
        dir,
        precip: precipArr,
      };
    })
    .filter((c) => c.speed.length > 0 || c.precip.length > 0);

  return { cells };
}

export const forecastGridKeys = {
  all: ["forecast-grid"] as const,
  grid: (
    bbox: Bbox | null,
    date: string,
    level: WindLevelId | null,
    precip: boolean,
    gridN: number,
  ) =>
    [
      ...forecastGridKeys.all,
      bbox ? bbox.map((n) => n.toFixed(3)).join(",") : "none",
      date,
      level ?? "none",
      precip ? "precip" : "noprecip",
      gridN,
    ] as const,
};

/** 지도 화면 bbox 위 예보 격자(바람+강수) — windOn/rainOn 토글 시에만 fetch. */
export function useForecastGrid(
  bbox: Bbox | null,
  date: string,
  level: WindLevelId | null,
  precip: boolean,
  gridN: number,
  enabled: boolean,
) {
  return useQuery<ForecastGridResult>({
    queryKey: forecastGridKeys.grid(bbox, date, level, precip, gridN),
    queryFn: () => fetchForecastGrid(bbox as Bbox, date, level, precip, gridN),
    enabled: enabled && !!bbox && !!date && (!!level || precip),
    // 화면 이동 중 새 격자 fetch 동안 직전 격자를 유지 → 끊김 방지(429 시도 유지).
    placeholderData: keepPreviousData,
    // 한도(429) 완화: 같은 영역 재방문 시 오래 캐시 재사용.
    staleTime: 30 * 60_000,
    gcTime: 2 * 60 * 60_000,
    retry: false,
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

// ─── AIP 수집 NOTAM (구조화 — Q라인 좌표 포함, 지도 공역 오버레이용) ────────────
// /external/notam(정제 텍스트, 좌표 없음)과 달리 fullText(Q라인)·qcode·location 을 담아
// 좌표+반경 파싱이 가능하다. FIR(RKRR) 조회 시 공역 전체(공항 NOTAM 포함) 반환.
export type AipNotam = components["schemas"]["AipNotam"];

export const aipNotamKeys = {
  all: ["aip-notam"] as const,
  fir: (fir: string) => [...aipNotamKeys.all, "fir", fir] as const,
  location: (loc: string) => [...aipNotamKeys.all, "loc", loc] as const,
};

export async function fetchAipNotam(params: {
  location?: string;
  fir?: string;
}): Promise<AipNotam[]> {
  return apiClient.get<AipNotam[]>("/api/v1/aip/notam", {
    query: params,
    skipErrorToast: true,
  });
}

/** FIR 단위 수집 NOTAM — 지도 공역 원 오버레이용. enabled 로 lazy 조회. */
export function useAipNotamFir(fir: string, enabled: boolean) {
  return useQuery<AipNotam[]>({
    queryKey: aipNotamKeys.fir(fir),
    queryFn: () => fetchAipNotam({ fir }),
    enabled: enabled && Boolean(fir),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
  });
}

/** 공항(location) 단위 수집 NOTAM — 목록 팝오버용. location 있을 때만 조회. */
export function useAipNotamLocation(location: string | null | undefined) {
  return useQuery<AipNotam[]>({
    queryKey: aipNotamKeys.location(location ?? ""),
    queryFn: () => fetchAipNotam({ location: location as string }),
    enabled: Boolean(location),
    staleTime: 30 * 60_000,
    retry: false,
  });
}
