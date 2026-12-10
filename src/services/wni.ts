// WNI(Weathernews) 기상 — 백엔드가 WNI 를 호출·가공해 내려주는 `/api/v1/aip/wni/*` 만 부른다.
// 프론트는 WNI 를 직접 부르지 않는다. 응답 타입은 swagger 자동 생성(types/api.ts)에 아직 없어
// 실제 응답(2026-12-10 확인)을 기준으로 여기에 직접 정의한다.
//
// 공통 규칙: HTTP 200 이어도 Block.status 를 먼저 본다. 시각은 Asia/Seoul 로컬
// "YYYY-MM-DDTHH:mm", 풍속 kt, 풍향은 불어오는 방향(무풍 null), 기온 ℃.
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

const BASE = "/api/v1/aip/wni";

// ---- types ----
export type WniBlockStatus =
  | "OK"
  | "SAMPLE"
  | "NOT_CONFIGURED"
  | "UNAVAILABLE"
  | "NO_DATA"
  | "SPEC_PENDING";

export interface WniBlock<T> {
  status: WniBlockStatus;
  reason: string | null;
  sample: boolean;
  source: string | null;
  data: T | null;
}

/** 지상 기상. lowCloudPercent 는 하층운량(%)이지 운저·시정이 아니다. */
export interface WniSurfaceWx {
  time: string;
  windSpeed: number | null;
  windDirection: number | null;
  temperature: number | null;
  lowCloudPercent: number | null;
  /** +0h 에는 null 일 수 있다(적산 강수는 +1h 부터). */
  precipitation: number | null;
}

export type WniFeatureStatus =
  | "LIVE"
  | "UNAVAILABLE"
  | "SAMPLE"
  | "NOT_CONFIGURED"
  | "SPEC_PENDING";

export interface WniFeature {
  feature: string;
  wniApi: string | null;
  endpoint: string | null;
  status: WniFeatureStatus;
  note: string | null;
}

export interface WniStatus {
  enabled: boolean;
  lfm: boolean;
  pointApi: string;
  skyApi: string;
  docSample: boolean;
  features: WniFeature[];
}

export interface WniDashboardFlight {
  scheduleId: string;
  scheduleNo: string | null;
  etd: string | null;
  eta: string | null;
  status: string | null;
  aircraftRegistrationNo: string | null;
  departureCode: string | null;
  arrivalCode: string | null;
  lowLevelStatus: string | null;
  lowLevelReason: string | null;
  departureSurface: WniBlock<WniSurfaceWx> | null;
  arrivalSurface: WniBlock<WniSurfaceWx> | null;
  /** 항로 방향 성분의 최댓값. + 정풍 / − 배풍. */
  cruiseMaxHeadwindKt: number | null;
  /** 측풍 성분 크기의 최댓값. */
  cruiseMaxCrosswindKt: number | null;
}

export interface WniDashboard {
  date: string;
  lfm: boolean;
  flights: WniDashboardFlight[];
}

export type WniPointRole = "DEPARTURE" | "WAYPOINT" | "ARRIVAL";

export interface WniRoutePoint {
  seq: number;
  role: WniPointRole;
  code: string | null;
  name: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceFromDepartureNm: number | null;
  estimatedTime: string | null;
}

export type WniLowLevelPointStatus =
  | "OK"
  | "OUT_OF_RANGE"
  | "NO_TIME"
  | "UNAVAILABLE";

export interface WniLowLevelPoint {
  seq: number;
  role: WniPointRole;
  code: string | null;
  estimatedTime: string | null;
  status: WniLowLevelPointStatus;
  reason: string | null;
  forecastTime: string | null;
  courseDeg: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  temperature: number | null;
  /** + 정풍 / − 배풍 */
  headwindKt: number | null;
  /** + 오른쪽에서 / − 왼쪽에서 */
  crosswindKt: number | null;
}

export interface WniRouteLowLevel {
  baseTimeUtc: string | null;
  cruiseAltitudeM: number | null;
  altitudeReference: "MSL" | "AGL" | null;
  cruiseAltitudeSource: string | null;
  points: WniLowLevelPoint[];
  departureSurface: WniBlock<WniSurfaceWx> | null;
  arrivalSurface: WniBlock<WniSurfaceWx> | null;
  maxHeadwindKt: number | null;
  maxCrosswindKt: number | null;
}

export interface WniBriefing {
  scheduleId: string;
  scheduleNo: string | null;
  flightDate: string | null;
  etd: string | null;
  eta: string | null;
  aircraft: {
    registrationNo: string | null;
    aircraftType: string | null;
    cruiseSpeedKt: number | null;
  } | null;
  route: {
    status: string | null;
    points: WniRoutePoint[];
    totalDistanceNm: number | null;
  } | null;
  lowLevel: WniBlock<WniRouteLowLevel>;
  sigmet: WniBlock<unknown>;
  airmet: WniBlock<unknown>;
  volcanicAsh: WniBlock<unknown>;
  visCeilingTimeline: WniBlock<unknown>;
}

export interface WniSectionCell {
  altitudeM: number;
  windSpeed: number | null;
  windDirection: number | null;
  temperature: number | null;
  headwindKt: number | null;
  crosswindKt: number | null;
}

export interface WniSectionSample {
  index: number;
  latitude: number;
  longitude: number;
  distanceNm: number;
  courseDeg: number | null;
  cells: WniSectionCell[];
}

export interface WniVerticalSection {
  scheduleId: string;
  baseTimeUtc: string | null;
  forecastTime: string | null;
  altitudeReference: "AGL" | "MSL";
  levelsM: number[];
  totalDistanceNm: number | null;
  samples: WniSectionSample[];
}

export interface WniProfileLevel {
  altitudeM: number;
  windSpeed: number | null;
  windDirection: number | null;
  temperature: number | null;
}

export interface WniHeliportLowLevel {
  heliport: {
    heliportCode: string;
    heliportName: string | null;
    icaoCode: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  baseTimeUtc: string | null;
  series: WniSurfaceWx[];
  profileTime: string | null;
  altitudeReference: "AGL" | "MSL";
  profile: WniProfileLevel[];
}

export interface WniRadarFrame {
  dataName: string;
  time: string;
  timeUtc: string;
  forecast: boolean;
  minZoom: number;
  maxZoom: number;
  /** [west, south, east, north] */
  bounds: [number, number, number, number];
  /** "/api/v1/aip/wni/radar/tiles/{dataName}/{z}/{x}/{y}" — 같은 출처라 인증 쿠키가 실린다. */
  tileUrl: string;
}

export interface WniRadarLegendStep {
  fromMmPerHour: number;
  rgba: [number, number, number, number];
}

export interface WniRadar {
  frames: WniRadarFrame[];
  legend: WniRadarLegendStep[];
  tileSize: number;
  coverageNote: string | null;
}

export interface WniVerticalSectionParams {
  maxAltitudeM?: number;
  stepM?: number;
  samples?: number;
}

// ---- key factory ----
export const wniKeys = {
  all: ["wni"] as const,
  status: () => [...wniKeys.all, "status"] as const,
  dashboard: (date: string) => [...wniKeys.all, "dashboard", date] as const,
  briefing: (scheduleId: string) =>
    [...wniKeys.all, "briefing", scheduleId] as const,
  verticalSection: (scheduleId: string, params: WniVerticalSectionParams) =>
    [...wniKeys.all, "vertical-section", scheduleId, params] as const,
  heliportLowLevel: (heliportCode: string) =>
    [...wniKeys.all, "heliport-low-level", heliportCode] as const,
  radar: () => [...wniKeys.all, "radar"] as const,
  sigmet: () => [...wniKeys.all, "sigmet"] as const,
  volcanicAsh: () => [...wniKeys.all, "volcanic-ash"] as const,
  upperHazard: (element: string, term: string) =>
    [...wniKeys.all, "upper-hazard", element, term] as const,
};

// ---- service functions ----
// 화면이 블록별로 상태·사유를 직접 보여주므로 전역 오류 토스트는 끈다.
const opts = { skipErrorToast: true } as const;

export function fetchWniStatus() {
  return apiClient.get<WniStatus>(`${BASE}/status`, opts);
}

export function fetchWniDashboard(date: string) {
  return apiClient.get<WniDashboard>(`${BASE}/dashboard`, {
    ...opts,
    query: { date },
  });
}

export function fetchWniBriefing(scheduleId: string) {
  return apiClient.get<WniBriefing>(
    `${BASE}/schedules/${encodeURIComponent(scheduleId)}/briefing`,
    opts,
  );
}

export function fetchWniVerticalSection(
  scheduleId: string,
  params: WniVerticalSectionParams = {},
) {
  return apiClient.get<WniBlock<WniVerticalSection>>(
    `${BASE}/schedules/${encodeURIComponent(scheduleId)}/vertical-section`,
    { ...opts, query: { ...params } },
  );
}

export function fetchWniHeliportLowLevel(heliportCode: string) {
  return apiClient.get<WniBlock<WniHeliportLowLevel>>(
    `${BASE}/heliports/${encodeURIComponent(heliportCode)}/low-level`,
    opts,
  );
}

export function fetchWniRadar() {
  return apiClient.get<WniBlock<WniRadar>>(`${BASE}/radar`, opts);
}

export function fetchWniSigmet() {
  return apiClient.get<WniBlock<unknown>>(`${BASE}/sigmet`, opts);
}

export function fetchWniVolcanicAsh() {
  return apiClient.get<WniBlock<unknown>>(`${BASE}/volcanic-ash`, opts);
}

export function fetchWniUpperHazard(element: string, term: string) {
  return apiClient.get<WniBlock<unknown>>(`${BASE}/upper-hazard`, {
    ...opts,
    query: { element, term },
  });
}

// ---- hooks ----
// LFM 은 1시간마다 갱신된다 — 10분 동안은 같은 값으로 본다.
const STALE_MS = 10 * 60_000;

export function useWniStatus() {
  return useQuery({
    queryKey: wniKeys.status(),
    queryFn: fetchWniStatus,
    staleTime: STALE_MS,
  });
}

export function useWniDashboard(date: string) {
  return useQuery({
    queryKey: wniKeys.dashboard(date),
    queryFn: () => fetchWniDashboard(date),
    enabled: Boolean(date),
    staleTime: STALE_MS,
  });
}

export function useWniBriefing(scheduleId: string | null) {
  return useQuery({
    queryKey: wniKeys.briefing(scheduleId ?? ""),
    queryFn: () => fetchWniBriefing(scheduleId as string),
    enabled: Boolean(scheduleId),
    staleTime: STALE_MS,
  });
}

export function useWniVerticalSection(scheduleId: string | null) {
  return useQuery({
    queryKey: wniKeys.verticalSection(scheduleId ?? "", {}),
    queryFn: () => fetchWniVerticalSection(scheduleId as string),
    enabled: Boolean(scheduleId),
    staleTime: STALE_MS,
  });
}

export function useWniHeliportLowLevel(heliportCode: string | null) {
  return useQuery({
    queryKey: wniKeys.heliportLowLevel(heliportCode ?? ""),
    queryFn: () => fetchWniHeliportLowLevel(heliportCode as string),
    enabled: Boolean(heliportCode),
    staleTime: STALE_MS,
  });
}

export function useWniRadar() {
  return useQuery({
    queryKey: wniKeys.radar(),
    queryFn: fetchWniRadar,
    // 관측은 5분 간격으로 늘어난다.
    staleTime: 5 * 60_000,
  });
}

export function useWniSigmet() {
  return useQuery({
    queryKey: wniKeys.sigmet(),
    queryFn: fetchWniSigmet,
    staleTime: STALE_MS,
  });
}

export function useWniVolcanicAsh() {
  return useQuery({
    queryKey: wniKeys.volcanicAsh(),
    queryFn: fetchWniVolcanicAsh,
    staleTime: STALE_MS,
  });
}

export function useWniUpperHazard(element = "turb", term = "stf") {
  return useQuery({
    queryKey: wniKeys.upperHazard(element, term),
    queryFn: () => fetchWniUpperHazard(element, term),
    staleTime: STALE_MS,
  });
}
