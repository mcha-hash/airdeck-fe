"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import dynamic from "@/lib/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Wind, CloudRain, Thermometer } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { useHeliportList } from "@/services/heliport";
import {
  weatherKeys,
  fetchHourlyBatch,
  type HourlyWeatherPoint,
  type HourlyWeatherResult,
} from "@/services/weather";
import { pickHourPoint, WIND_GUST_DELTA_KT } from "@/lib/weather-format";
import {
  assessPoint,
  worstLevel,
  impactLabel,
  impactTextClass,
  impactDotClass,
  type ImpactLevel,
  type PointImpact,
} from "@/lib/flight-weather-impact";
import { toRoutePoint, type RoutePoint } from "@/lib/route-point";
import { timeToMinutes, minutesToTimeStr } from "@/components/common/timeline-primitives";
import { useDashboardDateStore } from "@/store/use-dashboard-date-store";

// mapbox-gl + three.js 가 무거워 보드에는 상시 마운트하지 않는다. 행 클릭 → 모달을 열 때만
// (dynamic import) 마운트되고, 모달을 닫으면 언마운트된다.
const RouteMap = dynamic(
  () => import("@/components/schedule/route-map").then((m) => m.RouteMap),
  {
    loading: () => (
      <div className="h-full w-full animate-pulse rounded-md border border-border bg-muted/20" />
    ),
  }
);

type LangMap = Msg;

const EMPTY_SCHEDULE: LangMap = { key: "dashboard.route-weather-view.emptySchedule" };
const NO_COORDS: LangMap = { key: "dashboard.route-weather-view.noCoords" };
// 상류(Open-Meteo) 조회 실패(AIP 503) — 좌표는 있지만 데이터를 못 받아온 상태. "좌표 없음"과 구분.
const WX_UNAVAILABLE: LangMap = { key: "dashboard.route-weather-view.wxUnavailable" };
const SUMMARY_WARN: LangMap = { key: "dashboard.route-weather-view.summaryWarn" };
const SUMMARY_CAUTION: LangMap = { key: "dashboard.route-weather-view.summaryCaution" };

// 행 좌측 기상값이 출발/항로중간/도착 중 어느 지점 것인지 라벨. (worst 지점 값을 표시하므로 명시.)
type SideKey = "dep" | "enr" | "arr";
const SIDE_LABEL: Record<SideKey, LangMap> = {
  dep: { key: "dashboard.route-weather-view.dep" },
  enr: { key: "dashboard.route-weather-view.enr" },
  arr: { key: "dashboard.route-weather-view.arr" },
};

// 편 종합 심각도(overall) 미산정 상태 — 좌표/기상 데이터 둘 다 없을 때.
type RowLevel = ImpactLevel | "unknown";

const LEVEL_RANK: Record<ImpactLevel, number> = { ok: 0, caution: 1, warn: 2 };
// 정렬 기준: warn > caution > ok > unknown(미산정, 맨 뒤).
const SORT_RANK: Record<RowLevel, number> = {
  warn: 3,
  caution: 2,
  ok: 1,
  unknown: 0,
};

// 리딩 상태 배지 톤(틴트+보더) — §7 배지 컨벤션. 고정 폭으로 라벨 길이차(Warn/Caution/OK) 정렬.
const IMPACT_BADGE: Record<RowLevel, string> = {
  warn: "border-destructive/20 bg-destructive/10 text-destructive",
  caution: "border-warning/20 bg-warning/10 text-warning",
  ok: "border-success/20 bg-success/10 text-success",
  unknown: "border-border bg-muted text-muted-foreground",
};

interface WeatherByCodeEntry {
  data?: HourlyWeatherResult;
  isLoading: boolean;
  failed: boolean;
  reason?: string;
}

interface SidePoint {
  point: RoutePoint | null;
  wx: HourlyWeatherPoint | null;
  impact: PointImpact | null;
  isLoading: boolean;
  failed: boolean;
  reason?: string;
}

interface FlightRow {
  schedule: Schedule;
  departure: SidePoint;
  enroute: SidePoint;
  arrival: SidePoint;
  overall: RowLevel;
}

// 출발/도착 코드로 항로 중간지점의 합성 code 를 만든다 — uniquePoints 수집과 행별 조회에서 공용.
function midCode(depCode: string, arrCode: string): string {
  return `mid:${depCode}>${arrCode}`;
}

// 편의 한 지점(출발/도착/항로중간) — resolved 좌표 → 시간대 포인트 선택 → 운항 영향 판정.
function buildSide(
  point: RoutePoint | null,
  time: string | undefined,
  wxByCode: Map<string, WeatherByCodeEntry>
): SidePoint {
  if (!point) {
    return { point: null, wx: null, impact: null, isLoading: false, failed: false };
  }
  const entry = wxByCode.get(point.code);
  const wx = entry?.data ? pickHourPoint(entry.data.points, time) : null;
  const impact = wx
    ? assessPoint({
        windSpeed: wx.windSpeed,
        windGust: wx.windGust,
        precip: wx.precipitation,
        temp: wx.temperature,
        crosswind: null,
      })
    : null;
  return {
    point,
    wx,
    impact,
    isLoading: !!entry?.isLoading,
    failed: !!entry?.failed,
    reason: entry?.reason,
  };
}

// 행에 표시할 핵심 기상값 — dep/enroute/arr 중 판정이 가장 나쁜 쪽(동률이면 앞선 순서: dep→enroute→arr).
function pickWorstSide(dep: SidePoint, enroute: SidePoint, arr: SidePoint): SidePoint {
  const candidates = [dep, enroute, arr].filter(
    (s): s is SidePoint & { impact: PointImpact } => !!s.impact
  );
  if (candidates.length === 0) {
    return dep.point ? dep : enroute.point ? enroute : arr;
  }
  return candidates.reduce((worst, cur) =>
    LEVEL_RANK[cur.impact.overall] > LEVEL_RANK[worst.impact.overall] ? cur : worst
  );
}

// 편 지점(dep/enroute/arr) dot 색상 — 판정(impact) 있으면 심각도색, 없으면 좌표 유무로 구분.
// 조회 실패(failed)는 "좌표 없음"과 같은 회색이되 warning 링을 둘러 원인이 다름을 구분한다.
function sideDotClass(side: SidePoint): string {
  if (side.impact) return impactDotClass(side.impact.overall);
  if (side.failed) return "bg-muted-foreground/30 ring-1 ring-warning/60";
  return "bg-muted-foreground/30";
}

/** 그날 전체 운항 날씨 보드 — 편별 출발/항로중간/도착 지점 날씨를 요약해 심각도순으로 나열한다. */
export function RouteWeatherView() {
  const { t } = useLanguage();
  // Flight Timeline(대시보드 상단)과 공유하는 선택 날짜 — 날짜 변경 시 함께 갱신.
  const selectedDate = useDashboardDateStore((s) => s.date);
  const { data: schedulesData, isLoading: schedulesLoading } = useScheduleList({
    startDate: selectedDate,
    endDate: selectedDate,
  });
  const { data: heliports } = useHeliportList({});
  const allSchedules = schedulesData ?? [];

  // 유니크 좌표 지점(출발+도착+항로중간, 코드 dedup, 좌표 있는 것만) — 지점별로 날씨를 1회만 조회.
  const uniquePoints: RoutePoint[] = [];
  {
    const seen = new Set<string>();
    const addPoint = (p: RoutePoint | null) => {
      if (p && !seen.has(p.code)) {
        seen.add(p.code);
        uniquePoints.push(p);
      }
    };
    for (const s of allSchedules) {
      const dep = toRoutePoint(s.departureHeliportId, heliports ?? []);
      const arr = toRoutePoint(s.arrivalHeliportId, heliports ?? []);
      addPoint(dep);
      addPoint(arr);
      if (dep && arr) {
        addPoint({
          code: midCode(dep.code, arr.code),
          name: undefined,
          lat: (dep.lat + arr.lat) / 2,
          lon: (dep.lon + arr.lon) / 2,
        });
      }
    }
  }

  // 다중좌표 배치 조회 — 지점 수와 무관하게 요청 1회.
  const batchQuery = useQuery({
    queryKey: weatherKeys.batch(
      uniquePoints.map((p) => p.code),
      selectedDate
    ),
    queryFn: () => fetchHourlyBatch(uniquePoints, selectedDate),
    enabled: uniquePoints.length > 0,
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });

  const wxByCode = new Map<string, WeatherByCodeEntry>();
  uniquePoints.forEach((p) => {
    wxByCode.set(p.code, {
      data: batchQuery.data?.data[p.code],
      isLoading: batchQuery.isLoading,
      failed: Object.hasOwn(batchQuery.data?.failed ?? {}, p.code),
      reason: batchQuery.data?.failed[p.code],
    });
  });

  // 편별 판정 + 심각도 내림차순(동률은 ETD 오름차순) 정렬.
  const rows: FlightRow[] = allSchedules
    .map((schedule) => {
      const depPoint = toRoutePoint(schedule.departureHeliportId, heliports ?? []);
      const arrPoint = toRoutePoint(schedule.arrivalHeliportId, heliports ?? []);
      const departure = buildSide(depPoint, schedule.etd, wxByCode);
      const arrival = buildSide(arrPoint, schedule.eta, wxByCode);

      // 항로 중간지점 — 출발/도착 지리적 중점, 시각은 ETD/ETA 평균(ETA 없으면 ETD).
      let enroutePoint: RoutePoint | null = null;
      let enrouteTime: string | undefined;
      if (depPoint && arrPoint) {
        enroutePoint = {
          code: midCode(depPoint.code, arrPoint.code),
          name: undefined,
          lat: (depPoint.lat + arrPoint.lat) / 2,
          lon: (depPoint.lon + arrPoint.lon) / 2,
        };
        if (schedule.etd) {
          const etdMin = timeToMinutes(schedule.etd);
          const etaMin = schedule.eta ? timeToMinutes(schedule.eta) : undefined;
          const avgMin = etaMin !== undefined ? (etdMin + etaMin) / 2 : etdMin;
          enrouteTime = minutesToTimeStr(avgMin);
        }
      }
      const enroute = buildSide(enroutePoint, enrouteTime, wxByCode);

      const levels: ImpactLevel[] = [];
      if (departure.impact) levels.push(departure.impact.overall);
      if (enroute.impact) levels.push(enroute.impact.overall);
      if (arrival.impact) levels.push(arrival.impact.overall);
      const overall: RowLevel = levels.length ? worstLevel(levels) : "unknown";
      return { schedule, departure, enroute, arrival, overall };
    })
    .sort((a, b) => {
      const diff = SORT_RANK[b.overall] - SORT_RANK[a.overall];
      if (diff !== 0) return diff;
      return (a.schedule.etd ?? "").localeCompare(b.schedule.etd ?? "");
    });

  const warnCount = rows.filter((r) => r.overall === "warn").length;
  const cautionCount = rows.filter((r) => r.overall === "caution").length;

  const [openFlight, setOpenFlight] = React.useState<FlightRow | null>(null);

  return (
    <div className="flex h-full flex-col gap-2 pt-3">
      {rows.length > 0 && (
        <div className="shrink-0 px-4 text-xs text-muted-foreground">
          <span className={cn(warnCount > 0 && impactTextClass("warn"))}>
            {t(SUMMARY_WARN)} {warnCount}
          </span>
          {" · "}
          <span className={cn(cautionCount > 0 && impactTextClass("caution"))}>
            {t(SUMMARY_CAUTION)} {cautionCount}
          </span>
        </div>
      )}

      {/* ScrollArea 는 카드 우측 가장자리까지 채워 스크롤바를 flush 정렬한다(§7).
          좌우 여백은 ScrollArea 자체가 아니라 내부 콘텐츠(px-4)로 확보 —
          같은 스위처 카드를 공유하는 aircraft-status-panel 과 동일 패턴. */}
      <div className="min-h-0 flex-1">
        {schedulesLoading ? (
          <div className="h-full px-4">
            <Skeleton className="h-full w-full" />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {t(EMPTY_SCHEDULE)}
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-0.5 px-4 pb-3">
              {rows.map((row) => (
                <FlightWeatherRow
                  key={row.schedule.id}
                  row={row}
                  onClick={() => setOpenFlight(row)}
                />
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      <Dialog
        open={!!openFlight}
        onOpenChange={(open) => !open && setOpenFlight(null)}
      >
        <DialogContent className="sm:max-w-4xl" data-testid="route-weather-dialog">
          <DialogHeader>
            <DialogTitle>
              {openFlight?.schedule.callsign || "—"} ·{" "}
              {openFlight?.schedule.departureHeliportId ?? "?"}→
              {openFlight?.schedule.arrivalHeliportId ?? "?"}
            </DialogTitle>
            <DialogDescription>
              {t("dashboard.route-weather-view.routeWeatherDetail")} ·{" "}
              {selectedDate}
            </DialogDescription>
          </DialogHeader>
          <div className="h-[70vh]">
            {openFlight && (
              <RouteMap
                departure={openFlight.departure.point}
                arrival={openFlight.arrival.point}
                flightDate={openFlight.schedule.flightDate ?? selectedDate}
                etd={openFlight.schedule.etd}
                eta={openFlight.schedule.eta}
                fill
                // 노선 날씨에서 연 지도이므로 기상·NOTAM 오버레이를 모두 켠 채로 시작한다.
                defaultWeatherOpen
                defaultRainOn
                defaultWindOn
                defaultNotamOn
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FlightWeatherRow({
  row,
  onClick,
}: {
  row: FlightRow;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  const { schedule, departure, enroute, arrival, overall } = row;
  const worst = pickWorstSide(departure, enroute, arrival);
  // worst 가 세 지점 중 어느 것인지 — 좌측 기상값 라벨용(참조 동일성).
  const worstSide: SideKey =
    worst === departure ? "dep" : worst === arrival ? "arr" : "enr";
  const isLoadingWx = departure.isLoading || enroute.isLoading || arrival.isLoading;
  const showGust =
    !!worst.wx && worst.wx.windGust - worst.wx.windSpeed >= WIND_GUST_DELTA_KT;

  // Warn/Caution 을 유발한 지표를 텍스트 색으로 드러낸다 — ok 는 소음 방지를 위해 muted 유지.
  const windLevel = worst.impact
    ? worstLevel(
        worst.impact.rows
          .filter((r) => r.key === "windSpeed" || r.key === "gust")
          .map((r) => r.level)
      )
    : null;
  const precipLevel =
    worst.impact?.rows.find((r) => r.key === "precip")?.level ?? null;
  const tempLevel =
    worst.impact?.rows.find((r) => r.key === "temp")?.level ?? null;
  const metricTextClass = (level: ImpactLevel | null) =>
    !level || level === "ok" ? "text-muted-foreground" : impactTextClass(level);

  // isLoadingWx 동안엔 impact 가 항상 null 이라 overall 이 "unknown" 으로 판정된다.
  // 배지·dot 이 이를 그대로 "—"/무채색으로 그리면 실제 미산정(좌표無)과 로딩 중이 구분되지 않아
  // 로딩이 조금만 길어져도 화면이 "판정 실패"처럼 보인다 — wxEl 과 동일하게 로딩은 Skeleton 으로 분리.
  const badgeEl = isLoadingWx ? (
    <Skeleton className="h-5 w-16 shrink-0 rounded-md" />
  ) : (
    <span
      className={cn(
        "flex h-5 w-16 shrink-0 items-center justify-center rounded-md border text-xs font-medium",
        IMPACT_BADGE[overall]
      )}
    >
      {overall === "unknown" ? "—" : t(impactLabel(overall))}
    </span>
  );

  const dotsEl = isLoadingWx ? (
    <Skeleton className="h-1.5 w-9 shrink-0 rounded-full" />
  ) : (
    <span className="flex shrink-0 items-center gap-1">
      <span
        className={cn("h-1.5 w-1.5 rounded-full", sideDotClass(departure))}
        title={departure.failed ? departure.reason : undefined}
      />
      <span className="h-px w-1 bg-border" />
      <span
        className={cn("h-1.5 w-1.5 rounded-full", sideDotClass(enroute))}
        title={enroute.failed ? enroute.reason : undefined}
      />
      <span className="h-px w-1 bg-border" />
      <span
        className={cn("h-1.5 w-1.5 rounded-full", sideDotClass(arrival))}
        title={arrival.failed ? arrival.reason : undefined}
      />
    </span>
  );

  const routeEl = (
    <span className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 font-mono font-medium">
        {schedule.callsign || "—"}
      </span>
      <span className="min-w-0 truncate text-muted-foreground">
        {schedule.departureHeliportId ?? "?"}→
        {schedule.arrivalHeliportId ?? "?"}
      </span>
    </span>
  );

  const timeEl = (
    <span className="shrink-0 tabular-nums text-muted-foreground">
      {(schedule.etd ?? "").slice(0, 5)}/{(schedule.eta ?? "").slice(0, 5)}
    </span>
  );

  const wxEl = (
    <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
      {!worst.point ? (
        <span>{t(NO_COORDS)}</span>
      ) : isLoadingWx ? (
        <Skeleton className="h-4 w-24" />
      ) : worst.wx ? (
        <>
          <span className="font-medium text-foreground/70">
            {t(SIDE_LABEL[worstSide])}
          </span>
          <span className="flex items-center gap-0.5">
            <Wind className="h-3 w-3" />
            <span className={metricTextClass(windLevel)}>
              {Math.round(worst.wx.windSpeed)}kt
              {showGust && `G${Math.round(worst.wx.windGust)}`}
            </span>
          </span>
          <span className="flex items-center gap-0.5">
            <CloudRain className="h-3 w-3" />
            <span className={metricTextClass(precipLevel)}>
              {Math.round(worst.wx.precipitation * 10) / 10}mm
            </span>
          </span>
          <span className="flex items-center gap-0.5">
            <Thermometer className="h-3 w-3" />
            <span className={metricTextClass(tempLevel)}>
              {Math.round(worst.wx.temperature)}°
            </span>
          </span>
        </>
      ) : worst.failed ? (
        <span className="text-warning" title={worst.reason}>
          {t(WX_UNAVAILABLE)}
        </span>
      ) : null}
    </span>
  );

  const statusBadgeEl = schedule.status && (
    <StatusBadge
      config={SCHEDULE_STATUS}
      value={schedule.status.toUpperCase()}
      className="h-5 shrink-0 px-1.5"
    />
  );

  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full rounded-md px-2 py-2 text-left text-xs hover:bg-muted/50"
      data-testid="route-weather-row"
    >
      {/* sm 이상: 데스크톱 1행 레이아웃 (기존과 동일) */}
      <div className="hidden items-center gap-3 sm:flex">
        {badgeEl}
        {dotsEl}
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {routeEl}
          {timeEl}
        </span>
        {wxEl}
        {statusBadgeEl}
      </div>

      {/* sm 미만: 모바일 2행 레이아웃 — 겹침 방지 */}
      <div className="flex flex-col gap-1.5 sm:hidden">
        <span className="flex items-center gap-2">
          {badgeEl}
          <span className="min-w-0 flex-1">{routeEl}</span>
          {statusBadgeEl}
        </span>
        <span className="flex items-center gap-2">
          {dotsEl}
          {wxEl}
        </span>
      </div>
    </button>
  );
}
