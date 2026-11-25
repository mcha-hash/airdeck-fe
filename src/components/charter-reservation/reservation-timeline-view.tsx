"use client";

import { LOCALE_BY_LANG } from "@/lib/i18n";
import type { Lang, TFn } from "@/lib/i18n";
import * as React from "react";
import Link from "@/components/common/link";
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  GanttChartSquare,
  Plane,
  RotateCcw,
  Users,
  X,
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

// 분기 경계 월 인덱스 (4월·7월·10월)
const QUARTER_BOUNDARY = new Set([3, 6, 9]);

/** 운항 틱 호버 시 편별로 펼치는 상세. page.tsx 가 Schedule 에서 추출해 채운다. */
export type ScheduleFlightDetail = {
  id?: string;
  callsign?: string;
  scheduleNo?: string;
  status: string;
  dep?: string;
  arr?: string;
  /** HH:MM (없으면 빈 문자열) */
  etd?: string;
  eta?: string;
  /** PIC 결손 (취소편 제외) */
  missingPic?: boolean;
  /** PIC 있고 SIC 결손 (취소편 제외) */
  missingSic?: boolean;
};

/** 예약 바 하단에 찍는 일 단위 운항 틱. 같은 날 여러 편은 count 로 합산.
 *  flights 는 호버 툴팁에서 편별로 펼치기 위한 상세 목록(있을 때만). */
export type ScheduleDayTick = {
  date: string;
  status: string;
  count: number;
  flights?: ScheduleFlightDetail[];
};

// 작은 틱은 솔리드 fill 이 필요 — 배지의 bg-*/10 은 약함. SCHEDULE_STATUS 색조와 일치.
// PENDING=warning(경고), PLANNED=muted-foreground(중립), CONFIRMED=info(운항확정), IN_FLIGHT=success(운항중), FINISHED=purple(KEEP), CANCELED=destructive(취소)
const TICK_COLOR: Record<string, string> = {
  PENDING: "bg-warning",
  PLANNED: "bg-muted-foreground",
  CONFIRMED: "bg-info",
  IN_FLIGHT: "bg-success",
  FINISHED: "bg-purple-500",
  CANCELED: "bg-destructive",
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

// 라벨 열 고정 폭 (grid template 의 첫 번째 컬럼과 동일하게 유지)
const LABEL_COL_WIDTH = 220;

// 확대 오버레이 좌우 여백(px) — 뷰포트/스크롤바 가장자리에 딱 붙지 않도록 양쪽으로 띄움
const OVERLAY_SIDE_GAP = 10;

/** 주어진 요소에서 위로 올라가며 가로 스크롤 가능한 첫 번째 조상을 반환.
 *  className 에 의존하지 않고 computedStyle.overflowX 로 판단 — 리팩터링에 강함. */
function findScrollContainer(el: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = el.parentElement;
  while (cur && cur !== document.documentElement) {
    const ox = window.getComputedStyle(cur).overflowX;
    if (ox === "auto" || ox === "scroll") return cur;
    cur = cur.parentElement;
  }
  return null;
}

/** 운항 틱 호버 시 그날의 편을 한 줄씩 펼치는 툴팁 본문.
 *  [상태 dot/⚠ 크루결손] 콜사인·scheduleNo · DEP→ARR · ETD–ETA. flights 없으면 카운트만. */
function DayFlightsTooltipContent({
  tick,
  t,
  lang,
}: {
  tick: ScheduleDayTick;
  t: TFn;
  lang: Lang;
}) {
  const weekday = parseISO(tick.date).toLocaleDateString(LOCALE_BY_LANG[lang], {
    weekday: "short",
  });
  const flights = tick.flights ?? [];
  return (
    <div className="space-y-1.5 min-w-[210px] max-w-[300px]">
      {/* 헤더 — 날짜(요일) + 편수 */}
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
          {tick.date}
          <span className="ml-1 font-sans text-muted-foreground">
            ({weekday})
          </span>
        </p>
        <span className="text-xs text-muted-foreground shrink-0">
          {t(
            tick.count === 1
              ? "charter-reservation.reservation-timeline-view.flightCountOne"
              : "charter-reservation.reservation-timeline-view.flightCountOther",
            { count: tick.count }
          )}
        </span>
      </div>

      {flights.length > 0 && (
        <>
          <div className="border-t border-border" />
          <div className="flex flex-col gap-1">
            {flights.map((f, i) => {
              const missing = f.missingPic || f.missingSic;
              const route =
                f.dep || f.arr ? `${f.dep ?? "—"}→${f.arr ?? "—"}` : null;
              const time =
                f.etd || f.eta ? `${f.etd || "—"}–${f.eta || "—"}` : null;
              const rowClass =
                "flex items-center gap-1.5 text-xs rounded px-1 -mx-1 py-0.5";
              const inner = (
                <>
                  {/* 상태 dot — 크루 결손이면 경고 아이콘으로 대체 */}
                  {missing ? (
                    <AlertTriangle
                      className={cn(
                        "h-3 w-3 shrink-0",
                        // PIC 미배정=destructive, SIC 미배정=warning
                        f.missingPic
                          ? "text-destructive"
                          : "text-warning",
                      )}
                      aria-label={t(
                        f.missingPic
                          ? "charter-reservation.reservation-timeline-view.picUnassigned"
                          : "charter-reservation.reservation-timeline-view.sicUnassigned"
                      )}
                    />
                  ) : (
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        TICK_COLOR[(f.status ?? "").toUpperCase()] ??
                          "bg-foreground/50",
                      )}
                    />
                  )}
                  <span className="font-medium text-foreground truncate max-w-[96px] group-hover:text-accent-foreground">
                    {f.callsign || f.scheduleNo || "-"}
                  </span>
                  {route && (
                    <span className="font-mono text-muted-foreground group-hover:text-accent-foreground">
                      {route}
                    </span>
                  )}
                  {time && (
                    <span className="ml-auto font-mono tabular-nums text-muted-foreground shrink-0 group-hover:text-accent-foreground">
                      {time}
                    </span>
                  )}
                </>
              );
              // id 있으면 스케줄 상세로 이동하는 Link, 없으면 정적 행
              return f.id ? (
                <Link
                  key={f.id}
                  href={`/schedule?id=${encodeURIComponent(f.id)}&date=${tick.date}`}
                  className={cn(
                    rowClass,
                    "group cursor-pointer hover:bg-accent transition-colors",
                  )}
                  title={t("charter-reservation.reservation-timeline-view.openScheduleDetail")}
                >
                  {inner}
                </Link>
              ) : (
                <div key={i} className={rowClass}>
                  {inner}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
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
  const { t, lang } = useLanguage();
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [sortBy, setSortBy] = React.useState<
    "startDate" | "contractNo" | "company"
  >("startDate");
  // 바 클릭 시 확대 오버레이 대상. null 이면 닫힘.
  const [zoomTarget, setZoomTarget] = React.useState<Reservation | null>(null);
  // 오버레이 스트립 가로 확대/축소 배율(마우스 휠). zoomTarget 변경 시 1로 리셋.
  const [zoom, setZoom] = React.useState(1);
  // 오버레이 위치·폭 — 스크롤 컨테이너의 scrollLeft + clientWidth 기반으로 실시간 추적.
  // overlayLeft: 바 셀 왼쪽 기준 오버레이 left(px). overlayWidth: 오버레이 가시 폭(px).
  const [overlayLeft, setOverlayLeft] = React.useState(0);
  const [overlayWidth, setOverlayWidth] = React.useState(0);
  const overlayContainerRef = React.useRef<HTMLDivElement>(null);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    setZoom(1);
  }, [zoomTarget]);

  // Esc 키로 오버레이 닫기
  React.useEffect(() => {
    if (!zoomTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomTarget(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [zoomTarget]);

  // 오버레이 열릴 때 닫기 버튼에 포커스
  React.useEffect(() => {
    if (zoomTarget) {
      // 다음 프레임에서 포커스 — DOM 렌더 완료 후
      const id = requestAnimationFrame(() => closeButtonRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [zoomTarget]);

  // 오버레이 위치/폭 추적 — 스크롤 컨테이너 기반.
  // 오버레이는 바 셀(absolute) 안에 있어 그리드 폭(min 1180px)에 종속됨.
  // 패널이 좁아 그리드가 가로 스크롤될 때 오버레이가 화면 밖으로 밀리는 문제를 해결:
  //   overlayLeft  = scrollContainer.scrollLeft      (스크롤 위치만큼 바 셀 안에서 우측 이동 → 뷰포트 좌측 220px 에 고정)
  //   overlayWidth = scrollContainer.clientWidth - LABEL_COL_WIDTH  (sticky 라벨 열 폭 제외한 가시 폭)
  // 이 계산으로 어떤 scrollLeft 값에서도 오버레이 뷰포트-left = 220px, right = clientWidth 로 일정.
  React.useEffect(() => {
    if (!zoomTarget) return;
    const root = overlayContainerRef.current;
    if (!root) return;
    const sc = findScrollContainer(root);
    if (!sc) return;

    const update = () => {
      const left = sc.scrollLeft;
      // 좌측 여백만큼 바 셀 안에서 우측으로 더 밀어 뷰포트 좌측에서 띄운다.
      setOverlayLeft(left + OVERLAY_SIDE_GAP);
      // 가시 폭(sticky 라벨 열 제외)과 바 셀 우측 경계(=12월 끝) 중 작은 값으로 클램프.
      // 그리드가 스크롤 컨테이너보다 좁으면(패널이 넓을 때) 오버레이가 12월을 넘어
      // 빈 공간까지 뻗는 문제를 방지한다.
      // 폭에서 좌우 여백(2×)을 빼 양쪽 가장자리와 띄운다.
      const visibleWidth =
        sc.clientWidth - LABEL_COL_WIDTH - OVERLAY_SIDE_GAP * 2;
      const gridWidth = gridRef.current?.offsetWidth ?? sc.scrollWidth;
      const availableWidth =
        gridWidth - LABEL_COL_WIDTH - left - OVERLAY_SIDE_GAP * 2;
      setOverlayWidth(Math.max(0, Math.min(visibleWidth, availableWidth)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(sc);
    sc.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      sc.removeEventListener("scroll", update);
    };
  }, [zoomTarget]);

  // 마우스 휠 확대/축소 + 드래그 패닝(PDF 읽기 모드처럼 손으로 잡아 좌우 이동).
  // 콘텐츠 폭은 width:zoom*100% (네이티브 overflow 라 측정 불필요).
  React.useEffect(() => {
    const container = stripRef.current;
    if (!container) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) =>
        Math.min(8, Math.max(1, e.deltaY < 0 ? z * 1.15 : z / 1.15)),
      );
    };

    // 포인터 드래그 패닝 — zoom>1 로 오버플로된 스트립을 좌우로 끌어 이동.
    let panning = false;
    let startX = 0;
    let startScroll = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      panning = true;
      startX = e.clientX;
      startScroll = container.scrollLeft;
      container.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!panning) return;
      container.scrollLeft = startScroll - (e.clientX - startX);
    };
    const endPan = (e: PointerEvent) => {
      if (!panning) return;
      panning = false;
      if (container.hasPointerCapture(e.pointerId)) {
        container.releasePointerCapture(e.pointerId);
      }
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", endPan);
    container.addEventListener("pointercancel", endPan);
    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", endPan);
      container.removeEventListener("pointercancel", endPan);
    };
  }, [zoomTarget]);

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
    <div ref={overlayContainerRef} className="flex flex-col gap-3">
      {/* 헤더 액션 행 — [h3] [올해] [<] [year display] [>] ··· [Sort Select] */}
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="hidden md:block text-sm font-semibold">
          {t("charter-reservation.reservation-timeline-view.timelineRange")}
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
            {t("charter-reservation.reservation-timeline-view.thisYear")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setYear((y) => y - 1)}
            aria-label={t("charter-reservation.reservation-timeline-view.previousYear")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {/* year display — 정적 div, 현재 연도 아니면 amber 토널 */}
          <div
            className={cn(
              "h-8 px-3 inline-flex items-center text-xs font-mono font-semibold tabular-nums border rounded-md",
              isCurrentYear
                ? "border-border bg-muted/30"
                : "border-warning/30 bg-warning/10 text-warning",
            )}
          >
            {year}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setYear((y) => y + 1)}
            aria-label={t("charter-reservation.reservation-timeline-view.nextYear")}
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
            aria-label={t("charter-reservation.reservation-timeline-view.sortChartersBy")}
          >
            <SelectTrigger
              className="h-8 text-xs font-medium w-[140px]"
              title={t("charter-reservation.reservation-timeline-view.sortChartersBy")}
            >
              <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="startDate">
                {t("charter-reservation.reservation-timeline-view.startDate")}
              </SelectItem>
              <SelectItem value="contractNo">
                {t("charter-reservation.reservation-timeline-view.contractNo")}
              </SelectItem>
              <SelectItem value="company">
                {t("charter-reservation.reservation-timeline-view.company")}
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
              {t("charter-reservation.reservation-timeline-view.noChartersToShow", { year })}
            </p>
            <p className="text-xs">
              {t("charter-reservation.reservation-timeline-view.tryADifferentYear")}
            </p>
          </div>
        </Card>
      ) : (
        /* Grid 본체 — overflow-x-auto 는 부모(list-panel)가 담당. 모바일: wrapper 가 relative 기준, 우측 fade div 절대배치 */
        <div className="relative">
        <div
          ref={gridRef}
          className="overflow-x-auto scrollbar-thin-themed rounded-lg border border-border shadow-sm"
          style={{
            display: "grid",
            gridTemplateColumns: `220px repeat(12, minmax(80px, 1fr))`,
            minWidth: "1180px",
          }}
        >
          {/* 헤더 행 */}
          <div className="bg-muted/50 border-b border-border sticky top-0 z-20 flex items-center px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("charter-reservation.reservation-timeline-view.charter")}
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
                  {monthDate.toLocaleDateString(LOCALE_BY_LANG[lang], { month: "short" })}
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
            const isZoomed =
              !!zoomTarget &&
              (zoomTarget.id ?? zoomTarget.contractNo) ===
                (r.id ?? r.contractNo);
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
                        onDoubleClick={() => setZoomTarget(isZoomed ? null : r)}
                        aria-label={
                          r.contractNo ?? t("charter-reservation.reservation-timeline-view.charter")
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
                          {t("charter-reservation.reservation-timeline-view.period")}
                        </span>
                        <div className="font-mono text-xs tabular-nums text-foreground">
                          {rawStart} ~ {rawEnd}
                        </div>
                        <div className="text-xs">
                          <span className="font-semibold tabular-nums text-foreground">
                            {durationDays}
                          </span>
                          <span className="text-muted-foreground ml-1">
                            {t(
                              durationDays === 1
                                ? "charter-reservation.reservation-timeline-view.dayOne"
                                : "charter-reservation.reservation-timeline-view.dayOther"
                            )}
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
                                  <span>{t("charter-reservation.reservation-timeline-view.pax")}</span>
                                </div>
                              )}
                              {typeof scheduleCount === "number" && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <Plane className="h-3.5 w-3.5 shrink-0" />
                                  <span className="tabular-nums font-semibold text-foreground">
                                    {scheduleCount}
                                  </span>
                                  <span>{t("charter-reservation.reservation-timeline-view.segs")}</span>
                                </div>
                              )}
                              {nextFlightDate && (
                                <div className="col-span-2 flex items-center gap-1.5 text-muted-foreground">
                                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    {t("charter-reservation.reservation-timeline-view.nextFlight")}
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
                              className="bg-popover text-popover-foreground border border-border shadow-md rounded-md p-2.5"
                            >
                              <DayFlightsTooltipContent tick={tk} t={t} lang={lang} />
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  )}

                  {/* 확대 오버레이 — 클릭한 행 바로 아래, 스크롤 컨테이너 가시 폭에 맞춰 floating.
                      overlayLeft/overlayWidth 는 scrollContainer 의 scrollLeft + clientWidth 기반으로
                      계산되어 패널 폭/가로 스크롤에 무관하게 항상 뷰포트 내부에 고정됨. */}
                  {isZoomed && (
                    <div
                      className="absolute top-full z-40 mt-1 rounded-lg border border-border ring-1 ring-black/10 dark:ring-white/30 shadow-xl p-3 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150"
                      style={{
                        // frosted-glass 배경 — fleet FlightPopover 와 동일 처리.
                        // bg-card 와 specificity 충돌을 피해 inline 으로 직접 지정.
                        backgroundColor:
                          "color-mix(in oklch, var(--card) 10%, transparent)",
                        backdropFilter: "blur(10px) saturate(100%)",
                        WebkitBackdropFilter: "blur(10px) saturate(100%)",
                        ...(overlayWidth > 0
                          ? { left: overlayLeft, width: overlayWidth }
                          : { left: 0, right: 0 }),
                      }}
                      data-testid="reservation-zoom-overlay"
                      role="region"
                      aria-label={t("charter-reservation.reservation-timeline-view.p2ZoomView", { contract: r.contractNo ?? t("charter-reservation.reservation-timeline-view.charter") })}
                    >
                      {/* 헤더 1행 — 계약번호 + 회사 + 상태/목적 배지 */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span className="font-mono font-semibold text-sm">
                            {r.contractNo ?? "-"}
                          </span>
                          <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                            {companyName}
                          </span>
                          {r.status && (
                            <StatusBadge
                              config={RESERVATION_STATUS}
                              value={r.status}
                            />
                          )}
                          {r.purpose && (
                            <StatusBadge
                              config={RESERVATION_PURPOSE}
                              value={r.purpose}
                            />
                          )}
                        </div>
                        {/* 닫기 버튼 — 1행 우측 고정 */}
                        <Button
                          ref={closeButtonRef}
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0"
                          onClick={() => setZoomTarget(null)}
                          aria-label={t("charter-reservation.reservation-timeline-view.close")}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      {/* 헤더 2행 — 메타 칩 + 상세 보기 버튼 */}
                      <div className="flex items-center gap-3 flex-wrap">
                        {typeof r.passengerCount === "number" && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="tabular-nums font-semibold text-foreground">
                              {r.passengerCount}
                            </span>
                            {t("charter-reservation.reservation-timeline-view.pax")}
                          </span>
                        )}
                        {typeof scheduleCount === "number" && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="tabular-nums font-semibold text-foreground">
                              {scheduleFilteredCount ?? 0}/{scheduleCount}
                            </span>
                            {t("charter-reservation.reservation-timeline-view.segs")}
                          </span>
                        )}
                        {nextFlightDate && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span className="font-mono tabular-nums text-foreground">
                              {nextFlightDate}
                            </span>
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="ml-auto h-7 text-xs"
                          onClick={() => {
                            onSelect(r);
                            setZoomTarget(null);
                          }}
                        >
                          {t("charter-reservation.reservation-timeline-view.details")}
                        </Button>
                      </div>

                      {/* 확대 기간 스트립 — 예약 기간을 좌우 꽉 채워 펼침 */}
                      <div className="space-y-1">
                        {/* 날짜 레일 + 줌 컨트롤 */}
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {rawStart}
                          </span>
                          <div className="flex-1 flex items-center justify-center gap-1">
                            <span className="text-xs text-foreground">
                              <span className="font-semibold tabular-nums">
                                {durationDays}
                              </span>{" "}
                              {t(
                              durationDays === 1
                                ? "charter-reservation.reservation-timeline-view.dayOne"
                                : "charter-reservation.reservation-timeline-view.dayOther"
                            )}
                            </span>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {rawEnd}
                          </span>
                        </div>

                        {/* 스트립 본체 — 네이티브 overflow-x-auto + scrollbar-thin-themed(앱 ScrollArea 와 시각 일치).
                            네이티브 스크롤은 content 폭(zoom) 변경 시 thumb 를 브라우저가 동기 갱신 → resize 불필요.
                            globals 의 min-width:max-content override 는 Radix viewport 전용이라 네이티브 div 와 무관 →
                            width:zoom*100% 만으로 1×=오버플로 없음(스크롤바 숨김), zoom>1=비례 오버플로+패닝. */}
                        <div
                          ref={stripRef}
                          className={cn(
                            "relative h-12 w-full rounded-md select-none cursor-grab active:cursor-grabbing",
                            // 1× 에서는 콘텐츠 폭이 100% 라 스크롤 불필요 — 서브픽셀 반올림으로
                            // 생기는 불필요한 가로 스크롤바를 숨긴다. 확대(zoom>1) 시에만 패닝 허용.
                            zoom > 1
                              ? "overflow-x-auto scrollbar-thin-themed"
                              : "overflow-x-hidden",
                          )}
                          aria-label={t("charter-reservation.reservation-timeline-view.flightScheduleStripScroll")}
                        >
                          <div
                            className="relative h-full"
                            style={{ width: `${zoom * 100}%` }}
                          >
                            {/* 배경 바 */}
                            <div
                              className={cn(
                                "absolute inset-0 rounded-md border",
                                statusColor,
                              )}
                            />
                            {/* 틱 트랙 — 좌우 10px 안쪽으로 inset 해 둥근 모서리/클리핑에서 첫·마지막 틱이 잘리지 않게.
                                positioned(absolute) 라 내부 틱의 left:% 가 이 트랙 기준이 된다. */}
                            <div className="absolute inset-y-0 left-2.5 right-2.5">
                            {/* 오늘 마커 — 예약 기간 안에 오늘이 포함될 때만. 틱과 동일 좌표 매핑이라 줌에 함께 스케일 */}
                            {(() => {
                              const off = differenceInCalendarDays(
                                new Date(),
                                parseISO(rawStart),
                              );
                              if (off < 0 || off > durationDays - 1)
                                return null;
                              const pct =
                                durationDays <= 1
                                  ? 50
                                  : (off / (durationDays - 1)) * 100;
                              return (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div
                                      className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-red-500 shadow-[0_0_0_1px_rgba(255,255,255,0.6)] z-[5]"
                                      style={{ left: `${pct}%` }}
                                      aria-label={t("charter-reservation.reservation-timeline-view.today")}
                                    />
                                  </TooltipTrigger>
                                  <TooltipContent
                                    side="top"
                                    hideArrow
                                    className="bg-popover text-popover-foreground border border-border shadow-md rounded-md px-2.5 py-1.5"
                                  >
                                    <p className="text-xs font-medium text-foreground">
                                      {t("charter-reservation.reservation-timeline-view.today")}
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              );
                            })()}
                            {/* 운항 틱 */}
                            {((r.id && scheduleDatesMap[r.id]) || []).map(
                              (tk) => {
                                const off = differenceInCalendarDays(
                                  parseISO(tk.date),
                                  parseISO(rawStart),
                                );
                                if (off < 0 || off > durationDays - 1)
                                  return null;
                                const pct =
                                  durationDays <= 1
                                    ? 50
                                    : (off / (durationDays - 1)) * 100;
                                return (
                                  <Tooltip key={tk.date}>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        className={cn(
                                          "absolute top-2 bottom-2 w-1 -translate-x-1/2 rounded-sm z-10",
                                          TICK_COLOR[tk.status] ??
                                            "bg-foreground/50",
                                        )}
                                        style={{ left: `${pct}%` }}
                                        aria-label={`${tk.date} · ${tk.count}`}
                                      />
                                    </TooltipTrigger>
                                    <TooltipContent
                                      side="top"
                                      hideArrow
                                      className="bg-popover text-popover-foreground border border-border shadow-md rounded-md p-2.5"
                                    >
                                      <DayFlightsTooltipContent
                                        tick={tk}
                                        t={t}
                                        lang={lang}
                                      />
                                    </TooltipContent>
                                  </Tooltip>
                                );
                              },
                            )}
                            </div>
                          </div>
                        </div>

                        {/* 줌 컨트롤 행 — 힌트 텍스트 + 배율 표시 + 리셋 버튼 */}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-xs text-muted-foreground">
                            {t("charter-reservation.reservation-timeline-view.scrollToZoom")}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs tabular-nums text-muted-foreground">
                              {zoom.toFixed(1)}×
                            </span>
                            {zoom > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => setZoom(1)}
                                aria-label={t("charter-reservation.reservation-timeline-view.resetZoom")}
                              >
                                <RotateCcw className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background/80 to-transparent md:hidden"
            aria-hidden
          />
        </div>
      )}
    </div>
  );
}
