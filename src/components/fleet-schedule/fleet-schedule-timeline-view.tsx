"use client";

import * as React from "react";
import {
  type Schedule,
  type ScheduleRequest,
  formatLocalTime,
  parseLocalTime,
  useUpdateSchedule,
  scheduleKeys,
} from "@/services/schedule";
import { excludeRetiredAircraft, type Aircraft } from "@/services/aircraft";
import {
  AlertTriangle,
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  GripVertical,
  Loader2,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { SCHEDULE_STATUS, FLEET_STATUS } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { CrewAssignMiniDialog } from "./crew-assign-mini-dialog";
import { FlightPopover } from "./flight-popover";
import { useLanguage } from "@/components/layout/language-provider";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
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
import { collectTripChains, collectTripLegs } from "@/lib/trip-legs";
import { fillsSecondSeat } from "@/lib/crew-seat";
import { L } from "@/lib/i18n/common";

// 그룹(멀티선택) 이동 멤버 — 시각-only 동시 shift 대상. 각자 자기 행·날짜·허용범위 보유.
interface GroupMember {
  scheduleId: string;
  origStartMin: number;
  duration: number;
  regNo: string;
  dateStr: string;
  minStart: number;
  maxStart: number;
}

// 드래그 진행 상태 — 시각 조정 + 다른 기체 행으로 재배정 (aircraftId 변경)
interface DragState {
  scheduleId: string;
  dayDateStr: string;
  origRegNo: string; // 드래그 시작한 기체 행의 registrationNo
  startX: number;
  cellWidthPx: number;
  origStartMin: number;
  duration: number;
  deltaMin: number;
  moved: boolean;
  minStart: number;
  maxStart: number;
  // 멀티선택 그룹 이동 — true 면 members 전체를 deltaMin 만큼 동시 이동.
  isGroup: boolean;
  members: GroupMember[];
  // 선택 블록이 모두 같은 행이면 true → 다른 기체(행)로 동시 재배정 허용(날짜는 멤버별 유지).
  groupSameRow: boolean;
  groupTargetRegNo: string; // 그룹 이동 목표 행 (변경 없으면 origRegNo)
  hoverRegNo: string; // 현재 마우스가 위치한 기체 행 (행 이동 미발생 시 origRegNo)
  hoverDateStr: string; // 현재 마우스가 위치한 날짜 셀 (이동 미발생 시 dayDateStr)
  hoverInvalid: boolean; // 잘못된 드롭 (다른 일자 / 시간 충돌)
  hoverReason: string; // hoverInvalid 사유 텍스트
  previewStartMin: number; // ghost 표시용 시작 분 — 원본 셀이면 origStart+delta, 다른 셀이면 마우스 위치 기반
  hoverSwapTargetId: string | null; // 겹침이 정확히 1건(잠금 해제)일 때 swap 후보 id
}


interface FleetScheduleTimelineViewProps {
  aircrafts: Aircraft[];
  schedules: Schedule[];
  selectedId: string | null;
  onSelect: (aircraft: Aircraft) => void;
  readOnly?: boolean;
  /** 타임라인이 보고 있는 시작일이 바뀔 때 호출 */
  onStartDateChange?: (date: Date | undefined) => void;
  /** 외부에서 진입 시 타임라인 시작일 초기화 (예: /fleet-schedule?schedule=... 로 들어왔을 때 해당 flightDate). */
  initialStartDate?: Date;
  /** 외부에서 진입 시 포커스할 스케줄 id — 한 번 자동 scrollIntoView + FlightPopover 자동 오픈 (시각 강조는 없음). */
  highlightedScheduleId?: string | null;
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

// busy 구간(분 단위 [start,end))들을 피해 길이 duration 이 들어갈 첫 빈 슬롯의 시작분을 반환. 없으면 null.
// swap 임시 파킹용 — 하루(0~1440분) 안에서 gap 탐색.
function findFreeStart(
  busy: { start: number; end: number }[],
  duration: number,
): number | null {
  const sorted = [...busy].sort((a, b) => a.start - b.start);
  let cursor = 0;
  for (const iv of sorted) {
    if (iv.start - cursor >= duration) return cursor;
    cursor = Math.max(cursor, iv.end);
  }
  if (1440 - cursor >= duration) return cursor;
  return null;
}

// 사각형 중심(cx,cy)에서 (fromX,fromY) 방향으로 사각형 경계와 만나는 점 — 화살촉이 바 모서리에 닿게.
function rectEdgePoint(
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  fromX: number,
  fromY: number,
): { x: number; y: number } {
  const dx = fromX - cx;
  const dy = fromY - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale =
    1 / Math.max(hw ? Math.abs(dx) / hw : 0, hh ? Math.abs(dy) / hh : 0);
  return { x: cx + dx * scale, y: cy + dy * scale };
}

// 하단 floating 바(선택/스테이징) 공용 frosted-glass 스타일 — FlightPopover 와 동일 계열(반투명+blur).
// Tailwind bg 토큰과 specificity 충돌을 피해 inline style 로 지정.
// popover 82% 불투명으로 FlightPopover(10%)보다 진하게 — floating UI 특성상 가시성 우선.
const FLOATING_BAR_STYLE: React.CSSProperties = {
  backgroundColor: "color-mix(in oklch, var(--popover) 82%, transparent)",
  backdropFilter: "blur(16px) saturate(160%)",
  WebkitBackdropFilter: "blur(16px) saturate(160%)",
};

export function FleetScheduleTimelineView({
  aircrafts,
  schedules,
  selectedId,
  onSelect,
  readOnly = false,
  onStartDateChange,
  initialStartDate,
  highlightedScheduleId,
  isLoading = false,
}: FleetScheduleTimelineViewProps) {
  const { t } = useLanguage();
  const [startDate, setStartDate] = React.useState<Date | undefined>(
    () => initialStartDate ?? new Date(),
  );
  // initialStartDate 가 비동기로 결정되는 경우(예: 부모가 schedule list 도착 후 flightDate 추출)에도 동기화.
  // getTime 기준 비교 — 매 render 새 Date 객체가 와도 같은 시각이면 setStartDate 미호출.
  const initialStartTime = initialStartDate?.getTime();
  React.useEffect(() => {
    if (initialStartTime != null) {
      setStartDate(new Date(initialStartTime));
    }
  }, [initialStartTime]);
  const [durationDays, setDurationDays] = React.useState<number>(7);
  // 운항 보유 기체만 필터 — 현재 보고 있는 기간 안에 1건이라도 스케줄이 있는 기체로 한정
  const [showOnlyWithSchedules, setShowOnlyWithSchedules] =
    React.useState<boolean>(true);
  // 기종 그룹 collapse 상태 — aircraftType 키. Set 에 있으면 해당 그룹의 기체 행을 숨김
  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(
    () => new Set(),
  );

  // 드래그-수정 인프라
  const updateMutation = useUpdateSchedule();
  const qc = useQueryClient();
  const [drag, setDrag] = React.useState<DragState | null>(null);
  const [pendingSwap, setPendingSwap] = React.useState<{
    draggedId: string;
    targetId: string;
  } | null>(null);
  // 스테이징(시뮬레이션) 오버레이 — 드래그 결과를 즉시 BE 반영하지 않고 여기 모았다가 [확정] 시 일괄 커밋.
  // key=scheduleId, value=확정 전 새 시각/기체. effectiveSchedules 가 base 에 이 값을 덮어 렌더·검증한다.
  const [pendingMoves, setPendingMoves] = React.useState<
    Map<string, { etd: string; eta: string; aircraftId: string }>
  >(() => new Map());
  const [committing, setCommitting] = React.useState(false);
  // Ctrl/⌘+클릭 멀티선택 — 선택된 블록들을 한 번에 시각 이동(그룹 드래그). drag 동안 변경되지 않음.
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set(),
  );
  // 하단 floating 바 위치 — null 이면 기본(하단 중앙), 사용자가 그립으로 옮기면 좌표(fixed) 고정.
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
    { id: string; gx: number; gy: number; ex: number; ey: number }[]
  >([]);
  const suppressClickRef = React.useRef(false);
  const todayStr = format(new Date(), "yyyy-MM-dd");

  // 강조 스케줄 bar 가 viewport 밖이면 한 번 자동 스크롤. URL 변경 시에만 재실행 — 사용자 수동 스크롤 후 재실행 방지.
  // ref 콜백 자체가 매 render 호출되므로 scrolledScheduleIdRef 가드로 1회 트리거 보장.
  const scrolledScheduleIdRef = React.useRef<string | null>(null);

  // 어느 bar 의 FlightPopover 가 열려 있는지 — controlled mode.
  // URL ?schedule=<id> 진입 시 그 popover 가 자동 오픈, 사용자가 다른 bar 클릭 시 그쪽으로 전환.
  const [openPopoverScheduleId, setOpenPopoverScheduleId] = React.useState<
    string | null
  >(null);
  // highlightedScheduleId 가 변경되면 한 번 자동 오픈. 사용자가 닫으면 재오픈 안 함 (가드 ref).
  const autoOpenedPopoverRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!highlightedScheduleId) return;
    if (autoOpenedPopoverRef.current === highlightedScheduleId) return;
    setOpenPopoverScheduleId(highlightedScheduleId);
    autoOpenedPopoverRef.current = highlightedScheduleId;
  }, [highlightedScheduleId]);

  // PIC 결손 배지 / popover 버튼 클릭 시 승무원 배정 Dialog 대상.
  // id 만 저장하고 매 render 마다 safeSchedules 에서 찾아 Dialog 로 전달 —
  // invalidate 후 새 fetch 데이터가 부모로부터 내려오면 schedule 객체 자동 갱신 → crew 목록 즉시 반영.
  const [assignTargetId, setAssignTargetId] = React.useState<string | null>(
    null,
  );

  // FlightPopover 의 collisionBoundary — wrapper(overflow-clip) + ScrollArea viewport(overflow:hidden) 둘 다 전달.
  // wrapper 만 넘기면 grid content sized 라 flip 트리거가 안 됨 (popover 가 wrapper 안에는 fit). 진짜 작은 박스는 viewport.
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

  const safeAircrafts = React.useMemo(() => aircrafts || [], [aircrafts]);
  const safeSchedules = React.useMemo(() => schedules || [], [schedules]);

  // base 스케줄에 pendingMoves 오버레이를 적용한 "시뮬레이션 보드".
  // 렌더(schedulesByAircraft) 와 드래그 겹침 검증(evaluateHover) 은 이 값을 기준으로 동작 →
  // 확정 전 변경이 화면·검증에 즉시 반영되되 BE 는 [확정] 시점에만 호출된다.
  const effectiveSchedules = React.useMemo(() => {
    if (pendingMoves.size === 0) return safeSchedules;
    return safeSchedules.map((s) => {
      const ov = s.id ? pendingMoves.get(s.id) : undefined;
      if (!ov) return s;
      return {
        ...s,
        etd: parseLocalTime(ov.etd),
        eta: parseLocalTime(ov.eta),
        aircraftId: ov.aircraftId,
      };
    });
  }, [safeSchedules, pendingMoves]);

  // 미확정 스테이징 변경이 있으면 새로고침/탭 닫기/하드 네비게이션 시 브라우저 경고.
  // (App Router 는 SPA 내부 네비게이션 차단용 안정 API 가 없어 그 경우는 막지 않음 —
  //  대신 상단 amber 액션 바가 미확정 변경을 상시 노출해 실수 이탈을 줄인다.)
  React.useEffect(() => {
    if (pendingMoves.size === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [pendingMoves.size]);

  // floating 바 그립 드래그 — 화면 안으로 8px 여백 클램프.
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
        Math.min(
          window.innerHeight - h - 8,
          d.origTop + (e.clientY - d.startY),
        ),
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

  // staging ghost → 새 위치 화살표 좌표 측정. ghost/새 바의 실제 DOM 위치를 SVG 좌표계로 환산.
  // 셀을 가로지르는(행 변경) 이동도 그릴 수 있다. 레이아웃 변화 시 ResizeObserver 로 재측정.
  React.useEffect(() => {
    const svg = arrowSvgRef.current;
    const grid = gridRef.current;
    if (!svg || !grid || pendingMoves.size === 0) {
      setArrowLines([]);
      return;
    }
    const compute = () => {
      const svgRect = svg.getBoundingClientRect();
      const lines: typeof arrowLines = [];
      for (const id of pendingMoves.keys()) {
        const ghostEl = grid.querySelector(
          `[data-staged-ghost="${CSS.escape(id)}"]`,
        );
        const barEl = grid.querySelector(
          `[data-staged-bar="${CSS.escape(id)}"]`,
        );
        if (!ghostEl || !barEl) continue;
        const gr = ghostEl.getBoundingClientRect();
        const br = barEl.getBoundingClientRect();
        const gx = gr.left - svgRect.left + gr.width / 2;
        const gy = gr.top - svgRect.top + gr.height / 2;
        const bcx = br.left - svgRect.left + br.width / 2;
        const bcy = br.top - svgRect.top + br.height / 2;
        const ep = rectEdgePoint(bcx, bcy, br.width / 2, br.height / 2, gx, gy);
        lines.push({ id, gx, gy, ex: ep.x, ey: ep.y });
      }
      setArrowLines(lines);
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(grid);
    return () => ro.disconnect();
  }, [
    pendingMoves,
    effectiveSchedules,
    durationDays,
    collapsedGroups,
    showOnlyWithSchedules,
  ]);

  // 스케줄 드래그 잠금 판정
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

  // 드래그 시작 — fleet 은 시각 조정만 (행 이동 없음, aircraftId 는 고정)
  const handleBarMouseDown = (
    e: React.MouseEvent<HTMLDivElement>,
    schedule: Schedule,
    dayDateStr: string,
    regNo: string,
    durationMinutes: number,
    startMinutes: number,
  ) => {
    if (e.button !== 0) return;
    if (isScheduleLocked(schedule, dayDateStr)) return;
    if (!schedule.id) return;
    const sid = schedule.id;

    // Ctrl/⌘+클릭 — 드래그/팝오버 대신 멀티선택 토글. 이어지는 click 은 suppressClickRef 로 억제.
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(sid)) next.delete(sid);
        else next.add(sid);
        return next;
      });
      // 이어지는 click 의 팝오버 오픈을 억제 — 해제는 onClickCapture(원샷)에서.
      // (setTimeout(0) 으로 끄면 click 보다 먼저 실행돼 억제 실패하므로 사용하지 않음)
      suppressClickRef.current = true;
      return;
    }

    const cell = (e.currentTarget as HTMLElement).parentElement;
    if (!cell) return;
    const cellWidthPx = cell.getBoundingClientRect().width;
    if (cellWidthPx <= 0) return;

    const isToday = dayDateStr === todayStr;
    const minStart = isToday
      ? Math.ceil(currentMinutesOfDay() / SNAP_MIN) * SNAP_MIN
      : 0;
    const maxStart = 1440 - durationMinutes;
    if (maxStart < minStart) return;

    // 선택된 블록(2건 이상)을 잡으면 그룹 이동(시각-only). 그 외엔 단일 드래그 + 선택 해제.
    const isGroupDrag = selectedIds.has(sid) && selectedIds.size > 1;
    const members: GroupMember[] = [];
    if (isGroupDrag) {
      for (const id of selectedIds) {
        const s = effectiveSchedules.find((x) => x.id === id);
        if (!s) continue;
        const mDate = s.flightDate ?? "";
        if (isScheduleLocked(s, mDate)) continue; // 잠긴 멤버는 제외
        const { startMinutes: ms, durationMinutes: dm } = getBarStyles(s);
        const mToday = mDate === todayStr;
        members.push({
          scheduleId: id,
          origStartMin: ms,
          duration: dm,
          regNo: s.aircraftId ?? "",
          dateStr: mDate,
          minStart: mToday
            ? Math.ceil(currentMinutesOfDay() / SNAP_MIN) * SNAP_MIN
            : 0,
          maxStart: 1440 - dm,
        });
      }
    } else if (!selectedIds.has(sid) && selectedIds.size > 0) {
      setSelectedIds(new Set());
    }

    // 멤버가 모두 같은 행이면 그룹 전체를 다른 기체(행)로 이동 허용.
    const groupSameRow =
      isGroupDrag &&
      members.length > 1 &&
      members.every((m) => m.regNo === regNo);

    e.preventDefault();
    setDrag({
      scheduleId: sid,
      dayDateStr,
      origRegNo: regNo,
      startX: e.clientX,
      cellWidthPx,
      origStartMin: startMinutes,
      duration: durationMinutes,
      deltaMin: 0,
      moved: false,
      minStart,
      maxStart,
      isGroup: isGroupDrag && members.length > 1,
      members: isGroupDrag ? members : [],
      groupSameRow,
      groupTargetRegNo: regNo,
      hoverRegNo: regNo,
      hoverDateStr: dayDateStr,
      hoverInvalid: false,
      hoverReason: "",
      previewStartMin: startMinutes,
      hoverSwapTargetId: null,
    });
  };

  // 드래그 mousemove/mouseup
  React.useEffect(() => {
    if (!drag) return;

    // 두 구간 [s1,e1) [s2,e2) 가 겹치는지
    const overlaps = (s1: number, e1: number, s2: number, e2: number) =>
      !(e1 <= s2 || s1 >= e2);

    // hover 셀이 드롭 가능한지 검사 — 같은 일자 + 잠금 통과 + 대상 기체의 다른 운항과 시간 겹침 없음.
    // 겹침이 정확히 1건(잠금 해제)이면 swap 후보로 처리.
    const evaluateHover = (
      hoverRegNo: string,
      hoverDateStr: string,
      newStartMin: number,
      newEndMin: number,
    ): { invalid: boolean; reason: string; swapTargetId: string | null } => {
      if (!hoverRegNo || !hoverDateStr) {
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
      // 시간 충돌 검사 — 대상 기체의 같은 날짜 다른 스케줄과 겹침 (스테이징 반영된 effective 보드 기준)
      const overlapping: Schedule[] = [];
      for (const s of effectiveSchedules) {
        if (s.id === drag.scheduleId) continue;
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        if (s.aircraftId !== hoverRegNo) continue;
        if (s.flightDate !== hoverDateStr) continue;
        const etd = timeToMinutes(formatLocalTime(s.etd));
        const eta = timeToMinutes(formatLocalTime(s.eta));
        if (overlaps(newStartMin, newEndMin, etd, eta)) {
          overlapping.push(s);
        }
      }
      if (overlapping.length === 0) {
        return { invalid: false, reason: "", swapTargetId: null };
      }
      // 겹침 2건 이상 → swap 불가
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
      // 스테이징 중에는 swap(즉시 BE 반영)을 비활성 — 먼저 확정/취소가 필요.
      if (pendingMoves.size > 0) {
        return {
          invalid: true,
          reason: t({
            ko: "대기 중인 변경을 확정/취소한 뒤 교환할 수 있습니다.",
            en: "Confirm or discard pending changes before swapping.",
          }),
          swapTargetId: null,
        };
      }
      // 겹침 정확히 1건 — swap 후보
      const candidate = overlapping[0]!;
      // 같은 기체 행에서는 기체 교환이 무의미(시각만 바뀌게 됨) → swap 제외, 기존 겹침 거부 유지.
      // swap 은 "기체만 교환, 시각 그대로" 이므로 다른 기체 행 드롭에서만 성립한다.
      if (hoverRegNo === drag.origRegNo) {
        return {
          invalid: true,
          reason: t({
            ko: `${hoverRegNo} 의 다른 운항 시간과 겹칩니다.`,
            en: `Overlaps another flight on ${hoverRegNo}.`,
          }),
          swapTargetId: null,
        };
      }
      if (isScheduleLocked(candidate, hoverDateStr)) {
        return {
          invalid: true,
          reason: t({
            ko: "교환 대상이 잠긴 운항입니다.",
            en: "Swap target is locked.",
          }),
          swapTargetId: null,
        };
      }
      return { invalid: false, reason: "", swapTargetId: candidate.id ?? null };
    };

    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - drag.startX;
      const rawMin = (dx / drag.cellWidthPx) * 1440;
      const snapped = Math.round(rawMin / SNAP_MIN) * SNAP_MIN;

      // ── 그룹(멀티선택) 이동: 동시 shift ──
      // 공유 deltaMin 을 모든 멤버 허용범위의 교집합으로 클램프. groupSameRow 면 hover 행으로
      // 기체 재배정 허용(날짜는 멤버별 유지). 각 멤버가 목표 행의 비선택 운항과 겹치는지 검사.
      if (drag.isGroup) {
        let lo = -Infinity;
        let hi = Infinity;
        for (const m of drag.members) {
          lo = Math.max(lo, m.minStart - m.origStartMin);
          hi = Math.min(hi, m.maxStart - m.origStartMin);
        }
        const groupDelta = Math.max(lo, Math.min(hi, snapped));
        const moved = drag.moved || Math.abs(dx) > DRAG_THRESHOLD_PX;

        // 같은 행 그룹이면 마우스가 가리키는 행으로 목표 변경(다른 기체로 재배정).
        let targetRegNo = drag.origRegNo;
        if (drag.groupSameRow) {
          const el = document.elementFromPoint(e.clientX, e.clientY);
          const cell = el?.closest(
            "[data-aircraft-regno]",
          ) as HTMLElement | null;
          const hoverRegNo = cell?.getAttribute("data-aircraft-regno") ?? "";
          if (hoverRegNo) targetRegNo = hoverRegNo;
        }

        const memberIds = new Set(drag.members.map((m) => m.scheduleId));
        let invalid = false;
        for (const m of drag.members) {
          const ns = m.origStartMin + groupDelta;
          const ne = ns + m.duration;
          for (const s of effectiveSchedules) {
            if (!s.id || memberIds.has(s.id)) continue;
            if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
            if (s.aircraftId !== targetRegNo) continue; // 목표 행 기준
            if (s.flightDate !== m.dateStr) continue;
            const etd = timeToMinutes(formatLocalTime(s.etd));
            const eta = timeToMinutes(formatLocalTime(s.eta));
            if (overlaps(ns, ne, etd, eta)) {
              invalid = true;
              break;
            }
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
          invalid === drag.hoverInvalid &&
          targetRegNo === drag.groupTargetRegNo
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
                groupTargetRegNo: targetRegNo,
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

      // hover 중인 데이터 셀 탐지 — 각 셀에 data-aircraft-regno / data-day-date 부착
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest(
        "[data-aircraft-regno][data-day-date]",
      ) as HTMLElement | null;
      const hoverRegNo = cell?.getAttribute("data-aircraft-regno") ?? "";
      const hoverDateStr = cell?.getAttribute("data-day-date") ?? "";
      const nextHoverRegNo = hoverRegNo || drag.origRegNo;
      const nextHoverDateStr = hoverDateStr || drag.dayDateStr;

      // ghost 위치 — 같은 셀이면 origStart+delta, 다른 셀이면 마우스 X 기반으로 hover 셀 내 % 환산
      let previewStartMin = drag.origStartMin + deltaMin;
      if (
        cell &&
        (nextHoverRegNo !== drag.origRegNo ||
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
      const { invalid, reason, swapTargetId } = evaluateHover(
        hoverRegNo,
        hoverDateStr,
        previewStartMin,
        newEndMin,
      );

      if (
        deltaMin === drag.deltaMin &&
        moved === drag.moved &&
        nextHoverRegNo === drag.hoverRegNo &&
        nextHoverDateStr === drag.hoverDateStr &&
        invalid === drag.hoverInvalid &&
        reason === drag.hoverReason &&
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
              hoverRegNo: nextHoverRegNo,
              hoverDateStr: nextHoverDateStr,
              hoverInvalid: invalid,
              hoverReason: reason,
              previewStartMin,
              hoverSwapTargetId: swapTargetId,
            }
          : prev,
      );
    };

    const onUp = () => {
      if (!drag.moved) {
        setDrag(null);
        return;
      }

      // ── 그룹 이동 확정: 멤버 전체를 deltaMin 만큼 시각 이동(+같은행이면 목표 기체로 재배정) 후 일괄 stage ──
      if (drag.isGroup) {
        const rowChanged =
          drag.groupSameRow && drag.groupTargetRegNo !== drag.origRegNo;
        if ((drag.deltaMin === 0 && !rowChanged) || drag.hoverInvalid) {
          setDrag(null);
          return;
        }
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        const targetRegNo = rowChanged ? drag.groupTargetRegNo : null;
        setPendingMoves((prev) => {
          const next = new Map(prev);
          for (const m of drag.members) {
            const ns = m.origStartMin + drag.deltaMin;
            const ne = ns + m.duration;
            const etd = minutesToTimeStr(ns);
            const eta = minutesToTimeStr(ne);
            const aircraftId = targetRegNo ?? m.regNo;
            const base = safeSchedules.find((s) => s.id === m.scheduleId);
            // 멤버가 커밋된 원위치로 돌아오면 pending 에서 제거.
            const isOriginal =
              !!base &&
              etd === (formatLocalTime(base.etd) ?? "") &&
              eta === (formatLocalTime(base.eta) ?? "") &&
              aircraftId === (base.aircraftId ?? "");
            if (isOriginal) next.delete(m.scheduleId);
            else next.set(m.scheduleId, { etd, eta, aircraftId });
          }
          return next;
        });
        setDrag(null);
        return;
      }

      // 시각·기체 모두 변경 없음 → 무시
      const changedAircraft =
        drag.hoverRegNo !== drag.origRegNo && drag.hoverRegNo !== "";
      const timeChanged = drag.previewStartMin !== drag.origStartMin;
      if (!changedAircraft && !timeChanged) {
        setDrag(null);
        return;
      }
      // 잘못된 드롭 → 무시 (사유는 drag 중 ghost 위 툴팁으로 이미 표시됨, 중복 toast 제거)
      if (drag.hoverInvalid) {
        setDrag(null);
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      // swap 후보가 있으면 즉시 mutate 않고 pendingSwap 으로 저장 → 확인 다이얼로그 표시
      if (drag.hoverSwapTargetId) {
        setPendingSwap({
          draggedId: drag.scheduleId,
          targetId: drag.hoverSwapTargetId,
        });
        setDrag(null);
        return;
      }

      const newStartMin = drag.previewStartMin;
      const newEndMin = newStartMin + drag.duration;
      const newEtdStr = minutesToTimeStr(newStartMin);
      const newEtaStr = minutesToTimeStr(newEndMin);
      const newAircraftId = changedAircraft ? drag.hoverRegNo : undefined;

      // 즉시 BE 반영 대신 스테이징 오버레이에 기록 — 사용자가 [확정] 시 일괄 커밋.
      // aircraftId fallback 은 drag.origRegNo(드래그 시작 행 = effective 행) — 이미 staged-재배정된
      // 바를 같은 행에서 다시 드래그할 때 base.aircraftId(원본 행)로 되돌아가는 것을 방지.
      const sid = drag.scheduleId;
      const base = safeSchedules.find((s) => s.id === sid);
      if (base) {
        const aircraftId = newAircraftId ?? drag.origRegNo;
        // 커밋된 원위치(base 와 시각·기체 동일)로 돌아오면 pending 에서 제거 — no-op 은 staging 안 함.
        const isOriginal =
          newEtdStr === (formatLocalTime(base.etd) ?? "") &&
          newEtaStr === (formatLocalTime(base.eta) ?? "") &&
          aircraftId === (base.aircraftId ?? "");
        setPendingMoves((prev) => {
          const next = new Map(prev);
          if (isOriginal) next.delete(sid);
          else next.set(sid, { etd: newEtdStr, eta: newEtaStr, aircraftId });
          return next;
        });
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
    effectiveSchedules,
    pendingMoves,
    t,
    isScheduleLocked,
    setPendingSwap,
  ]);

  // 7일 모드는 월요일, 30일 모드는 1일을 기준으로
  const effectiveStart = React.useMemo(() => {
    if (!startDate) return undefined;
    if (durationDays === 7) return startOfWeek(startDate, { weekStartsOn: 1 });
    if (durationDays === 30) return startOfMonth(startDate);
    return startDate;
  }, [startDate, durationDays]);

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
        end:
          durationDays === 30
            ? endOfMonth(effectiveStart)
            : addDays(effectiveStart, durationDays - 1),
      });

  // 기체 정렬 — aircraftType → registrationNo 알파벳. 퇴역(RETIRED) 기체는 타임라인에서 제외.
  const sortedAircrafts = (() => {
    const arr = excludeRetiredAircraft([...safeAircrafts]);
    arr.sort((a, b) => {
      const typeA = a.aircraftType ?? "";
      const typeB = b.aircraftType ?? "";
      if (typeA !== typeB) return typeA.localeCompare(typeB);
      return a.registrationNo.localeCompare(b.registrationNo);
    });
    return arr;
  })();

  // aircraft:schedule = 1:1 매핑 — schedule.aircraftId 로 직접 join
  // 한 스케줄의 bar 는 정확히 1개 row 에만 그림
  const schedulesByAircraft: Record<string, Record<string, Schedule[]>> = {};

  safeAircrafts.forEach((aircraft) => {
    const key = aircraft.registrationNo;
    schedulesByAircraft[key] = {};
    days.forEach((day) => {
      schedulesByAircraft[key][format(day, "yyyy-MM-dd")] = [];
    });
  });

  effectiveSchedules.forEach((s) => {
    const date = s.flightDate ?? "";
    if (!date) return;
    const regNo = s.aircraftId;
    if (
      regNo &&
      schedulesByAircraft[regNo] &&
      schedulesByAircraft[regNo][date]
    ) {
      schedulesByAircraft[regNo][date].push(s);
    }
  });

  // 스테이징된 블록의 "원래 위치" — base(safeSchedules) 기준으로 셀에 인덱싱.
  // 렌더 시 해당 원위치에 흐릿한 ghost 를 그려 어디서 왔는지 보여준다(같은 셀이면 화살표로 연결).
  const stagedGhostsByCell: Record<string, Record<string, Schedule[]>> = {};
  if (pendingMoves.size > 0) {
    for (const s of safeSchedules) {
      if (!s.id || !pendingMoves.has(s.id)) continue;
      const regNo = s.aircraftId;
      const date = s.flightDate ?? "";
      if (!regNo || !schedulesByAircraft[regNo]?.[date]) continue;
      (stagedGhostsByCell[regNo] ??= {})[date] ??= [];
      stagedGhostsByCell[regNo][date].push(s);
    }
  }

  // 토글 ON 이면 visible date range 안에 1건이라도 스케줄이 있는 기체만 노출
  const visibleAircrafts = showOnlyWithSchedules
    ? sortedAircrafts.filter((a) =>
        Object.values(schedulesByAircraft[a.registrationNo] ?? {}).some(
          (arr) => arr.length > 0,
        ),
      )
    : sortedAircrafts;

  // 기종별 기체 수 — 그룹 헤더에 (n) 표시
  const groupCounts: Record<string, number> = {};
  for (const a of visibleAircrafts) {
    const key = a.aircraftType ?? "";
    groupCounts[key] = (groupCounts[key] ?? 0) + 1;
  }

  // 모든 기체의 월간·연간 비행시간 계산
  const aircraftFlightHours = React.useMemo(() => {
    const ref = effectiveStart ? new Date(effectiveStart) : new Date();
    ref.setHours(0, 0, 0, 0);
    const year = ref.getFullYear();
    const month = ref.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31);

    const result: Record<string, { monthly: number; yearly: number }> = {};
    for (const aircraft of safeAircrafts) {
      const regNo = aircraft.registrationNo;
      let monthly = 0;
      let yearly = 0;
      for (const s of safeSchedules) {
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        if (!s.flightDate) continue;
        if (s.aircraftId !== regNo) continue;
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
      result[regNo] = { monthly: r1(monthly), yearly: r1(yearly) };
    }
    return result;
  }, [safeAircrafts, safeSchedules, effectiveStart]);

  // 스테이징된 변경을 모두 폐기 (시뮬레이션 취소)
  const handleDiscardMoves = () => {
    setPendingMoves(new Map());
  };

  // 스테이징된 변경을 일괄 커밋 — 건당 PUT, Promise.allSettled 로 부분 실패 허용.
  // 성공 건은 오버레이에서 제거하고, 실패 건만 남겨 재시도 가능하게 한다.
  const handleCommitMoves = async () => {
    if (pendingMoves.size === 0 || committing) return;
    const entries = [...pendingMoves.entries()];
    setCommitting(true);
    const results = await Promise.allSettled(
      entries.map(([id, ov]) => {
        const base = safeSchedules.find((s) => s.id === id);
        if (!base) {
          return Promise.reject(new Error(`schedule not found: ${id}`));
        }
        const body: ScheduleRequest = {
          aircraftId: ov.aircraftId || base.aircraftId || "",
          departureHeliportId: base.departureHeliportId ?? "",
          arrivalHeliportId: base.arrivalHeliportId ?? "",
          flightDate: base.flightDate ?? "",
          callsign: base.callsign || undefined,
          routeDescription: base.routeDescription || undefined,
          memo: base.memo || undefined,
          reservationContractId: base.reservationContractId ?? undefined,
          etd: parseLocalTime(ov.etd),
          eta: parseLocalTime(ov.eta),
        };
        return updateMutation.mutateAsync({ id, body });
      }),
    );

    let ok = 0;
    let fail = 0;
    setPendingMoves((prev) => {
      const next = new Map(prev);
      results.forEach((r, i) => {
        const id = entries[i]![0];
        if (r.status === "fulfilled") {
          next.delete(id);
          ok++;
        } else {
          fail++;
          console.error("[fleet-timeline commit] failed", id, r.reason);
        }
      });
      return next;
    });

    qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    setCommitting(false);

    if (fail === 0) {
      toast.success(
        t({
          ko: `${ok}건의 변경이 저장되었습니다.`,
          en: `Saved ${ok} change${ok === 1 ? "" : "s"}.`,
        }),
      );
    } else {
      toast.error(
        t({
          ko: `${ok}건 저장, ${fail}건 실패. 실패 건은 남아 있습니다.`,
          en: `${ok} saved, ${fail} failed. Failed changes remain staged.`,
        }),
      );
    }
  };

  // swap 실행 핸들러 — pendingSwap 승인 시 두 스케줄의 aircraftId 또는 etd/eta 를 교환
  const handleConfirmSwap = async () => {
    if (!pendingSwap) return;
    const { draggedId, targetId } = pendingSwap;
    const schedA = safeSchedules.find((s) => s.id === draggedId);
    const schedB = safeSchedules.find((s) => s.id === targetId);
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
    const aircraftA = schedA.aircraftId ?? "";
    const aircraftB = schedB.aircraftId ?? "";
    const flightDate = schedA.flightDate ?? "";
    const labelA =
      schedA.callsign || schedA.scheduleNo || schedA.aircraftId || draggedId;
    const labelB =
      schedB.callsign || schedB.scheduleNo || schedB.aircraftId || targetId;

    // 기체만 교환, 시각은 그대로 — 나머지 필드 보존하는 공통 body 빌더.
    // (임시 파킹 단계에서만 etd/eta 를 일시적으로 바꿔 넘긴다.)
    const buildBody = (
      s: Schedule,
      aircraftId: string,
      etd: Schedule["etd"],
      eta: Schedule["eta"],
    ): ScheduleRequest => ({
      aircraftId,
      departureHeliportId: s.departureHeliportId ?? "",
      arrivalHeliportId: s.arrivalHeliportId ?? "",
      flightDate: s.flightDate ?? "",
      callsign: s.callsign || undefined,
      routeDescription: s.routeDescription || undefined,
      memo: s.memo || undefined,
      reservationContractId: s.reservationContractId ?? undefined,
      etd,
      eta,
    });

    // 시각(분) — 겹침 판정 / 임시 슬롯 계산용
    const aStart = timeToMinutes(formatLocalTime(schedA.etd));
    const aEnd = timeToMinutes(formatLocalTime(schedA.eta));
    const bStart = timeToMinutes(formatLocalTime(schedB.etd));
    const bEnd = timeToMinutes(formatLocalTime(schedB.eta));
    const timesValid =
      [aStart, aEnd, bStart, bEnd].every((n) => Number.isFinite(n)) &&
      aEnd > aStart &&
      bEnd > bStart;
    const rangesOverlap = (s1: number, e1: number, s2: number, e2: number) =>
      s1 < e2 && s2 < e1;
    // 같은 날짜·기체의 다른 운항 구간(취소·A·B 제외) 수집
    const intervalsOn = (aircraftId: string) =>
      safeSchedules
        .filter(
          (s) =>
            s.id !== draggedId &&
            s.id !== targetId &&
            s.aircraftId === aircraftId &&
            s.flightDate === flightDate &&
            (s.status ?? "").toUpperCase() !== "CANCELED",
        )
        .map((s) => ({
          start: timeToMinutes(formatLocalTime(s.etd)),
          end: timeToMinutes(formatLocalTime(s.eta)),
        }))
        .filter(
          (iv) =>
            Number.isFinite(iv.start) &&
            Number.isFinite(iv.end) &&
            iv.end > iv.start,
        );

    // 최종 배치 사전 검증 — 교환 후 A(→aircraftB, T_A) / B(→aircraftA, T_B) 가 제3의 운항과
    // 겹치면 중간 단계 부분 실패를 막기 위해 시작 전에 차단.
    if (timesValid) {
      const finalAConflict = intervalsOn(aircraftB).some((iv) =>
        rangesOverlap(aStart, aEnd, iv.start, iv.end),
      );
      const finalBConflict = intervalsOn(aircraftA).some((iv) =>
        rangesOverlap(bStart, bEnd, iv.start, iv.end),
      );
      if (finalAConflict || finalBConflict) {
        toast.error(
          t({
            ko: "교환 후 다른 운항과 시간이 겹쳐 교환할 수 없습니다.",
            en: "Cannot swap — would overlap another flight after the swap.",
          }),
        );
        setPendingSwap(null);
        return;
      }
    }

    // A·B 시간이 겹치면 직접 1단계 이동 시 같은 기체에 일시 충돌 → 임시 슬롯 파킹(3단계) 필요.
    const needPark =
      timesValid &&
      aircraftA !== aircraftB &&
      rangesOverlap(aStart, aEnd, bStart, bEnd);

    try {
      if (needPark) {
        // 목적 기체(aircraftB)의 빈 슬롯(B·다른 운항 회피)에 A 를 임시 파킹.
        const dur = aEnd - aStart;
        const busy = safeSchedules
          .filter(
            (s) =>
              s.id !== draggedId &&
              s.aircraftId === aircraftB &&
              s.flightDate === flightDate &&
              (s.status ?? "").toUpperCase() !== "CANCELED",
          )
          .map((s) => ({
            start: timeToMinutes(formatLocalTime(s.etd)),
            end: timeToMinutes(formatLocalTime(s.eta)),
          }))
          .filter(
            (iv) =>
              Number.isFinite(iv.start) &&
              Number.isFinite(iv.end) &&
              iv.end > iv.start,
          );
        const tempStart = findFreeStart(busy, dur);
        if (tempStart === null) {
          toast.error(
            t({
              ko: "교환할 임시 시간대를 찾지 못했습니다. 해당 기체의 하루 일정이 가득 찼습니다.",
              en: "No free slot to perform the swap — the aircraft's day is full.",
            }),
          );
          setPendingSwap(null);
          return;
        }
        const tempEtd = parseLocalTime(minutesToTimeStr(tempStart));
        const tempEta = parseLocalTime(minutesToTimeStr(tempStart + dur));
        // 1) A → 목적 기체, 임시 시간  2) B → 원 기체, 원 시간  3) A → 목적 기체, 원 시간
        await updateMutation.mutateAsync({
          id: draggedId,
          body: buildBody(schedA, aircraftB, tempEtd, tempEta),
        });
        await updateMutation.mutateAsync({
          id: targetId,
          body: buildBody(schedB, aircraftA, schedB.etd, schedB.eta),
        });
        await updateMutation.mutateAsync({
          id: draggedId,
          body: buildBody(schedA, aircraftB, schedA.etd, schedA.eta),
        });
      } else {
        // 겹침 없음 → 직접 2단계 (사전 검증으로 충돌 없음 보장)
        await updateMutation.mutateAsync({
          id: draggedId,
          body: buildBody(schedA, aircraftB, schedA.etd, schedA.eta),
        });
        await updateMutation.mutateAsync({
          id: targetId,
          body: buildBody(schedB, aircraftA, schedB.etd, schedB.eta),
        });
      }
      toast.success(
        t({
          ko: `${labelA} ↔ ${labelB} 운항을 교환했습니다.`,
          en: `Swapped ${labelA} ↔ ${labelB}.`,
        }),
      );
    } catch (err) {
      console.error("[fleet-timeline swapSchedule] failed", err);
      if (err instanceof ApiError) {
        console.error("[fleet-timeline swapSchedule] BE response", {
          status: err.status,
          message: err.message,
          body: err.body,
        });
      }
      toast.error(
        t({
          ko: "교환에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          en: "Swap failed. Please try again.",
        }),
      );
    } finally {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(draggedId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(targetId) });
      setPendingSwap(null);
    }
  };

  // swap 확인 다이얼로그용 스케줄 정보 (pendingSwap 이 있을 때만 유효)
  const swapSchedA = pendingSwap
    ? safeSchedules.find((s) => s.id === pendingSwap.draggedId)
    : null;
  const swapSchedB = pendingSwap
    ? safeSchedules.find((s) => s.id === pendingSwap.targetId)
    : null;

  return (
    <div
      className="w-full h-full flex flex-col space-y-4 @container"
      data-testid="fleet-schedule-timeline"
    >
      {/* PIC 결손 배지 클릭 시 표시되는 승무원 배정 Mini Dialog.
          assignTargetId 가 가리키는 schedule 을 safeSchedules 에서 매 render 찾음 → 최신 crew 반영. */}
      <CrewAssignMiniDialog
        schedule={
          assignTargetId
            ? (safeSchedules.find((s) => s.id === assignTargetId) ?? null)
            : null
        }
        // Auto Assign 시 시간대 충돌 검사용 — 같은 날짜의 모든 schedule 의 PIC/SIC 배정 목록 lookup.
        allSchedules={safeSchedules}
        // 담당기종 매칭 advisory 배지용 — assignTargetId 의 aircraftId → safeAircrafts 에서 aircraftType 조회.
        aircraftType={
          assignTargetId
            ? safeAircrafts.find(
                (a) =>
                  a.registrationNo ===
                  safeSchedules.find((s) => s.id === assignTargetId)?.aircraftId,
              )?.aircraftType ?? undefined
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) setAssignTargetId(null);
        }}
      />

      {/* 운항 교환 확인 다이얼로그 */}
      <ConfirmationModal
        open={pendingSwap !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSwap(null);
        }}
        title={t({ ko: "운항 교환 확인", en: "Confirm Swap" })}
        description={
          swapSchedA && swapSchedB ? (
            <span className="flex flex-col gap-3">
              <span className="text-sm text-muted-foreground">
                {t({
                  ko: "두 운항의 기체를 교환합니다. 시각(ETD/ETA)은 그대로 유지됩니다.",
                  en: "Swap the aircraft between the two flights. Times (ETD/ETA) stay unchanged.",
                })}
              </span>
              <span className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center gap-2">
                  <span className="font-semibold w-4 shrink-0">A</span>
                  <span className="text-foreground">
                    {swapSchedA.aircraftId}{" "}
                    {formatLocalTime(swapSchedA.etd)}–{formatLocalTime(swapSchedA.eta)}
                    {swapSchedA.callsign ? ` (${swapSchedA.callsign})` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-2 pl-4">
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground text-xs">
                    {t({ ko: `기체 → ${swapSchedB.aircraftId}`, en: `aircraft → ${swapSchedB.aircraftId}` })}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold w-4 shrink-0">B</span>
                  <span className="text-foreground">
                    {swapSchedB.aircraftId}{" "}
                    {formatLocalTime(swapSchedB.etd)}–{formatLocalTime(swapSchedB.eta)}
                    {swapSchedB.callsign ? ` (${swapSchedB.callsign})` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-2 pl-4">
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground text-xs">
                    {t({ ko: `기체 → ${swapSchedA.aircraftId}`, en: `aircraft → ${swapSchedA.aircraftId}` })}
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
        cancelText={t(L.cancel)}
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
          <label
            htmlFor="fleet-filter-with-flights"
            className="flex items-center gap-2 h-8 px-2.5 ml-2 rounded-md border border-input bg-background hover:bg-accent transition-colors text-xs font-medium cursor-pointer select-none"
            title={t({
              ko: "운항 있는 기체만 표시",
              en: "Show only aircraft with flights",
            })}
          >
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="whitespace-nowrap">
              {t({ ko: "운항 있는 기체", en: "With flights" })}
            </span>
            <Switch
              id="fleet-filter-with-flights"
              checked={showOnlyWithSchedules}
              onCheckedChange={setShowOnlyWithSchedules}
              aria-label={t({
                ko: "운항 있는 기체만 표시",
                en: "Show only aircraft with flights",
              })}
            />
          </label>
        </div>

        {/* 범례 */}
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
            <span className="inline-block h-3 w-0.5 bg-red-500/70 shrink-0" />
            <span>{t({ ko: "현재 시각", en: "Now" })}</span>
          </span>
        </div>
      </div>

      {/* 하단 floating 바 — 선택/스테이징. 기본은 화면 하단 중앙, 그립으로 자유 이동 가능.
          팝오버와 동일한 반투명+blur 로 표시. 빈 영역은 pointer-events-none 로 타임라인 조작 통과. */}
      {!readOnly && (selectedIds.size > 0 || pendingMoves.size > 0) && (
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
              data-testid="fleet-timeline-selection-bar"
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
                  ko: "드래그하면 함께 이동 (같은 행이면 다른 기체로도)",
                  en: "Drag to move together (same row → other aircraft too)",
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

          {pendingMoves.size > 0 && (
            <div
              className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-warning/30 pl-1 pr-3 py-2 shadow-lg"
              style={FLOATING_BAR_STYLE}
              data-testid="fleet-timeline-staging-bar"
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
                  ko: `미확정 ${pendingMoves.size}건`,
                  en: `${pendingMoves.size} pending`,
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
                  onClick={handleDiscardMoves}
                  disabled={committing}
                >
                  <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                  {t({ ko: "취소", en: "Discard" })}
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs font-medium"
                  onClick={handleCommitMoves}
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

      {isLoading ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-muted-foreground"
          data-testid="fleet-timeline-loading"
        >
          <div className="text-center">
            <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
            <p className="text-sm">
              {t({ ko: "스케줄 불러오는 중…", en: "Loading schedule…" })}
            </p>
          </div>
        </div>
      ) : safeAircrafts.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="fleet-timeline-empty"
        >
          {t({ ko: "등록된 기체가 없습니다.", en: "No aircraft found" })}
        </div>
      ) : visibleAircrafts.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="fleet-timeline-empty-filtered"
        >
          {t({
            ko: "현재 기간에 운항이 있는 기체가 없습니다.",
            en: "No aircraft with flights in current range.",
          })}
        </div>
      ) : (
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
              // 비행시간 컬럼(우측 sticky) 폭 — 컨테이너 425px 미만이면 0(숨김), 이상이면 200px.
              // 산출 근거: 좌측 sticky ~145px + 하루치 눈금(00/12) 구분 가능한 최소 간트 폭 80px
              // + 우측 컬럼 200px = 425px. 미만이면 우측을 숨겨 간트에 폭을 양보한다.
              className="relative grid transition-all duration-200 [--timeline-right-col:0px] @[425px]:[--timeline-right-col:200px]"
              style={{
                gridTemplateColumns: `min(140px, 30vw) repeat(${days.length}, 1fr) var(--timeline-right-col, 200px)`,
                minWidth: durationDays === 30 ? "2000px" : "1200px",
              }}
            >
              {/* staging ghost → 새 위치 연결 화살표 오버레이 (그리드 전체 위, 바보다 위 z-30).
                  SVG 자체는 pendingMoves 있으면 항상 렌더 — 측정 effect 가 ref 로 좌표를 잡아야 하므로. */}
              {pendingMoves.size > 0 && (
                <svg
                  ref={arrowSvgRef}
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
                  aria-hidden
                >
                  <defs>
                    {/* warning 계열 화살촉 — ghost/staged 바와 동일 색상 언어(warning 토큰) */}
                    <marker
                      id="staged-arrowhead"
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
                    <line
                      key={l.id}
                      x1={l.gx}
                      y1={l.gy}
                      x2={l.ex}
                      y2={l.ey}
                      className="stroke-warning"
                      strokeWidth={1.5}
                      strokeDasharray="5 3"
                      strokeOpacity={0.7}
                      markerEnd="url(#staged-arrowhead)"
                    />
                  ))}
                </svg>
              )}
              {/* sticky left+top: 기체 라벨 헤더 */}
              <div className="sticky left-0 top-0 z-40 bg-muted font-bold text-center border-r border-b text-xs flex items-center justify-center uppercase tracking-wider text-muted-foreground">
                {t({ ko: "기체", en: "Aircraft" })}
              </div>
              {days.map((day) => {
                const hourMarkers = getHourMarkers(durationDays);
                const dayStr = format(day, "yyyy-MM-dd");
                const isToday = dayStr === todayStr;
                return (
                  <div
                    key={day.toString()}
                    className={cn(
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

              {/* 비행시간 헤더 — sticky right+top.
                  컨테이너 425px 미만은 우측 sticky 컬럼 자체를 숨겨 간트에 폭을 양보 (모바일 대응). */}
              <div className="hidden @[425px]:flex sticky right-0 top-0 z-40 bg-muted font-bold text-center border-l border-b text-xs items-center justify-center uppercase tracking-wider text-muted-foreground">
                {t({ ko: "비행시간", en: "Flight Hours" })}
              </div>

              {visibleAircrafts.map((aircraft, idx) => {
                const regNo = aircraft.registrationNo;
                const displayName = regNo;
                // 기종별 그룹 헤더 — sortedAircrafts 가 이미 aircraftType 으로 정렬되므로
                // 직전 항목과 type 이 달라지는 경계마다 한 번씩 헤더 row 를 끼워 넣는다.
                const groupKey = aircraft.aircraftType ?? "";
                const prevType =
                  idx > 0 ? visibleAircrafts[idx - 1].aircraftType : undefined;
                const showGroupHeader =
                  idx === 0 || groupKey !== (prevType ?? "");
                const isCollapsed = collapsedGroups.has(groupKey);

                return (
                  <React.Fragment key={regNo}>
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
                          {aircraft.aircraftType ||
                            t({ ko: "미분류", en: "Unclassified" })}
                          <span className="ml-1 normal-case font-medium text-muted-foreground/60">
                            ({groupCounts[groupKey] ?? 0})
                          </span>
                        </span>
                      </button>
                    )}
                    {!isCollapsed && (
                      <>
                    {/* 기체 라벨 셀 — sticky left */}
                    <div
                      className={cn(
                        "relative sticky left-0 z-20 bg-background border-r border-b px-3 py-2 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-accent/50 transition-colors",
                        selectedId === regNo && "bg-accent/80",
                      )}
                      onClick={() => onSelect(aircraft)}
                    >
                      <div className="truncate leading-tight w-full">
                        <span className="font-semibold text-sm">
                          {displayName}
                        </span>
                      </div>
                      {/* ⑤ 기체 가용 상태 배지 — AVAILABLE / IN_FLIGHT / MAINTENANCE / GROUNDED */}
                      {aircraft.status && (
                        <div className="mt-0.5">
                          <StatusBadge
                            config={FLEET_STATUS}
                            value={aircraft.status}
                            className="text-xs h-4 px-1"
                          />
                        </div>
                      )}
                      {aircraft.aircraftModel && (
                        <div
                          className="truncate text-xs text-muted-foreground leading-tight w-full"
                          title={aircraft.aircraftModel}
                        >
                          {aircraft.aircraftModel}
                        </div>
                      )}
                    </div>

                    {/* 날짜별 데이터 셀 */}
                    {days.map((day) => {
                      const dateStr = format(day, "yyyy-MM-dd");
                      const daySchedules =
                        schedulesByAircraft[regNo]?.[dateStr] ?? [];
                      const hourMarkers = getHourMarkers(durationDays);
                      // 연결편 체인 — 커넥터 렌더용. BE 정본 tripId + legSequence 기준.
                      const cellChains = collectTripChains(daySchedules);
                      // 연결편의 승무원 배지는 첫(대표) 편에만 1개 표시하고 나머지는 억제한다.
                      const suppressedCrewBadgeIds = new Set<string>();
                      const crewChainLegsByLeadId = new Map<
                        string,
                        Schedule[]
                      >();
                      const seenTripIds = new Set<string>();
                      for (const s of daySchedules) {
                        if (!s.tripId || seenTripIds.has(s.tripId)) continue;
                        seenTripIds.add(s.tripId);
                        const legs = collectTripLegs(daySchedules, s);
                        if (legs.length < 2) continue;
                        const leadId = legs[0]?.id;
                        if (leadId) crewChainLegsByLeadId.set(leadId, legs);
                        for (let i = 1; i < legs.length; i++) {
                          const legId = legs[i]?.id;
                          if (legId) suppressedCrewBadgeIds.add(legId);
                        }
                      }

                      // 드롭 타깃 시각 단서 — hover 셀이 이 셀이면서 원본 셀과 다른 경우
                      // (같은 행 다른 날짜 / 다른 행 같은 날짜 / 다른 행 다른 날짜 모두 포함)
                      const isDropTarget =
                        !!drag &&
                        drag.hoverRegNo === regNo &&
                        drag.hoverDateStr === dateStr &&
                        (drag.origRegNo !== regNo ||
                          drag.dayDateStr !== dateStr);
                      // 그룹 행이동 목표 행 — 해당 행 전체 셀을 하이라이트.
                      const isGroupRowTarget =
                        !!drag?.isGroup &&
                        drag.groupSameRow &&
                        drag.groupTargetRegNo === regNo &&
                        drag.groupTargetRegNo !== drag.origRegNo;
                      const highlightTarget = isDropTarget || isGroupRowTarget;

                      return (
                        <div
                          key={dateStr}
                          data-aircraft-regno={regNo}
                          data-day-date={dateStr}
                          className={cn(
                            "relative border-r last:border-r-0 border-b min-h-20 transition-colors",
                            highlightTarget && !drag?.hoverInvalid
                              ? "bg-primary/10 ring-1 ring-primary/40 ring-inset"
                              : highlightTarget && drag?.hoverInvalid
                                ? "bg-destructive/10 ring-1 ring-destructive/40 ring-inset"
                                : "bg-muted/5 hover:bg-muted/10",
                          )}
                        >
                          <HourGridLines markers={hourMarkers} />
                          {/* 현재 시각 vertical line */}
                          {dateStr === todayStr && <NowIndicatorLine />}

                          {/* 다른 셀로 드래그 중일 때 hover 셀에 ghost preview 바 (시각/사유 툴팁은 셀 직속에서 통합 렌더링) */}
                          {isDropTarget && drag && (
                            <div
                              className={cn(
                                "absolute top-1/2 -translate-y-1/2 h-14 rounded-sm border-2 border-dashed pointer-events-none z-10",
                                drag.hoverInvalid
                                  ? "bg-destructive/15 border-destructive/60"
                                  : "bg-primary/15 border-primary/60",
                              )}
                              style={{
                                left: `${(drag.previewStartMin / 1440) * 100}%`,
                                width: `${(drag.duration / 1440) * 100}%`,
                              }}
                            />
                          )}

                          {/* 드래그 시각/사유 툴팁 — bar 의 overflow-hidden 및 stacking context 회피 위해 셀 직속에 배치.
                              hover 가 이 셀이면 origin(same-cell drag) 이든 target(cross-cell ghost) 이든 항상 여기서 표시. */}
                          {drag &&
                            drag.moved &&
                            drag.hoverRegNo === regNo &&
                            drag.hoverDateStr === dateStr && (() => {
                              const swapTarget = drag.hoverSwapTargetId
                                ? safeSchedules.find((s) => s.id === drag.hoverSwapTargetId)
                                : null;
                              const draggedSchedule = safeSchedules.find((s) => s.id === drag.scheduleId);
                              const labelA =
                                draggedSchedule?.callsign ||
                                draggedSchedule?.scheduleNo ||
                                draggedSchedule?.aircraftId ||
                                drag.scheduleId;
                              const labelB =
                                swapTarget?.callsign ||
                                swapTarget?.scheduleNo ||
                                swapTarget?.aircraftId ||
                                drag.hoverSwapTargetId;
                              const isSwapCandidate = !drag.hoverInvalid && !!drag.hoverSwapTargetId;
                              return (
                                <div
                                  className={cn(
                                    "absolute -translate-x-1/2 -translate-y-full z-50 px-2 py-0.5 rounded text-xs whitespace-nowrap shadow-lg pointer-events-none",
                                    drag.hoverInvalid && drag.hoverReason
                                      ? "bg-destructive text-destructive-foreground"
                                      : isSwapCandidate
                                        ? "bg-primary text-primary-foreground font-medium"
                                        : "bg-foreground text-background font-mono tabular-nums",
                                  )}
                                  style={{
                                    left: `${((drag.previewStartMin + drag.duration / 2) / 1440) * 100}%`,
                                    top: "8px",
                                  }}
                                >
                                  {drag.hoverInvalid && drag.hoverReason
                                    ? drag.hoverReason
                                    : isSwapCandidate
                                      ? t({ ko: `교환: ${labelA} ↔ ${labelB}`, en: `Swap: ${labelA} ↔ ${labelB}` })
                                      : `${minutesToTimeStr(drag.previewStartMin)}–${minutesToTimeStr(drag.previewStartMin + drag.duration)}`}
                                </div>
                              );
                            })()}

                          {/* 스테이징 원위치 ghost — base 위치에 흐릿하게. 새 위치로의 연결 화살표는
                              그리드 상단 SVG 오버레이가 DOM 측정으로 그린다(셀 가로지름 지원). */}
                          {(stagedGhostsByCell[regNo]?.[dateStr] ?? []).map(
                            (g) => {
                              const {
                                durationMinutes: gDur,
                                startMinutes: gStart,
                              } = getBarStyles(g);
                              return (
                                <div
                                  key={`ghost-${g.id}`}
                                  data-staged-ghost={g.id}
                                  className="absolute top-1/2 -translate-y-1/2 h-14 rounded-sm border border-dashed border-warning/50 bg-warning/8 pointer-events-none z-[6]"
                                  style={{
                                    left: `${(gStart / 1440) * 100}%`,
                                    width: `${(gDur / 1440) * 100}%`,
                                  }}
                                  title={t({
                                    ko: "원래 위치 (확정 전)",
                                    en: "Original position (before confirm)",
                                  })}
                                />
                              );
                            },
                          )}

                          {/* 연결편 커넥터 — 확정된 연결편(trip)의 레그 사이를 중립 점선으로
                              잇는다. bar 는 overflow-hidden 이라 셀 직속 absolute.
                              바 세로중심(top-1/2)에 정렬, pointer-events-none, 바(z-10)보다 아래(z-[7]). */}
                          {cellChains
                            .flatMap((legs) =>
                              legs.slice(0, -1).map((leg, i) => {
                                const prev = getBarStyles(leg);
                                const next = getBarStyles(legs[i + 1]);
                                const prevEnd =
                                  prev.startMinutes + prev.durationMinutes;
                                const gap = next.startMinutes - prevEnd;
                                if (gap <= 0) return null;
                                return (
                                  <div
                                    key={`conn-${leg.id}`}
                                    data-testid={`fleet-connector-${leg.id}`}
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
                              TEXT_THRESHOLD_BY_DURATION[durationDays] ?? 90;
                            const showText = durationMinutes >= threshold;
                            const status = (
                              schedule.status ?? "PLANNED"
                            ).toUpperCase();
                            const locked = isScheduleLocked(schedule, dateStr);
                            // 스테이징(확정 대기) 상태 — amber ring 으로 변경됨을 표시.
                            const isStaged =
                              !!schedule.id && pendingMoves.has(schedule.id);
                            // 멀티선택 상태 — sky ring. 그룹 드래그 중인 멤버는 함께 시각 이동.
                            const isSelected =
                              !!schedule.id && selectedIds.has(schedule.id);
                            const isGroupMember =
                              !!drag?.isGroup &&
                              !!schedule.id &&
                              drag.members.some(
                                (m) => m.scheduleId === schedule.id,
                              );
                            // 본체 바: origRegNo + origDateStr 셀에 그려진 것.
                            // 본체는 항상 원래 자리 유지 — hover 이동 시 ghost 가 별도로 미리보기 표시.
                            // 같은 셀 내부 시각 조정 (deltaMin 변경) 일 때만 본체가 따라 시프트.
                            const isOrigBar =
                              drag?.scheduleId === schedule.id &&
                              drag?.dayDateStr === dateStr &&
                              drag?.origRegNo === regNo;
                            const sameCell =
                              isOrigBar &&
                              drag.hoverRegNo === drag.origRegNo &&
                              drag.hoverDateStr === drag.dayDateStr;
                            const isDragging = sameCell;

                            // ③ PIC/SIC 결손 배지 — 연결편(멀티레그)은 대표 편 1개로 통합.
                            // 대표 편이면 체인 전체 레그를, 아니면 자기 자신만 집계.
                            const badgeLegs = schedule.id
                              ? crewChainLegsByLeadId.get(schedule.id)
                              : undefined;
                            const badgeScope = badgeLegs ?? [schedule];
                            // 좌석 결손 판정은 mission(실제 배정 좌석)으로 한다.
                            // role(승무원 자격 C/F/DISP)이 아님 — 기장 자격자(role=C)가
                            // 부기장 좌석(mission=F)을 맡는 경우가 있어 role 로 판정하면 오탐.
                            // mission 미제공(구 데이터)만 role 로 폴백.
                            const crewSeat = (c: NonNullable<Schedule["crew"]>[number]) =>
                              (c.mission || c.role || "").toUpperCase();
                            const legMissesPic = (leg: Schedule) =>
                              !(leg.crew ?? []).some((c) => crewSeat(c) === "C") &&
                              (leg.status ?? "").toUpperCase() !== "CANCELED";
                            const legMissesSic = (leg: Schedule) => {
                              const cl = leg.crew ?? [];
                              const legHasPic = cl.some((c) => crewSeat(c) === "C");
                              // 교관·심사관·학생 임무도 부기장 좌석을 채운 것으로 본다(훈련·검정비행).
                              const legHasSic = cl.some((c) => fillsSecondSeat(crewSeat(c)));
                              return (
                                legHasPic &&
                                !legHasSic &&
                                (leg.status ?? "").toUpperCase() !== "CANCELED"
                              );
                            };
                            const missingPic = badgeScope.some(legMissesPic);
                            const missingSic =
                              !missingPic && badgeScope.some(legMissesSic);
                            // 억제된 비대표 레그는 배지 미표시.
                            const showCrewBadge =
                              (missingPic || missingSic) &&
                              !(schedule.id
                                ? suppressedCrewBadgeIds.has(schedule.id)
                                : false);

                            // ① ATD/ATA 마커 — 계획(ETD/ETA) 대비 실제(ATD/ATA) 가 다르면 위치에 ▼ 표시
                            // 늦음=빨강, 빠름=파랑. 드래그 중에는 시각 위치가 변하므로 숨김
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
                            // wrap 정규화된 분 차이 — 양수=지연(red), 음수=조기(blue)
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
                            const atdIsLate = showAtdMarker && atdDiff > 0;
                            const ataIsLate = showAtaMarker && ataDiff > 0;

                            let style = baseStyle;
                            let previewStart = startMinutes;
                            let previewEnd = startMinutes + durationMinutes;
                            if (isDragging && drag) {
                              previewStart = drag.previewStartMin;
                              previewEnd = drag.previewStartMin + drag.duration;
                              style = {
                                ...baseStyle,
                                left: `${(drag.previewStartMin / 1440) * 100}%`,
                                width: `${(drag.duration / 1440) * 100}%`,
                              };
                            } else if (isGroupMember && drag) {
                              // 그룹 비-anchor 멤버: 공유 deltaMin 만큼 시각 이동(미리보기).
                              const gs = startMinutes + drag.deltaMin;
                              previewStart = gs;
                              previewEnd = gs + durationMinutes;
                              style = {
                                ...baseStyle,
                                left: `${(gs / 1440) * 100}%`,
                                width: `${(durationMinutes / 1440) * 100}%`,
                              };
                            }

                            // ring 우선순위: 드래그>그룹>선택>스테이징.
                            // 드래그/그룹: primary(유효) / destructive(무효)
                            // 선택: ring (=accent, §2 --ring 토큰) — sky 임의색 대신 시맨틱 토큰
                            // 스테이징: warning 계열 — amber 임의색 대신 시맨틱 토큰
                            const ringClass = locked
                              ? ""
                              : isDragging
                                ? "ring-2 ring-primary"
                                : isGroupMember
                                  ? drag?.hoverInvalid
                                    ? "ring-2 ring-destructive"
                                    : "ring-2 ring-primary"
                                  : isSelected
                                    ? "ring-2 ring-ring"
                                    : isStaged
                                      ? "ring-2 ring-warning ring-offset-1 ring-offset-background"
                                      : "";

                            return (
                              <React.Fragment
                                key={
                                  schedule.id ??
                                  `${regNo}-${dateStr}-${startMinutes}`
                                }
                              >
                                {/* ③ PIC/SIC 결손 배지 — 본체 바 좌측 외부. PIC 결손=빨강 / SIC 결손=주황. 클릭 시 승무원 배정 Dialog */}
                                {showCrewBadge && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        className={cn(
                                          "absolute h-6 w-6 rounded-l-lg border shadow-sm flex items-center justify-center z-[8] cursor-pointer transition-colors",
                                          // PIC 미배정=destructive, SIC 미배정=orange(KEEP — 2단계 구분)
                                          missingPic
                                            ? "bg-destructive/85 hover:bg-destructive/90 border-destructive/40"
                                            : "bg-orange-400/85 dark:bg-orange-500/80 hover:bg-orange-500/90 dark:hover:bg-orange-500 border-orange-600/40",
                                        )}
                                        style={{
                                          left: `${(startMinutes / 1440) * 100}%`,
                                          top: "50%",
                                          transform: "translate(-100%, -50%)",
                                        }}
                                        aria-label={
                                          missingPic
                                            ? "PIC 미배정"
                                            : "SIC 미배정"
                                        }
                                        onMouseDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAssignTargetId(
                                            schedule.id ?? null,
                                          );
                                        }}
                                      >
                                        {/* destructive 배경(PIC)=text-destructive-foreground, orange 배경(SIC)=text-white(KEEP) */}
                                        <AlertTriangle className={cn("h-3 w-3", missingPic ? "text-destructive-foreground" : "text-white")} />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent
                                      side="top"
                                      hideArrow
                                      className="bg-popover text-popover-foreground border border-border shadow-md"
                                    >
                                      <div className="space-y-1">
                                        <p className="font-semibold">
                                          {missingPic
                                            ? t({
                                                ko: "PIC(기장) 미배정",
                                                en: "PIC unassigned",
                                              })
                                            : t({
                                                ko: "SIC(부기장) 미배정",
                                                en: "SIC unassigned",
                                              })}
                                        </p>
                                        <p className="text-xs opacity-70">
                                          {t({
                                            ko: "클릭하여 배정",
                                            en: "Click to assign",
                                          })}
                                        </p>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                {/* 회항 표식 — divertedYn=true 일 때 바 우측 바깥에 세로 막대 배지(가로 축소). 색은 §3 시맨틱 warning 토큰. */}
                                {schedule.divertedYn === true && (
                                  <div
                                    className="absolute h-6 w-3 rounded-r-md shadow-sm flex items-center justify-center z-[9] pointer-events-none bg-warning text-warning-foreground"
                                    style={{
                                      left: `${((startMinutes + durationMinutes) / 1440) * 100}%`,
                                      top: "50%",
                                      transform: "translate(0, -50%)",
                                    }}
                                    aria-label="회항"
                                  >
                                    <span className="font-bold text-sm leading-none">!</span>
                                  </div>
                                )}
                                {/* ① ATD 마커 — 블럭 위 ▼. 늦음=red, 빠름=blue. 호버 시 시간 차이 툴팁 */}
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
                                          {t({ ko: "계획", en: "Planned" })}{" "}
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
                                {/* ① ATA 마커 — 블럭 위 ▼. 늦음=red, 빠름=blue. 호버 시 시간 차이 툴팁 */}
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
                                            ataIsLate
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
                                          {t({ ko: "계획", en: "Planned" })}{" "}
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
                                <FlightPopover
                                  schedule={schedule}
                                  onAssignCrew={() =>
                                    setAssignTargetId(schedule.id ?? null)
                                  }
                                  open={openPopoverScheduleId === schedule.id}
                                  onOpenChange={(open) => {
                                    if (open) {
                                      setOpenPopoverScheduleId(
                                        schedule.id ?? null,
                                      );
                                    } else if (
                                      openPopoverScheduleId === schedule.id
                                    ) {
                                      setOpenPopoverScheduleId(null);
                                    }
                                  }}
                                  collisionBoundary={collisionBoundaries}
                                >
                                  <div
                                    style={style}
                                    data-staged-bar={
                                      isStaged ? schedule.id : undefined
                                    }
                                    ref={
                                      highlightedScheduleId === schedule.id
                                        ? (node) => {
                                            if (!node) return;
                                            if (
                                              scrolledScheduleIdRef.current ===
                                              highlightedScheduleId
                                            ) {
                                              return;
                                            }
                                            node.scrollIntoView({
                                              behavior: "smooth",
                                              block: "center",
                                              inline: "center",
                                            });
                                            scrolledScheduleIdRef.current =
                                              highlightedScheduleId;
                                          }
                                        : undefined
                                    }
                                    onMouseDown={(e) =>
                                      handleBarMouseDown(
                                        e,
                                        schedule,
                                        dateStr,
                                        regNo,
                                        durationMinutes,
                                        startMinutes,
                                      )
                                    }
                                    onClickCapture={(e) => {
                                      if (suppressClickRef.current) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        // 원샷 — 이 click 만 억제하고 즉시 해제.
                                        // (Ctrl+클릭은 mousedown 에서 플래그만 켜고 여기서 해제)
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
                                      "absolute top-1/2 -translate-y-1/2 h-14 rounded-sm flex flex-col justify-center text-center transition-all border shadow-sm overflow-hidden hover:shadow-md select-none z-10 box-border gap-1",
                                      // 좌우 padding 0 — BarCallsignLabel 이 hasSidePanels=true 일 때 inset-x-[14px] 로 사이드 영역 회피.
                                      showText && "py-1 pb-2",
                                      getBarColor(status).bg,
                                      getBarColor(status).border,
                                      locked
                                        ? "cursor-not-allowed opacity-70"
                                        : isDragging
                                          ? "cursor-grabbing z-20 shadow-lg"
                                          : "cursor-grab",
                                      isGroupMember &&
                                        drag &&
                                        !isDragging &&
                                        "z-20 shadow-lg",
                                      ringClass,
                                    )}
                                  >
                                    {/* callsign 라벨 — BarCallsignLabel 단독으로 가로/세로/숨김 자동 결정.
                                        hasSidePanels=true 일 때 RouteCodesFit 사이드 영역(14px) 회피.
                                        30일 뷰는 셀이 너무 좁아 사이드 영역 의미 없으므로 표시 안 함. */}
                                    {(() => {
                                      const hasSidePanels =
                                        showText && durationDays !== 30;
                                      return (
                                        <>
                                          <BarCallsignLabel
                                            text={
                                              schedule.callsign ||
                                              schedule.scheduleNo ||
                                              schedule.aircraftId ||
                                              ""
                                            }
                                            durationDays={durationDays}
                                            hasSidePanels={hasSidePanels}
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
                              </React.Fragment>
                            );
                          })}
                        </div>
                      );
                    })}

                    {/* 비행시간 패널 — sticky right.
                        컨테이너 425px 미만은 숨김(모바일) — 행 클릭 시 상세 패널(FleetScheduleDetailPanel)에서 확인 가능. */}
                    {(() => {
                      const hours = aircraftFlightHours[regNo] ?? {
                        monthly: 0,
                        yearly: 0,
                      };
                      return (
                        <div className="hidden @[425px]:flex sticky right-0 z-20 bg-background border-l border-b px-3 py-2 items-center">
                          <div className="space-y-1.5 w-full">
                            <div className="space-y-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs text-muted-foreground">
                                  {t({ ko: "월", en: "Month" })}
                                </span>
                                <span className="font-mono text-xs text-foreground">
                                  {hours.monthly}h
                                </span>
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs text-muted-foreground">
                                  {t({ ko: "연", en: "Year" })}
                                </span>
                                <span className="font-mono text-xs text-foreground">
                                  {hours.yearly}h
                                </span>
                              </div>
                            </div>
                            {aircraft.totalFlightHours != null && (
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs text-muted-foreground">
                                    {t({ ko: "누적", en: "Total" })}
                                  </span>
                                  <span className="font-mono text-xs text-muted-foreground">
                                    {aircraft.totalFlightHours}h
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                      </>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
          </ScrollArea>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent md:hidden" aria-hidden />
        </div>
      )}
    </div>
  );
}
