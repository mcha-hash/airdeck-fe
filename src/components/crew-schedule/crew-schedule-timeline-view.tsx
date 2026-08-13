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
  Undo2,
  Check,
  GripVertical,
  AlertTriangle,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { cn } from "@/lib/utils";
import {
  REST_MINUTES,
  restWindowMinutes,
  restHoursLabel,
  type RestWindowMin,
} from "@/lib/crew-rest";
import { computeStagedArrowPath } from "@/lib/crew-schedule-staged-arrow";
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
import { collectTripChains, collectTripLegs } from "@/lib/trip-legs";
import {
  mergePendingEdit,
  effectiveCrewIds,
  type PendingEdit,
} from "@/lib/crew-schedule-pending-edit";
import { barSelectionKey, toggleBarSelection } from "@/lib/crew-schedule-selection";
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
import { L } from "@/lib/i18n/common";

// 휴식 앵커 옵션 — 셀은 이미 (크루, 날짜) 단일 스코프라 그룹 키는 상수 하나면 충분.
// (커넥터는 BE 정본 tripId 기준인 collectTripChains 로 분리됨)
const CELL_CONNECTOR_OPTS = { keyOf: () => ["_"] } as const;

// 휴식 라벨 겹침 판정용 — 1일치(1440분) 셀의 대략적 렌더 폭(px). 그리드가
// `repeat(days.length, 1fr)` 이라 durationDays 가 커질수록 같은 폭을 더 많은
// 날짜가 나눠 가져 셀이 좁아진다. 정확한 실측 대신 durationDays 별 대표값을 쓴다
// (30일 뷰는 라벨 자체를 렌더하지 않으므로 값 불필요).
const CELL_WIDTH_PX_BY_DURATION: Record<number, number> = {
  1: 900,
  3: 300,
  7: 90,
};
// "N.N시간 휴식" 라벨 텍스트의 실측 폭 근사치(px).
const REST_LABEL_WIDTH_PX = 50;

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
// 하단 floating 바(스테이징) 공용 frosted-glass 스타일 — 기단 스케줄과 동일.
// Tailwind bg 토큰과 specificity 충돌을 피해 inline style 로 지정.
const FLOATING_BAR_STYLE: React.CSSProperties = {
  backgroundColor: "color-mix(in oklch, var(--popover) 82%, transparent)",
  backdropFilter: "blur(16px) saturate(160%)",
  WebkitBackdropFilter: "blur(16px) saturate(160%)",
};

// 그룹(멀티선택) 이동 멤버 — 시각-only 동시 shift 대상. 기단(fleet-schedule-timeline-view)과
// 동일 개념이나, 크루는 같은 스케줄이 여러 크루 행(PIC/SIC)에 걸쳐 그려지므로 행 재배정은
// 지원하지 않는다 — hatecrew·휴식·role 매칭까지 그룹 단위로 검증하는 것은 과도한 범위라
// 시각 이동만 그룹으로 지원한다(§ 보고서 참고).
interface GroupMember {
  scheduleId: string;
  empNo: string; // 선택 시점에 그려져 있던 크루 행 — 시각만 이동하므로 행은 불변
  origStartMin: number;
  duration: number;
  dateStr: string;
  minStart: number;
  maxStart: number;
}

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
  // 멀티선택 그룹 이동 — true 면 members 전체를 deltaMin 만큼 동시 이동 (기단과 동일 개념).
  isGroup: boolean;
  members: GroupMember[];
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
  // 확정 전 대기 편집 — drop 즉시 저장하지 않고 여기 쌓았다가 "변경 확정" 으로 일괄 반영한다
  // (운항스케줄의 staging→확정 컨벤션과 동일 취지). 같은 스케줄을 다시 끌면 덮어쓴다.
  // swap 은 이미 pendingSwap + 확인 모달로 staging 되어 있어 이 목록을 타지 않는다.
  const [pendingEdits, setPendingEdits] = React.useState<PendingEdit[]>([]);
  const [committing, setCommitting] = React.useState(false);
  // Ctrl/⌘+클릭 멀티선택 — 선택된 바들을 한 번에 시각 이동(그룹 드래그). drag 동안 변경되지 않음.
  // 키는 barSelectionKey(scheduleId, empNo) — 같은 스케줄이 PIC/SIC 행에 걸쳐 그려지므로
  // "바" 단위(스케줄+행)로 구분한다 (기단은 스케줄:기체 1:1 이라 scheduleId 만으로 충분했음).
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set(),
  );

  // 하단 floating 바 위치 — null 이면 기본(하단 중앙), 그립으로 옮기면 좌표(fixed) 고정. (기단과 동일)
  const barRef = React.useRef<HTMLDivElement>(null);
  const [barPos, setBarPos] = React.useState<{
    left: number;
    top: number;
  } | null>(null);
  const [barDragging, setBarDragging] = React.useState(false);
  const barDragRef = React.useRef<{
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
  } | null>(null);

  // staging ghost → 새 위치 연결 화살표 — 그리드 위 SVG 오버레이에 DOM 측정 좌표로 렌더.
  const gridRef = React.useRef<HTMLDivElement>(null);
  const arrowSvgRef = React.useRef<SVGSVGElement>(null);
  const [arrowLines, setArrowLines] = React.useState<
    { id: string; d: string }[]
  >([]);

  // 미확정 스테이징 변경이 있으면 새로고침/탭 닫기/하드 네비게이션 시 브라우저 경고. (기단과 동일)
  React.useEffect(() => {
    if (pendingEdits.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [pendingEdits.length]);

  // floating 바 그립 드래그 — 화면 안으로 8px 여백 클램프. (기단과 동일)
  React.useEffect(() => {
    if (!barDragging) return;
    const onMove = (e: MouseEvent) => {
      const d = barDragRef.current;
      if (!d) return;
      const el = barRef.current;
      const w = el?.offsetWidth ?? 0;
      const h = el?.offsetHeight ?? 0;
      const left = Math.max(
        8,
        Math.min(window.innerWidth - w - 8, d.origLeft + (e.clientX - d.startX)),
      );
      const top = Math.max(
        8,
        Math.min(window.innerHeight - h - 8, d.origTop + (e.clientY - d.startY)),
      );
      setBarPos({ left, top });
    };
    const onUp = () => setBarDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [barDragging]);

  const startBarDrag = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    barDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
    };
    // 기본 위치(translate 기반)에서 좌표 고정으로 전환 — 현재 rect 로 초기화해 튐 방지.
    setBarPos({ left: rect.left, top: rect.top });
    setBarDragging(true);
    e.preventDefault();
  };
  const [pendingSwap, setPendingSwap] = React.useState<{
    scheduleAId: string;
    scheduleBId: string;
    crewX: string;
    crewY: string;
    role: string;
    /** 비차단 경고 사유(휴식 부족 등) — drag.hoverWarn 을 이관해 다이얼로그에서 보여준다 */
    warn: string;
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

    // 임무(mission)는 role 과 별개 축이라 재배정 시 명시하지 않으면 유실된다.
    // 각자 기존 배정의 mission 을 그대로 들고 이동한다.
    const missionX = (schedA.crew ?? []).find((c) => c.crewId === crewX)
      ?.mission;
    const missionY = (schedB.crew ?? []).find((c) => c.crewId === crewY)
      ?.mission;

    try {
      // 제거 우선 — 더블부킹 회피
      await removeCrew(scheduleAId, crewX);
      await removeCrew(scheduleBId, crewY);
      await assignCrew(scheduleBId, {
        crewId: crewX,
        role,
        mission: missionX ?? null,
      });
      await assignCrew(scheduleAId, {
        crewId: crewY,
        role,
        mission: missionY ?? null,
      });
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

    // Ctrl/⌘+클릭 — 드래그/팝오버 대신 멀티선택 토글 (기단과 동일 패턴).
    // 이어지는 click 은 suppressClickRef 로 억제 — 해제는 onClickCapture(원샷)에서.
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIds((prev) =>
        toggleBarSelection(prev, barSelectionKey(schedule.id!, crewEmpNo)),
      );
      suppressClickRef.current = true;
      return;
    }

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

    // 선택된 바(2건 이상)를 잡으면 그룹 이동(시각-only, 행 재배정 없음). 그 외엔 단일 드래그 + 선택 해제.
    const selfKey = barSelectionKey(schedule.id, crewEmpNo);
    const isGroupDrag = selectedIds.has(selfKey) && selectedIds.size > 1;
    const members: GroupMember[] = [];
    if (isGroupDrag) {
      for (const key of selectedIds) {
        const [mScheduleId, mEmpNo] = key.split("::");
        if (!mScheduleId || !mEmpNo) continue;
        const s = effectiveSchedules.find((x) => x.id === mScheduleId);
        if (!s) continue;
        const mDate = s.flightDate ?? "";
        if (isScheduleLocked(s, mDate)) continue; // 잠긴 멤버는 제외
        const { startMinutes: ms, durationMinutes: dm } = getBarStyles(s);
        const mToday = mDate === todayStr;
        members.push({
          scheduleId: mScheduleId,
          empNo: mEmpNo,
          origStartMin: ms,
          duration: dm,
          dateStr: mDate,
          minStart: mToday
            ? Math.ceil(currentMinutesOfDay() / SNAP_MIN) * SNAP_MIN
            : 0,
          maxStart: 1440 - dm,
        });
      }
    } else if (!selectedIds.has(selfKey) && selectedIds.size > 0) {
      setSelectedIds(new Set());
    }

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
      isGroup: isGroupDrag && members.length > 1,
      members: isGroupDrag ? members : [],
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
            // 스테이징 중에는 swap(확인 즉시 BE 반영)을 비활성 — 먼저 확정/취소가 필요. (기단과 동일)
            // 여기서만 막는다 — 최상단에서 막으면 스테이징된 바의 재조정 드래그까지 차단된다.
            if (pendingEdits.length > 0) {
              return {
                invalid: true,
                reason: t({
                  ko: "대기 중인 변경을 확정/취소한 뒤 교환할 수 있습니다.",
                  en: "Confirm or discard pending changes before swapping.",
                }),
                swapTargetId: null,
              };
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
      // 서버 원본이 아니라 pendingEdits 를 얹은 유효 크루 목록 기준으로 판정한다 — 안 그러면
      // A→B 로 옮긴(미확정) 뒤 B→A 로 되돌릴 때 stale 한 A 배정과 충돌해 되돌리기가 막힌다.
      if (hoverEmpNo !== drag.origCrewEmpNo) {
        const schedule = safeSchedules.find((s) => s.id === drag.scheduleId);
        const origCrewIds = (schedule?.crew ?? [])
          .map((c) => c.crewId)
          .filter((id): id is string => !!id);
        const alreadyAssigned = effectiveCrewIds(
          drag.scheduleId,
          origCrewIds,
          pendingEdits,
        ).includes(hoverEmpNo);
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

      // 동승금지(hatecrew) — 새로 들어오는 크루 vs 이 편에 "남는" 크루.
      // newCrewIds 는 이미 원본 제거 + hover 추가된 post-move 구성이라, hoverEmpNo 자신만
      // 빼면 잔류 크루 집합이 된다(자기 자신·제거될 원본 제외가 자동 충족).
      // 행 이동일 때만 검사 — 순수 시각 이동은 크루 구성이 그대로라 기존 위반으로 조작을 막지 않는다.
      // BE 가 409 SCH_032 로 최종 차단하므로 hard(invalid) 로 둔다 — 통과시키면 일괄 확정에서 부분 실패.
      if (hoverEmpNo && hoverEmpNo !== drag.origCrewEmpNo) {
        const entrantHates = new Set(
          safeCrew.find((c) => c.employeeNo === hoverEmpNo)?.hatecrew ?? [],
        );
        let conflictWith: string | null = null;
        for (const other of newCrewIds) {
          if (!other || other === hoverEmpNo) continue;
          const otherHates =
            safeCrew.find((c) => c.employeeNo === other)?.hatecrew ?? [];
          // 저장은 단방향이라 양방향 모두 확인 (schedule-crew-tab 과 동일 규칙)
          if (entrantHates.has(other) || otherHates.includes(hoverEmpNo)) {
            conflictWith = other;
            break;
          }
        }
        if (conflictWith) {
          return {
            invalid: true,
            reason: t({
              ko: `동승금지 — ${crewNameOf(hoverEmpNo)} 는 ${crewNameOf(conflictWith)} 와 같은 편에 배정할 수 없습니다.`,
              en: `Pairing blocked — ${crewNameOf(hoverEmpNo)} cannot be assigned with ${crewNameOf(conflictWith)}.`,
            }),
            swapTargetId: null,
          };
        }
      }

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

      // ── 그룹(멀티선택) 이동: 동시 shift ── 기단과 동일하게 공유 deltaMin 을 모든 멤버
      // 허용범위의 교집합으로 클램프한다. 행 재배정은 지원하지 않으므로(§ 보고서) 각 멤버는
      // 자기 원래 행·날짜에 그대로 머문다 — 하드 충돌(같은 크루의 다른 운항 겹침)만 검사.
      if (drag.isGroup) {
        let lo = -Infinity;
        let hi = Infinity;
        for (const m of drag.members) {
          lo = Math.max(lo, m.minStart - m.origStartMin);
          hi = Math.min(hi, m.maxStart - m.origStartMin);
        }
        const groupDelta = Math.max(lo, Math.min(hi, snapped));
        const moved = drag.moved || Math.abs(dx) > DRAG_THRESHOLD_PX;

        const memberIds = new Set(drag.members.map((m) => m.scheduleId));
        let invalid = false;
        for (const m of drag.members) {
          const ns = m.origStartMin + groupDelta;
          const ne = ns + m.duration;
          // safeSchedules(원본) 기준 — effectiveSchedules 는 매 렌더 새 배열이라 이 effect 의
          // dependency 로 넣으면 매 렌더 재구독된다. 대상 크루 id 목록은 스테이징에 영향받지
          // 않는 값이라 원본으로 충분하다.
          const memberSchedule = safeSchedules.find(
            (x) => x.id === m.scheduleId,
          );
          const crewIds = (memberSchedule?.crew ?? [])
            .map((c) => c.crewId)
            .filter((id): id is string => !!id);
          for (const cid of crewIds) {
            const daySchedules = schedulesByCrew[cid]?.[m.dateStr] ?? [];
            for (const s of daySchedules) {
              if (!s.id || memberIds.has(s.id)) continue;
              if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
              const etd = timeToMinutes(formatLocalTime(s.etd));
              const eta = timeToMinutes(formatLocalTime(s.eta));
              if (overlaps(ns, ne, etd, eta)) {
                invalid = true;
                break;
              }
            }
            if (invalid) break;
          }
          if (invalid) break;
        }
        const reason = invalid
          ? t({
              ko: "다른 운항과 시간이 겹칩니다.",
              en: "Overlaps another flight.",
            })
          : "";

        if (
          groupDelta === drag.deltaMin &&
          moved === drag.moved &&
          invalid === drag.hoverInvalid
        ) {
          return;
        }
        setDrag((prev) =>
          prev
            ? {
                ...prev,
                deltaMin: groupDelta,
                moved,
                previewStartMin: prev.origStartMin + groupDelta,
                hoverInvalid: invalid,
                hoverReason: reason,
              }
            : prev,
        );
        return;
      }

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

      // ── 그룹 이동 확정: 멤버 전체를 deltaMin 만큼 시각 이동 후 일괄 대기(pending)에 병합 ──
      // 연결편 전파(collectTripLegs)는 하지 않는다 — 그룹 멤버끼리 트립이 겹치면 레그 집합이
      // 뒤섞여 더 복잡해지므로, 그룹 이동은 선택한 스케줄 자신만 옮긴다(§ 보고서).
      if (drag.isGroup) {
        if (drag.deltaMin === 0 || drag.hoverInvalid) {
          setDrag(null);
          return;
        }
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        setPendingEdits((prev) => {
          let next = prev;
          for (const m of drag.members) {
            const base = safeSchedules.find((s) => s.id === m.scheduleId);
            const targetOrigStartMin = base
              ? timeToMinutes(formatLocalTime(base.etd))
              : m.origStartMin;
            next = mergePendingEdit(next, {
              scheduleId: m.scheduleId,
              dayDateStr: m.dateStr,
              origCrewEmpNo: m.empNo,
              origRole: "", // 크루 변경 없음 — commit 시 role 미사용
              hoverEmpNo: m.empNo,
              crewChanged: false,
              previewStartMin: m.origStartMin + drag.deltaMin,
              duration: m.duration,
              targetOrigStartMin,
              label: base?.callsign || base?.scheduleNo || m.scheduleId,
              legIds: [m.scheduleId],
            });
          }
          return next;
        });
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
      // swap 은 확인 다이얼로그에서 경고를 보여주므로 여기서 toast 를 띄우지 않는다(중복 방지).
      if (drag.hoverWarn && !drag.hoverSwapTargetId) {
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
          warn: drag.hoverWarn,
        });
        setDrag(null);
        return;
      }

      // 즉시 저장하지 않고 대기 목록에 담는다 — 확정은 툴바의 "변경 확정" 에서 일괄 수행.
      // 같은 스케줄, 또는 같은 트립의 다른 레그를 다시 끌어도 트립당 편집 1건으로 병합한다
      // (mergePendingEdit) — origStartMin 은 항상 서버 원본(target)에서 새로 구한다.
      {
        const target = safeSchedules.find((s) => s.id === drag.scheduleId);
        // 연결편 전 구간에 전파 — 승무원 탭·기단 미니배정과 동일하게 BE 정본
        // tripId(collectTripLegs) 기준. 휴리스틱은 전파에 쓰지 않는다.
        const tripLegs = target ? collectTripLegs(safeSchedules, target) : [];
        const legIds =
          tripLegs.length > 1
            ? tripLegs.map((l) => l.id).filter((id): id is string => !!id)
            : [drag.scheduleId];
        const targetOrigStartMin = target
          ? timeToMinutes(formatLocalTime(target.etd))
          : drag.origStartMin;

        // 델타 클램프 — trip 전 구간이 같은 델타로 밀리므로, 어느 한 레그라도
        // 셀 범위(0~1440분)를 벗어나면 그 레그 바가 화면 밖으로 튄다.
        // 전 레그의 여유분 중 가장 빡빡한 값으로 델타를 제한한다.
        let minDelta = -Infinity;
        let maxDelta = Infinity;
        for (const legId of legIds) {
          const leg = safeSchedules.find((s) => s.id === legId);
          if (!leg) continue;
          const legStart = timeToMinutes(formatLocalTime(leg.etd));
          const legEnd = timeToMinutes(formatLocalTime(leg.eta));
          minDelta = Math.max(minDelta, -legStart);
          maxDelta = Math.min(maxDelta, 1440 - legEnd);
        }
        const rawDelta = drag.previewStartMin - targetOrigStartMin;
        const delta = Number.isFinite(minDelta)
          ? Math.min(Math.max(rawDelta, minDelta), maxDelta)
          : rawDelta;

        setPendingEdits((prev) =>
          mergePendingEdit(prev, {
            scheduleId: drag.scheduleId,
            dayDateStr: drag.dayDateStr,
            origCrewEmpNo: drag.origCrewEmpNo,
            origRole: drag.origRole,
            hoverEmpNo: drag.hoverEmpNo,
            crewChanged,
            previewStartMin: targetOrigStartMin + delta,
            duration: drag.duration,
            targetOrigStartMin,
            label: target?.callsign || target?.scheduleNo || drag.scheduleId,
            legIds,
          }),
        );
      }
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
    safeSchedules,
    pendingEdits.length,
    t,
    isScheduleLocked,
    setPendingSwap,
  ]);

  // 원본 자국 → 대기 바 곡선 화살표. 두 앵커가 서로 다른 행·다른 날짜 셀에 있어 CSS 만으로는
  // 이을 수 없다 → 실제 DOM 위치를 재서 뷰포트 좌표계 SVG(fixed)로 그린다.
  // 스크롤·리사이즈 시 다시 잰다(capture 로 내부 스크롤 컨테이너까지 포착).
  React.useEffect(() => {
    const svg = arrowSvgRef.current;
    const grid = gridRef.current;
    if (!svg || !grid || pendingEdits.length === 0) {
      setArrowLines([]);
      return;
    }
    const compute = () => {
      const svgRect = svg.getBoundingClientRect();
      const lines: { id: string; d: string }[] = [];
      // 전파된 레그마다 자기 화살표를 갖는다 — 어느 구간이 함께 옮겨지는지 보이게.
      // legId 는 반드시 유일해야 한다 — 편집이 여러 건이면 같은 트립 레그가 중복될 수 있고,
      // 그러면 렌더 시 React key 가 충돌해 화살표가 통째로 사라진다(실측으로 확인).
      const uniqueLegIds = [
        ...new Set(
          pendingEdits.flatMap((e) =>
            e.nextCrewEmpNo !== e.origCrewEmpNo ? e.legIds : [e.scheduleId],
          ),
        ),
      ];
      for (const p of uniqueLegIds.map((legId) => ({ scheduleId: legId }))) {
        const ghostEl = grid.querySelector(
          `[data-staged-ghost="${CSS.escape(p.scheduleId)}"]`,
        );
        const barEl = grid.querySelector(
          `[data-staged-bar="${CSS.escape(p.scheduleId)}"]`,
        );
        if (!ghostEl || !barEl) continue;
        const gr = ghostEl.getBoundingClientRect();
        const br = barEl.getBoundingClientRect();
        // svg 기준 상대좌표로 변환해 순수 함수(crew-schedule-staged-arrow)에 넘긴다 —
        // 경계점 계산·겹침 뒤집힘 보정 로직은 DOM 없이 테스트 가능하도록 그쪽에 있다.
        const d = computeStagedArrowPath(
          {
            left: gr.left - svgRect.left,
            top: gr.top - svgRect.top,
            width: gr.width,
            height: gr.height,
          },
          {
            left: br.left - svgRect.left,
            top: br.top - svgRect.top,
            width: br.width,
            height: br.height,
          },
        );
        if (!d) continue; // 거의 제자리면 화살표가 지저분하기만 하다
        lines.push({ id: p.scheduleId, d });
      }
      setArrowLines(lines);
    };
    // 이 effect 는 커밋 직후 실행돼 아직 새 위치가 레이아웃에 반영되기 전일 수 있다.
    // (증상: 드롭 직후엔 화살표가 엉뚱하게 그려지고, 다른 곳을 클릭해 리렌더가 한 번
    //  더 일어나야 제대로 보임.) 페인트 이후로 미뤄 실제 좌표를 잰다.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(compute);
    });

    // 바 위치 변화는 grid 크기를 바꾸지 않아 ResizeObserver 만으로는 안 잡힌다.
    // 셀 접기·필터·스크롤까지 포착하려면 DOM 변화와 스크롤도 함께 본다.
    const ro = new ResizeObserver(compute);
    ro.observe(grid);
    const mo = new MutationObserver(compute);
    mo.observe(grid, {
      subtree: true,
      // childList 필수 — 앵커(고스트·바)는 리렌더에서 "새 노드로 추가" 되므로
      // 속성 변경만 보면 두 번째 이후 레그의 앵커 등장을 놓쳐 화살표가 1개만 남는다(실측 확인).
      childList: true,
      attributes: true,
      attributeFilter: ["style", "data-staged-bar", "data-staged-ghost"],
    });
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [pendingEdits, durationDays, collapsedGroups, showOnlyWithFlights]);

  // 대기 편집 일괄 확정 — 편집당 (크루 재배정 → 시각 변경) 순차 실행, 부분 실패를 집계해 보고한다.
  // 운항스케줄의 일괄 확정(schedule-list-panel) 과 동일하게 진행 토스트를 in-place 갱신한다.
  const commitPendingEdits = async () => {
    const edits = pendingEdits;
    if (edits.length === 0 || committing) return;
    setCommitting(true);
    let ok = 0;
    const failedIds = new Set<string>();

    for (const e of edits) {
      const crewChanged = e.nextCrewEmpNo !== e.origCrewEmpNo;
      const timeChanged = e.nextStartMin !== e.origStartMin;
      try {
        if (crewChanged) {
          // assign 을 먼저 — BE 가 충돌 거부하면 원본이 그대로 남아 일관성이 유지된다.
          // 연결편이면 전 구간에 전파 — 레그마다 mission 이 다를 수 있어 레그별로 조회한다.
          // (mission 은 role 과 별개 축이라 명시하지 않으면 재배정 시 유실된다.)
          for (const legId of e.legIds) {
            const legCrew = safeSchedules.find((s) => s.id === legId)?.crew;
            const prevAssign = legCrew?.find(
              (c) => c.crewId === e.origCrewEmpNo,
            );
            // 원 승무원이 없는 레그는 건너뛴다(이미 다른 사람이 맡은 구간).
            if (!prevAssign) continue;
            // 목적지 승무원이 이미 그 레그에 있으면 assign 은 BE 가 중복 거부하므로 생략.
            const alreadyThere = legCrew?.some(
              (c) => c.crewId === e.nextCrewEmpNo,
            );
            if (!alreadyThere) {
              await assignCrew(legId, {
                crewId: e.nextCrewEmpNo,
                role: e.role,
                mission: prevAssign.mission ?? null,
              });
            }
            await removeCrew(legId, e.origCrewEmpNo);
          }
        }
        if (timeChanged) {
          // 시각은 끈 레그에만 반영 — 연결편이라도 한 구간만 조정하는 운항이 있다.
          // BE 가 PUT 을 전체 교체로 처리하므로 기존 필드를 모두 보존해야 한다.
          // 누락 시 FK unlink(reservationContractId 등) / 필수 필드 null 로 500.
          const leg = safeSchedules.find((s) => s.id === e.scheduleId);
          if (!leg) throw new Error(`schedule not found: ${e.scheduleId}`);
          await updateMutation.mutateAsync({
            id: e.scheduleId,
            body: {
              aircraftId: leg.aircraftId ?? "",
              departureHeliportId: leg.departureHeliportId ?? "",
              arrivalHeliportId: leg.arrivalHeliportId ?? "",
              flightDate: leg.flightDate ?? "",
              callsign: leg.callsign || undefined,
              routeDescription: leg.routeDescription || undefined,
              memo: leg.memo || undefined,
              reservationContractId: leg.reservationContractId ?? undefined,
              etd: parseLocalTime(minutesToTimeStr(e.nextStartMin)),
              eta: parseLocalTime(
                minutesToTimeStr(e.nextStartMin + e.duration),
              ),
            },
          });
        }
        ok += 1;
      } catch (err) {
        console.error("[crew-timeline commit] failed", e.scheduleId, err);
        if (err instanceof ApiError) {
          console.error("[crew-timeline commit] BE response", {
            status: err.status,
            message: err.message,
            body: err.body,
          });
        }
        failedIds.add(e.scheduleId);
      } finally {
        // assign/remove 는 직접 호출이라 invalidate 가 자동으로 걸리지 않는다 — 수동 무효화.
        qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
        qc.invalidateQueries({ queryKey: scheduleKeys.detail(e.scheduleId) });
        qc.invalidateQueries({ queryKey: scheduleKeys.crews(e.scheduleId) });
      }
    }

    // 성공 건만 제거하고 실패 건은 스테이징에 남겨 재시도 가능하게 한다. (기단과 동일)
    setPendingEdits((prev) => prev.filter((p) => failedIds.has(p.scheduleId)));
    setCommitting(false);

    if (failedIds.size === 0) {
      toast.success(
        t({
          ko: `${ok}건의 변경이 저장되었습니다.`,
          en: `Saved ${ok} change${ok === 1 ? "" : "s"}.`,
        }),
      );
    } else {
      toast.error(
        t({
          ko: `${ok}건 저장, ${failedIds.size}건 실패. 실패 건은 남아 있습니다.`,
          en: `${ok} saved, ${failedIds.size} failed. Failed changes remain staged.`,
        }),
      );
    }
  };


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

  // 확정 대기 편집을 얹은 "시뮬레이션 보드" — 기단 스케줄의 effectiveSchedules 와 동일 구조.
  // 시각은 스케줄 속성이라 이 편이 걸린 모든 행에, 크루 변경은 crew[] 안의 해당 배정에만 적용된다.
  // (종전처럼 행 배열에서 원소를 옮기면 한 행만 사본으로 바뀌고 동승 행은 원본 참조를 봐서
  //  부기장 바가 옛 시각에 그대로 남는 불일치가 났다.)
  // ⚠ 커밋 경로는 반드시 safeSchedules 를 봐야 한다 — 여기선 origCrewEmpNo 가 이미 치환돼
  //   mission 보존 lookup 과 removeCrew 대상이 사라진다.
  const effectiveSchedules =
    pendingEdits.length === 0
      ? safeSchedules
      : safeSchedules.map((s) => {
          // 크루 변경은 legIds 전 구간에, 시각 변경은 드래그한 편에만 적용된다.
          const p = s.id
            ? pendingEdits.find((x) => x.legIds.includes(s.id!))
            : undefined;
          if (!p) return s;
          const next = { ...s };
          // 시각은 끈 레그에만 적용한다 — 연결편이라도 한 구간만 지연·조정하는
          // 운항이 실제로 있으므로 전 구간을 강제로 밀지 않는다.
          if (p.scheduleId === s.id && p.nextStartMin !== p.origStartMin) {
            next.etd = parseLocalTime(minutesToTimeStr(p.nextStartMin));
            next.eta = parseLocalTime(
              minutesToTimeStr(p.nextStartMin + p.duration),
            );
          }
          if (p.nextCrewEmpNo !== p.origCrewEmpNo) {
            // ScheduleCrew 는 crewId(=employeeNo 자연키)만 갖고 이름은 crew 마스터에서
            // 조인해 쓰므로, crewId 만 갈아끼우면 표시 이름도 자동으로 따라온다.
            next.crew = (s.crew ?? []).map((c) =>
              c.crewId === p.origCrewEmpNo
                ? { ...c, crewId: p.nextCrewEmpNo }
                : c,
            );
          }
          return next;
        });

  // 대기 편집의 "원래 위치" 자국 — 전파된 레그까지 각각. 서버 값(safeSchedules) 기준으로
  // 셀·좌표를 잡고, 각 레그가 자기 화살표의 출발 앵커가 된다.
  const stagedGhosts: {
    legId: string;
    empNo: string;
    dateStr: string;
    startMin: number;
    duration: number;
  }[] = [];
  for (const p of pendingEdits) {
    // 실제로 자리가 바뀌는 레그만 자국을 남긴다 — 크루 변경이면 trip 전 구간,
    // 시각만 바뀌었으면 끈 레그 하나.
    const movedLegIds =
      p.nextCrewEmpNo !== p.origCrewEmpNo ? p.legIds : [p.scheduleId];
    for (const legId of movedLegIds) {
      const orig = safeSchedules.find((s) => s.id === legId);
      const date = orig?.flightDate ?? "";
      if (!orig || !date) continue;
      // 그 레그에 실제로 원 승무원이 배정돼 있어야 자국을 그린다.
      if (!(orig.crew ?? []).some((c) => c.crewId === p.origCrewEmpNo)) continue;
      const startMin = timeToMinutes(formatLocalTime(orig.etd));
      const endMin = timeToMinutes(formatLocalTime(orig.eta));
      stagedGhosts.push({
        legId,
        empNo: p.origCrewEmpNo,
        dateStr: date,
        startMin,
        duration: Math.max(endMin - startMin, 1),
      });
    }
  }

  effectiveSchedules.forEach((s) => {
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
  // 확정 대기 편집의 "원래 승무원" 행은 운항이 0건이 되어도 반드시 남긴다.
  // 그 행에 원본 자국(고스트)을 그려야 하고, 그게 화살표의 출발 앵커이기 때문.
  // (그 편이 유일한 운항이던 승무원은 행째 사라져 자국도 화살표도 없어졌다.)
  const stagedOriginCrew = new Set(
    pendingEdits.map((p) => p.origCrewEmpNo).filter(Boolean),
  );
  const visibleCrew = showOnlyWithFlights
    ? sortedCrew.filter(
        (m) =>
          stagedOriginCrew.has(m.employeeNo ?? "") ||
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

  // 화면에 실제로 그려지는 크루의 근무시간 법정 한도 — BE duty-limits (FOM 2.8.1) fan-out.
  // 클라이언트 추정 폐기: 누적·한도·초과 모두 BE 권위값. employeeNo → DutyLimitResponse 매핑.
  // 소비처가 행 단위(visibleCrew 행의 empNo)뿐이라, 인원 수만큼 병렬 GET 이 나가는 fan-out 을
  // safeCrew 전체가 아닌 visibleCrew 로 좁힌다.
  const dutyEmpNos = visibleCrew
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
  // 교환 확인 다이얼로그의 "현재 / 교환 후" 칸 — 편명·상태·노선·기체·시각을 한 번에 보여준다.
  // AlertDialogDescription 이 <p> 로 렌더되므로 phrasing content(span)만으로 조립한다.
  const renderSwapFlightChip = (s: Schedule) => (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="truncate font-mono text-xs text-foreground">
          {s.callsign || s.scheduleNo || s.id}
        </span>
        <StatusBadge config={SCHEDULE_STATUS} value={s.status} />
      </span>
      <span className="truncate text-xs text-muted-foreground">
        {s.departureHeliportId ?? "-"} → {s.arrivalHeliportId ?? "-"}
      </span>
      <span className="text-xs tabular-nums text-muted-foreground">
        {s.aircraftId ?? "-"} · {formatLocalTime(s.etd)}–
        {formatLocalTime(s.eta)}
      </span>
    </span>
  );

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
      className="w-full h-full flex flex-col space-y-4 @container"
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
              {/* 같은 두 스케줄이 두 사람 사이에서 자리를 맞바꾼다는 것을
                  "현재 → 교환 후" 2열 표로 드러낸다(화살표 2줄보다 관계가 명확). */}
              <span className="grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-2 text-xs">
                <span aria-hidden="true" />
                <span className="font-medium text-muted-foreground">
                  {t({ ko: "현재", en: "Before" })}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                  <ArrowRight className="h-3 w-3" />
                  {t({ ko: "교환 후", en: "After" })}
                </span>

                <span className="self-center text-sm font-semibold text-foreground">
                  {swapCrewXName}
                </span>
                {renderSwapFlightChip(swapSchedA)}
                {renderSwapFlightChip(swapSchedB)}

                <span className="self-center text-sm font-semibold text-foreground">
                  {swapCrewYName}
                </span>
                {renderSwapFlightChip(swapSchedB)}
                {renderSwapFlightChip(swapSchedA)}
              </span>

              {/* 휴식 부족 등 비차단 경고 — 종전엔 drop 시 toast 로만 스쳐 지나갔다. */}
              {pendingSwap?.warn && (
                <span className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning/10 px-2.5 py-2 text-xs text-warning">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0">{pendingSwap.warn}</span>
                </span>
              )}
            </span>
          ) : (
            ""
          )
        }
        type={pendingSwap?.warn ? "warning" : "info"}
        confirmText={t({ ko: "교환", en: "Swap" })}
        cancelText={t(L.cancel)}
        onConfirm={handleConfirmSwap}
      />

      {/* 하단 floating 바 — 선택/스테이징. 기본은 화면 하단 중앙, 그립으로 자유 이동 가능.
          팝오버와 동일한 반투명+blur 로 표시. 빈 영역은 pointer-events-none 로 타임라인 조작 통과.
          (기단 fleet-schedule-timeline-view 와 동일 구조 — 선택 바 + 스테이징 바를 세로 스택) */}
      {!readOnly && (selectedIds.size > 0 || pendingEdits.length > 0) && (
        <div
          ref={barRef}
          className={cn(
            "pointer-events-none fixed z-50 flex flex-col items-center gap-2",
            barPos ? "" : "bottom-6 left-1/2 -translate-x-1/2",
          )}
          style={barPos ? { left: barPos.left, top: barPos.top } : undefined}
        >
          {selectedIds.size > 0 && (
            <div
              className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-primary/25 pl-1 pr-3 py-2 shadow-lg"
              style={FLOATING_BAR_STYLE}
              data-testid="crew-timeline-selection-bar"
            >
              <span
                onMouseDown={startBarDrag}
                title={t({ ko: "드래그하여 이동", en: "Drag to move" })}
                className={cn(
                  "flex items-center px-1 text-muted-foreground/50 hover:text-muted-foreground select-none transition-colors",
                  barDragging ? "cursor-grabbing" : "cursor-grab",
                )}
              >
                <GripVertical className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-primary whitespace-nowrap tabular-nums">
                {t({
                  ko: `${selectedIds.size}개 선택`,
                  en: `${selectedIds.size} selected`,
                })}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">
                {t({
                  ko: "드래그하면 함께 이동",
                  en: "Drag to move together",
                })}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs font-medium ml-0.5"
                onClick={() => setSelectedIds(new Set())}
              >
                {t({ ko: "선택 해제", en: "Clear" })}
              </Button>
            </div>
          )}

          {pendingEdits.length > 0 && (
            <div
              className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-warning/30 pl-1 pr-3 py-2 shadow-lg"
              style={FLOATING_BAR_STYLE}
              data-testid="crew-timeline-staging-bar"
            >
              <span
                onMouseDown={startBarDrag}
                title={t({ ko: "드래그하여 이동", en: "Drag to move" })}
                className={cn(
                  "flex items-center px-1 text-muted-foreground/50 hover:text-muted-foreground select-none transition-colors",
                  barDragging ? "cursor-grabbing" : "cursor-grab",
                )}
              >
                <GripVertical className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-warning-foreground bg-warning/90 rounded-md px-2 py-0.5 whitespace-nowrap tabular-nums">
                {t({
                  ko: `미확정 ${pendingEdits.length}건`,
                  en: `${pendingEdits.length} pending`,
                })}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">
                {t({
                  ko: "확정 전까지 저장되지 않습니다.",
                  en: "Not saved until you confirm.",
                })}
              </span>
              <div className="flex items-center gap-1.5 ml-0.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs font-medium"
                  onClick={() => setPendingEdits([])}
                  disabled={committing}
                >
                  <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                  {t({ ko: "취소", en: "Discard" })}
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs font-medium"
                  onClick={commitPendingEdits}
                  disabled={committing}
                >
                  {committing ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {t({ ko: "확정", en: "Confirm" })}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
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

        {/* 확정 대기 — 드래그 결과는 즉시 저장되지 않고 여기 쌓였다가 "변경 확정" 에서 일괄 반영된다.
            운항스케줄 툴바와 동일하게 count > 0 일 때만 등장하고 라벨에 (n) 을 인라인한다. */}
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
              ref={gridRef}
              // 근무시간 컬럼(우측 sticky) 폭 — 컨테이너 425px 미만이면 0(숨김), 이상이면 200px.
              // 산출 근거: 좌측 sticky ~145px + 하루치 눈금(00/12) 구분 가능한 최소 간트 폭 80px
              // + 우측 컬럼 200px = 425px. 미만이면 우측을 숨겨 간트에 폭을 양보한다.
              className="relative grid transition-all duration-200 [--timeline-right-col:0px] @[425px]:[--timeline-right-col:200px]"
              style={{
                gridTemplateColumns: `min(140px, 30vw) repeat(${days.length}, 1fr) var(--timeline-right-col, 200px)`,
                // 30일 모드는 셀이 너무 좁아지지 않도록 grid 폭 확대 (가로 스크롤) + 비행시간 컬럼 200px
                minWidth: durationDays === 30 ? "2000px" : "1200px",
              }}
            >
              {/* staging ghost → 새 위치 연결 화살표 오버레이 (그리드 전체 위, 바보다 위 z-30).
                  SVG 자체는 대기 편집이 있으면 항상 렌더 — 측정 effect 가 ref 로 좌표를 잡아야 하므로. */}
              {pendingEdits.length > 0 && (
                <svg
                  ref={arrowSvgRef}
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
                  aria-hidden
                >
                  <defs>
                    {/* warning 계열 화살촉 — ghost/staged 바와 동일 색상 언어(warning 토큰) */}
                    <marker
                      id="crew-staged-arrowhead"
                      markerWidth="8"
                      markerHeight="8"
                      refX="6"
                      refY="3"
                      orient="auto"
                      markerUnits="userSpaceOnUse"
                    >
                      <path d="M0,0 L6,3 L0,6 Z" className="fill-warning" />
                    </marker>
                  </defs>
                  {arrowLines.map((l) => (
                    <path
                      key={l.id}
                      d={l.d}
                      fill="none"
                      className="stroke-warning"
                      strokeWidth={1.5}
                      strokeDasharray="5 3"
                      strokeOpacity={0.7}
                      markerEnd="url(#crew-staged-arrowhead)"
                    />
                  ))}
                </svg>
              )}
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

              {/* 비행시간 헤더 — sticky right + top. right-0 + top-0 양방향 sticky → z-40 최상위.
                  컨테이너 425px 미만은 우측 sticky 컬럼 자체를 숨겨 간트에 폭을 양보 (모바일 대응). */}
              <div className="hidden @[425px]:flex sticky right-0 top-0 z-40 bg-muted font-bold text-center border-l border-b text-xs items-center justify-center uppercase tracking-wider text-muted-foreground">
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
                                    호버 시 휴식 시간(누진) 툴팁 노출.
                                    라벨 겹침 방지 — 공간연속 없는 별개 체인(예: 짧은 셔틀 왕복)은 각자 독립적으로
                                    advisory 휴식창(고정폭/누진)을 계산하므로 실제 시간대가 겹칠 수 있다. 이 셀에 그려지는
                                    모든 휴식 구간(오늘 종료분 + 어제 자정 overflow)을 시작 분 순으로 훑어, 직전에 라벨을
                                    표시한 구간과 겹치면 이후 구간은 라벨을 생략한다 (박스 자체는 그대로 렌더). */}
                                {(() => {
                                  const prevDay = format(
                                    addDays(day, -1),
                                    "yyyy-MM-dd",
                                  );
                                  const prev =
                                    schedulesByCrew[empNo]?.[prevDay] ?? [];
                                  const todaySegs = computeConnectedFlights(
                                    daySchedules,
                                    CELL_CONNECTOR_OPTS,
                                  )
                                    .map(
                                      (chain) =>
                                        chain.legs[chain.legs.length - 1],
                                    )
                                    .flatMap((s) => {
                                      if (!formatLocalTime(s.eta)) return [];
                                      const win = restWinOf(s);
                                      const endInCell = Math.min(win.endMin, 1440);
                                      const widthMin = endInCell - win.startMin;
                                      if (widthMin <= 0) return [];
                                      return [
                                        {
                                          key: `rest-${s.id ?? `${dateStr}-${win.startMin}`}`,
                                          startMin: win.startMin,
                                          endMin: endInCell,
                                          hours: restHoursLabel(win.durationMin),
                                        },
                                      ];
                                    });
                                  // 전날 연결편도 마지막 편만 휴식 overflow 를 이 셀로 이어 그린다.
                                  const overflowSegs = computeConnectedFlights(
                                    prev,
                                    CELL_CONNECTOR_OPTS,
                                  )
                                    .map(
                                      (chain) =>
                                        chain.legs[chain.legs.length - 1],
                                    )
                                    .flatMap((s) => {
                                      if (!formatLocalTime(s.eta)) return [];
                                      const win = restWinOf(s);
                                      const overflow = win.endMin - 1440;
                                      if (overflow <= 0) return [];
                                      return [
                                        {
                                          key: `rest-overflow-${s.id ?? `${dateStr}-${win.startMin}`}`,
                                          startMin: 0,
                                          endMin: overflow,
                                          hours: restHoursLabel(win.durationMin),
                                        },
                                      ];
                                    });

                                  // 블록 가운데에 휴식 시간 상시 표시 (좁은 셀·좁은 조각·다른 구간과 겹치면 생략).
                                  // 판정은 박스(구간) 겹침이 아니라 "라벨 중심 간 실제 렌더 픽셀 거리" 기준 —
                                  // 박스가 겹쳐도 셀이 넓으면(예: 1일 뷰) 텍스트 라벨끼리는 안 겹칠 수 있다.
                                  const labelOk = new Set<string>();
                                  let lastLabelCenterMin: number | null = null;
                                  const pxPerMin =
                                    (CELL_WIDTH_PX_BY_DURATION[durationDays] ??
                                      90) / 1440;
                                  for (const seg of [
                                    ...overflowSegs,
                                    ...todaySegs,
                                  ].sort((a, b) => a.startMin - b.startMin)) {
                                    const wide =
                                      durationDays <= 7 &&
                                      seg.endMin - seg.startMin >= 90;
                                    if (!wide) continue;
                                    const centerMin =
                                      (seg.startMin + seg.endMin) / 2;
                                    const gapPx =
                                      lastLabelCenterMin === null
                                        ? Infinity
                                        : (centerMin - lastLabelCenterMin) *
                                          pxPerMin;
                                    if (gapPx >= REST_LABEL_WIDTH_PX) {
                                      labelOk.add(seg.key);
                                      lastLabelCenterMin = centerMin;
                                    }
                                  }

                                  const renderSeg = (seg: {
                                    key: string;
                                    startMin: number;
                                    endMin: number;
                                    hours: string;
                                  }) => (
                                    <div
                                      key={seg.key}
                                      className="absolute top-1/2 -translate-y-1/2 h-14 rounded-md pointer-events-none border border-dashed border-muted-foreground/30 z-[3] box-border flex items-center justify-center overflow-hidden"
                                      style={{
                                        left: `${(seg.startMin / 1440) * 100}%`,
                                        width: `${((seg.endMin - seg.startMin) / 1440) * 100}%`,
                                        backgroundImage:
                                          "repeating-linear-gradient(45deg, rgba(148,163,184,0.18) 0 5px, rgba(148,163,184,0.04) 5px 10px)",
                                      }}
                                    >
                                      {labelOk.has(seg.key) && (
                                        <span className="text-xs font-medium text-muted-foreground/80 whitespace-nowrap px-1">
                                          {t({
                                            ko: `${seg.hours}시간 휴식`,
                                            en: `${seg.hours}h rest`,
                                          })}
                                        </span>
                                      )}
                                    </div>
                                  );

                                  return (
                                    <React.Fragment>
                                      {overflowSegs.map(renderSeg)}
                                      {todaySegs.map(renderSeg)}
                                    </React.Fragment>
                                  );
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

                                {/* 연결편 커넥터 — 확정된 연결편(trip)의 레그 사이를 중립 점선으로
                                    잇는다. bar 는 overflow-hidden 이라 셀 직속 absolute.
                                    바 세로중심(top-1/2)에 정렬, pointer-events-none, 바(z-10)보다 아래(z-[7]).
                                    ⚠ amber 금지(행간 동승 연계가 이미 점유). 중립 muted 톤만.
                                    ⚠ 아래 휴식 블록의 체인 기준(computeConnectedFlights)과 다르다 —
                                    커넥터는 BE 정본 trip, 휴식은 기체·크루축 휴리스틱. */}
                                {collectTripChains(daySchedules)
                                  .flatMap((legs) =>
                                    legs.slice(0, -1).map((leg, i) => {
                                      const prevBar = getBarStyles(leg);
                                      const nextBar = getBarStyles(legs[i + 1]);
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

                                {/* 원본 자리 — 바는 목적지로 옮겨 그렸으므로 여기엔 빈 점선 자국만 남긴다.
                                    화살표(SVG 오버레이)의 출발점이 되는 앵커이기도 하다. */}
                                {stagedGhosts
                                  .filter(
                                    (g) =>
                                      g.dateStr === dateStr &&
                                      g.empNo === empNo,
                                  )
                                  .map((p) => (
                                    <div
                                      key={`pending-origin-${p.legId}`}
                                      data-testid="crew-schedule-pending-origin"
                                      data-staged-ghost={p.legId}
                                      title={t({
                                        ko: "원래 위치 (확정 전)",
                                        en: "Original position (before confirm)",
                                      })}
                                      className="pointer-events-none absolute top-1/2 z-[6] h-14 -translate-y-1/2 rounded-sm border border-dashed border-warning/50 bg-warning/8"
                                      style={{
                                        left: `${(p.startMin / 1440) * 100}%`,
                                        width: `${(p.duration / 1440) * 100}%`,
                                      }}
                                    />
                                  ))}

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
                                  // 그룹 드래그 멤버 — 스케줄 단위 매칭(행 무관)이라 PIC/SIC 바 모두 함께 미리보기 시프트.
                                  const isGroupMember =
                                    !!drag?.isGroup &&
                                    !!schedule.id &&
                                    drag.members.some(
                                      (m) => m.scheduleId === schedule.id,
                                    );
                                  // 멀티선택 상태 — ring 토큰(--ring). 바 단위(스케줄+행) 키로 판정.
                                  const isSelected =
                                    !!schedule.id &&
                                    selectedIds.has(
                                      barSelectionKey(schedule.id, empNo),
                                    );
                                  // 확정 대기가 걸린 스케줄인지 — 원본 바를 흐리게 표시하는 데 쓴다.
                                  // 전파된 레그도 대기 대상이므로 legIds 로 판정한다.
                                  const stagedEdit = schedule.id
                                    ? pendingEdits.find((p) =>
                                        p.legIds.includes(schedule.id!),
                                      )
                                    : undefined;
                                  const hasPendingEdit = stagedEdit != null;
                                  // 화살표 앵커는 목적지 행 바에만 — 동승 행에도 같은 id 를 붙이면
                                  // querySelector 가 DOM 순서상 먼저인 엉뚱한 행을 잡는다.
                                  const isStagedAnchor =
                                    stagedEdit != null &&
                                    stagedEdit.nextCrewEmpNo === empNo;

                                  // 드래그 중인 바: previewStartMin 좌표로 미리보기 (same-cell 일 때만, 본체+동승 동일 시프트)
                                  let style = baseStyle;
                                  if (isDragging && drag) {
                                    style = {
                                      ...baseStyle,
                                      left: `${(drag.previewStartMin / 1440) * 100}%`,
                                      width: `${(drag.duration / 1440) * 100}%`,
                                    };
                                  } else if (isGroupMember && drag) {
                                    // 그룹 비-anchor 멤버: 공유 deltaMin 만큼 시각 이동(미리보기).
                                    const gs = startMinutes + drag.deltaMin;
                                    style = {
                                      ...baseStyle,
                                      left: `${(gs / 1440) * 100}%`,
                                      width: `${(durationMinutes / 1440) * 100}%`,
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
                                                data-staged-bar={
                                                  isStagedAnchor
                                                    ? (schedule.id ?? undefined)
                                                    : undefined
                                                }
                                                onClickCapture={(e) => {
                                                  // 드래그 직후의 click, 또는 Ctrl/⌘+클릭 직후의 click 은 Popover 오픈을 막는다.
                                                  // 원샷 — 이 click 만 억제하고 즉시 해제한다. Ctrl+클릭은 onUp(드래그
                                                  // mouseup 핸들러)을 타지 않아 그쪽의 setTimeout 리셋이 실행되지
                                                  // 않으므로, 여기서 직접 꺼야 다음 클릭이 영구히 막히지 않는다(기단과 동일).
                                                  if (
                                                    suppressClickRef.current
                                                  ) {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    suppressClickRef.current = false;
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
                                                  "absolute top-1/2 -translate-y-1/2 h-14 rounded-sm flex flex-col justify-center text-center border shadow-sm overflow-hidden hover:shadow-md select-none z-10 box-border gap-1",
                                                  // 스테이징 화살표 앵커는 트랜지션을 끈다 — CSS 보간 중 좌표를 재면
                                                  // 이동거리가 실제보다 작게 잡혀 화살표 억제 로직(6px 미만)이
                                                  // 오작동한다. 확정 대기 위치는 즉시 보이는 편이 UX 상으로도 맞다.
                                                  isStagedAnchor
                                                    ? "transition-none"
                                                    : "transition-all",
                                                  // 좌우 padding 0 — BarCallsignLabel 이 hasSidePanels=true 일 때 inset-x-[14px] 로 사이드 영역 회피.
                                                  showText && "py-1 pb-2",
                                                  getBarColor(status).bg,
                                                  getBarColor(status).border,
                                                  // ring 우선순위(기단 "드래그>그룹>선택>스테이징"에 크루 고유
                                                  // 상태 2종(동승·열린 팝오버 포커스)을 얹은 순서):
                                                  // 드래그(본체>동승) > 그룹(다중선택 그룹 드래그 미리보기)
                                                  // > 열린 팝오버 포커스(기존 amber, 아래) > 다중 선택(ring)
                                                  // > 동승 연결(outline, ring 아님이라 병렬 표시) > 스테이징(warning)
                                                  locked
                                                    ? "cursor-not-allowed opacity-70"
                                                    : isDragging && isOrigBar
                                                      ? "cursor-grabbing ring-2 ring-primary z-20 shadow-lg"
                                                      : isDragging &&
                                                          isLinkedBar
                                                        ? "cursor-grab ring-1 ring-primary/50 z-20"
                                                        : isGroupMember
                                                          ? drag?.hoverInvalid
                                                            ? "cursor-grab ring-2 ring-destructive z-20 shadow-lg"
                                                            : "cursor-grab ring-2 ring-primary z-20 shadow-lg"
                                                          : "cursor-grab",
                                                  // 열린 팝오버 포커스(구 "선택한 bar") — amber 진한 톤으로 강조.
                                                  // 다중 선택과 용어 혼동을 피해 "포커스"로 표현을 정리했다(동작은 불변).
                                                  isPopoverOpen &&
                                                    !isDragging &&
                                                    !isGroupMember &&
                                                    "ring-4 ring-amber-400 dark:ring-amber-300 ring-offset-1 ring-offset-background z-20 shadow-lg",
                                                  // 연결된 다른 행의 같은 운항 bar — 같은 amber 패밀리, 점선 outline 으로 본체(solid ring)와 시각 구분.
                                                  // ring 은 box-shadow 라 dashed 불가 → outline 사용.
                                                  isLinked &&
                                                    !isDragging &&
                                                    !isGroupMember &&
                                                    "outline-4 outline-dashed outline-amber-400/75 dark:outline-amber-300/75 outline-offset-1 z-20 shadow-md",
                                                  // 다중 선택(Ctrl/⌘+클릭) — 시맨틱 ring 토큰. 열린 팝오버 포커스보다는
                                                  // 낮고 스테이징보다는 높은 우선순위(기단과 동일 "선택>스테이징").
                                                  isSelected &&
                                                    !isDragging &&
                                                    !isGroupMember &&
                                                    !isPopoverOpen &&
                                                    "ring-2 ring-ring",
                                                  // 확정 대기 바 — 목적지 셀에 그려진 상태. amber 링으로
                                                  // "아직 저장 안 됨" 을 표시하고, 원본 자리의 점선 자국과 화살표로 이어진다.
                                                  hasPendingEdit &&
                                                    !isDragging &&
                                                    !isGroupMember &&
                                                    !isSelected &&
                                                    "ring-2 ring-warning ring-offset-1 ring-offset-background z-20 shadow-md",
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
                                                            "pointer-events-auto inline-block px-1 pb-0 rounded-b-sm text-xs font-bold leading-none border-0 border-b-2",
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
                      색: 정상=success, 잔여 임박=warning, 초과=red (dutyItemTone).
                      컨테이너 425px 미만은 숨김(모바일) — 행 클릭 시 상세 패널(CrewDutyLimitsSection)에서 확인 가능. */}
                          {(() => {
                            const duty = dutyByEmp.get(empNo);
                            const items = dutyOnlyItems(duty?.items ?? []);
                            const r1 = (n: number) => Math.round(n * 10) / 10;
                            return (
                              <div className="hidden @[425px]:flex sticky right-0 z-20 bg-background border-l border-b px-3 py-2 items-center">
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
