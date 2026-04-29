"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
import {
  localTimeToMinutes,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  todayInTz,
} from "./_constants";
import { buildCompanyLookup, buildCrewLookup } from "./today-data";
import { TodayTimelineView } from "./today-timeline-view";
import { TodayGridView } from "./today-grid-view";
import { TodayWeatherStrip } from "./today-weather-strip";

type LangMap = { ko: string; en: string };
type ViewMode = "timeline" | "grid";

const TITLE: LangMap = { ko: "당일 운항", en: "Today Flights" };
const EMPTY: LangMap = {
  ko: "당일 운항이 없습니다",
  en: "No flights today",
};
const ERROR: LangMap = {
  ko: "운항 정보를 불러올 수 없습니다",
  en: "Failed to load flights",
};
const RANGE_HINT: LangMap = {
  ko: "06:00 – 22:00 (Asia/Seoul)",
  en: "06:00 – 22:00 (Asia/Seoul)",
};
const NIGHT_PREFIX: LangMap = { ko: "야간 운항", en: "Night flights" };
const NIGHT_SUFFIX: LangMap = {
  ko: "건 — Schedule 페이지에서 확인",
  en: "— see Schedule page",
};
const VIEW_TIMELINE: LangMap = { ko: "타임라인", en: "Timeline" };
const VIEW_GRID: LangMap = { ko: "그리드", en: "Grid" };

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
  // 변경 시 weather + schedule 모두 그 날짜로 갱신된다.
  const [selectedDate, setSelectedDate] = useState<string>(todayInTz());

  const scheduleQuery = useScheduleList({
    startDate: selectedDate,
    endDate: selectedDate,
  });
  const aircraftQuery = useAircraftList({});
  const reservationQuery = useReservationList({});
  const companyQuery = useCompanyList({});
  const crewQuery = useCrewList({});

  const isLoading = scheduleQuery.isLoading || aircraftQuery.isLoading;
  const isError = scheduleQuery.isError || aircraftQuery.isError;

  const schedules = useMemo(() => scheduleQuery.data ?? [], [
    scheduleQuery.data,
  ]);
  const aircrafts = useMemo(() => aircraftQuery.data ?? [], [
    aircraftQuery.data,
  ]);

  // Timeline 시간축(06–22) 외부 운항은 별도 안내 — 두 뷰 공통 노출
  const dayFlights = useMemo(
    () => schedules.filter((s) => !isNightFlight(s)),
    [schedules]
  );
  const nightCount = schedules.length - dayFlights.length;

  const companyLookup = useMemo(
    () =>
      buildCompanyLookup(
        reservationQuery.data ?? [],
        companyQuery.data ?? []
      ),
    [reservationQuery.data, companyQuery.data]
  );
  const crewLookup = useMemo(
    () => buildCrewLookup(crewQuery.data ?? []),
    [crewQuery.data]
  );

  const total = schedules.length;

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
            title={t(VIEW_TIMELINE)}
          >
            <GanttChartSquare className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setViewMode("grid")}
            aria-label={t(VIEW_GRID)}
            title={t(VIEW_GRID)}
          >
            <TableOfContents className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="px-4 pt-2 pb-4">
            {(() => {
              // 로딩/에러일 때만 placeholder. 비행 0건은 timeline 모드에서
              // 항공기 row 만 보이고 막대 비어있는 상태로 자연스레 표시한다.
              const flightPlaceholder = isLoading ? (
                <div className="flex flex-col gap-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-9 w-full" />
                  ))}
                </div>
              ) : isError ? (
                <p className="py-6 text-center text-sm text-destructive">
                  {t(ERROR)}
                </p>
              ) : null;

              if (viewMode === "timeline") {
                return (
                  <>
                    <TodayWeatherStrip
                      date={selectedDate}
                      onDateChange={setSelectedDate}
                    />
                    {flightPlaceholder ?? (
                      <>
                        <TodayTimelineView
                          schedules={dayFlights}
                          aircrafts={aircrafts}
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
                    )}
                  </>
                );
              }

              // grid 모드는 schedule 기반 테이블이라 0건이면 빈 메시지가 자연스러움
              if (flightPlaceholder) return flightPlaceholder;
              if (total === 0) {
                return (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    {t(EMPTY)}
                  </p>
                );
              }
              return (
                <TodayGridView
                  schedules={schedules}
                  companyLookup={companyLookup}
                  crewLookup={crewLookup}
                />
              );
            })()}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
