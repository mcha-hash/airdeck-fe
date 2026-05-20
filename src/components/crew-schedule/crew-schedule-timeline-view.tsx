"use client";

import * as React from "react";
import Link from "next/link";
import {
  type Schedule,
  type ScheduleRequest,
  formatLocalTime,
  parseLocalTime,
  useUpdateSchedule,
  assignCrew,
  removeCrew,
  scheduleKeys,
} from "@/services/schedule";
import type { Crew } from "@/services/crew";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUpDown,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarWithSelects } from "@/components/ui/custom/calendar-with-selects";
import {
  format,
  addDays,
  eachDayOfInterval,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  addMonths,
} from "date-fns";
import { SCHEDULE_STATUS } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { useLanguage } from "@/components/layout/language-provider";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import { computeDelay } from "@/lib/schedule-delay";

// 크루 정렬 — 그룹별 모드에서 role 우선순위 (그 외 값은 fallback 3)
const CREW_ROLE_PRIORITY: Record<string, number> = {
  PIC: 0,
  SIC: 1,
  MECHANIC: 2,
};

// 드래그 스냅 단위 (분) — 헬기 ops 실무 15분 슬롯 기준
const SNAP_MIN = 15;
// 드래그 임계값 (px) — 이 이상 이동해야 실제 드래그로 인식, 미만이면 Popover 클릭으로 처리
const DRAG_THRESHOLD_PX = 3;
// 드래그로 시각을 수정할 수 없는 상태들 (운항 중·완료·취소는 잠금)
const LOCKED_STATUSES = new Set(["IN_FLIGHT", "FINISHED", "CANCELED"]);

// 뷰 모드(durationDays)별 시간 마커 — 헤더 라벨·셀 내부 vertical grid line 모두 같은 배열 사용
// 1일: 매 2시간 (12개), 3일: 매 6시간 (4개), 7일: 매 12시간 (2개), 30일: 없음(셀 폭 부족)
const HOUR_MARKERS_BY_DURATION: Record<number, readonly number[]> = {
  1: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22],
  3: [0, 6, 12, 18],
  7: [0, 12],
  30: [],
};

function getHourMarkers(durationDays: number): readonly number[] {
  return HOUR_MARKERS_BY_DURATION[durationDays] ?? HOUR_MARKERS_BY_DURATION[7];
}

// 날짜 헤더 셀 안의 시간 라벨 띠 — 절대좌표 % 위치로 marker hour 배치
// 오늘 셀에는 nowMinutes 위치에 현재 시각 배지 추가 (대시보드 today-timeline-view 패턴)
function HourLabelsBand({
  markers,
  nowMinutes,
}: {
  markers: readonly number[];
  nowMinutes?: number;
}) {
  return (
    <div className="relative h-5 w-full border-t border-border/40 bg-muted/30 pointer-events-none">
      {markers.map((h) => (
        <span
          key={h}
          className="absolute top-0.5 -translate-x-1/2 text-xs font-mono tabular-nums text-muted-foreground/70 leading-none"
          style={{ left: `${(h / 24) * 100}%` }}
        >
          {String(h).padStart(2, "0")}
        </span>
      ))}
      {nowMinutes != null && (
        <span
          className="absolute top-0.5 -translate-x-1/2 z-10 px-1 rounded-sm bg-red-500 text-white text-xs font-mono tabular-nums leading-none py-0.5 shadow-sm"
          style={{ left: `${(nowMinutes / 1440) * 100}%` }}
        >
          {String(Math.floor(nowMinutes / 60)).padStart(2, "0")}:
          {String(nowMinutes % 60).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}

// 바 내부 텍스트 — 실제 픽셀 폭 측정해 잘릴 경우 텍스트 대신 "..." 만 표기
// (truncate 의 "R..." 같은 단일 문자 + ellipsis 패턴 방지)
// hideWhenTruncated: 폭 부족 시 "..." 도 생략하고 빈 칸으로 (여러 행 중 한 행만 "..." 표기시 사용)
function EllipsisIfTruncated({
  text,
  className,
  hideWhenTruncated = false,
}: {
  text: string;
  className?: string;
  hideWhenTruncated?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [truncated, setTruncated] = React.useState(false);

  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.whiteSpace = "nowrap";
      probe.style.left = "0";
      probe.style.top = "0";
      probe.textContent = text;
      el.appendChild(probe);
      setTruncated(probe.scrollWidth > el.clientWidth);
      el.removeChild(probe);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  // truncated && hideWhenTruncated → 측정용 컨테이너만 남기고 텍스트 숨김 (다음 폭에서 재측정 가능)
  if (truncated && hideWhenTruncated) {
    return (
      <div
        ref={containerRef}
        className={cn(
          "relative w-full max-w-full overflow-hidden whitespace-nowrap pointer-events-none",
          className,
        )}
        style={{ height: 0, margin: 0 }}
        aria-hidden
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full max-w-full overflow-hidden whitespace-nowrap text-center",
        className,
      )}
    >
      {truncated ? "..." : text}
    </div>
  );
}

// 데이터 셀(크루×일자) 내부에 vertical guide line — 0시는 좌측 border 와 겹치므로 제외
function HourGridLines({ markers }: { markers: readonly number[] }) {
  return (
    <>
      {markers
        .filter((h) => h > 0)
        .map((h) => (
          <div
            key={h}
            className="absolute top-0 bottom-0 w-px bg-border/40 pointer-events-none"
            style={{ left: `${(h / 24) * 100}%` }}
          />
        ))}
    </>
  );
}

// FDP 비행시간 한도 (ICAO / EASA 참조)
const FDP_LIMITS = { monthly: 100, yearly: 1000 } as const;

// FDP 진척바 색상 — 70% 미만 success, 70~89 warning, 90 이상 destructive
function fdpBarColor(pct: number): string {
  if (pct >= 90) return "bg-destructive";
  if (pct >= 70) return "bg-warning";
  return "bg-success";
}

// 크루 역할별 배지 색상 매핑 (crew-schedule-detail-panel.tsx 와 동일 기준)
const CREW_ROLE_COLOR: Record<string, string> = {
  PIC: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  SIC: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  LOADMASTER:
    "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  MAINTENANCE:
    "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
  MECHANIC:
    "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
};

interface CrewScheduleTimelineViewProps {
  crew: Crew[];
  schedules: Schedule[];
  selectedId: string | null;
  onSelect: (crewMember: Crew) => void;
  readOnly?: boolean;
  /** 타임라인이 보고 있는 시작일이 바뀔 때 호출. 7일 모드는 Mon-snap 후 effectiveStart 를 통지. */
  onStartDateChange?: (date: Date | undefined) => void;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

// 분 → "HH:mm" 문자열 (0~1439 정규화)
function minutesToTimeStr(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

// 현 시각의 분 단위 (자정 기준)
function currentMinutesOfDay(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function getBarStyles(schedule: Schedule) {
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const startMinutes = timeToMinutes(etd);
  const endMinutes = timeToMinutes(eta);
  let duration = endMinutes - startMinutes;
  if (duration < 0) duration += 24 * 60;
  const total = 24 * 60;
  return {
    style: {
      left: `${(startMinutes / total) * 100}%`,
      width: `${(duration / total) * 100}%`,
    } as React.CSSProperties,
    durationMinutes: duration,
    startMinutes,
  };
}

// 드래그 진행 상태 — 마우스 다운 시작 시점의 좌표·분 단위 원본을 함께 보관해 mousemove 시 시프트량을 계산
interface DragState {
  scheduleId: string;
  dayDateStr: string; // 드래그 시작한 셀의 yyyy-MM-dd
  origCrewEmpNo: string; // 드래그 시작한 크루 행의 employeeNo
  origRole: string; // 이 스케줄에서 origCrewEmpNo 가 맡은 role (PIC/SIC/…)
  startX: number; // mousedown 시 clientX
  cellWidthPx: number; // 1일 셀(1fr)의 실제 픽셀 폭
  origStartMin: number; // 원본 etd (분)
  duration: number; // etd~eta 길이 (분, 고정)
  deltaMin: number; // 15분 스냅된 시프트량
  moved: boolean; // 임계값 초과해 실제 드래그로 인식되었는지
  minStart: number; // 새 etd 하한 (오늘 셀이면 현재 시각 이후)
  maxStart: number; // 새 etd 상한 (1440 - duration, 자정 넘김 방지)
  hoverEmpNo: string; // 현재 마우스가 위치한 크루 행 (행 이동 미발생 시 origCrewEmpNo)
  hoverInvalid: boolean; // 잘못된 드롭 (다른 일자 셀, 이미 배정된 크루, 잠금 등)
  hoverReason: string; // hoverInvalid 사유 텍스트 (UI 표시용)
}

// 타임라인 바 전용 진한 톤 — 작은 셀에서도 색 식별이 쉽도록 bg /30, border /70 적용
const TIMELINE_BAR_COLORS: Record<string, { bg: string; border: string }> = {
  PENDING: {
    bg: "bg-yellow-500/30 dark:bg-yellow-400/30",
    border: "border-yellow-600/70 dark:border-yellow-400/70",
  },
  PLANNED: {
    bg: "bg-gray-400/40 dark:bg-gray-400/30",
    border: "border-gray-500/70 dark:border-gray-400/70",
  },
  CONFIRMED: {
    bg: "bg-blue-500/30 dark:bg-blue-400/30",
    border: "border-blue-600/70 dark:border-blue-400/70",
  },
  IN_FLIGHT: {
    bg: "bg-green-500/35 dark:bg-green-400/30",
    border: "border-green-600/80 dark:border-green-400/70",
  },
  FINISHED: {
    bg: "bg-purple-500/30 dark:bg-purple-400/30",
    border: "border-purple-600/70 dark:border-purple-400/70",
  },
  CANCELED: {
    bg: "bg-red-500/30 dark:bg-red-400/30",
    border: "border-red-600/70 dark:border-red-400/70",
  },
};
const DEFAULT_BAR_COLOR = {
  bg: "bg-gray-400/40 dark:bg-gray-400/30",
  border: "border-gray-500/70 dark:border-gray-400/70",
};
const getBarColor = (status: string | undefined) =>
  TIMELINE_BAR_COLORS[(status ?? "").toUpperCase()] ?? DEFAULT_BAR_COLOR;

function FlightPopover({
  schedule,
  crewNameById,
  children,
}: {
  schedule: Schedule;
  /** employeeNo → crewName 매핑 (없으면 employeeNo 만 표시) */
  crewNameById?: Map<string, string>;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const status = (schedule.status ?? "PLANNED").toUpperCase();

  // 승무원 목록 — role 우선순위: PIC > SIC > 나머지
  const crewList = schedule.crew ?? [];
  const picCrew = crewList.filter(
    (c) => (c.role ?? "").toUpperCase() === "PIC",
  );
  const sicCrew = crewList.filter(
    (c) => (c.role ?? "").toUpperCase() === "SIC",
  );
  const otherCrew = crewList.filter(
    (c) => !["PIC", "SIC"].includes((c.role ?? "").toUpperCase()),
  );
  const orderedCrew = [...picCrew, ...sicCrew, ...otherCrew];

  // 지연 분 — BE 의 delayMinutes 가 빠져 FE 에서 etd vs atd 로 직접 계산 (computeDelay 자정 wrap 보정 포함)
  const delayMin = computeDelay(
    formatLocalTime(schedule.etd),
    formatLocalTime(schedule.atd),
  );
  const isDelayed =
    schedule.delayYn === true && delayMin !== null && delayMin > 0;

  // 운항 문서 준비 상태
  const docs = [
    { label: "FPL", done: !!schedule.fplId },
    { label: "W&B", done: !!schedule.wbId },
    { label: "Briefing", done: !!schedule.briefingSheetId },
  ] as const;

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="w-96 p-0 text-sm z-30 shadow-2xl border-border"
        align="start"
      >
        <div className="p-4 space-y-3">
          {/* ── 헤더: aircraft + route / 상태 배지 ── */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 min-w-0">
              {schedule.id ? (
                <Link
                  href={`/schedule?id=${encodeURIComponent(schedule.id)}`}
                  className="font-semibold text-base leading-none tracking-tight text-foreground truncate hover:text-primary hover:underline underline-offset-2 transition-colors"
                  title={t({
                    ko: "스케줄 상세로 이동",
                    en: "Open schedule detail",
                  })}
                >
                  {schedule.aircraftId ?? schedule.scheduleNo ?? "-"}
                </Link>
              ) : (
                <p className="font-semibold text-base leading-none tracking-tight text-foreground truncate">
                  {schedule.aircraftId ?? schedule.scheduleNo ?? "-"}
                </p>
              )}
              <p className="text-xs text-muted-foreground font-medium">
                {schedule.departureHeliportId ?? "-"} →{" "}
                {schedule.arrivalHeliportId ?? "-"}
              </p>
              {/* 콜사인 + 스케줄 번호 서브라인 */}
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                {schedule.callsign && (
                  <span className="text-xs font-mono text-foreground font-semibold">
                    {schedule.callsign}
                  </span>
                )}
                {schedule.scheduleNo && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {schedule.scheduleNo}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <StatusBadge config={SCHEDULE_STATUS} value={schedule.status} />
              {isDelayed && (
                <span className="text-xs font-semibold tabular-nums text-yellow-600 dark:text-yellow-400">
                  +{delayMin}m
                </span>
              )}
            </div>
          </div>

          <Separator />

          {/* ── 시간: 계획(ETD/ETA) vs 실제(ATD/ATA) ── */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {t({ ko: "시간", en: "Time" })}
            </span>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs tabular-nums">
              <div className="text-muted-foreground">
                {t({ ko: "계획 출발 (ETD)", en: "ETD (Planned)" })}
              </div>
              <div className="text-muted-foreground">
                {t({ ko: "계획 도착 (ETA)", en: "ETA (Planned)" })}
              </div>
              <div className="font-semibold text-foreground">
                {formatLocalTime(schedule.etd) ?? "—"}
              </div>
              <div className="font-semibold text-foreground">
                {formatLocalTime(schedule.eta) ?? "—"}
              </div>
              <div className="text-muted-foreground mt-1">
                {t({ ko: "실제 출발 (ATD)", en: "ATD (Actual)" })}
              </div>
              <div className="text-muted-foreground mt-1">
                {t({ ko: "실제 도착 (ATA)", en: "ATA (Actual)" })}
              </div>
              <div
                className={cn(
                  "font-semibold",
                  schedule.atd ? "text-foreground" : "text-muted-foreground/50",
                )}
              >
                {formatLocalTime(schedule.atd) ?? "—"}
              </div>
              <div
                className={cn(
                  "font-semibold",
                  schedule.ata ? "text-foreground" : "text-muted-foreground/50",
                )}
              >
                {formatLocalTime(schedule.ata) ?? "—"}
              </div>
            </div>
          </div>

          <Separator />

          {/* ── 승무원 목록 ── */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {t({ ko: "승무원", en: "Crew" })}
            </span>
            {orderedCrew.length === 0 ? (
              <p className="text-xs text-muted-foreground/60">
                {t({ ko: "배정 없음", en: "Not assigned" })}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {orderedCrew.map((c, idx) => {
                  const role = (c.role ?? "").toUpperCase();
                  const name = c.crewId
                    ? crewNameById?.get(c.crewId)
                    : undefined;
                  return (
                    <div
                      key={c.crewId ?? idx}
                      className="flex items-center gap-1"
                    >
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 h-4 text-xs font-semibold uppercase tracking-wide border",
                          CREW_ROLE_COLOR[role] ??
                            "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
                        )}
                      >
                        {role || "—"}
                      </Badge>
                      <span className="text-xs text-foreground font-mono">
                        {c.crewId ?? "—"}
                      </span>
                      {name && (
                        <span className="text-xs text-muted-foreground truncate">
                          {name}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Separator />

          {/* ── 운항 문서 + 승객 수 ── */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {docs.map((d) => (
                <Badge
                  key={d.label}
                  variant="outline"
                  className={cn(
                    "text-xs h-5",
                    d.done
                      ? "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
                      : "bg-muted text-muted-foreground border-border",
                  )}
                  title={
                    d.done
                      ? t({
                          ko: `${d.label} 준비 완료`,
                          en: `${d.label} ready`,
                        })
                      : t({
                          ko: `${d.label} 미준비`,
                          en: `${d.label} not ready`,
                        })
                  }
                >
                  {d.label}
                </Badge>
              ))}
            </div>
            {schedule.passengerCount != null && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5 shrink-0" />
                <span className="font-semibold text-foreground tabular-nums">
                  {schedule.passengerCount}
                </span>
                <span>{t({ ko: "승객", en: "PAX" })}</span>
              </div>
            )}
          </div>

          {/* ── 취소 사유 (CANCELED 일 때만) ── */}
          {status === "CANCELED" && schedule.cancelReason && (
            <>
              <Separator />
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t({ ko: "취소 사유", en: "Cancel Reason" })}
                </span>
                <p className="text-xs text-foreground leading-relaxed">
                  {schedule.cancelReason}
                </p>
              </div>
            </>
          )}

          {/* ── 계약 링크 ── */}
          {schedule.reservationContractId && (
            <>
              <Separator />
              <Link
                href={`/charter-reservation?id=${encodeURIComponent(schedule.reservationContractId)}`}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                title={t({
                  ko: "계약 상세로 이동",
                  en: "Open contract details",
                })}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono">
                  {schedule.reservationContractId}
                </span>
              </Link>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function CrewScheduleTimelineView({
  crew,
  schedules,
  selectedId,
  onSelect,
  readOnly = false,
  onStartDateChange,
}: CrewScheduleTimelineViewProps) {
  const { t } = useLanguage();
  const [startDate, setStartDate] = React.useState<Date | undefined>(
    new Date(),
  );
  const [durationDays, setDurationDays] = React.useState<number>(7);
  const [sortBy, setSortBy] = React.useState<"employeeNo" | "name" | "group">(
    "employeeNo",
  );

  // 드래그-수정 인프라
  const updateMutation = useUpdateSchedule();
  const qc = useQueryClient();
  const [drag, setDrag] = React.useState<DragState | null>(null);
  // 드래그 직후 mouseup 이 PopoverTrigger 의 click 으로 흐르는 것을 차단 (드래그 후 의도치 않은 팝오버 오픈 방지)
  const suppressClickRef = React.useRef(false);
  // 오늘 날짜 문자열 — 과거 데이터 잠금 판정 기준
  const todayStr = format(new Date(), "yyyy-MM-dd");

  // null/undefined 안전 처리 — useMemo 로 참조 안정화하여 useEffect dependency 경고 방지
  const safeCrew = React.useMemo(() => crew || [], [crew]);
  const safeSchedules = React.useMemo(() => schedules || [], [schedules]);

  // employeeNo → crewName 매핑 (FlightPopover crew 라벨에서 사용)
  const crewNameById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const c of safeCrew) {
      if (c.employeeNo && c.crewName) m.set(c.employeeNo, c.crewName);
    }
    return m;
  }, [safeCrew]);

  // 현재 시각 — 1분마다 갱신해 오늘 셀의 현재 시각 가이드 라인·헤더 배지를 자동 이동
  const [now, setNow] = React.useState<Date>(() => new Date());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const nowDateStr = format(now, "yyyy-MM-dd");
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // 스케줄이 드래그 잠금 대상인지 판정
  // - readOnly 모드
  // - id 없음 (PUT 불가)
  // - status ∈ IN_FLIGHT/FINISHED/CANCELED
  // - flightDate 가 오늘 이전
  // - 오늘 날짜인데 etd 가 이미 현재 시각 이전
  const isScheduleLocked = React.useCallback(
    (s: Schedule, dayDateStr: string): boolean => {
      if (readOnly) return true;
      if (!s.id) return true;
      const status = (s.status ?? "").toUpperCase();
      if (LOCKED_STATUSES.has(status)) return true;
      if (dayDateStr < todayStr) return true;
      if (dayDateStr === todayStr) {
        const startMin = timeToMinutes(formatLocalTime(s.etd));
        if (startMin <= currentMinutesOfDay()) return true;
      }
      return false;
    },
    [readOnly, todayStr],
  );

  // 드래그 시작 — 잠금 통과한 바에만 등록
  const handleBarMouseDown = (
    e: React.MouseEvent<HTMLDivElement>,
    schedule: Schedule,
    dayDateStr: string,
    crewEmpNo: string,
    durationMinutes: number,
    startMinutes: number,
  ) => {
    if (e.button !== 0) return; // 좌클릭만
    if (isScheduleLocked(schedule, dayDateStr)) return;
    if (!schedule.id) return;

    // 이 행의 크루가 스케줄 안에서 맡은 role — 행 간 이동 시 동일 role 로 재배정
    const origAssignment = (schedule.crew ?? []).find(
      (c) => c.crewId === crewEmpNo,
    );
    const origRole = (origAssignment?.role ?? "").toUpperCase();
    if (!origRole) return; // role 알 수 없으면 swap 불가 — 드래그 차단

    // 1일 셀(1fr)의 실제 픽셀 폭 — 바의 부모(day cell) bounding rect
    const cell = (e.currentTarget as HTMLElement).parentElement;
    if (!cell) return;
    const cellWidthPx = cell.getBoundingClientRect().width;
    if (cellWidthPx <= 0) return;

    // clamp 경계: 오늘 날짜인 경우 현재 시각 + 다음 스냅 슬롯 이후로 제한
    const isToday = dayDateStr === todayStr;
    const minStart = isToday
      ? Math.ceil(currentMinutesOfDay() / SNAP_MIN) * SNAP_MIN
      : 0;
    const maxStart = 1440 - durationMinutes;
    if (maxStart < minStart) return; // 이동 가능한 슬롯 없음

    e.preventDefault();
    setDrag({
      scheduleId: schedule.id,
      dayDateStr,
      origCrewEmpNo: crewEmpNo,
      origRole,
      startX: e.clientX,
      cellWidthPx,
      origStartMin: startMinutes,
      duration: durationMinutes,
      deltaMin: 0,
      moved: false,
      minStart,
      maxStart,
      hoverEmpNo: crewEmpNo,
      hoverInvalid: false,
      hoverReason: "",
    });
  };

  // 드래그 mousemove/mouseup — drag 활성 동안만 window 에 부착
  React.useEffect(() => {
    if (!drag) return;

    // 이전 날짜 문자열 계산 (timezone 안전, "yyyy-MM-dd" 만 가정)
    const shiftDateStr = (yyyymmdd: string, days: number): string => {
      const d = new Date(`${yyyymmdd}T00:00:00`);
      d.setDate(d.getDate() + days);
      return format(d, "yyyy-MM-dd");
    };
    // 두 구간 [s1,e1) [s2,e2) 가 겹치는지
    const overlaps = (s1: number, e1: number, s2: number, e2: number) =>
      !(e1 <= s2 || s1 >= e2);

    // hover 셀이 드롭 가능한지 검사 — 같은 일자 + 잠금 통과 + 같은 employee 중복 미배정
    // + 시간 범위가 hover 크루의 다른 운항 / rest 영역과 겹치지 않을 것
    // reason 은 t() 로 변환된 현재 언어 문자열로 저장 (toast·툴팁에서 그대로 사용)
    const evaluateHover = (
      hoverEmpNo: string,
      hoverDateStr: string,
      newStartMin: number,
      newEndMin: number,
    ): { invalid: boolean; reason: string } => {
      if (!hoverEmpNo || !hoverDateStr) {
        return {
          invalid: true,
          reason: t({ ko: "타임라인 바깥", en: "Outside timeline" }),
        };
      }
      if (hoverDateStr !== drag.dayDateStr) {
        return {
          invalid: true,
          reason: t({
            ko: "다른 날짜로는 이동할 수 없습니다.",
            en: "Cannot move to a different date.",
          }),
        };
      }
      // 대상 크루가 이 스케줄에 이미 배정돼 있으면 차단 (같은 사람 중복 배정 방지) — 행 이동 시만 의미
      if (hoverEmpNo !== drag.origCrewEmpNo) {
        const schedule = safeSchedules.find((s) => s.id === drag.scheduleId);
        const alreadyAssigned = (schedule?.crew ?? []).some(
          (c) => c.crewId === hoverEmpNo,
        );
        if (alreadyAssigned) {
          return {
            invalid: true,
            reason: t({
              ko: "해당 크루는 이미 이 스케줄에 배정돼 있습니다.",
              en: "This crew member is already assigned to this schedule.",
            }),
          };
        }
      }
      // 시간 충돌 검사 — 드래그된 스케줄에 배정된 *모든* 크루 행을 순회.
      // 같은 운항을 PIC+SIC 가 공유하면 한 크루의 행만 보고는 다른 크루 행의 충돌을 놓치므로
      // post-swap 크루 구성(원본 크루 제거 + hover 크루 추가) 의 각 행을 검사한다.
      const draggedSchedule = safeSchedules.find(
        (s) => s.id === drag.scheduleId,
      );
      const newCrewIds = new Set<string>(
        (draggedSchedule?.crew ?? [])
          .map((c) => c.crewId)
          .filter((id): id is string => !!id),
      );
      if (hoverEmpNo && hoverEmpNo !== drag.origCrewEmpNo) {
        newCrewIds.delete(drag.origCrewEmpNo);
        newCrewIds.add(hoverEmpNo);
      }
      // 크루 ID → 이름 (메시지에 사번 대신 이름 표기)
      const crewNameOf = (cid: string): string => {
        const m = safeCrew.find((c) => c.employeeNo === cid);
        return m?.crewName ?? cid;
      };

      const prevDay = shiftDateStr(hoverDateStr, -1);
      for (const crewId of newCrewIds) {
        // 같은 셀의 다른 운항 + 그 운항의 rest 영역
        const sameCellSchedules = schedulesByCrew[crewId]?.[hoverDateStr] ?? [];
        for (const s of sameCellSchedules) {
          if (s.id === drag.scheduleId) continue;
          if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
          const etd = timeToMinutes(formatLocalTime(s.etd));
          const eta = timeToMinutes(formatLocalTime(s.eta));
          if (overlaps(newStartMin, newEndMin, etd, eta)) {
            return {
              invalid: true,
              reason: t({
                ko: `${crewNameOf(crewId)} 의 다른 운항 시간과 겹칩니다.`,
                en: `Overlaps another flight on ${crewNameOf(crewId)}.`,
              }),
            };
          }
          const restEnd = Math.min(eta + 720, 1440);
          if (overlaps(newStartMin, newEndMin, eta, restEnd)) {
            return {
              invalid: true,
              reason: t({
                ko: `${crewNameOf(crewId)} 의 다른 운항 휴식 시간과 겹칩니다.`,
                en: `Overlaps rest period on ${crewNameOf(crewId)}.`,
              }),
            };
          }
        }
        // 이전 일자 운항의 rest overflow
        const prevSchedules = schedulesByCrew[crewId]?.[prevDay] ?? [];
        for (const s of prevSchedules) {
          if (s.id === drag.scheduleId) continue;
          if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
          const eta = timeToMinutes(formatLocalTime(s.eta));
          const overflow = eta + 720 - 1440;
          if (overflow <= 0) continue;
          if (overlaps(newStartMin, newEndMin, 0, overflow)) {
            return {
              invalid: true,
              reason: t({
                ko: `${crewNameOf(crewId)} 의 이전 운항 휴식 시간과 겹칩니다.`,
                en: `Overlaps previous flight's rest on ${crewNameOf(crewId)}.`,
              }),
            };
          }
        }
      }
      return { invalid: false, reason: "" };
    };

    const onMove = (e: MouseEvent) => {
      // 시각 시프트 계산
      const dx = e.clientX - drag.startX;
      const rawMin = (dx / drag.cellWidthPx) * 1440;
      const snapped = Math.round(rawMin / SNAP_MIN) * SNAP_MIN;
      const candidateStart = drag.origStartMin + snapped;
      const clampedStart = Math.max(
        drag.minStart,
        Math.min(drag.maxStart, candidateStart),
      );
      const deltaMin = clampedStart - drag.origStartMin;
      const moved = drag.moved || Math.abs(dx) > DRAG_THRESHOLD_PX;

      // hover 중인 데이터 셀 탐지 — 각 셀에 data-crew-empno / data-day-date 부착되어 있음
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest(
        "[data-crew-empno][data-day-date]",
      ) as HTMLElement | null;
      const hoverEmpNo = cell?.getAttribute("data-crew-empno") ?? "";
      const hoverDateStr = cell?.getAttribute("data-day-date") ?? "";
      const newStartMin = drag.origStartMin + deltaMin;
      const newEndMin = newStartMin + drag.duration;
      const { invalid, reason } = evaluateHover(
        hoverEmpNo,
        hoverDateStr,
        newStartMin,
        newEndMin,
      );
      const nextHoverEmpNo = hoverEmpNo || drag.origCrewEmpNo;

      if (
        deltaMin === drag.deltaMin &&
        moved === drag.moved &&
        nextHoverEmpNo === drag.hoverEmpNo &&
        invalid === drag.hoverInvalid &&
        reason === drag.hoverReason
      ) {
        return;
      }
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              deltaMin,
              moved,
              hoverEmpNo: nextHoverEmpNo,
              hoverInvalid: invalid,
              hoverReason: reason,
            }
          : prev,
      );
    };

    const onUp = () => {
      // 드래그 임계값 미달 → 단순 클릭으로 간주
      if (!drag.moved) {
        setDrag(null);
        return;
      }
      // 잘못된 hover (다른 일자, 중복 배정) — 변경 없이 취소
      if (drag.hoverInvalid) {
        if (drag.hoverReason) toast.error(drag.hoverReason);
        setDrag(null);
        return;
      }

      const crewChanged =
        drag.hoverEmpNo !== drag.origCrewEmpNo && drag.hoverEmpNo !== "";
      const timeChanged = drag.deltaMin !== 0;

      if (!crewChanged && !timeChanged) {
        setDrag(null);
        return;
      }

      // mouseup 직후의 click 이벤트가 PopoverTrigger 를 열지 않도록 차단
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      const newStartMin = drag.origStartMin + drag.deltaMin;
      const newEndMin = newStartMin + drag.duration;
      const newEtdStr = minutesToTimeStr(newStartMin);
      const newEtaStr = minutesToTimeStr(newEndMin);

      // 시각·크루 변경을 순차 처리 — 부분 실패 시 toast + invalidate 로 실제 상태 동기화
      // 순서: (1) assignCrew(target) → (2) removeCrew(origin) → (3) updateSchedule(etd/eta)
      // assign 을 먼저 두면 BE 가 충돌 거부 시 원본이 그대로 남아 일관성이 유지된다.
      (async () => {
        const sid = drag.scheduleId;
        try {
          if (crewChanged) {
            await assignCrew(sid, {
              crewId: drag.hoverEmpNo,
              role: drag.origRole,
            });
            await removeCrew(sid, drag.origCrewEmpNo);
          }
          if (timeChanged) {
            // BE 가 PUT 을 전체 교체로 처리하므로 기존 필드를 모두 보존해야 함.
            // 누락 시 FK unlink (reservationContractId 등) / 필수 필드 null 로 500 응답.
            // schedule-detail-panel.tsx 의 동일 패턴 (line 265~280) 참고.
            const targetSchedule = safeSchedules.find((s) => s.id === sid);
            if (!targetSchedule) {
              throw new Error(`target schedule not found: ${sid}`);
            }
            const body = {
              aircraftId: targetSchedule.aircraftId ?? "",
              departureHeliportId: targetSchedule.departureHeliportId ?? "",
              arrivalHeliportId: targetSchedule.arrivalHeliportId ?? "",
              flightDate: targetSchedule.flightDate ?? "",
              callsign: targetSchedule.callsign || undefined,
              routeDescription: targetSchedule.routeDescription || undefined,
              memo: targetSchedule.memo || undefined,
              reservationContractId:
                targetSchedule.reservationContractId ?? undefined,
              // 새 값으로 override
              etd: parseLocalTime(newEtdStr),
              eta: parseLocalTime(newEtaStr),
            };
            console.info("[crew-timeline updateSchedule] body", {
              scheduleId: sid,
              currentStatus: targetSchedule.status,
              currentEtd: targetSchedule.etd,
              currentEta: targetSchedule.eta,
              body,
            });
            // 콘솔 collapse 회피 — BE 팀에 그대로 전달 가능한 JSON 형태로 한 번 더 찍음.
            try {
              console.info(
                "[crew-timeline updateSchedule] body (JSON)",
                JSON.stringify(body, null, 2),
              );
            } catch {
              // 직렬화 불가 시 무시
            }
            await updateMutation.mutateAsync({ id: sid, body });
          }
          if (crewChanged && timeChanged) {
            toast.success(
              t({
                ko: `스케줄을 다른 크루로 이동하고 시각을 ${newEtdStr}–${newEtaStr} 로 수정했습니다.`,
                en: `Schedule reassigned and flight time updated to ${newEtdStr}–${newEtaStr}.`,
              }),
            );
          } else if (crewChanged) {
            toast.success(
              t({
                ko: "스케줄을 다른 크루에게 재배정했습니다.",
                en: "Schedule reassigned to another crew member.",
              }),
            );
          } else {
            toast.success(
              t({
                ko: `스케줄 시각이 ${newEtdStr}–${newEtaStr} 로 수정되었습니다.`,
                en: `Flight time updated to ${newEtdStr}–${newEtaStr}.`,
              }),
            );
          }
        } catch (err) {
          console.error("[crew-timeline drag mutation] failed", err);
          if (err instanceof ApiError) {
            console.error("[crew-timeline drag mutation] BE response", {
              status: err.status,
              message: err.message,
              body: err.body,
            });
            // body 가 콘솔에서 collapse 되는 경우 — JSON 으로 펼쳐서 한 번 더 찍음
            try {
              console.error(
                "[crew-timeline drag mutation] BE response.body (JSON)",
                JSON.stringify(err.body, null, 2),
              );
            } catch {
              // body 가 직렬화 불가하면 무시
            }
          }
          toast.error(
            t({
              ko: "스케줄 변경에 실패했습니다. 잠시 후 다시 시도해 주세요.",
              en: "Failed to update schedule. Please try again.",
            }),
          );
        } finally {
          // assign/remove 는 직접 호출이라 invalidate 가 자동으로 걸리지 않음 — 수동 무효화
          qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
          qc.invalidateQueries({
            queryKey: scheduleKeys.detail(drag.scheduleId),
          });
          qc.invalidateQueries({
            queryKey: scheduleKeys.crews(drag.scheduleId),
          });
        }
      })();
      setDrag(null);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [drag, updateMutation, qc, safeSchedules, t]);

  // 7일 모드는 해당 주의 월요일, 30일 모드는 해당 월의 1일을 기준으로 days 생성
  const effectiveStart = React.useMemo(() => {
    if (!startDate) return undefined;
    if (durationDays === 7) return startOfWeek(startDate, { weekStartsOn: 1 });
    if (durationDays === 30) return startOfMonth(startDate);
    return startDate;
  }, [startDate, durationDays]);

  // effectiveStart 변경을 부모에게 통지 — 다이얼로그 referenceDate 동기화용.
  // getTime() 으로 dependency 안정화 (effectiveStart 가 매 렌더마다 새 Date 객체일 수 있음).
  const effectiveStartTime = effectiveStart?.getTime();
  React.useEffect(() => {
    if (effectiveStartTime != null) {
      onStartDateChange?.(new Date(effectiveStartTime));
    } else {
      onStartDateChange?.(undefined);
    }
  }, [effectiveStartTime, onStartDateChange]);

  const days = !effectiveStart
    ? []
    : eachDayOfInterval({
        start: effectiveStart,
        // 30일 모드는 해당 월의 마지막 날까지(28~31일), 그 외는 고정 N일
        end:
          durationDays === 30
            ? endOfMonth(effectiveStart)
            : addDays(effectiveStart, durationDays - 1),
      });

  // 정렬된 크루 배열 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const sortedCrew = (() => {
    const arr = [...safeCrew];
    if (sortBy === "employeeNo") {
      arr.sort((a, b) =>
        (a.employeeNo ?? "").localeCompare(b.employeeNo ?? ""),
      );
    } else if (sortBy === "name") {
      arr.sort((a, b) =>
        (a.crewName ?? a.employeeNo ?? "").localeCompare(
          b.crewName ?? b.employeeNo ?? "",
          "ko",
        ),
      );
    } else {
      // group: role 우선순위 → 같은 그룹 내 employeeNo 오름차순
      arr.sort((a, b) => {
        const pa = CREW_ROLE_PRIORITY[(a.crewRole ?? "").toUpperCase()] ?? 3;
        const pb = CREW_ROLE_PRIORITY[(b.crewRole ?? "").toUpperCase()] ?? 3;
        if (pa !== pb) return pa - pb;
        return (a.employeeNo ?? "").localeCompare(b.employeeNo ?? "");
      });
    }
    return arr;
  })();

  // BE 가 ScheduleResponse.crew[] 에 배정 정보를 내려주므로, crewId(=employeeNo PK) 기준으로 매칭한다.
  const schedulesByCrew: Record<string, Record<string, Schedule[]>> = {};

  safeCrew.forEach((member) => {
    const key = member.employeeNo ?? "";
    if (!key) return;
    schedulesByCrew[key] = {};
    days.forEach((day) => {
      schedulesByCrew[key][format(day, "yyyy-MM-dd")] = [];
    });
  });

  safeSchedules.forEach((s) => {
    const date = s.flightDate ?? "";
    if (!date) return;
    (s.crew ?? []).forEach((c) => {
      const cid = c.crewId;
      if (cid && schedulesByCrew[cid] && schedulesByCrew[cid][date]) {
        schedulesByCrew[cid][date].push(s);
      }
    });
  });

  // 모든 크루의 주간·월간·연간 비행시간 — effectiveStart 를 referenceDate 로 사용
  const crewFlightHours = React.useMemo(() => {
    const ref = effectiveStart ? new Date(effectiveStart) : new Date();
    ref.setHours(0, 0, 0, 0);
    const year = ref.getFullYear();
    const month = ref.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31);

    const result: Record<string, { monthly: number; yearly: number }> = {};
    for (const member of safeCrew) {
      const empNo = member.employeeNo ?? "";
      if (!empNo) continue;
      let monthly = 0;
      let yearly = 0;
      for (const s of safeSchedules) {
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        if (!s.flightDate) continue;
        const isAssigned = (s.crew ?? []).some((c) => c.crewId === empNo);
        if (!isAssigned) continue;
        const d = new Date(s.flightDate);
        d.setHours(0, 0, 0, 0);
        const etd = formatLocalTime(s.etd);
        const eta = formatLocalTime(s.eta);
        if (!etd || !eta) continue;
        const [eh, em] = etd.split(":").map(Number);
        const [ah, am] = eta.split(":").map(Number);
        if ([eh, em, ah, am].some(Number.isNaN)) continue;
        let mins = ah * 60 + am - (eh * 60 + em);
        if (mins < 0) mins += 24 * 60;
        const hours = mins / 60;
        if (d >= monthStart && d <= monthEnd) monthly += hours;
        if (d >= yearStart && d <= yearEnd) yearly += hours;
      }
      const r1 = (n: number) => Math.round(n * 10) / 10;
      result[empNo] = { monthly: r1(monthly), yearly: r1(yearly) };
    }
    return result;
  }, [safeCrew, safeSchedules, effectiveStart]);

  return (
    <div
      className="w-full h-full flex flex-col space-y-4"
      data-testid="crew-schedule-timeline"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-2 flex-none">
        <h3 className="text-sm font-semibold">
          {t({ ko: "타임라인 범위", en: "Timeline Range" })}
        </h3>
        <Select
          value={String(durationDays)}
          onValueChange={(value) => {
            const next = Number(value);
            setDurationDays(next);
            if (next === 7 && startDate) {
              setStartDate(startOfWeek(startDate, { weekStartsOn: 1 }));
            } else if (next === 30 && startDate) {
              setStartDate(startOfMonth(startDate));
            }
          }}
        >
          <SelectTrigger className="w-[110px] h-8 text-xs font-medium">
            <SelectValue placeholder={t({ ko: "일수", en: "Days" })} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">{t({ ko: "1일", en: "1 Day" })}</SelectItem>
            <SelectItem value="3">{t({ ko: "3일", en: "3 Days" })}</SelectItem>
            <SelectItem value="7">{t({ ko: "7일", en: "7 Days" })}</SelectItem>
            <SelectItem value="30">
              {t({ ko: "한 달", en: "1 Month" })}
            </SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs font-medium"
            aria-label={t({ ko: "오늘로 이동", en: "Go to today" })}
            title={t({ ko: "오늘로 이동", en: "Go to today" })}
            onClick={() => {
              const today = new Date();
              setStartDate(
                durationDays === 7
                  ? startOfWeek(today, { weekStartsOn: 1 })
                  : durationDays === 30
                    ? startOfMonth(today)
                    : today,
              );
            }}
          >
            {t({ ko: "오늘", en: "Today" })}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            aria-label={t({ ko: "이전 기간", en: "Previous range" })}
            title={t({ ko: "이전 기간", en: "Previous range" })}
            onClick={() => {
              setStartDate((prev) => {
                if (!prev) return prev;
                if (durationDays === 30)
                  return startOfMonth(addMonths(prev, -1));
                const shifted = addDays(prev, -durationDays);
                if (durationDays === 7)
                  return startOfWeek(shifted, { weekStartsOn: 1 });
                return shifted;
              });
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs font-medium"
              >
                <CalendarIcon className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                {startDate
                  ? format(startDate, "yyyy.MM.dd")
                  : t({ ko: "날짜 선택", en: "Pick date" })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarWithSelects
                mode="single"
                selected={startDate}
                onSelect={(date) => {
                  let resolved: Date | undefined;
                  if (date instanceof Date) resolved = date;
                  else if (Array.isArray(date)) resolved = date[0];
                  else resolved = undefined;
                  if (resolved && durationDays === 7) {
                    resolved = startOfWeek(resolved, { weekStartsOn: 1 });
                  } else if (resolved && durationDays === 30) {
                    resolved = startOfMonth(resolved);
                  }
                  setStartDate(resolved);
                }}
                month={startDate}
                onMonthChange={setStartDate}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            aria-label={t({ ko: "다음 기간", en: "Next range" })}
            title={t({ ko: "다음 기간", en: "Next range" })}
            onClick={() => {
              setStartDate((prev) => {
                if (!prev) return prev;
                if (durationDays === 30)
                  return startOfMonth(addMonths(prev, 1));
                const shifted = addDays(prev, durationDays);
                if (durationDays === 7)
                  return startOfWeek(shifted, { weekStartsOn: 1 });
                return shifted;
              });
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Select
            value={sortBy}
            onValueChange={(v) =>
              setSortBy(v as "employeeNo" | "name" | "group")
            }
            aria-label={t({ ko: "크루 정렬 기준", en: "Sort crew by" })}
          >
            <SelectTrigger
              className="h-8 text-xs font-medium w-[150px]"
              title={t({ ko: "크루 정렬 기준", en: "Sort crew by" })}
            >
              <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="employeeNo">
                {t({ ko: "사번순", en: "Employee No" })}
              </SelectItem>
              <SelectItem value="name">
                {t({ ko: "이름순", en: "Name" })}
              </SelectItem>
              <SelectItem value="group">
                {t({ ko: "그룹별", en: "By Role" })}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 범례 — 우측 상단 (좁은 화면에선 다음 줄로 wrap) */}
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">
            {t({ ko: "범례", en: "Legend" })}
          </span>
          {Object.entries(SCHEDULE_STATUS).map(([key, config]) => {
            const { bg, border } = getBarColor(key);
            return (
              <span key={key} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-block h-3 w-4 rounded border shrink-0",
                    bg,
                    border,
                  )}
                />
                <span>
                  {typeof config.label === "string"
                    ? config.label
                    : t(config.label)}
                </span>
              </span>
            );
          })}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-4 rounded border border-dashed border-muted-foreground/30 shrink-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(45deg, rgba(148,163,184,0.4) 0 3px, rgba(148,163,184,0.1) 3px 6px)",
              }}
            />
            <span>{t({ ko: "12h 휴식", en: "12h Rest" })}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 bg-red-500/70 shrink-0" />
            <span>{t({ ko: "현재 시각", en: "Now" })}</span>
          </span>
        </div>
      </div>

      {crew.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="crew-timeline-empty"
        >
          {t({ ko: "등록된 승무원이 없습니다.", en: "No crew members found" })}
        </div>
      ) : (
        // ScrollArea 가 바깥 — thumb 이 styled wrapper 바깥 gutter(pr-3/pb-3)에 위치 (schedule grid 컨벤션과 일치).
        // wrapper 는 overflow-clip 으로 rounded 모서리에서 클립만 하고 새 scroll container 를 만들지 않아 내부 sticky left/right 가 외부 ScrollArea Viewport 에 정상 정착.
        <ScrollArea
          type="always"
          className="flex-1 min-h-0 pr-3 pb-3 [&>[data-slot=scroll-area-viewport]>div]:!block"
        >
          <div className="border rounded-xl bg-card shadow-sm overflow-clip">
          <div
            className="grid transition-all duration-200"
            style={{
              gridTemplateColumns: `140px repeat(${days.length}, 1fr) 200px`,
              // 30일 모드는 셀이 너무 좁아지지 않도록 grid 폭 확대 (가로 스크롤) + 비행시간 컬럼 200px
              minWidth: durationDays === 30 ? "2000px" : "1200px",
            }}
          >
            {/* sticky top-0: 세로 스크롤 시 헤더 고정. left-0 + top-0 양방향 sticky → z-40 최상위 */}
            <div className="sticky left-0 top-0 z-40 bg-muted font-bold text-center border-r border-b text-xs flex items-center justify-center uppercase tracking-wider text-muted-foreground">
              {t({ ko: "승무원", en: "Crew" })}
            </div>
            {days.map((day) => {
              const hourMarkers = getHourMarkers(durationDays);
              const dayStr = format(day, "yyyy-MM-dd");
              const isToday = dayStr === nowDateStr;
              return (
                <div
                  key={day.toString()}
                  className={cn(
                    // sticky top-0: 세로 스크롤 시 날짜 헤더 고정. 좌우 sticky 없으므로 z-30
                    "sticky top-0 z-30 text-center font-bold text-xs border-r border-b last:border-r-0 uppercase tracking-tight",
                    isToday
                      ? "bg-primary/5 text-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <div className="py-2">
                    {durationDays === 30
                      ? format(day, "d")
                      : format(day, "MM/dd (eee)")}
                  </div>
                  <HourLabelsBand
                    markers={hourMarkers}
                    nowMinutes={isToday ? nowMinutes : undefined}
                  />
                </div>
              );
            })}

            {/* 비행시간 헤더 — sticky right + top. right-0 + top-0 양방향 sticky → z-40 최상위 */}
            <div className="sticky right-0 top-0 z-40 bg-muted font-bold text-center border-l border-b text-xs flex items-center justify-center uppercase tracking-wider text-muted-foreground">
              {t({ ko: "비행시간", en: "Duty Hours" })}
            </div>

            {/* 드래그 중인 schedule 의 동승 crew 맵 — key=empNo, value=role(uppercase)
                drag.moved === true 일 때만 계산. null 이면 빈 Map. */}
            {(() => {
              const relatedCrewMap: Map<string, string> = (() => {
                if (!drag || !drag.moved) return new Map();
                const dragSchedule = safeSchedules.find(
                  (s) => s.id === drag.scheduleId,
                );
                if (!dragSchedule) return new Map();
                const m = new Map<string, string>();
                for (const c of dragSchedule.crew ?? []) {
                  if (c.crewId) m.set(c.crewId, (c.role ?? "").toUpperCase());
                }
                return m;
              })();

              return sortedCrew.map((member) => {
              const name = member.crewName ?? "";
              const empNo = member.employeeNo ?? "";
              const relatedRole = relatedCrewMap.get(empNo) ?? null;
              return (
                <React.Fragment key={member.id ?? member.employeeNo}>
                  <div
                    className={cn(
                      "relative sticky left-0 z-20 bg-background border-r border-b px-3 py-2 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-accent/50 transition-colors",
                      selectedId === member.id && "bg-accent/80",
                      relatedRole && "bg-primary/5",
                    )}
                    onClick={() => onSelect(member)}
                  >
                    {relatedRole && (
                      <span
                        className={cn(
                          "absolute top-1 left-1 h-2 w-2 rounded-full ring-2 ring-background",
                          relatedRole === "PIC" &&
                            "bg-blue-500 dark:bg-blue-400",
                          relatedRole === "SIC" &&
                            "bg-green-500 dark:bg-green-400",
                          relatedRole === "MECHANIC" &&
                            "bg-amber-500 dark:bg-amber-400",
                          !["PIC", "SIC", "MECHANIC"].includes(relatedRole) &&
                            "bg-gray-500 dark:bg-gray-400",
                        )}
                        aria-hidden
                        title={t({
                          ko: `동승 ${relatedRole}`,
                          en: `Same flight ${relatedRole}`,
                        })}
                      />
                    )}
                    {/* 이름 */}
                    <div className="truncate leading-tight w-full">
                      <span className="font-semibold text-sm">
                        {name || t({ ko: "미입력", en: "Unnamed" })}
                      </span>
                    </div>
                    {/* 사번 */}
                    {member.employeeNo && (
                      <div
                        className="truncate text-xs font-mono text-muted-foreground leading-tight w-full"
                        title={member.employeeNo}
                      >
                        {member.employeeNo}
                      </div>
                    )}
                    {/* 역할 배지 */}
                    <div className="mt-1 flex justify-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 h-4 text-xs font-semibold uppercase tracking-wide border",
                          CREW_ROLE_COLOR[member.crewRole ?? ""] ??
                            "bg-gray-500/10 text-gray-600 border-gray-500/20",
                        )}
                      >
                        {member.crewRole ?? "-"}
                      </Badge>
                    </div>
                  </div>
                  {days.map((day) => {
                    const dateStr = format(day, "yyyy-MM-dd");
                    const daySchedules =
                      schedulesByCrew[empNo]?.[dateStr] ?? [];
                    const hourMarkers = getHourMarkers(durationDays);
                    // 드래그 중 hover 상태에 따라 드롭 셀 강조
                    const isDropTarget =
                      drag !== null &&
                      drag.moved &&
                      drag.hoverEmpNo === empNo &&
                      drag.dayDateStr === dateStr;
                    const dropIsCrewSwap =
                      isDropTarget && drag.origCrewEmpNo !== empNo;
                    return (
                      <div
                        key={dateStr}
                        data-crew-empno={empNo}
                        data-day-date={dateStr}
                        className={cn(
                          "relative border-r last:border-r-0 border-b h-20 transition-colors",
                          isDropTarget && !drag?.hoverInvalid
                            ? dropIsCrewSwap
                              ? "bg-primary/10 ring-2 ring-primary ring-inset"
                              : "bg-muted/10"
                            : drag?.hoverInvalid &&
                                drag.hoverEmpNo === empNo &&
                                drag.dayDateStr === dateStr
                              ? "bg-red-500/10 ring-2 ring-red-500/40 ring-inset"
                              : "bg-muted/5 hover:bg-muted/10",
                          relatedRole &&
                            !isDropTarget &&
                            !drag?.hoverInvalid &&
                            "bg-primary/5",
                        )}
                      >
                        <HourGridLines markers={hourMarkers} />
                        {/* 현재 시각 vertical line — 오늘 셀에만, 바보다 아래(z-5) 에 배치해 클릭 방해 안 함 */}
                        {dateStr === nowDateStr && (
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-red-500/70 pointer-events-none z-[5]"
                            style={{ left: `${(nowMinutes / 1440) * 100}%` }}
                          />
                        )}

                        {/* Rest block — 이 셀의 운항 ETA 부터 12h 휴식 영역 (자정 넘으면 다음 셀에서 이어 그림) */}
                        {daySchedules
                          .filter(
                            (s) =>
                              (s.status ?? "").toUpperCase() !== "CANCELED",
                          )
                          .map((s) => {
                            const etaHhmm = formatLocalTime(s.eta);
                            if (!etaHhmm) return null;
                            const etaMin = timeToMinutes(etaHhmm);
                            const restEnd = Math.min(etaMin + 720, 1440);
                            const widthMin = restEnd - etaMin;
                            if (widthMin <= 0) return null;
                            return (
                              <div
                                key={`rest-${s.id ?? Math.random()}`}
                                className="absolute top-1/2 -translate-y-1/2 h-14 rounded-md pointer-events-none border border-dashed border-muted-foreground/30 z-[3] box-border"
                                style={{
                                  left: `${(etaMin / 1440) * 100}%`,
                                  width: `${(widthMin / 1440) * 100}%`,
                                  backgroundImage:
                                    "repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, rgba(148,163,184,0.04) 5px 10px)",
                                }}
                                title={t({
                                  ko: "12시간 휴식 (이동 불가)",
                                  en: "12h rest (locked)",
                                })}
                              />
                            );
                          })}

                        {/* 이전 날 운항의 rest overflow — 이 셀 0:00 부터 (ETA+720-1440) 까지 */}
                        {(() => {
                          const prevDay = format(
                            addDays(day, -1),
                            "yyyy-MM-dd",
                          );
                          const prev = schedulesByCrew[empNo]?.[prevDay] ?? [];
                          return prev
                            .filter(
                              (s) =>
                                (s.status ?? "").toUpperCase() !== "CANCELED",
                            )
                            .map((s) => {
                              const etaHhmm = formatLocalTime(s.eta);
                              if (!etaHhmm) return null;
                              const etaMin = timeToMinutes(etaHhmm);
                              const overflow = etaMin + 720 - 1440;
                              if (overflow <= 0) return null;
                              return (
                                <div
                                  key={`rest-overflow-${s.id ?? Math.random()}`}
                                  className="absolute top-1/2 -translate-y-1/2 h-14 rounded-md pointer-events-none border border-dashed border-muted-foreground/30 z-[3] box-border"
                                  style={{
                                    left: "0%",
                                    width: `${(overflow / 1440) * 100}%`,
                                    backgroundImage:
                                      "repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, rgba(148,163,184,0.04) 5px 10px)",
                                  }}
                                  title={t({
                                    ko: "이전 운항의 12시간 휴식 (이동 불가)",
                                    en: "12h rest (locked)",
                                  })}
                                />
                              );
                            });
                        })()}

                        {daySchedules.map((schedule) => {
                          const {
                            style: baseStyle,
                            durationMinutes,
                            startMinutes,
                          } = getBarStyles(schedule);
                          const threshold =
                            durationDays === 1
                              ? 45
                              : durationDays === 3
                                ? 90
                                : durationDays === 7
                                  ? 150
                                  : 1441; // 30일 모드: 사실상 텍스트 표시 안 함
                          const showText = durationMinutes >= threshold;
                          const status = schedule.status ?? "planned";
                          const locked = isScheduleLocked(schedule, dateStr);
                          // 드래그 중인 바는 origCrewEmpNo 행에 그려진 바가 본체 — 같은 행에서만 미리보기 시프트
                          const isDragging =
                            drag?.scheduleId === schedule.id &&
                            drag?.dayDateStr === dateStr &&
                            drag?.origCrewEmpNo === empNo;

                          // 드래그 중인 바: deltaMin 만큼 시프트된 좌표로 미리보기
                          let style = baseStyle;
                          let previewStart = startMinutes;
                          let previewEnd = startMinutes + durationMinutes;
                          if (isDragging && drag) {
                            const newStart = drag.origStartMin + drag.deltaMin;
                            previewStart = newStart;
                            previewEnd = newStart + drag.duration;
                            style = {
                              ...baseStyle,
                              left: `${(newStart / 1440) * 100}%`,
                              width: `${(drag.duration / 1440) * 100}%`,
                            };
                          }

                          return (
                            <FlightPopover
                              key={schedule.id ?? Math.random()}
                              schedule={schedule}
                              crewNameById={crewNameById}
                            >
                              <div
                                style={style}
                                onMouseDown={(e) =>
                                  handleBarMouseDown(
                                    e,
                                    schedule,
                                    dateStr,
                                    empNo,
                                    durationMinutes,
                                    startMinutes,
                                  )
                                }
                                onClickCapture={(e) => {
                                  // 드래그 직후의 click 은 Popover 오픈을 막는다
                                  if (suppressClickRef.current) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }
                                }}
                                title={
                                  locked
                                    ? "지난 일정 또는 운항 중·완료된 스케줄은 드래그로 수정할 수 없습니다."
                                    : undefined
                                }
                                className={cn(
                                  // p-2 는 showText 일 때만 — padding 16 + border 2 = 18px 최소폭이 강제되어
                                  // 짧은 운항 바가 부풀어 REST 와 겹치는 문제 방지
                                  "absolute top-1/2 -translate-y-1/2 h-14 rounded-lg flex flex-col justify-center text-center transition-all border shadow-sm overflow-hidden hover:shadow-md select-none z-10 box-border",
                                  showText && "p-2",
                                  getBarColor(status).bg,
                                  getBarColor(status).border,
                                  locked
                                    ? "cursor-not-allowed opacity-70"
                                    : isDragging
                                      ? "cursor-grabbing ring-2 ring-primary z-20 shadow-lg"
                                      : "cursor-grab",
                                )}
                              >
                                {showText && (
                                  <EllipsisIfTruncated
                                    text={schedule.aircraftId ?? "-"}
                                    className="text-xs font-bold leading-none"
                                  />
                                )}
                                {showText && (
                                  <EllipsisIfTruncated
                                    text={`${schedule.departureHeliportId ?? "-"}→${schedule.arrivalHeliportId ?? "-"}`}
                                    className="text-xs leading-none mt-0.5"
                                    hideWhenTruncated
                                  />
                                )}
                                {showText &&
                                  durationMinutes >= threshold + 60 && (
                                    <EllipsisIfTruncated
                                      text={`${formatLocalTime(schedule.etd)}-${formatLocalTime(schedule.eta)}`}
                                      className="text-xs text-muted-foreground leading-none mt-0.5 tabular-nums"
                                      hideWhenTruncated
                                    />
                                  )}
                                {/* 드래그 중 실시간 시각·이동 대상 툴팁 */}
                                {isDragging && drag?.moved && (
                                  <div
                                    className={cn(
                                      "absolute -top-7 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded text-xs font-mono whitespace-nowrap shadow-lg pointer-events-none tabular-nums",
                                      drag.hoverInvalid
                                        ? "bg-red-600 text-white"
                                        : "bg-foreground text-background",
                                    )}
                                  >
                                    {drag.hoverInvalid
                                      ? drag.hoverReason ||
                                        t({
                                          ko: "이동 불가",
                                          en: "Cannot move",
                                        })
                                      : drag.hoverEmpNo !== drag.origCrewEmpNo
                                        ? `→ ${drag.hoverEmpNo} · ${minutesToTimeStr(previewStart)}–${minutesToTimeStr(previewEnd)}`
                                        : `${minutesToTimeStr(previewStart)}–${minutesToTimeStr(previewEnd)}`}
                                  </div>
                                )}
                              </div>
                            </FlightPopover>
                          );
                        })}
                      </div>
                    );
                  })}
                  {/* 비행시간 패널 — sticky right */}
                  {(() => {
                    const hours = crewFlightHours[empNo] ?? {
                      monthly: 0,
                      yearly: 0,
                    };
                    const monthlyPct = Math.min(
                      Math.round((hours.monthly / FDP_LIMITS.monthly) * 100),
                      100,
                    );
                    const yearlyPct = Math.min(
                      Math.round((hours.yearly / FDP_LIMITS.yearly) * 100),
                      100,
                    );
                    return (
                      <div className="sticky right-0 z-20 bg-background border-l border-b px-3 py-2 flex items-center">
                        <div className="space-y-1.5 w-full">
                          {/* 월간 */}
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs text-muted-foreground">
                                {t({ ko: "월", en: "Month" })}
                              </span>
                              <div className="flex items-center gap-1">
                                {monthlyPct >= 90 && (
                                  <Badge
                                    variant="outline"
                                    className="text-xs bg-red-500/10 text-red-600 border-red-500/20 h-4 px-1 leading-none"
                                  >
                                    !
                                  </Badge>
                                )}
                                <span className="font-mono text-xs text-foreground">
                                  {hours.monthly}/{FDP_LIMITS.monthly}h
                                </span>
                              </div>
                            </div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  fdpBarColor(monthlyPct),
                                )}
                                style={{ width: `${monthlyPct}%` }}
                              />
                            </div>
                          </div>
                          {/* 연간 */}
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs text-muted-foreground">
                                {t({ ko: "연", en: "Year" })}
                              </span>
                              <div className="flex items-center gap-1">
                                {yearlyPct >= 90 && (
                                  <Badge
                                    variant="outline"
                                    className="text-xs bg-red-500/10 text-red-600 border-red-500/20 h-4 px-1 leading-none"
                                  >
                                    !
                                  </Badge>
                                )}
                                <span className="font-mono text-xs text-foreground">
                                  {hours.yearly}/{FDP_LIMITS.yearly}h
                                </span>
                              </div>
                            </div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  fdpBarColor(yearlyPct),
                                )}
                                style={{ width: `${yearlyPct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </React.Fragment>
              );
            });
            })()}
          </div>
          </div>
        </ScrollArea>
      )}
    </div>
  );
}

export { getBarStyles };
