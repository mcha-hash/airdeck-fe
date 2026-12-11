"use client";

import type { Msg } from "@/lib/i18n";
import { useState } from "react";
import Link from "@/components/common/link";
import { GanttChartSquare, TableOfContents } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { useAircraftList } from "@/services/aircraft";
import { useReservationList } from "@/services/reservation";
import { useCompanyList } from "@/services/company";
import { useCrewList } from "@/services/crew";
import { useHourlyWeather } from "@/services/weather";
import {
  localTimeToMinutes,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
} from "./_constants";
import { useDashboardDateStore } from "@/store/use-dashboard-date-store";
import { buildCompanyLookup, buildCrewLookup } from "./today-data";
import {
  TodayTimelineView,
  TimelineHeaderBar,
  useTimelineHeaderProps,
} from "./today-timeline-view";
import { TodayGridView } from "./today-grid-view";
import {
  TodayWeatherStrip,
  AIRPORTS,
  type Airport,
} from "./today-weather-strip";

type LangMap = Msg;
type ViewMode = "timeline" | "grid";

const TITLE: LangMap = { key: "dashboard.today-timeline-widget.title" };
const EMPTY: LangMap = { key: "dashboard.today-timeline-widget.empty" };
const ERROR: LangMap = { key: "dashboard.today-timeline-widget.error" };
const RANGE_HINT: LangMap = { key: "dashboard.today-timeline-widget.rangeHint" };
const NIGHT_PREFIX: LangMap = { key: "dashboard.today-timeline-widget.nightPrefix" };
const NIGHT_SUFFIX: LangMap = { key: "dashboard.today-timeline-widget.nightSuffix" };
const VIEW_TIMELINE: LangMap = { key: "dashboard.today-timeline-widget.viewTimeline" };
const VIEW_GRID: LangMap = { key: "dashboard.today-timeline-widget.viewGrid" };

const TIMELINE_START_MIN = TIMELINE_START_HOUR * 60;
const TIMELINE_END_MIN = TIMELINE_END_HOUR * 60;

function isNightFlight(schedule: Schedule): boolean {
  const etdMin = localTimeToMinutes(schedule.etd);
  if (etdMin === undefined) return false;
  let etaMin = localTimeToMinutes(schedule.eta);
  if (etaMin === undefined && typeof schedule.flightTimeMinutes === "number") {
    etaMin = etdMin + schedule.flightTimeMinutes;
  }
  if (etaMin === undefined) etaMin = etdMin + 30;
  return etdMin >= TIMELINE_END_MIN || etaMin <= TIMELINE_START_MIN;
}

export function TodayTimelineWidget() {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<ViewMode>("timeline");
  // weather strip 의 날짜 picker 가 widget 전체 날짜 셀렉터 역할.
  // 공유 스토어로 들어 올려 하단 위젯(당일 운항 요약 등)도 같은 날짜로 연동된다.
  const selectedDate = useDashboardDateStore((s) => s.date);
  const setSelectedDate = useDashboardDateStore((s) => s.setDate);
  // airport 는 sunrise/sunset 마커를 timeline 에도 그려야 해서 widget 으로 lift-up.
  const [airport, setAirport] = useState<Airport>(AIRPORTS[0]);

  const scheduleQuery = useScheduleList({
    startDate: selectedDate,
    endDate: selectedDate,
  });
  const aircraftQuery = useAircraftList({});
  const reservationQuery = useReservationList({});
  const companyQuery = useCompanyList({});
  const crewQuery = useCrewList({});
  const weatherQuery = useHourlyWeather(airport.lat, airport.lon, selectedDate);

  const sunriseMinutes = localTimeToMinutes(weatherQuery.data?.sunrise ?? undefined);
  const sunsetMinutes = localTimeToMinutes(weatherQuery.data?.sunset ?? undefined);

  // 시간축 헤더 props(현재시각·일출/일몰 위치 등) — 고정 헤더에서 사용.
  // hook 이라 조건부 호출 불가이므로 타임라인 모드 여부와 무관하게 항상 호출한다.
  const timelineHeaderProps = useTimelineHeaderProps(
    sunriseMinutes ?? null,
    sunsetMinutes ?? null
  );

  const isLoading = scheduleQuery.isLoading || aircraftQuery.isLoading;
  const isError = scheduleQuery.isError || aircraftQuery.isError;

  const schedules = scheduleQuery.data ?? [];
  const aircrafts = aircraftQuery.data ?? [];

  // Timeline 시간축(06–22) 외부 운항은 별도 안내 — 두 뷰 공통 노출
  const dayFlights = schedules.filter((s) => !isNightFlight(s));
  const nightCount = schedules.length - dayFlights.length;

  const companyLookup = buildCompanyLookup(
    reservationQuery.data ?? [],
    companyQuery.data ?? []
  );
  const crewLookup = buildCrewLookup(crewQuery.data ?? []);

  const total = schedules.length;

  // 로딩/에러 placeholder — 두 모드 공통
  const flightPlaceholder = isLoading ? (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  ) : isError ? (
    <p className="py-6 text-center text-sm text-destructive">{t(ERROR)}</p>
  ) : null;

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden">
      <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <CardTitle className="text-sm font-semibold">{t(TITLE)}</CardTitle>
          <span className="text-xs text-muted-foreground">
            {t(RANGE_HINT)}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          <Button
            variant={viewMode === "timeline" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setViewMode("timeline")}
            aria-label={t(VIEW_TIMELINE)}
          >
            <GanttChartSquare className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setViewMode("grid")}
            aria-label={t(VIEW_GRID)}
          >
            <TableOfContents className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="relative min-h-0 flex-1 flex flex-col p-0">
        {viewMode === "timeline" && (
          /*
            날씨 strip + 시간축 헤더를 ScrollArea 밖 고정 영역에 배치한다.
            - ScrollArea 내부에서 sticky 를 사용하면 Radix viewport의 containing block
              문제로 고정이 보장되지 않는다.
            - 여기서 렌더링하면 스크롤과 무관하게 카드 상단에 항상 고정된다.
            - `-mx-0 px-4` 는 CardContent p-0 기준. 카드 가로 끝까지 채우기 위해
              bg-card 로 배경 채우고 border-b 로 아래 ScrollArea 와 구분.
          */
          <div
            className="shrink-0 bg-card border-b border-border px-4 pt-2 pb-1"
            data-demo-region="dashboard-weather-strip"
          >
            <TodayWeatherStrip
              date={selectedDate}
              onDateChange={setSelectedDate}
              airport={airport}
              onAirportChange={setAirport}
              weather={weatherQuery.data}
              isLoading={weatherQuery.isLoading}
              isError={weatherQuery.isError}
            />
            {/* 시간축 헤더(06~22 마커·현재시각·일출/일몰 라벨) — 기체 행과 grid 정렬 일치 */}
            <div className="pt-1">
              <TimelineHeaderBar {...timelineHeaderProps} />
            </div>
          </div>
        )}
        {/* 타임라인 모드 모바일 우측 fade — 가로 내용이 잘릴 수 있음을 시각적으로 암시 */}
        {viewMode === "timeline" && (
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-background to-transparent md:hidden"
            aria-hidden
          />
        )}
        <ScrollArea className="min-h-0 flex-1">
          <div className="px-4 pt-0 pb-4">
            {viewMode === "timeline" ? (
              flightPlaceholder ?? (
                <>
                  <TodayTimelineView
                    schedules={dayFlights}
                    aircrafts={aircrafts}
                    sunriseLeftPct={timelineHeaderProps.sunriseLeftPct}
                    sunsetLeftPct={timelineHeaderProps.sunsetLeftPct}
                    nowLeftPct={timelineHeaderProps.nowLeftPct}
                  />
                  {nightCount > 0 && (
                    <Link
                      href={`/schedule`}
                      className="mt-2 block rounded-md border border-dashed border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted/60"
                    >
                      {t(NIGHT_PREFIX)} {nightCount}
                      {t(NIGHT_SUFFIX)}
                    </Link>
                  )}
                </>
              )
            ) : (
              // 그리드 모드 — 고정 헤더 없음
              flightPlaceholder ??
              (total === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t(EMPTY)}
                </p>
              ) : (
                <TodayGridView
                  schedules={schedules}
                  companyLookup={companyLookup}
                  crewLookup={crewLookup}
                />
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
