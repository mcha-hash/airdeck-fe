"use client";

import * as React from "react";
import {
  ArrowUpDown,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  GanttChartSquare,
  Plane,
  Users,
} from "lucide-react";
import {
  startOfYear,
  endOfYear,
  eachMonthOfInterval,
  differenceInCalendarDays,
  parseISO,
  isLeapYear,
} from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RESERVATION_PURPOSE, RESERVATION_STATUS } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/components/layout/language-provider";
import type { Reservation } from "@/services/reservation";

// §3 월 레이블 — 브라우저 로케일 의존 대신 명시적 배열
const MONTH_LABELS_KO = [
  "1월",
  "2월",
  "3월",
  "4월",
  "5월",
  "6월",
  "7월",
  "8월",
  "9월",
  "10월",
  "11월",
  "12월",
];
const MONTH_LABELS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// 분기 경계 월 인덱스 (4월·7월·10월)
const QUARTER_BOUNDARY = new Set([3, 6, 9]);

/** 예약 바 하단에 찍는 일 단위 운항 틱. 같은 날 여러 편은 count 로 합산. */
export type ScheduleDayTick = { date: string; status: string; count: number };

// 작은 틱은 솔리드 fill 이 필요 — 배지의 bg-*/10 은 약함. SCHEDULE_STATUS 색조와 일치.
const TICK_COLOR: Record<string, string> = {
  PENDING: "bg-yellow-500",
  PLANNED: "bg-gray-400",
  CONFIRMED: "bg-blue-500",
  IN_FLIGHT: "bg-green-500",
  FINISHED: "bg-purple-500",
  CANCELED: "bg-red-500",
};

interface ReservationTimelineViewProps {
  reservations: Reservation[];
  selectedId: string | null;
  onSelect: (reservation: Reservation) => void;
  companyMap?: Record<string, string>;
  /** reservation.id → 전체 운항 편수 (gridview 의 "편수" 컬럼과 동일 소스) */
  scheduleCountMap?: Record<string, number>;
  /** reservation.id → 현재 날짜 필터 범위 내 운항 편수. 블럭 표기는 (필터/전체). */
  scheduleFilteredCountMap?: Record<string, number>;
  /** reservation.id → 일 단위 운항 틱 목록. 바 하단에 날짜 위치로 표시. */
  scheduleDatesMap?: Record<string, ScheduleDayTick[]>;
  /** reservation.id → 다음 운항일 YYYY-MM-DD (gridview 의 "다음 운항" 컬럼) */
  nextFlightDateMap?: Record<string, string>;
}

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ReservationTimelineView({
  reservations,
  selectedId,
  onSelect,
  companyMap = {},
  scheduleCountMap = {},
  scheduleFilteredCountMap = {},
  scheduleDatesMap = {},
  nextFlightDateMap = {},
}: ReservationTimelineViewProps) {
  const { t } = useLanguage();
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [sortBy, setSortBy] = React.useState<
    "startDate" | "contractNo" | "company"
  >("startDate");

  const currentYear = new Date().getFullYear();
  const isCurrentYear = year === currentYear;

  const yearStart = startOfYear(new Date(year, 0, 1));
  const yearEnd = endOfYear(new Date(year, 0, 1));
  const yearStartYmd = toYmd(yearStart);
  const yearEndYmd = toYmd(yearEnd);
  const totalDays = isLeapYear(yearStart) ? 366 : 365;

  const months = eachMonthOfInterval({ start: yearStart, end: yearEnd });

  // 오늘 vertical line — 현재 연도일 때만
  const todayPct = isCurrentYear
    ? (differenceInCalendarDays(new Date(), yearStart) / totalDays) * 100
    : null;

  // 날짜 보정 + 연도 윈도우 필터링
  const validReservations = reservations.filter((r) => {
    const sd = r.startDate ?? r.endDate;
    const ed = r.endDate ?? r.startDate;
    if (!sd || !ed) return false;
    if (sd > yearEndYmd) return false;
    if (ed < yearStartYmd) return false;
    return true;
  });

  // React Compiler 환경 — useMemo 대신 IIFE
  const sortedReservations = (() => {
    const arr = [...validReservations];
    if (sortBy === "startDate") {
      arr.sort((a, b) => {
        const sa = a.startDate ?? "9999-12-31";
        const sb = b.startDate ?? "9999-12-31";
        if (sa !== sb) return sa.localeCompare(sb);
        const ca = a.contractNo ?? "￿";
        const cb = b.contractNo ?? "￿";
        return ca.localeCompare(cb);
      });
    } else if (sortBy === "contractNo") {
      arr.sort((a, b) => {
        const ca = a.contractNo ?? "￿";
        const cb = b.contractNo ?? "￿";
        return ca.localeCompare(cb);
      });
    } else {
      // company
      arr.sort((a, b) => {
        const na =
          (a.companyId && companyMap[a.companyId]) ?? a.companyId ?? "￿";
        const nb =
          (b.companyId && companyMap[b.companyId]) ?? b.companyId ?? "￿";
        return na.localeCompare(nb, undefined, { sensitivity: "base" });
      });
    }
    return arr;
  })();

  return (
    <div className="flex flex-col gap-3">
      {/* 헤더 액션 행 — [h3] [올해] [<] [year display] [>] ··· [Sort Select] */}
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="text-sm font-semibold">
          {t({ ko: "타임라인 범위", en: "Timeline Range" })}
        </h3>

        <div className="flex items-center gap-1 ml-2">
          {/* 올해 버튼 — 이미 현재 연도면 disabled */}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs font-medium"
            disabled={isCurrentYear}
            onClick={() => setYear(currentYear)}
          >
            {t({ ko: "올해", en: "This year" })}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setYear((y) => y - 1)}
            aria-label={t({ ko: "이전 연도", en: "Previous year" })}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {/* year display — 정적 div, 현재 연도 아니면 amber 토널 */}
          <div
            className={cn(
              "h-8 px-3 inline-flex items-center text-xs font-mono font-semibold tabular-nums border rounded-md",
              isCurrentYear
                ? "border-border bg-muted/30"
                : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
            )}
          >
            {year}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setYear((y) => y + 1)}
            aria-label={t({ ko: "다음 연도", en: "Next year" })}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="ml-auto pt-1">
          <Select
            value={sortBy}
            onValueChange={(v) =>
              setSortBy(v as "startDate" | "contractNo" | "company")
            }
            aria-label={t({
              ko: "예약 정렬 기준",
              en: "Sort reservations by",
            })}
          >
            <SelectTrigger
              className="h-8 text-xs font-medium w-[140px]"
              title={t({ ko: "예약 정렬 기준", en: "Sort reservations by" })}
            >
              <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="startDate">
                {t({ ko: "시작일순", en: "Start Date" })}
              </SelectItem>
              <SelectItem value="contractNo">
                {t({ ko: "계약번호순", en: "Contract No" })}
              </SelectItem>
              <SelectItem value="company">
                {t({ ko: "회사순", en: "Company" })}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 빈 상태 — wb-list-panel 컨벤션 */}
      {sortedReservations.length === 0 ? (
        <Card className="p-8 bg-background/50">
          <div className="text-center text-muted-foreground">
            <GanttChartSquare className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-sm font-medium">
              {t({
                ko: `${year}년에 표시할 예약이 없습니다`,
                en: `No reservations to show for ${year}`,
              })}
            </p>
            <p className="text-xs">
              {t({
                ko: "다른 연도를 선택하거나 필터를 조정해보세요",
                en: "Try a different year or adjust filters",
              })}
            </p>
          </div>
        </Card>
      ) : (
        /* Grid 본체 — overflow-x-auto 는 부모(list-panel)가 담당 */
        <div
          className="rounded-lg border border-border shadow-sm"
          style={{
            display: "grid",
            gridTemplateColumns: `220px repeat(12, minmax(80px, 1fr))`,
            minWidth: "1180px",
          }}
        >
          {/* 헤더 행 */}
          <div className="bg-muted/50 border-b border-border sticky top-0 z-20 flex items-center px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t({ ko: "예약", en: "Reservation" })}
            </span>
          </div>
          {months.map((monthDate) => {
            const monthIdx = monthDate.getMonth();
            const isQuarterBoundary = QUARTER_BOUNDARY.has(monthIdx);
            return (
              <div
                key={monthIdx}
                className={cn(
                  "bg-muted/50 border-b border-border sticky top-0 z-20 flex items-center justify-center px-2 py-2",
                  isQuarterBoundary ? "border-l-2" : "border-l",
                )}
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t({
                    ko: MONTH_LABELS_KO[monthIdx],
                    en: MONTH_LABELS_EN[monthIdx],
                  })}
                </span>
              </div>
            );
          })}

          {sortedReservations.map((r) => {
            const rawStart = r.startDate ?? r.endDate ?? yearStartYmd;
            const rawEnd = r.endDate ?? r.startDate ?? yearEndYmd;
            const clampedStart =
              rawStart < yearStartYmd ? yearStartYmd : rawStart;
            const clampedEnd = rawEnd > yearEndYmd ? yearEndYmd : rawEnd;
            const startOffset = differenceInCalendarDays(
              parseISO(clampedStart),
              yearStart,
            );
            const barDays = Math.max(
              1,
              differenceInCalendarDays(parseISO(clampedEnd), yearStart) -
                startOffset +
                1,
            );
            const leftPct = (startOffset / totalDays) * 100;
            const widthPct = (barDays / totalDays) * 100;
            const statusColor =
              (r.status && RESERVATION_STATUS[r.status]?.color) ??
              RESERVATION_STATUS["DRAFT"].color;
            const companyName =
              (r.companyId && companyMap[r.companyId]) || r.companyId || "-";
            const isSelected = selectedId === r.id;
            const durationDays =
              differenceInCalendarDays(parseISO(rawEnd), parseISO(rawStart)) +
              1;
            // gridview 컬럼과 동일 소스 (편수 / 다음 운항) — props 로 받은 lookup 맵
            const scheduleCount = (r.id && scheduleCountMap[r.id]) ?? undefined;
            const scheduleFilteredCount =
              (r.id && scheduleFilteredCountMap[r.id]) ?? undefined;
            // 블럭 표기: (필터 범위 편수 / 전체 편수)
            const countLabel =
              typeof scheduleCount === "number"
                ? `(${scheduleFilteredCount ?? 0}/${scheduleCount})`
                : null;
            const nextFlightDate =
              (r.id && nextFlightDateMap[r.id]) ?? undefined;
            // 바 하단 일 단위 운항 틱 — 좁은 바는 스킵 (count 라벨 임계와 동일 취지)
            const dayTicks =
              barDays > 3 ? (r.id && scheduleDatesMap[r.id]) || [] : [];
            const hasMeta =
              !!r.purpose ||
              typeof r.passengerCount === "number" ||
              typeof scheduleCount === "number" ||
              !!nextFlightDate;

            return (
              <React.Fragment key={r.id ?? r.contractNo}>
                {/* 라벨 셀 */}
                <div
                  className={cn(
                    "sticky left-0 z-10 border-b border-border bg-background px-3 flex flex-col justify-center gap-0.5 h-12 cursor-pointer transition-colors",
                    "hover:bg-accent/40",
                    isSelected && "bg-accent/80 font-medium",
                  )}
                  onClick={() => onSelect(r)}
                >
                  <span
                    className={cn(
                      "font-mono font-semibold text-xs truncate",
                      isSelected && "text-primary",
                    )}
                  >
                    {r.contractNo ?? "-"}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {companyName}
                  </span>
                </div>

                {/* 바 영역 — 12개월 span */}
                <div
                  className="relative border-b border-border border-l h-12"
                  style={{ gridColumn: "span 12" }}
                >
                  {/* 오늘 vertical line — 현재 연도이고 todayPct 가 유효할 때 */}
                  {todayPct !== null && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-red-500/60 pointer-events-none z-[5]"
                      style={{ left: `${todayPct}%` }}
                    />
                  )}

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          "absolute top-1/2 -translate-y-[70%] h-7 rounded-md border cursor-pointer text-xs px-1 truncate",
                          "font-medium",
                          "hover:ring-2 hover:ring-primary/40 hover:z-10 transition-shadow",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                          statusColor,
                          isSelected && "ring-2 ring-primary shadow-sm z-10",
                        )}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          minWidth: "6px",
                        }}
                        onClick={() => onSelect(r)}
                        aria-label={
                          r.contractNo ?? t({ ko: "예약", en: "Reservation" })
                        }
                      >
                        {barDays > 14 ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="truncate">{r.contractNo}</span>
                            {countLabel && (
                              <span className="opacity-80 tabular-nums shrink-0">
                                {countLabel}
                              </span>
                            )}
                          </span>
                        ) : barDays > 6 && countLabel ? (
                          <span className="opacity-80 tabular-nums">
                            {countLabel}
                          </span>
                        ) : (
                          ""
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      hideArrow
                      className={cn(
                        "bg-popover text-popover-foreground border border-border shadow-md rounded-md p-4",
                        "min-w-[260px] max-w-[320px] space-y-3 text-sm",
                      )}
                    >
                      {/* 헤더: contractNo + StatusBadge */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <p className="text-base font-bold leading-tight truncate">
                            {r.contractNo ?? "-"}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground leading-tight truncate">
                            {companyName}
                          </p>
                        </div>
                        {r.status && (
                          <div className="shrink-0">
                            <StatusBadge
                              config={RESERVATION_STATUS}
                              value={r.status}
                            />
                          </div>
                        )}
                      </div>

                      <Separator />

                      {/* 기간 섹션 */}
                      <div className="space-y-1">
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          {t({ ko: "기간", en: "Period" })}
                        </span>
                        <div className="font-mono text-xs tabular-nums text-foreground">
                          {rawStart} ~ {rawEnd}
                        </div>
                        <div className="text-xs">
                          <span className="font-semibold tabular-nums text-foreground">
                            {durationDays}
                          </span>
                          <span className="text-muted-foreground ml-1">
                            {t({
                              ko: "일",
                              en: durationDays === 1 ? "day" : "days",
                            })}
                          </span>
                        </div>
                      </div>

                      {hasMeta && (
                        <>
                          <Separator />
                          {/* 메타 — gridview 컬럼들과 일치: purpose / passengerCount / scheduleCount / nextFlightDate */}
                          <div className="space-y-2">
                            {r.purpose && (
                              <div>
                                <StatusBadge
                                  config={RESERVATION_PURPOSE}
                                  value={r.purpose}
                                />
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                              {typeof r.passengerCount === "number" && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <Users className="h-3.5 w-3.5 shrink-0" />
                                  <span className="tabular-nums font-semibold text-foreground">
                                    {r.passengerCount}
                                  </span>
                                  <span>{t({ ko: "명", en: "pax" })}</span>
                                </div>
                              )}
                              {typeof scheduleCount === "number" && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <Plane className="h-3.5 w-3.5 shrink-0" />
                                  <span className="tabular-nums font-semibold text-foreground">
                                    {scheduleCount}
                                  </span>
                                  <span>{t({ ko: "편", en: "segs" })}</span>
                                </div>
                              )}
                              {nextFlightDate && (
                                <div className="col-span-2 flex items-center gap-1.5 text-muted-foreground">
                                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    {t({ ko: "다음 운항", en: "Next Flight" })}
                                  </span>
                                  <span className="ml-auto font-mono tabular-nums text-foreground">
                                    {nextFlightDate}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </TooltipContent>
                  </Tooltip>

                  {/* 운항 날짜 틱 — 바 위에 정렬된 형제 오버레이 (바 button 과 분리해 툴팁 중첩 방지) */}
                  {dayTicks.length > 0 && (
                    <div
                      className="absolute bottom-1 h-1.5 pointer-events-none z-10"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    >
                      {dayTicks.map((tk) => {
                        const off = differenceInCalendarDays(
                          parseISO(tk.date),
                          parseISO(clampedStart),
                        );
                        // 기간 밖 스케줄은 바 안에 위치시킬 수 없어 스킵 (편수 카운트에는 포함됨)
                        if (off < 0 || off > barDays - 1) return null;
                        const pct = (off / barDays) * 100;
                        return (
                          <Tooltip key={tk.date}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={cn(
                                  "absolute bottom-0 w-0.5 h-1.5 rounded-sm pointer-events-auto",
                                  TICK_COLOR[tk.status] ?? "bg-foreground/50",
                                )}
                                style={{ left: `${pct}%` }}
                                onClick={() => onSelect(r)}
                                aria-label={`${tk.date} · ${tk.count}`}
                              />
                            </TooltipTrigger>
                            <TooltipContent
                              side="top"
                              hideArrow
                              className="bg-popover text-popover-foreground border border-border shadow-md rounded-md px-2.5 py-1.5 space-y-0.5"
                            >
                              <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                {tk.date}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {t({
                                  ko: `${tk.count}편`,
                                  en: `${tk.count} flight${tk.count === 1 ? "" : "s"}`,
                                })}
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
