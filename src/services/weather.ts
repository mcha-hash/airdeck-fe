import type { Msg } from "@/lib/i18n";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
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

export interface HourlyWeatherBatchResult {
  /** 성공한 지점의 code → 조회 결과. */
  data: Record<string, HourlyWeatherResult>;
  /** 실패한 지점의 code → 실패 사유(aipErrorReason 결과, 사유 미포함이면 undefined). */
  failed: Record<string, string | undefined>;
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
// 좌표(소수 4자리 반올림)가 같은 지점은 1회만 호출하고 결과를 그 좌표를 쓰는 모든 code 에 되돌린다
// — 항로 중간지점 역방향 쌍(mid:A>B/mid:B>A)·좌표가 겹치는 헬리포트(다른 code, 동일 좌표) 중복 제거.
// allSettled 로 한 지점 실패가 보드 전체를 막지 않게 하고, 실패한 code 는 사유(aipErrorReason)와
// 함께 failed 로 반환한다 — 상류(Open-Meteo) 일일 한도 소진이 원인이라 재시도는 하지 않는다.
export async function fetchHourlyBatch(
  points: { code: string; lat: number; lon: number }[],
  date: string
): Promise<HourlyWeatherBatchResult> {
  if (points.length === 0) return { data: {}, failed: {} };

  const byCoord = new Map<string, { lat: number; lon: number; codes: string[] }>();
  for (const p of points) {
    const key = `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
    const entry = byCoord.get(key);
    if (entry) entry.codes.push(p.code);
    else byCoord.set(key, { lat: p.lat, lon: p.lon, codes: [p.code] });
  }
  const coordEntries = [...byCoord.values()];

  const settled = await Promise.allSettled(
    coordEntries.map((e) => fetchHourly(e.lat, e.lon, date))
  );

  const data: Record<string, HourlyWeatherResult> = {};
  const failed: Record<string, string | undefined> = {};
  settled.forEach((r, i) => {
    const { codes } = coordEntries[i];
    if (r.status === "fulfilled") {
      codes.forEach((code) => {
        data[code] = r.value;
      });
    } else {
      const reason = aipErrorReason(r.reason);
      codes.forEach((code) => {
        failed[code] = reason;
      });
    }
  });
  return { data, failed };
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
  label: Msg;
}

// 라벨은 고도(높이)로만 표기 — 850/700hPa 는 대략 고도 1.5km/3km 로 노출.
export const WIND_LEVELS: WindLevel[] = [
  { id: "agl10", suffix: "_10m", label: { key: "services.weather.label" } },
  { id: "agl80", suffix: "_80m", label: { key: "services.weather.label_2" } },
  { id: "agl120", suffix: "_120m", label: { key: "services.weather.label_3" } },
  { id: "agl180", suffix: "_180m", label: { key: "services.weather.label_4" } },
  { id: "p850", suffix: "_850hPa", label: { key: "services.weather.label_5" } },
  { id: "p700", suffix: "_700hPa", label: { key: "services.weather.label_6" } },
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

// ─── BE 수집 METAR / TAF (AIP) ────────────────────────────────────────────────
// 위 Open-Meteo (시간별 기온·바람) 와 별개. 브리핑 시트의 METAR/TAF 섹션용.
// sync-api 2026-07-30: /external/weather (통합 WeatherResponse) 폐기 → 종류별 AIP endpoint
// 로 분리. GET /api/v1/aip/metar/{icao} (AipMetar), GET /api/v1/aip/taf/{icao} (AipTaf) — 각각
// 수집본 최신 1건. 원문 필드명이 비대칭(METAR=msgText, TAF=rawText) 이라 아래에서 정규화한다.
// 값이 없으면 200+null 이 아니라 503 (AIP_503, 소스 실패 사유 포함) → skipErrorToast 로 억제하고
// 호출부는 data 부재(= "정보 없음") 로 처리한다.

export type AipMetar = components["schemas"]["AipMetar"];
export type AipTaf = components["schemas"]["AipTaf"];

export type WeatherDataType = "METAR" | "TAF";

/** METAR/TAF 원문 정규화 결과 — 두 AIP DTO 의 공통 표시 항목만 추린 것. */
export interface AirportWeatherText {
  icaoCode: string;
  dataType: WeatherDataType;
  rawText: string | null;
  observedAt: string | null; // issueTime (발행/관측 시각)
}

/**
 * AIP 503(AIP_503) 응답에 담긴 실패 사유 문장 추출.
 *
 * 주의: `ApiError.message` 를 쓰면 안 된다. `lib/api/client.ts` 의 `extractErrorMessage` 가
 * 502/503/504 를 "앞단 프록시 게이트웨이 장애" 로 간주해 **body 를 파싱하기도 전에**
 * "서버에 연결할 수 없습니다..." 고정 문구로 치환하기 때문이다. BE 가 보낸 실제 사유
 * (어느 소스가 죽었는지 / '해당 공항 TAF 미발행')는 `ApiError.body` 에만 보존된다.
 */
export function aipErrorReason(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  const body = err.body;
  if (typeof body === "string") return body.trim() || undefined;
  if (!body || typeof body !== "object") return undefined;

  const b = body as Record<string, unknown>;
  if (typeof b.message === "string" && b.message.trim()) return b.message.trim();
  if (b.error && typeof b.error === "object") {
    const inner = (b.error as Record<string, unknown>).message;
    if (typeof inner === "string" && inner.trim()) return inner.trim();
  }
  if (typeof b.error === "string" && b.error.trim()) return b.error.trim();
  return undefined;
}

// ─── AIP 외부 수집원 상태 (진단) ──────────────────────────────────────────────
// GET /api/v1/aip/sources — 소스별 UP/DOWN/UNKNOWN + 마지막 성공·실패 시각 + 실패 사유.
// METAR/TAF 가 안 보일 때 "코드 버그 vs 외부 소스 장애" 를 화면에서 가르는 용도.
// UNKNOWN 은 장애가 아니라 '기동 후 아직 시도 기록 없음'. 상태는 BE 메모리 보관이라 재기동 시 초기화된다.
export type AipSourceHealth = components["schemas"]["AipSourceHealthResponse"];

export const aipSourceKeys = {
  all: ["aip-sources"] as const,
};

export async function fetchAipSources(): Promise<AipSourceHealth[]> {
  return apiClient.get<AipSourceHealth[]>("/api/v1/aip/sources", {
    skipErrorToast: true,
  });
}

/** 수집원 상태 목록 — 진단 패널에서 열릴 때만(enabled) 조회. */
export function useAipSources(enabled: boolean) {
  return useQuery<AipSourceHealth[]>({
    queryKey: aipSourceKeys.all,
    queryFn: fetchAipSources,
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

// 항로 기상 고정 인근 공항 세트 (수도권 운항 기준). 출발/도착 외 항로상 METAR 표시용.
// 추후 운영자 설정화 가능 — 현재는 상수. 출발/도착과 중복되는 코드는 호출부에서 제외.
export const ENROUTE_WEATHER_STATIONS: ReadonlyArray<{
  icao: string;
  label: Msg;
}> = [
  { icao: "RKSM", label: { key: "services.weather.rksm" } },
  { icao: "RKSW", label: { key: "services.weather.rksw" } },
  { icao: "RKSO", label: { key: "services.weather.rkso" } },
  { icao: "RKTP", label: { key: "services.weather.rktp" } },
];

export const externalWeatherKeys = {
  all: ["external-weather"] as const,
  metarTaf: (icaoCode: string, dataType: WeatherDataType) =>
    [...externalWeatherKeys.all, icaoCode, dataType] as const,
};

export async function fetchAirportWeather(
  icaoCode: string,
  dataType: WeatherDataType
): Promise<AirportWeatherText> {
  const icao = encodeURIComponent(icaoCode);
  if (dataType === "TAF") {
    const taf = await apiClient.get<AipTaf>(`/api/v1/aip/taf/${icao}`, {
      skipErrorToast: true,
    });
    return {
      icaoCode,
      dataType,
      rawText: taf.rawText ?? null,
      observedAt: taf.issueTime ?? null,
    };
  }
  const metar = await apiClient.get<AipMetar>(`/api/v1/aip/metar/${icao}`, {
    skipErrorToast: true,
  });
  return {
    icaoCode,
    dataType,
    rawText: metar.msgText ?? null,
    observedAt: metar.issueTime ?? null,
  };
}

/** 공항 METAR/TAF 조회 — icaoCode (헬리포트 자연키) + dataType. */
export function useAirportWeather(
  icaoCode: string | null | undefined,
  dataType: WeatherDataType
) {
  return useQuery<AirportWeatherText>({
    queryKey: externalWeatherKeys.metarTaf(icaoCode ?? "", dataType),
    queryFn: () => fetchAirportWeather(icaoCode as string, dataType),
    enabled: Boolean(icaoCode),
    staleTime: 10 * 60_000,
    retry: false,
  });
}

// ─── AIP 수집 NOTAM (구조화 — Q라인 좌표 포함, 지도 공역 오버레이용) ────────────
// fullText(Q라인)·qcode·location 을 담아 좌표+반경 파싱이 가능하다.
// FIR(RKRR) 조회 시 공역 전체(공항 NOTAM 포함) 반환.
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

// ─── 경로 저촉 NOTAM (POST /aip/notam/route) ─────────────────────────────────
// 비행 순서대로의 지점(출발→경유→도착)을 보내면 BE 가 3조건(항로 회랑·시각 겹침·
// 항로 영향 항목)으로 판정해 저촉(conflict=true)과 참고(false)만 돌려준다.
// 경로와 무관한 건은 애초에 응답에 없다 → FIR 전체를 받아 FE 가 거르던 방식을 대체.
export type NotamRouteItem = components["schemas"]["NotamRouteResponse"];
export type NotamRoutePoint = components["schemas"]["Point"];

/** 항로 회랑 반경(NM). BE 기본값과 동일 — 헬기 단거리 적정성은 실측 후 조정 예정. */
export const NOTAM_CORRIDOR_NM = 30;

/** 브리핑 시트 전용 회랑 반경(NM) — 헬기 단거리 운항에 30NM 은 무관한 NOTAM 이 과다해 좁힌다(현업 요청). 지도는 위 기본값 유지. */
export const BRIEFING_NOTAM_CORRIDOR_NM = 10;

/**
 * 운항일 + "HH:mm[:ss]" → 경로 저촉 조회용 KST date-time 문자열.
 * BE 안내 예시가 오프셋 없는 로컬 표기("2026-07-28T09:00")라 그대로 맞춘다.
 * Date 객체를 거치지 않는다 — 브라우저 타임존이 개입해 어긋날 수 있어서다.
 */
export function kstDateTime(
  date: string | undefined,
  time: string | undefined,
): string | undefined {
  if (!date || !time) return undefined;
  const m = /^(\d{2}):(\d{2})/.exec(time);
  return m ? `${date}T${m[1]}:${m[2]}` : undefined;
}

export const notamRouteKeys = {
  all: ["aip-notam-route"] as const,
  route: (date: string, corridorNm: number, points: NotamRoutePoint[]) =>
    [
      ...notamRouteKeys.all,
      date,
      corridorNm,
      // forecastGridKeys 와 동일 규칙 — 객체 참조 대신 primitive 로 직렬화해 키를 안정화.
      // (매 렌더 새 배열이 와도 같은 좌표·시각이면 refetch 하지 않는다)
      points
        .map(
          (p) =>
            `${p.code ?? ""}:${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}:${p.takeoffTime ?? ""}:${p.landingTime ?? ""}`,
        )
        .join("|"),
    ] as const,
};

export async function fetchNotamRoute(body: {
  date: string;
  corridorNm?: number;
  /** V(VFR)/I(IFR) — 미지정 시 BE 가 전부 포함(안전측 기본값) */
  flightRule?: "V" | "I";
  points: NotamRoutePoint[];
}): Promise<NotamRouteItem[]> {
  return apiClient.post<NotamRouteItem[]>("/api/v1/aip/notam/route", body, {
    skipErrorToast: true,
  });
}

/**
 * 경로 저촉 NOTAM — 지도 공역 원·브리핑 시트 공용.
 * points 는 최소 2개(출발·도착)여야 하며 미만이면 조회하지 않는다.
 */
export function useNotamRoute(
  date: string | undefined,
  points: NotamRoutePoint[],
  enabled: boolean,
  corridorNm: number = NOTAM_CORRIDOR_NM,
  flightRule?: "V" | "I",
) {
  return useQuery<NotamRouteItem[]>({
    queryKey: [...notamRouteKeys.route(date ?? "", corridorNm, points), flightRule ?? ""],
    queryFn: () =>
      fetchNotamRoute({ date: date as string, corridorNm, flightRule, points }),
    enabled: enabled && Boolean(date) && points.length >= 2,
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

// ── 일출·일몰 (야간 운항 판정) ────────────────────────────────────────────────
// BE /aip/sunrise-sunset (Open-Meteo 제공값). 쿼리 파라미터는 lat/lon 이다
// (latitude/longitude 로 보내면 400 MISSING_PARAMETER). 자격유지 야간 요건의
// 근거 목록에서 이착륙 시각이 야간인지 판정하는 데 쓴다.

export interface SunTimes {
  sunrise: string | null; // "HH:mm" (Asia/Seoul) — 소스 이상 시 null
  sunset: string | null;
}

export const sunKeys = {
  all: ["sun-times"] as const,
  batch: (keys: string[]) =>
    [...sunKeys.all, [...keys].sort().join("|")] as const,
};

/** BE LocalTime 은 런타임에 "HH:mm:ss" 문자열로 온다(스키마는 객체지만). "HH:mm" 으로 절삭. */
function toHm(v: unknown): string | null {
  return typeof v === "string" && v.length >= 5 ? v.slice(0, 5) : null;
}

export async function fetchSunTimes(
  lat: number,
  lon: number,
  date: string
): Promise<SunTimes> {
  const d = await apiClient.get<components["schemas"]["SunriseSunsetResponse"]>(
    "/api/v1/aip/sunrise-sunset",
    { query: { lat, lon, date }, skipErrorToast: true }
  );
  return { sunrise: toHm(d.sunrise), sunset: toHm(d.sunset) };
}

export interface SunPoint {
  /** 결과 조회용 키 — `${lat},${lon},${date}` 형태로 호출부가 만든다. */
  key: string;
  lat: number;
  lon: number;
  date: string;
}

/**
 * 여러 (좌표, 날짜)의 일출·일몰을 병렬 수집. 상류(Open-Meteo)가 한 지점을 못 주면
 * 503 이 나므로 allSettled 로 부분 실패를 흡수한다 — 빠진 키는 "판정 불가" 로 표시한다.
 */
export async function fetchSunTimesBatch(
  points: SunPoint[]
): Promise<Record<string, SunTimes>> {
  const out: Record<string, SunTimes> = {};
  const settled = await Promise.allSettled(
    points.map((p) =>
      fetchSunTimes(p.lat, p.lon, p.date).then((r) => [p.key, r] as const)
    )
  );
  for (const s of settled) if (s.status === "fulfilled") out[s.value[0]] = s.value[1];
  return out;
}

export function useSunTimesBatch(
  points: SunPoint[],
  options?: { enabled?: boolean }
) {
  return useQuery<Record<string, SunTimes>>({
    queryKey: sunKeys.batch(points.map((p) => p.key)),
    queryFn: () => fetchSunTimesBatch(points),
    // 지난 날짜의 일출·일몰은 변하지 않는다 — 팝오버를 다시 열어도 재조회 불필요.
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: false,
    enabled: (options?.enabled ?? true) && points.length > 0,
  });
}
