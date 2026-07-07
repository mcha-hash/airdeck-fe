"use client";

import * as React from "react";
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
import type { Crew, DutyLimit } from "@/services/crew";
import { useCrewDutyLimitsSummary } from "@/services/crew";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  ArrowUpDown,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  REST_MINUTES,
  restWindowMinutes,
  restHoursLabel,
  type RestWindowMin,
} from "@/lib/crew-rest";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import {
  SCHEDULE_STATUS,
  CREW_ROLE,
  MISSION_TYPE,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import {
  BarCallsignLabel,
  HourGridLines,
  HourLabelsBand,
  HourLabelsBandNow,
  LOCKED_STATUSES,
  NowIndicatorLine,
  RouteCodesFit,
  SNAP_MIN,
  DRAG_THRESHOLD_PX,
  TEXT_THRESHOLD_BY_DURATION,
  computeBarPosition,
  currentMinutesOfDay,
  getBarColor,
  getHourMarkers,
  minutesToTimeStr,
  normalizeWrappedDiff,
  timeToMinutes,
} from "@/components/common/timeline-primitives";
import { computeConnectedFlights } from "@/lib/connected-flights";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FlightPopover } from "@/components/fleet-schedule/flight-popover";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import {
  dutyItemTone,
  DUTY_TONE_BAR,
  dutyOnlyItems,
} from "@/lib/crew-duty-limit";

// 연결편 커넥터/휴식 앵커 옵션 — 셀은 이미 (크루, 날짜) 단일 스코프라 그룹 키는 상수 하나면 충분.
const CELL_CONNECTOR_OPTS = { keyOf: () => ["_"] } as const;

// 크루 정렬 — 그룹별 모드에서 role 우선순위 (그 외 값은 fallback 3)
const CREW_ROLE_PRIORITY: Record<string, number> = {
  C: 0,
  F: 1,
  DISP: 2,
};

// mission 탭 배경 — MISSION_TYPE 의 옅은 /10 위에 가시성을 높인 강조 배경(important 로 override).
// 리터럴로 작성해야 Tailwind JIT 가 클래스를 생성한다(런타임 문자열 조합 금지).
const MISSION_TAB_BG: Record<string, string> = {
  C: "!bg-blue-500/30 dark:!bg-blue-500/40",
  F: "!bg-green-500/30 dark:!bg-green-500/40",
  S: "!bg-amber-500/30 dark:!bg-amber-500/40",
  T: "!bg-violet-500/30 dark:!bg-violet-500/40",
  H: "!bg-rose-500/30 dark:!bg-rose-500/40",
  O: "!bg-slate-500/30 dark:!bg-slate-500/40",
  DISP: "!bg-cyan-500/30 dark:!bg-cyan-500/40",
};

interface CrewScheduleTimelineViewProps {
  crew: Crew[];
  schedules: Schedule[];
  selectedId: string | null;
  onSelect: (crewMember: Crew) => void;
  readOnly?: boolean;
  /** 타임라인이 보고 있는 시작일이 바뀔 때 호출. 7일 모드는 Mon-snap 후 effectiveStart 를 통지. */
  onStartDateChange?: (date: Date | undefined) => void;
  /** 최초 데이터 로딩 중 — 빈 상태 문구 대신 스피너 노출 (props 데이터가 도착 전 빈 배열인 구간 구분용). */
  isLoading?: boolean;
}

// Schedule 도메인 wrapper — formatLocalTime 적용 후 timeline-primitives 의 computeBarPosition 위임
function getBarStyles(schedule: Schedule) {
  return computeBarPosition(
    formatLocalTime(schedule.etd),
    formatLocalTime(schedule.eta),
  );
}

// 스케줄(연결편 마지막 leg)의 휴식창 — BE restStartAt/restEndAt(누진창) 우선, 없으면 REST_MINUTES 폴백.
// 시각화·충돌검사·호버 툴팁이 모두 이 단일 함수를 참조해 "보이는 휴식"과 "막히는 휴식"을 일치시킨다.
function restWinOf(s: Schedule): RestWindowMin {
  const etaMin = timeToMinutes(formatLocalTime(s.eta));
  const rs = formatLocalTime(s.restStartAt);
  const re = formatLocalTime(s.restEndAt);
  return restWindowMinutes(
    etaMin,
    rs ? timeToMinutes(rs) : null,
    re ? timeToMinutes(re) : null,
  );
}

// 드래그 진행 상태 — 마우스 다운 시작 시점의 좌표·분 단위 원본을 함께 보관해 mousemove 시 시프트량을 계산
// fleet-schedule-timeline-view 와 동일 패턴 — 본체 바는 same-cell hover 시에만 in-place shift,
// cross-row hover 시 본체는 정지하고 hover 셀에 별도 ghost preview 를 그린다.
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
  hoverDateStr: string; // 현재 마우스가 위치한 날짜 셀 (이동 미발생 시 dayDateStr)
  hoverInvalid: boolean; // 잘못된 드롭 (다른 일자 셀, 이미 배정된 크루, 잠금 등)
  hoverReason: string; // hoverInvalid 사유 텍스트 (UI 표시용)
  hoverWarn: string; // 비차단 경고 사유 (휴식 부족 등 — 배정은 허용하되 경고)
  previewStartMin: number; // ghost / 본체 미리보기 시작 분 (origStart + deltaMin)
  hoverSwapTargetId: string | null; // 겹침이 정확히 1건(동일 role, 잠금 해제, 적격)일 때 swap 후보 S_B.id
}

export function CrewScheduleTimelineView({
  crew,
  schedules,
  selectedId,
  onSelect,
  readOnly = false,
  onStartDateChange,
  isLoading = false,
}: CrewScheduleTimelineViewProps) {
  const { t } = useLanguage();
  const [startDate, setStartDate] = React.useState<Date | undefined>(
    new Date(),
  );
  const [durationDays, setDurationDays] = React.useState<number>(7);
  const [sortBy, setSortBy] = React.useState<"employeeNo" | "name" | "group">(
    "group",
  );
  // 운항 보유 크루만 필터 — 현재 보고 있는 기간 안에 1건이라도 배정된 크루로 한정
  const [showOnlyWithFlights, setShowOnlyWithFlights] =
    React.useState<boolean>(true);
  // Role 그룹 collapse 상태 — sortBy === "group" 일 때만 의미. Set 에 있으면 해당 role 그룹의 크루 행 숨김
  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(
    () => new Set(),
  );

  // 드래그-수정 인프라
  const updateMutation = useUpdateSchedule();
  const qc = useQueryClient();
  const [drag, setDrag] = React.useState<DragState | null>(null);
  const [pendingSwap, setPendingSwap] = React.useState<{
    scheduleAId: string;
    scheduleBId: string;
    crewX: string;
    crewY: string;
    role: string;
  } | null>(null);
  // 드래그 직후 mouseup 이 PopoverTrigger 의 click 으로 흐르는 것을 차단 (드래그 후 의도치 않은 팝오버 오픈 방지)
  const suppressClickRef = React.useRef(false);
  // 현재 popover 가 열린 bar 식별 — `${scheduleId}::${empNo}::${dateStr}` 키.
  // 같은 scheduleId 의 다른 bar(=같은 운항을 공유하는 PIC/SIC 행)에 outline 강조를 적용해
  // 한 운항이 어느 크루 행에 분산돼 있는지 시각적으로 잇는 효과를 낸다.
  const [openedBarKey, setOpenedBarKey] = React.useState<string | null>(null);
  const openedScheduleId = openedBarKey ? openedBarKey.split("::")[0] : null;
  // FlightPopover 의 collisionBoundary — wrapper(overflow-clip) + ScrollArea viewport(overflow:hidden) 둘 다 전달.
  // wrapper 만 넘기면 grid content sized 라 flip 트리거가 안 됨. 진짜 작은 박스는 viewport.
  const [timelineWrapperEl, setTimelineWrapperEl] =
    React.useState<HTMLDivElement | null>(null);
  const [collisionBoundaries, setCollisionBoundaries] = React.useState<
    Element[]
  >([]);
  React.useEffect(() => {
    if (!timelineWrapperEl) {
      setCollisionBoundaries([]);
      return;
    }
    const next: Element[] = [timelineWrapperEl];
    const viewport = timelineWrapperEl.closest(
      "[data-slot=scroll-area-viewport]",
    );
    if (viewport) next.push(viewport);
    setCollisionBoundaries(next);
  }, [timelineWrapperEl]);
  // 오늘 날짜 문자열 — 과거 데이터 잠금 판정 기준
  const todayStr = format(new Date(), "yyyy-MM-dd");

  // null/undefined 안전 처리 — useMemo 로 참조 안정화하여 useEffect dependency 경고 방지
  const safeCrew = React.useMemo(() => crew || [], [crew]);
  const safeSchedules = React.useMemo(() => schedules || [], [schedules]);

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

  // swap 실행 핸들러 — pendingSwap 승인 시 크루 멤버십만 교환 (시각 고정)
  const handleConfirmSwap = async () => {
    if (!pendingSwap) return;
    const { scheduleAId, scheduleBId, crewX, crewY, role } = pendingSwap;
    const schedA = safeSchedules.find((s) => s.id === scheduleAId);
    const schedB = safeSchedules.find((s) => s.id === scheduleBId);
    if (!schedA || !schedB) {
      toast.error(
        t({
          ko: "교환 대상 스케줄을 찾을 수 없습니다.",
          en: "Swap target schedule not found.",
        }),
      );
      setPendingSwap(null);
      return;
    }
    const crewXName =
      safeCrew.find((c) => c.employeeNo === crewX)?.crewName ?? crewX;
    const crewYName =
      safeCrew.find((c) => c.employeeNo === crewY)?.crewName ?? crewY;

    try {
      // 제거 우선 — 더블부킹 회피
      await removeCrew(scheduleAId, crewX);
      await removeCrew(scheduleBId, crewY);
      await assignCrew(scheduleBId, { crewId: crewX, role });
      await assignCrew(scheduleAId, { crewId: crewY, role });
      toast.success(
        t({
          ko: `${crewXName} ↔ ${crewYName} 운항을 맞바꿨습니다.`,
          en: `Swapped flights: ${crewXName} ↔ ${crewYName}.`,
        }),
      );
    } catch (err) {
      console.error("[crew-timeline swapCrew] failed", err);
      if (err instanceof ApiError) {
        console.error("[crew-timeline swapCrew] BE response", {
          status: err.status,
          message: err.message,
          body: err.body,
        });
        try {
          console.error(
            "[crew-timeline swapCrew] BE response.body (JSON)",
            JSON.stringify(err.body, null, 2),
          );
        } catch {
          // 직렬화 불가 시 무시
        }
      }
      toast.error(
        t({
          ko: "맞교환에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          en: "Swap failed. Please try again.",
        }),
      );
    } finally {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleAId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleBId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleAId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleBId) });
      setPendingSwap(null);
    }
  };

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
      hoverDateStr: dayDateStr,
      hoverInvalid: false,
      hoverReason: "",
      hoverWarn: "",
      previewStartMin: startMinutes,
      hoverSwapTargetId: null,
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

    // 크루 cid 가 schedule sch(고정 etd/eta) + 최소 휴식(REST_MINUTES) 을 자기 다른 운항/휴식과 충돌 없이 수행 가능한지.
    // excludeId: 충돌 검사에서 제외할 schedule id (=swap 으로 떠나는 운항).
    // schedulesByCrew 클로저 캡처. evaluateHover 의 rest/overlap 4종 규칙을 그대로 적용.
    // hard = 실제 비행시간 겹침(이중배정, 차단). warn = 휴식(REST_MINUTES) 겹침(비차단 경고).
    // 휴식 충돌은 연결편(같은 승무원 연속편)을 막아버리므로 BE trip 산출 전까지 advisory 로만 처리.
    const crewSlotHasConflict = (
      cid: string,
      sch: Schedule,
      excludeId: string,
    ): { hard: boolean; warn: boolean } => {
      const date = sch.flightDate ?? "";
      if (!date) return { hard: true, warn: false };
      const sStart = timeToMinutes(formatLocalTime(sch.etd));
      const sEnd = timeToMinutes(formatLocalTime(sch.eta));
      const prevDay = shiftDateStr(date, -1);
      const nextDay = shiftDateStr(date, 1);
      // sch 자신의 휴식창(누진) — 다음 운항/휴식과의 충돌 판정 기준.
      const schRest = restWinOf(sch);
      const newRestStart = schRest.startMin;
      const newRestEnd = Math.min(schRest.endMin, 1440);
      const newRestOverflow = Math.max(0, schRest.endMin - 1440);
      let hard = false;
      let warn = false;

      // 같은 날 다른 운항
      const sameCellSchedules = schedulesByCrew[cid]?.[date] ?? [];
      for (const s of sameCellSchedules) {
        if (s.id === excludeId) continue;
        if (s.id === sch.id) continue;
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        const etd = timeToMinutes(formatLocalTime(s.etd));
        const eta = timeToMinutes(formatLocalTime(s.eta));
        if (overlaps(sStart, sEnd, etd, eta)) hard = true; // 실제 비행시간 겹침
        const w = restWinOf(s);
        if (overlaps(sStart, sEnd, w.startMin, Math.min(w.endMin, 1440)))
          warn = true; // 휴식 겹침 → 경고
        if (overlaps(newRestStart, newRestEnd, etd, eta)) warn = true;
      }
      // 이전 일자 운항의 rest overflow
      const prevSchedules = schedulesByCrew[cid]?.[prevDay] ?? [];
      for (const s of prevSchedules) {
        if (s.id === excludeId) continue;
        if (s.id === sch.id) continue;
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        const overflow = restWinOf(s).endMin - 1440;
        if (overflow <= 0) continue;
        if (overlaps(sStart, sEnd, 0, overflow)) warn = true;
      }
      // 자기 새 rest 가 다음 날 운항과 겹치는 케이스
      if (newRestOverflow > 0) {
        const nextSchedules = schedulesByCrew[cid]?.[nextDay] ?? [];
        for (const s of nextSchedules) {
          if (s.id === excludeId) continue;
          if (s.id === sch.id) continue;
          if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
          const etd = timeToMinutes(formatLocalTime(s.etd));
          const eta = timeToMinutes(formatLocalTime(s.eta));
          if (overlaps(0, newRestOverflow, etd, eta)) warn = true;
        }
      }
      return { hard, warn };
    };

    // hover 셀이 드롭 가능한지 검사 — 같은 일자 + 잠금 통과 + 같은 employee 중복 미배정
    // + 시간 범위가 hover 크루의 다른 운항 / rest 영역과 겹치지 않을 것
    // reason 은 t() 로 변환된 현재 언어 문자열로 저장 (toast·툴팁에서 그대로 사용)
    const evaluateHover = (
      hoverEmpNo: string,
      hoverDateStr: string,
      newStartMin: number,
      newEndMin: number,
    ): {
      invalid: boolean;
      reason: string;
      swapTargetId: string | null;
      warn?: string;
    } => {
      if (!hoverEmpNo || !hoverDateStr) {
        return {
          invalid: true,
          reason: t({ ko: "타임라인 바깥", en: "Outside timeline" }),
          swapTargetId: null,
        };
      }
      if (hoverDateStr !== drag.dayDateStr) {
        return {
          invalid: true,
          reason: t({
            ko: "다른 날짜로는 이동할 수 없습니다.",
            en: "Cannot move to a different date.",
          }),
          swapTargetId: null,
        };
      }

      // ── swap 후보 탐지 ──
      // hover 크루 Y 의 같은 날짜 운항 중 previewStart 와 시간 겹치는 것을 수집
      // (드래그 중인 S_A 와 CANCELED 는 제외)
      if (hoverEmpNo !== drag.origCrewEmpNo) {
        const hoverDaySchedules =
          schedulesByCrew[hoverEmpNo]?.[hoverDateStr] ?? [];
        const overlapping = hoverDaySchedules.filter((s) => {
          if (s.id === drag.scheduleId) return false;
          if ((s.status ?? "").toUpperCase() === "CANCELED") return false;
          const etd = timeToMinutes(formatLocalTime(s.etd));
          const eta = timeToMinutes(formatLocalTime(s.eta));
          return overlaps(newStartMin, newEndMin, etd, eta);
        });

        if (overlapping.length >= 2) {
          return {
            invalid: true,
            reason: t({
              ko: "여러 운항과 겹쳐 교환할 수 없습니다.",
              en: "Cannot swap — overlaps multiple flights.",
            }),
            swapTargetId: null,
          };
        }

        if (overlapping.length === 1) {
          const candidateB = overlapping[0]!;
          // 설계 결정 2: 같은 운항이면 제외 (이미 S_A !== candidateB 보장됨)
          // 설계 결정 1: 동일 role 간 swap 만 허용
          const bRole = (
            (candidateB.crew ?? []).find((c) => c.crewId === hoverEmpNo)
              ?.role ?? ""
          ).toUpperCase();
          if (bRole !== drag.origRole) {
            // 설계 결정 1: 동일 role 간 swap 만 허용 — 역할이 다르면 "왜 안 되는지" 명확히 안내하고 차단.
            // (drag.origRole 은 handleBarMouseDown 에서 비어있으면 드래그 자체를 막으므로 항상 존재)
            return {
              invalid: true,
              reason: t({
                ko: `${drag.origRole}는 ${drag.origRole}끼리만 교환할 수 있습니다. (대상: ${bRole || "?"})`,
                en: `${drag.origRole} can only be swapped with ${drag.origRole} (target: ${bRole || "?"}).`,
              }),
              swapTargetId: null,
            };
          } else {
            // 설계 결정 4: 잠금 대상 제외
            if (isScheduleLocked(candidateB, hoverDateStr)) {
              return {
                invalid: true,
                reason: t({
                  ko: "교환 대상이 잠긴 운항입니다.",
                  en: "Swap target is locked.",
                }),
                swapTargetId: null,
              };
            }
            // 설계 결정 3: 중복 배정 금지
            const schedA = safeSchedules.find((s) => s.id === drag.scheduleId);
            const xAlreadyInB = (candidateB.crew ?? []).some(
              (c) => c.crewId === drag.origCrewEmpNo,
            );
            const yAlreadyInA = (schedA?.crew ?? []).some(
              (c) => c.crewId === hoverEmpNo,
            );
            if (xAlreadyInB || yAlreadyInA) {
              return {
                invalid: true,
                reason: t({
                  ko: "이미 해당 운항에 배정된 크루입니다.",
                  en: "Crew is already assigned to the target flight.",
                }),
                swapTargetId: null,
              };
            }
            // 최종 검증: Y@S_A, X@S_B 충돌 없는지
            const schedAObj = safeSchedules.find(
              (s) => s.id === drag.scheduleId,
            );
            let swapWarn = "";
            if (schedAObj) {
              const yConflict = crewSlotHasConflict(
                hoverEmpNo,
                schedAObj,
                candidateB.id ?? "",
              );
              const xConflict = crewSlotHasConflict(
                drag.origCrewEmpNo,
                candidateB,
                drag.scheduleId,
              );
              // 실제 비행시간 겹침(hard)만 차단. 휴식 겹침(warn)은 경고 후 교환 허용.
              if (yConflict.hard || xConflict.hard) {
                return {
                  invalid: true,
                  reason: t({
                    ko: "교환 후 다른 운항과 겹칩니다.",
                    en: "Swap would overlap another flight.",
                  }),
                  swapTargetId: null,
                };
              }
              if (yConflict.warn || xConflict.warn) {
                swapWarn = t({
                  ko: "교환 후 휴식 시간이 부족합니다.",
                  en: "Swap leaves insufficient rest.",
                });
              }
            }
            // 모든 조건 통과 → swap 후보 (휴식 부족 시 swapWarn 동반)
            return {
              invalid: false,
              reason: "",
              swapTargetId: candidateB.id ?? null,
              warn: swapWarn || undefined,
            };
          }
        }
      }
      // ── 기존 비-swap 검증 (단일 재배정 / 시각이동) ──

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
            swapTargetId: null,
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
      const nextDay = shiftDateStr(hoverDateStr, 1);
      // 드래그 중인 schedule 의 새 rest 영역 — 이동해도 비행근무 길이는 불변이므로 휴식 길이(누진)도 유지.
      // newEnd 부터 그 길이만큼, 자정에서 cap. overflow > 0 이면 다음 날 [0, overflow) 로 이어짐.
      const draggedRestDur = draggedSchedule
        ? restWinOf(draggedSchedule).durationMin
        : REST_MINUTES;
      const newRestEnd = Math.min(newEndMin + draggedRestDur, 1440);
      const newRestOverflow = Math.max(0, newEndMin + draggedRestDur - 1440);
      // 휴식(REST_MINUTES) 겹침은 차단하지 않고 경고만 수집 — 연결편(연속편) 배정을 막지 않기 위함.
      // 실제 비행시간 겹침(이중배정)만 invalid 로 차단한다.
      let restWarn = "";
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
              swapTargetId: null,
            };
          }
          const w = restWinOf(s);
          if (
            overlaps(
              newStartMin,
              newEndMin,
              w.startMin,
              Math.min(w.endMin, 1440),
            ) &&
            !restWarn
          ) {
            restWarn = t({
              ko: `${crewNameOf(crewId)} 의 다른 운항 휴식 시간과 겹칩니다.`,
              en: `Overlaps rest period on ${crewNameOf(crewId)}.`,
            });
          }
          // 드래그 schedule 의 자기 새 rest 가 같은 셀 다른 운항 시간과 겹치는 케이스
          // (앞 스케줄을 뒤로 옮길 때 자기 rest 가 뒤 스케줄을 덮는 시나리오)
          if (overlaps(newEndMin, newRestEnd, etd, eta) && !restWarn) {
            restWarn = t({
              ko: `이동 후 휴식 시간이 ${crewNameOf(crewId)} 의 다른 운항과 겹칩니다.`,
              en: `New rest period overlaps another flight on ${crewNameOf(crewId)}.`,
            });
          }
        }
        // 이전 일자 운항의 rest overflow
        const prevSchedules = schedulesByCrew[crewId]?.[prevDay] ?? [];
        for (const s of prevSchedules) {
          if (s.id === drag.scheduleId) continue;
          if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
          const overflow = restWinOf(s).endMin - 1440;
          if (overflow <= 0) continue;
          if (overlaps(newStartMin, newEndMin, 0, overflow) && !restWarn) {
            restWarn = t({
              ko: `${crewNameOf(crewId)} 의 이전 운항 휴식 시간과 겹칩니다.`,
              en: `Overlaps previous flight's rest on ${crewNameOf(crewId)}.`,
            });
          }
        }
        // 드래그 schedule 의 자기 새 rest 가 자정 넘어 다음 날 운항과 겹치는 케이스
        if (newRestOverflow > 0) {
          const nextSchedules = schedulesByCrew[crewId]?.[nextDay] ?? [];
          for (const s of nextSchedules) {
            if (s.id === drag.scheduleId) continue;
            if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
            const etd = timeToMinutes(formatLocalTime(s.etd));
            const eta = timeToMinutes(formatLocalTime(s.eta));
            if (overlaps(0, newRestOverflow, etd, eta) && !restWarn) {
              restWarn = t({
                ko: `이동 후 휴식 시간이 ${crewNameOf(crewId)} 의 다음 날 운항과 겹칩니다.`,
                en: `New rest period overlaps next-day flight on ${crewNameOf(crewId)}.`,
              });
            }
          }
        }
      }
      return {
        invalid: false,
        reason: "",
        swapTargetId: null,
        warn: restWarn || undefined,
      };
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
      const nextHoverEmpNo = hoverEmpNo || drag.origCrewEmpNo;
      const nextHoverDateStr = hoverDateStr || drag.dayDateStr;

      // ghost 위치 — 같은 셀이면 origStart+delta, 다른 셀(cross-row 또는 cross-date) 이면
      // 마우스 X 기반으로 hover 셀 내 % 환산 → 끝점으로 튀지 않고 마우스 따라가도록 (fleet 동일 패턴)
      let previewStartMin = drag.origStartMin + deltaMin;
      if (
        cell &&
        (nextHoverEmpNo !== drag.origCrewEmpNo ||
          nextHoverDateStr !== drag.dayDateStr)
      ) {
        const rect = cell.getBoundingClientRect();
        if (rect.width > 0) {
          const ratio = (e.clientX - rect.left) / rect.width;
          const rawStart = ratio * 1440 - drag.duration / 2;
          const snappedStart = Math.round(rawStart / SNAP_MIN) * SNAP_MIN;
          previewStartMin = Math.max(
            0,
            Math.min(1440 - drag.duration, snappedStart),
          );
        }
      }
      const newEndMin = previewStartMin + drag.duration;
      const { invalid, reason, swapTargetId, warn } = evaluateHover(
        hoverEmpNo,
        hoverDateStr,
        previewStartMin,
        newEndMin,
      );
      const warnStr = warn ?? "";

      if (
        deltaMin === drag.deltaMin &&
        moved === drag.moved &&
        nextHoverEmpNo === drag.hoverEmpNo &&
        nextHoverDateStr === drag.hoverDateStr &&
        invalid === drag.hoverInvalid &&
        reason === drag.hoverReason &&
        warnStr === drag.hoverWarn &&
        previewStartMin === drag.previewStartMin &&
        swapTargetId === drag.hoverSwapTargetId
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
              hoverDateStr: nextHoverDateStr,
              hoverInvalid: invalid,
              hoverReason: reason,
              hoverWarn: warnStr,
              previewStartMin,
              hoverSwapTargetId: swapTargetId,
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

      const crewChanged =
        drag.hoverEmpNo !== drag.origCrewEmpNo && drag.hoverEmpNo !== "";
      const timeChanged = drag.previewStartMin !== drag.origStartMin;

      if (!crewChanged && !timeChanged) {
        setDrag(null);
        return;
      }
      // 잘못된 hover (다른 일자, 중복 배정) — 변경 없이 취소
      // (사유는 드래그 중 셀 위 툴팁으로 이미 표시됨, 중복 toast 제거)
      if (drag.hoverInvalid) {
        setDrag(null);
        return;
      }

      // 휴식 부족 등 비차단 경고 — 배정/교환은 진행하되 사용자에게 경고를 남긴다.
      if (drag.hoverWarn) {
        toast.warning(drag.hoverWarn);
      }

      // mouseup 직후의 click 이벤트가 PopoverTrigger 를 열지 않도록 차단
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      // swap 후보가 있으면 즉시 mutate 않고 pendingSwap 으로 저장 → 확인 다이얼로그 표시
      if (drag.hoverSwapTargetId) {
        setPendingSwap({
          scheduleAId: drag.scheduleId,
          scheduleBId: drag.hoverSwapTargetId,
          crewX: drag.origCrewEmpNo,
          crewY: drag.hoverEmpNo,
          role: drag.origRole,
        });
        setDrag(null);
        return;
      }

      const newStartMin = drag.previewStartMin;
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
  }, [
    drag,
    updateMutation,
    qc,
    safeSchedules,
    t,
    isScheduleLocked,
    setPendingSwap,
  ]);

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

  // 토글 ON 이면 visible date range 안에 1건이라도 배정된 크루만 노출
  const visibleCrew = showOnlyWithFlights
    ? sortedCrew.filter((m) =>
        Object.values(schedulesByCrew[m.employeeNo ?? ""] ?? {}).some(
          (arr) => arr.length > 0,
        ),
      )
    : sortedCrew;

  // Role 별 크루 수 — 그룹 헤더에 (n) 표시 (sortBy === "group" 일 때만 노출)
  const groupCounts: Record<string, number> = {};
  for (const m of visibleCrew) {
    const key = (m.crewRole ?? "").toUpperCase();
    groupCounts[key] = (groupCounts[key] ?? 0) + 1;
  }

  // 모든 크루의 근무시간 법정 한도 — BE duty-limits (FOM 2.8.1) fan-out.
  // 클라이언트 추정 폐기: 누적·한도·초과 모두 BE 권위값. employeeNo → DutyLimitResponse 매핑.
  const dutyEmpNos = safeCrew
    .map((m) => m.employeeNo)
    .filter((e): e is string => Boolean(e));
  const dutyLimitsSummary = useCrewDutyLimitsSummary(dutyEmpNos);
  const dutyByEmp = React.useMemo(() => {
    const m = new Map<string, DutyLimit>();
    for (const d of dutyLimitsSummary.data) {
      if (d?.crewMemberId) m.set(d.crewMemberId, d);
    }
    return m;
  }, [dutyLimitsSummary.data]);

  // 확인 다이얼로그용 스케줄 정보 (pendingSwap 이 있을 때만 유효)
  const swapSchedA = pendingSwap
    ? safeSchedules.find((s) => s.id === pendingSwap.scheduleAId)
    : null;
  const swapSchedB = pendingSwap
    ? safeSchedules.find((s) => s.id === pendingSwap.scheduleBId)
    : null;
  const swapCrewXName = pendingSwap
    ? (safeCrew.find((c) => c.employeeNo === pendingSwap.crewX)?.crewName ??
      pendingSwap.crewX)
    : "";
  const swapCrewYName = pendingSwap
    ? (safeCrew.find((c) => c.employeeNo === pendingSwap.crewY)?.crewName ??
      pendingSwap.crewY)
    : "";

  return (
    <div
      className="w-full h-full flex flex-col space-y-4"
      data-testid="crew-schedule-timeline"
    >
      {/* 운항 맞교환 확인 다이얼로그 */}
      <ConfirmationModal
        open={pendingSwap !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSwap(null);
        }}
        title={t({ ko: "운항 맞교환 확인", en: "Confirm Crew Swap" })}
        description={
          swapSchedA && swapSchedB ? (
            <span className="flex flex-col gap-3">
              <span className="text-sm text-muted-foreground">
                {t({
                  ko: `${swapCrewXName} 와 ${swapCrewYName} 의 운항을 맞바꿉니다. 시각은 그대로 유지됩니다.`,
                  en: `Swap flights between ${swapCrewXName} and ${swapCrewYName}. Times stay unchanged.`,
                })}
              </span>
              <span className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center gap-2">
                  <span className="font-semibold w-5 shrink-0">
                    {swapCrewXName}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-foreground">
                    {swapSchedB.callsign ||
                      swapSchedB.scheduleNo ||
                      swapSchedB.id}{" "}
                    ({formatLocalTime(swapSchedB.etd)}–
                    {formatLocalTime(swapSchedB.eta)})
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold w-5 shrink-0">
                    {swapCrewYName}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-foreground">
                    {swapSchedA.callsign ||
                      swapSchedA.scheduleNo ||
                      swapSchedA.id}{" "}
                    ({formatLocalTime(swapSchedA.etd)}–
                    {formatLocalTime(swapSchedA.eta)})
                  </span>
                </span>
              </span>
            </span>
          ) : (
            ""
          )
        }
        type="info"
        confirmText={t({ ko: "교환", en: "Swap" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        onConfirm={handleConfirmSwap}
      />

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
          <label
            htmlFor="crew-filter-with-flights"
            className="flex items-center gap-2 h-8 px-2.5 rounded-md border border-input bg-background hover:bg-accent transition-colors text-xs font-medium cursor-pointer select-none"
            title={t({
              ko: "운항 있는 크루만 표시",
              en: "Show only crew with flights",
            })}
          >
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="whitespace-nowrap">
              {t({ ko: "운항 있는 크루", en: "With flights" })}
            </span>
            <Switch
              id="crew-filter-with-flights"
              checked={showOnlyWithFlights}
              onCheckedChange={setShowOnlyWithFlights}
              aria-label={t({
                ko: "운항 있는 크루만 표시",
                en: "Show only crew with flights",
              })}
            />
          </label>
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
            <span>{t({ ko: "휴식", en: "Rest" })}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 bg-red-500/70 shrink-0" />
            <span>{t({ ko: "현재 시각", en: "Now" })}</span>
          </span>
        </div>
      </div>

      {isLoading ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-muted-foreground"
          data-testid="crew-timeline-loading"
        >
          <div className="text-center">
            <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
            <p className="text-sm">
              {t({ ko: "스케줄 불러오는 중…", en: "Loading schedule…" })}
            </p>
          </div>
        </div>
      ) : crew.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="crew-timeline-empty"
        >
          {t({ ko: "등록된 승무원이 없습니다.", en: "No crew members found" })}
        </div>
      ) : visibleCrew.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="crew-timeline-empty-filtered"
        >
          {t({
            ko: "현재 기간에 운항이 있는 크루가 없습니다.",
            en: "No crew with flights in current range.",
          })}
        </div>
      ) : (
        // ScrollArea 가 바깥 — thumb 이 styled wrapper 바깥 gutter(pr-3/pb-3)에 위치 (schedule grid 컨벤션과 일치).
        // wrapper 는 overflow-clip 으로 rounded 모서리에서 클립만 하고 새 scroll container 를 만들지 않아 내부 sticky left/right 가 외부 ScrollArea Viewport 에 정상 정착.
        <div className="relative flex-1 min-h-0">
          <ScrollArea
            type="always"
            className="h-full pr-3 pb-3 [&>[data-slot=scroll-area-viewport]>div]:!block"
          >
          <div
            ref={setTimelineWrapperEl}
            className="border rounded-xl bg-card shadow-sm overflow-clip [transform:translateZ(0)] min-w-max"
          >
            <div
              className="grid transition-all duration-200"
              style={{
                gridTemplateColumns: `min(140px, 30vw) repeat(${days.length}, 1fr) 200px`,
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
                const isToday = dayStr === todayStr;
                return (
                  <div
                    key={day.toString()}
                    className={cn(
                      // sticky top-0: 세로 스크롤 시 날짜 헤더 고정. 좌우 sticky 없으므로 z-30
                      // today 스타일 — fleet-schedule-timeline-view 와 통일 (bg-muted + primary 강조 border)
                      "sticky top-0 z-30 text-center font-bold text-xs border-r last:border-r-0 uppercase tracking-tight",
                      isToday
                        ? "bg-muted text-primary border-b-2 border-b-primary"
                        : "bg-muted text-muted-foreground border-b",
                    )}
                  >
                    <div className="py-2">
                      {durationDays === 30
                        ? format(day, "d")
                        : format(day, "MM/dd (eee)")}
                    </div>
                    {isToday ? (
                      <HourLabelsBandNow markers={hourMarkers} />
                    ) : (
                      <HourLabelsBand markers={hourMarkers} />
                    )}
                  </div>
                );
              })}

              {/* 비행시간 헤더 — sticky right + top. right-0 + top-0 양방향 sticky → z-40 최상위 */}
              <div className="sticky right-0 top-0 z-40 bg-muted font-bold text-center border-l border-b text-xs flex items-center justify-center uppercase tracking-wider text-muted-foreground">
                {t({ ko: "근무시간", en: "Duty Hours" })}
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

                return visibleCrew.map((member, idx) => {
                  const name = member.crewName ?? "";
                  const empNo = member.employeeNo ?? "";
                  const relatedRole = relatedCrewMap.get(empNo) ?? null;
                  // sortBy === "group" 일 때만 Role 경계마다 그룹 헤더 row 삽입
                  const groupKey = (member.crewRole ?? "").toUpperCase();
                  const prevRole =
                    idx > 0
                      ? (visibleCrew[idx - 1].crewRole ?? "").toUpperCase()
                      : undefined;
                  const showGroupHeader =
                    sortBy === "group" && (idx === 0 || groupKey !== prevRole);
                  const isCollapsed = collapsedGroups.has(groupKey);
                  const hideRow = sortBy === "group" && isCollapsed;
                  return (
                    <React.Fragment key={member.id ?? member.employeeNo}>
                      {showGroupHeader && (
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedGroups((prev) => {
                              const next = new Set(prev);
                              if (next.has(groupKey)) next.delete(groupKey);
                              else next.add(groupKey);
                              return next;
                            })
                          }
                          aria-expanded={!isCollapsed}
                          className="col-span-full bg-muted/60 border-y border-border hover:bg-muted/80 transition-colors text-left cursor-pointer"
                        >
                          <span className="sticky left-0 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                            <ChevronRight
                              className={cn(
                                "h-3.5 w-3.5 transition-transform",
                                !isCollapsed && "rotate-90",
                              )}
                            />
                            {member.crewRole ||
                              t({ ko: "미분류", en: "Unclassified" })}
                            <span className="ml-1 normal-case font-medium text-muted-foreground/60">
                              ({groupCounts[groupKey] ?? 0})
                            </span>
                          </span>
                        </button>
                      )}
                      {!hideRow && (
                        <>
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
                                  relatedRole === "C" &&
                                    "bg-blue-500 dark:bg-blue-400",
                                  relatedRole === "F" &&
                                    "bg-green-500 dark:bg-green-400",
                                  relatedRole === "DISP" &&
                                    "bg-purple-500 dark:bg-purple-400",
                                  !["C", "F", "DISP"].includes(relatedRole) &&
                                    "bg-muted-foreground",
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
                                  getStatusConfig(
                                    CREW_ROLE,
                                    member.crewRole ?? "",
                                  )?.color ??
                                    "bg-muted text-muted-foreground border-border",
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
                            // 드롭 타깃 시각 단서 — hover 셀이 이 셀이면서 원본 셀과 다른 경우
                            // (다른 row 같은 날짜 / 같은 row 다른 날짜 모두 포함)
                            const isDropTarget =
                              !!drag &&
                              drag.hoverEmpNo === empNo &&
                              drag.hoverDateStr === dateStr &&
                              (drag.origCrewEmpNo !== empNo ||
                                drag.dayDateStr !== dateStr);
                            return (
                              <div
                                key={dateStr}
                                data-crew-empno={empNo}
                                data-day-date={dateStr}
                                className={cn(
                                  "relative border-r last:border-r-0 border-b h-20 transition-colors",
                                  isDropTarget && !drag?.hoverInvalid
                                    ? "bg-primary/10 ring-1 ring-primary/40 ring-inset"
                                    : isDropTarget && drag?.hoverInvalid
                                      ? "bg-destructive/10 ring-1 ring-destructive/40 ring-inset"
                                      : "bg-muted/5 hover:bg-muted/10",
                                  relatedRole &&
                                    !isDropTarget &&
                                    "bg-primary/5",
                                )}
                              >
                                <HourGridLines markers={hourMarkers} />
                                {/* 현재 시각 vertical line — 오늘 셀에만, 바보다 아래(z-5) 에 배치해 클릭 방해 안 함 */}
                                {dateStr === todayStr && <NowIndicatorLine />}

                                {/* Rest block — 운항 종료 후 휴식창(BE 누진 restStartAt/restEndAt, 없으면 12h 폴백).
                                    자정 넘으면 다음 셀에서 이어 그림. 연결편은 마지막 편 종료 후에만 휴식 → 각 체인 terminal leg 에만 렌더.
                                    호버 시 휴식 시간(누진) 툴팁 노출. */}
                                {computeConnectedFlights(
                                  daySchedules,
                                  CELL_CONNECTOR_OPTS,
                                )
                                  .map(
                                    (chain) =>
                                      chain.legs[chain.legs.length - 1],
                                  )
                                  .map((s) => {
                                    if (!formatLocalTime(s.eta)) return null;
                                    const win = restWinOf(s);
                                    const endInCell = Math.min(win.endMin, 1440);
                                    const widthMin = endInCell - win.startMin;
                                    if (widthMin <= 0) return null;
                                    const hours = restHoursLabel(win.durationMin);
                                    // 블록 가운데에 휴식 시간 상시 표시 (좁은 셀·좁은 조각에서는 생략).
                                    const showLabel =
                                      durationDays <= 7 && widthMin >= 90;
                                    return (
                                      <div
                                        key={`rest-${s.id ?? Math.random()}`}
                                        className="absolute top-1/2 -translate-y-1/2 h-14 rounded-md pointer-events-none border border-dashed border-muted-foreground/30 z-[3] box-border flex items-center justify-center overflow-hidden"
                                        style={{
                                          left: `${(win.startMin / 1440) * 100}%`,
                                          width: `${(widthMin / 1440) * 100}%`,
                                          backgroundImage:
                                            "repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, rgba(148,163,184,0.04) 5px 10px)",
                                        }}
                                      >
                                        {showLabel && (
                                          <span className="text-[10px] font-medium text-muted-foreground/80 whitespace-nowrap px-1">
                                            {t({
                                              ko: `${hours}시간 휴식`,
                                              en: `${hours}h rest`,
                                            })}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}

                                {/* 이전 날 운항의 rest overflow — 이 셀 0:00 부터 (휴식창 endMin - 1440) 까지 */}
                                {(() => {
                                  const prevDay = format(
                                    addDays(day, -1),
                                    "yyyy-MM-dd",
                                  );
                                  const prev =
                                    schedulesByCrew[empNo]?.[prevDay] ?? [];
                                  // 전날 연결편도 마지막 편만 휴식 overflow 를 이 셀로 이어 그린다.
                                  return computeConnectedFlights(
                                    prev,
                                    CELL_CONNECTOR_OPTS,
                                  )
                                    .map(
                                      (chain) =>
                                        chain.legs[chain.legs.length - 1],
                                    )
                                    .map((s) => {
                                      if (!formatLocalTime(s.eta)) return null;
                                      const win = restWinOf(s);
                                      const overflow = win.endMin - 1440;
                                      if (overflow <= 0) return null;
                                      const hours = restHoursLabel(
                                        win.durationMin,
                                      );
                                      const showLabel =
                                        durationDays <= 7 && overflow >= 90;
                                      return (
                                        <div
                                          key={`rest-overflow-${s.id ?? Math.random()}`}
                                          className="absolute top-1/2 -translate-y-1/2 h-14 rounded-md pointer-events-none border border-dashed border-muted-foreground/30 z-[3] box-border flex items-center justify-center overflow-hidden"
                                          style={{
                                            left: "0%",
                                            width: `${(overflow / 1440) * 100}%`,
                                            backgroundImage:
                                              "repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, rgba(148,163,184,0.04) 5px 10px)",
                                          }}
                                        >
                                          {showLabel && (
                                            <span className="text-[10px] font-medium text-muted-foreground/80 whitespace-nowrap px-1">
                                              {t({
                                                ko: `${hours}시간 휴식`,
                                                en: `${hours}h rest`,
                                              })}
                                            </span>
                                          )}
                                        </div>
                                      );
                                    });
                                })()}

                                {/* 다른 셀로 드래그 중일 때 hover 셀에 ghost preview 바
                            — fleet 타임라인과 동일 시각화 (점선 dashed border).
                            시각/사유 툴팁은 셀 직속에서 통합 렌더링 (bar overflow-hidden 회피) */}
                                {isDropTarget && drag && (
                                  <div
                                    className={cn(
                                      "absolute top-1/2 -translate-y-1/2 h-14 rounded-sm border-2 border-dashed pointer-events-none z-10",
                                      drag.hoverInvalid
                                        ? "bg-destructive/15 border-destructive/60"
                                        : drag.hoverWarn
                                          ? "bg-warning/15 border-warning/60"
                                          : "bg-primary/15 border-primary/60",
                                    )}
                                    style={{
                                      left: `${(drag.previewStartMin / 1440) * 100}%`,
                                      width: `${(drag.duration / 1440) * 100}%`,
                                    }}
                                  />
                                )}

                                {/* 드래그 시각/사유 툴팁 — bar 의 overflow-hidden 및 stacking context 회피 위해
                            셀 직속에 배치. hover 가 이 셀이면 origin(same-cell) 이든 target(cross-row) 이든
                            항상 여기서 표시. swap 후보이면 primary 톤으로 교환 메시지 표시. */}
                                {drag &&
                                  drag.moved &&
                                  drag.hoverEmpNo === empNo &&
                                  drag.hoverDateStr === dateStr &&
                                  (() => {
                                    const start = drag.previewStartMin;
                                    const end = start + drag.duration;
                                    const isSwapCandidate =
                                      !drag.hoverInvalid &&
                                      !!drag.hoverSwapTargetId;
                                    const origCrewName =
                                      safeCrew.find(
                                        (c) =>
                                          c.employeeNo === drag.origCrewEmpNo,
                                      )?.crewName ?? drag.origCrewEmpNo;
                                    const hoverCrewName =
                                      safeCrew.find(
                                        (c) => c.employeeNo === drag.hoverEmpNo,
                                      )?.crewName ?? drag.hoverEmpNo;
                                    const isCrossRow =
                                      drag.hoverEmpNo !== drag.origCrewEmpNo &&
                                      drag.hoverEmpNo !== "";
                                    return (
                                      <div
                                        className={cn(
                                          "absolute -translate-x-1/2 -translate-y-full z-50 px-2 py-0.5 rounded text-xs whitespace-nowrap shadow-lg pointer-events-none",
                                          drag.hoverInvalid && drag.hoverReason
                                            ? "bg-destructive text-destructive-foreground"
                                            : drag.hoverWarn
                                              ? "bg-warning text-warning-foreground font-medium"
                                              : isSwapCandidate
                                                ? "bg-primary text-primary-foreground font-medium"
                                                : "bg-foreground text-background font-mono tabular-nums",
                                        )}
                                        style={{
                                          left: `${((start + drag.duration / 2) / 1440) * 100}%`,
                                          top: "8px",
                                        }}
                                      >
                                        {drag.hoverInvalid && drag.hoverReason
                                          ? drag.hoverReason
                                          : drag.hoverWarn
                                            ? drag.hoverWarn
                                            : isSwapCandidate
                                            ? t({
                                                ko: `교환: ${origCrewName} ↔ ${hoverCrewName}`,
                                                en: `Swap: ${origCrewName} ↔ ${hoverCrewName}`,
                                              })
                                            : isCrossRow
                                              ? `→ ${hoverCrewName} · ${minutesToTimeStr(start)}–${minutesToTimeStr(end)}`
                                              : `${minutesToTimeStr(start)}–${minutesToTimeStr(end)}`}
                                      </div>
                                    );
                                  })()}

                                {/* 연결편 커넥터 — 같은 크루가 이어 운항(이전 편 도착 = 다음 편 출발)하는
                                    편들 사이를 중립 점선으로 잇는다. bar 는 overflow-hidden 이라 셀 직속 absolute.
                                    바 세로중심(top-1/2)에 정렬, pointer-events-none, 바(z-10)보다 아래(z-[7]).
                                    ⚠ amber 금지(행간 동승 연계가 이미 점유). 중립 muted 톤만. */}
                                {computeConnectedFlights(
                                  daySchedules,
                                  CELL_CONNECTOR_OPTS,
                                )
                                  .filter((chain) => chain.isMultiLeg)
                                  .flatMap((chain) =>
                                    chain.legs.slice(0, -1).map((leg, i) => {
                                      const prevBar = getBarStyles(leg);
                                      const nextBar = getBarStyles(
                                        chain.legs[i + 1],
                                      );
                                      const prevEnd =
                                        prevBar.startMinutes +
                                        prevBar.durationMinutes;
                                      const gap =
                                        nextBar.startMinutes - prevEnd;
                                      if (gap <= 0) return null;
                                      return (
                                        <div
                                          key={`conn-${leg.id}`}
                                          data-testid={`crew-connector-${leg.id}`}
                                          className="absolute top-1/2 -translate-y-1/2 border-t border-muted-foreground/90 pointer-events-none z-[7] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-3 before:w-0.5 before:bg-muted-foreground after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:h-3 after:w-0.5 after:bg-muted-foreground"
                                          style={{
                                            left: `${(prevEnd / 1440) * 100}%`,
                                            width: `${(gap / 1440) * 100}%`,
                                          }}
                                        />
                                      );
                                    }),
                                  )}

                                {daySchedules.map((schedule) => {
                                  const {
                                    style: baseStyle,
                                    durationMinutes,
                                    startMinutes,
                                  } = getBarStyles(schedule);
                                  const threshold =
                                    TEXT_THRESHOLD_BY_DURATION[durationDays] ??
                                    90;
                                  const showText = durationMinutes >= threshold;
                                  const status = schedule.status ?? "planned";
                                  const locked = isScheduleLocked(
                                    schedule,
                                    dateStr,
                                  );
                                  // 본체 바: origCrewEmpNo + origDateStr 셀에 그려진 것.
                                  // 동승 바: 같은 schedule 의 다른 crew row (PIC↔SIC 등 함께 배정된 크루) — 시각 조정 시 함께 시프트.
                                  // 본체/동승 모두 같은 셀(=시각 조정) 시에만 따라 시프트. cross-row hover 시엔 본체·동승 모두 정지하고 hover 셀의 ghost 만 표시.
                                  const isOrigBar =
                                    drag?.scheduleId === schedule.id &&
                                    drag?.dayDateStr === dateStr &&
                                    drag?.origCrewEmpNo === empNo;
                                  const isLinkedBar =
                                    !!drag &&
                                    drag.scheduleId === schedule.id &&
                                    drag.dayDateStr === dateStr &&
                                    drag.origCrewEmpNo !== empNo;
                                  const sameCell =
                                    (isOrigBar || isLinkedBar) &&
                                    drag != null &&
                                    drag.hoverEmpNo === drag.origCrewEmpNo &&
                                    drag.hoverDateStr === drag.dayDateStr;
                                  const isDragging = sameCell;

                                  // 드래그 중인 바: previewStartMin 좌표로 미리보기 (same-cell 일 때만, 본체+동승 동일 시프트)
                                  let style = baseStyle;
                                  if (isDragging && drag) {
                                    style = {
                                      ...baseStyle,
                                      left: `${(drag.previewStartMin / 1440) * 100}%`,
                                      width: `${(drag.duration / 1440) * 100}%`,
                                    };
                                  }

                                  // ① ATD/ATA 마커 — fleet 과 동일 패턴. 드래그 중에는 숨김
                                  const etdStr = formatLocalTime(schedule.etd);
                                  const etaStr = formatLocalTime(schedule.eta);
                                  const atdStr = formatLocalTime(schedule.atd);
                                  const ataStr = formatLocalTime(schedule.ata);
                                  const etdMin = etdStr
                                    ? timeToMinutes(etdStr)
                                    : null;
                                  const etaMin = etaStr
                                    ? timeToMinutes(etaStr)
                                    : null;
                                  const atdMin = atdStr
                                    ? timeToMinutes(atdStr)
                                    : null;
                                  const ataMin = ataStr
                                    ? timeToMinutes(ataStr)
                                    : null;
                                  const showAtdMarker =
                                    !isDragging &&
                                    atdMin !== null &&
                                    etdMin !== null &&
                                    atdMin !== etdMin;
                                  const showAtaMarker =
                                    !isDragging &&
                                    ataMin !== null &&
                                    etaMin !== null &&
                                    ataMin !== etaMin;
                                  const atdDiff = showAtdMarker
                                    ? normalizeWrappedDiff(
                                        (atdMin as number) - (etdMin as number),
                                      )
                                    : 0;
                                  const ataDiff = showAtaMarker
                                    ? normalizeWrappedDiff(
                                        (ataMin as number) - (etaMin as number),
                                      )
                                    : 0;
                                  const atdIsLate =
                                    showAtdMarker && atdDiff > 0;
                                  const ataIsLate =
                                    showAtaMarker && ataDiff > 0;

                                  return (
                                    <React.Fragment
                                      key={
                                        schedule.id ??
                                        `${empNo}-${dateStr}-${startMinutes}`
                                      }
                                    >
                                      {/* ① ATD 마커 — 블럭 위 ▼. 늦음=red, 빠름=blue */}
                                      {showAtdMarker && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <div
                                              className="absolute z-[7] cursor-help"
                                              style={{
                                                top: "6px",
                                                left: `${((atdMin as number) / 1440) * 100}%`,
                                                transform: "translateX(-50%)",
                                              }}
                                            >
                                              <div
                                                className={cn(
                                                  "w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px]",
                                                  atdIsLate
                                                    ? "border-t-red-500 dark:border-t-red-400"
                                                    : "border-t-blue-500 dark:border-t-blue-400",
                                                )}
                                              />
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent
                                            side="top"
                                            hideArrow
                                            className="bg-popover text-popover-foreground border border-border shadow-md"
                                          >
                                            <div className="space-y-1">
                                              <p className="font-semibold">
                                                ATD {atdStr}
                                              </p>
                                              <p
                                                className={cn(
                                                  "text-xs tabular-nums font-medium",
                                                  // 지연=warning, 조기=info
                                                  atdDiff > 0
                                                    ? "text-warning"
                                                    : "text-info",
                                                )}
                                              >
                                                {atdDiff > 0
                                                  ? t({
                                                      ko: `+${atdDiff}분 지연`,
                                                      en: `+${atdDiff}m delayed`,
                                                    })
                                                  : t({
                                                      ko: `${Math.abs(atdDiff)}분 조기`,
                                                      en: `${Math.abs(atdDiff)}m early`,
                                                    })}
                                              </p>
                                              <p className="text-xs opacity-70">
                                                {t({
                                                  ko: "계획",
                                                  en: "Planned",
                                                })}{" "}
                                                {etdStr}
                                              </p>
                                              {schedule.delayYn === true &&
                                                schedule.delayReason && (
                                                  <p className="text-xs opacity-70 max-w-[240px] whitespace-normal">
                                                    {t({
                                                      ko: "사유",
                                                      en: "Reason",
                                                    })}
                                                    : {schedule.delayReason}
                                                  </p>
                                                )}
                                            </div>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {/* ① ATA 마커 — 블럭 위 ▼. 늦음=red, 빠름=blue */}
                                      {showAtaMarker && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <div
                                              className="absolute z-[7] cursor-help"
                                              style={{
                                                top: "6px",
                                                left: `${((ataMin as number) / 1440) * 100}%`,
                                                transform: "translateX(-50%)",
                                              }}
                                            >
                                              <div
                                                className={cn(
                                                  "w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px]",
                                                  // ATA 지연 마커=destructive, 조기=info
                                                  ataIsLate
                                                    ? "border-t-destructive"
                                                    : "border-t-info",
                                                )}
                                              />
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent
                                            side="top"
                                            hideArrow
                                            className="bg-popover text-popover-foreground border border-border shadow-md"
                                          >
                                            <div className="space-y-1">
                                              <p className="font-semibold">
                                                ATA {ataStr}
                                              </p>
                                              <p
                                                className={cn(
                                                  "text-xs tabular-nums font-medium",
                                                  // 지연=warning, 조기=info
                                                  ataDiff > 0
                                                    ? "text-warning"
                                                    : "text-info",
                                                )}
                                              >
                                                {ataDiff > 0
                                                  ? t({
                                                      ko: `+${ataDiff}분 지연`,
                                                      en: `+${ataDiff}m delayed`,
                                                    })
                                                  : t({
                                                      ko: `${Math.abs(ataDiff)}분 조기`,
                                                      en: `${Math.abs(ataDiff)}m early`,
                                                    })}
                                              </p>
                                              <p className="text-xs opacity-70">
                                                {t({
                                                  ko: "계획",
                                                  en: "Planned",
                                                })}{" "}
                                                {etaStr}
                                              </p>
                                              {schedule.delayYn === true &&
                                                schedule.delayReason && (
                                                  <p className="text-xs opacity-70 max-w-[240px] whitespace-normal">
                                                    {t({
                                                      ko: "사유",
                                                      en: "Reason",
                                                    })}
                                                    : {schedule.delayReason}
                                                  </p>
                                                )}
                                            </div>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {(() => {
                                        // 같은 운항을 PIC/SIC 행에 동시에 그릴 경우 trigger 가 여러 개라 — popover 자체는 클릭한 한 곳에서만
                                        // 열리도록 barKey 로 식별, outline 강조는 schedule.id 매칭으로 모든 bar 에 적용.
                                        const barKey = `${schedule.id ?? ""}::${empNo}::${dateStr}`;
                                        const isPopoverOpen =
                                          openedBarKey === barKey;
                                        // 같은 운항을 공유하는 다른 크루 행의 bar — popover 본체는 제외해 색상 구분.
                                        const isLinked =
                                          !!schedule.id &&
                                          openedScheduleId === schedule.id &&
                                          !isPopoverOpen;
                                        return (
                                          <>
                                            <FlightPopover
                                              schedule={schedule}
                                              open={isPopoverOpen}
                                              onOpenChange={(o) =>
                                                setOpenedBarKey(
                                                  o ? barKey : null,
                                                )
                                              }
                                              collisionBoundary={
                                                collisionBoundaries
                                              }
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
                                                  if (
                                                    suppressClickRef.current
                                                  ) {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                  }
                                                }}
                                                title={
                                                  locked
                                                    ? t({
                                                        ko: "지난 일정 또는 운항 중·완료된 스케줄은 드래그로 수정할 수 없습니다.",
                                                        en: "Cannot drag past or in-flight/finished/canceled schedules.",
                                                      })
                                                    : undefined
                                                }
                                                className={cn(
                                                  "absolute top-1/2 -translate-y-1/2 h-14 rounded-sm flex flex-col justify-center text-center transition-all border shadow-sm overflow-hidden hover:shadow-md select-none z-10 box-border gap-1",
                                                  // 좌우 padding 0 — BarCallsignLabel 이 hasSidePanels=true 일 때 inset-x-[14px] 로 사이드 영역 회피.
                                                  showText && "py-1 pb-2",
                                                  getBarColor(status).bg,
                                                  getBarColor(status).border,
                                                  locked
                                                    ? "cursor-not-allowed opacity-70"
                                                    : isDragging && isOrigBar
                                                      ? "cursor-grabbing ring-2 ring-primary z-20 shadow-lg"
                                                      : isDragging &&
                                                          isLinkedBar
                                                        ? "cursor-grab ring-1 ring-primary/50 z-20"
                                                        : "cursor-grab",
                                                  // 선택한 bar (popover 본체) — amber 진한 톤으로 강조.
                                                  // drag 우선이라 drag 가 아닐 때만 적용. drag 의 primary 와 색상 구분.
                                                  isPopoverOpen &&
                                                    !isDragging &&
                                                    "ring-4 ring-amber-400 dark:ring-amber-300 ring-offset-1 ring-offset-background z-20 shadow-lg",
                                                  // 연결된 다른 행의 같은 운항 bar — 같은 amber 패밀리, 점선 outline 으로 본체(solid ring)와 시각 구분.
                                                  // ring 은 box-shadow 라 dashed 불가 → outline 사용.
                                                  isLinked &&
                                                    !isDragging &&
                                                    "outline-4 outline-dashed outline-amber-400/75 dark:outline-amber-300/75 outline-offset-1 z-20 shadow-md",
                                                )}
                                              >
                                                {/* callsign 라벨 — BarCallsignLabel 단독으로 가로/세로/숨김 자동 결정.
                                      hasSidePanels=true 일 때 RouteCodesFit 사이드 영역(14px) 회피.
                                      30일 뷰는 셀이 너무 좁아 사이드 영역 의미 없으므로 표시 안 함. */}
                                                {(() => {
                                                  const hasSidePanels =
                                                    showText &&
                                                    durationDays !== 30;
                                                  return (
                                                    <>
                                                      <BarCallsignLabel
                                                        text={
                                                          schedule.callsign ||
                                                          schedule.scheduleNo ||
                                                          schedule.aircraftId ||
                                                          ""
                                                        }
                                                        durationDays={
                                                          durationDays
                                                        }
                                                        hasSidePanels={
                                                          hasSidePanels
                                                        }
                                                      />
                                                      {hasSidePanels && (
                                                        <RouteCodesFit
                                                          dep={
                                                            schedule.departureHeliportId ??
                                                            "-"
                                                          }
                                                          arr={
                                                            schedule.arrivalHeliportId ??
                                                            "-"
                                                          }
                                                        />
                                                      )}
                                                    </>
                                                  );
                                                })()}
                                                {/* ② 운항 문서 준비 인디케이터 — bar 하단 segmented strip (F/W/B 좌→우). 30일 뷰는 셀이 너무 좁아 의미 없으므로 숨김 */}
                                                {durationDays !== 30 && (
                                                  <div className="absolute bottom-0 left-0 right-0 h-[5px] flex pointer-events-none z-[2]">
                                                    <div
                                                      className={cn(
                                                        "flex-1",
                                                        schedule.fplId
                                                          ? "bg-success/80"
                                                          : "bg-foreground/15",
                                                      )}
                                                      title={
                                                        schedule.fplId
                                                          ? "FPL 준비됨"
                                                          : "FPL 미준비"
                                                      }
                                                    />
                                                    <div
                                                      className={cn(
                                                        "flex-1 mx-px",
                                                        schedule.wbId
                                                          ? "bg-success/80"
                                                          : "bg-foreground/15",
                                                      )}
                                                      title={
                                                        schedule.wbId
                                                          ? "W&B 준비됨"
                                                          : "W&B 미준비"
                                                      }
                                                    />
                                                    <div
                                                      className={cn(
                                                        "flex-1",
                                                        schedule.briefingSheetId
                                                          ? "bg-success/80"
                                                          : "bg-foreground/15",
                                                      )}
                                                      title={
                                                        schedule.briefingSheetId
                                                          ? "Briefing 준비됨"
                                                          : "Briefing 미준비"
                                                      }
                                                    />
                                                  </div>
                                                )}
                                                {/* 드래그 시각 툴팁은 셀 직속(외부)에서 통합 렌더링 — bar overflow-hidden 회피 */}
                                              </div>
                                            </FlightPopover>
                                            {/* ③ mission 배지 — bar 하단 중앙, 절반쯤 아래로 걸치게. bar 바깥 형제로 배치(overflow-hidden 회피).
                                                블록이 작아도 항상 표시(showText 무관). */}
                                            {(() => {
                                                const missionCode =
                                                  schedule.crew?.find(
                                                    (c) => c.crewId === empNo,
                                                  )?.mission;
                                                if (!missionCode) return null;
                                                const missionCfg =
                                                  getStatusConfig(
                                                    MISSION_TYPE,
                                                    missionCode,
                                                  );
                                                const tabBg =
                                                  MISSION_TAB_BG[
                                                    missionCode.toUpperCase()
                                                  ] ?? "";
                                                const badgeText =
                                                  missionCode.toUpperCase() ===
                                                  "DISP"
                                                    ? "D"
                                                    : missionCode;
                                                const fullLabel = statusLabel(
                                                  t,
                                                  missionCfg.label,
                                                );
                                                return (
                                                  <div
                                                    className="absolute flex justify-center z-20 pointer-events-none"
                                                    style={{
                                                      left: style.left,
                                                      width: style.width,
                                                      top: "calc(50% + 28px)",
                                                    }}
                                                  >
                                                    <Tooltip>
                                                      <TooltipTrigger asChild>
                                                        <span
                                                          className={cn(
                                                            // 블록 아래로 튀어나온 네모 탭 — 테두리는 아래쪽에만. 글자를 블록 하단 모서리에
                                                            // 바로 붙이기 위해 세로 중앙정렬 대신 글자 높이에 맞춰 컴팩트하게(빈 공간 제거).
                                                            "pointer-events-auto inline-block px-1 pb-0 rounded-b-sm text-[10px] font-bold leading-none border-0 border-b-2",
                                                            missionCfg.color,
                                                            tabBg,
                                                          )}
                                                        >
                                                          {badgeText}
                                                        </span>
                                                      </TooltipTrigger>
                                                      <TooltipContent
                                                        side="top"
                                                        hideArrow
                                                        className="bg-popover text-popover-foreground border border-border shadow-md"
                                                      >
                                                        {fullLabel}
                                                      </TooltipContent>
                                                    </Tooltip>
                                                  </div>
                                                );
                                              })()}
                                          </>
                                        );
                                      })()}
                                    </React.Fragment>
                                  );
                                })}
                              </div>
                            );
                          })}
                          {/* 근무시간 패널 — sticky right.
                      BE duty-limits (FOM 2.8.1) 의 근무시간 항목별 누적/한도 바.
                      색: 정상=success, 잔여 임박=warning, 초과=red (dutyItemTone). */}
                          {(() => {
                            const duty = dutyByEmp.get(empNo);
                            const items = dutyOnlyItems(duty?.items ?? []);
                            const r1 = (n: number) => Math.round(n * 10) / 10;
                            return (
                              <div className="sticky right-0 z-20 bg-background border-l border-b px-3 py-2 flex items-center">
                                <div className="space-y-1.5 w-full">
                                  {items.length === 0 ? (
                                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                      {dutyLimitsSummary.isLoading ? "…" : "—"}
                                    </span>
                                  ) : (
                                    items.map((item, idx) => {
                                      const used = item.usedHours ?? 0;
                                      const limit = item.limitHours ?? 0;
                                      const remaining =
                                        item.remainingHours ??
                                        Math.max(limit - used, 0);
                                      const tone = dutyItemTone(
                                        used,
                                        limit,
                                        item.exceeded === true,
                                      );
                                      const width =
                                        limit > 0
                                          ? Math.min((used / limit) * 100, 100)
                                          : 0;
                                      return (
                                        <div
                                          key={`${item.category ?? ""}-${item.window ?? ""}-${idx}`}
                                          className="space-y-0.5"
                                        >
                                          <div className="flex items-center justify-between gap-1">
                                            <span className="text-xs text-muted-foreground truncate">
                                              {item.window}
                                            </span>
                                            <span
                                              className={cn(
                                                "font-mono text-xs tabular-nums whitespace-nowrap",
                                                // 근무 한도 초과=destructive
                                                tone === "exceeded"
                                                  ? "text-destructive font-semibold"
                                                  : "text-foreground",
                                              )}
                                            >
                                              {r1(used)}/{r1(limit)}h
                                            </span>
                                          </div>
                                          <Tooltip>
                                            <TooltipTrigger asChild>
                                              <div className="flex h-1.5 rounded-full bg-muted overflow-hidden cursor-help">
                                                <div
                                                  className={DUTY_TONE_BAR[tone]}
                                                  style={{ width: `${width}%` }}
                                                />
                                              </div>
                                            </TooltipTrigger>
                                            <TooltipContent
                                              side="top"
                                              hideArrow
                                              className="bg-popover text-popover-foreground border border-border shadow-md"
                                            >
                                              <div className="space-y-0.5 text-xs tabular-nums">
                                                <p className="font-medium">
                                                  {item.category} · {item.window}
                                                </p>
                                                <p>
                                                  {t({ ko: "누적", en: "Used" })}{" "}
                                                  {r1(used)}h /{" "}
                                                  {t({ ko: "한도", en: "Limit" })}{" "}
                                                  {r1(limit)}h
                                                </p>
                                                <p
                                                  className={
                                                    // 근무 한도 초과=destructive
                                                    tone === "exceeded"
                                                      ? "text-destructive font-medium"
                                                      : ""
                                                  }
                                                >
                                                  {item.exceeded
                                                    ? t({
                                                        ko: "한도 초과",
                                                        en: "Exceeded",
                                                      })
                                                    : `${t({ ko: "잔여", en: "Rem." })} ${r1(remaining)}h`}
                                                </p>
                                              </div>
                                            </TooltipContent>
                                          </Tooltip>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </>
                      )}
                    </React.Fragment>
                  );
                });
              })()}
            </div>
          </div>
          </ScrollArea>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent md:hidden" aria-hidden />
        </div>
      )}
    </div>
  );
}

export { getBarStyles };
