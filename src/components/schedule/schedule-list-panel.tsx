"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Plus,
  Calendar,
  CalendarDays,
  LayoutList,
  TableOfContents,
  FileText,
  ChevronRight,
  AlertTriangle,
  ClipboardList,
  Eye,
  Check,
  Navigation,
  Plane,
  Filter,
  Trash2,
  CheckCheck,
  Loader2,
  Link2,
  Link2Off,
  CircleDashed,
  CircleHelp,
  Wand2,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { PromptDialog } from "@/components/common/prompt-dialog";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { ScheduleFilters } from "@/components/schedule/schedule-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { ScheduleStatusCards } from "@/components/schedule/schedule-status-cards";
import {
  type Schedule,
  formatLocalTime,
  useChangeScheduleStatus,
} from "@/services/schedule";
import { collectTripChains } from "@/lib/trip-legs";
import { computeConnectedFlights } from "@/lib/connected-flights";
import { TripRail, getTripRun } from "@/components/common/trip-rail";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { SkeletonTable } from "@/components/common/skeleton-table";
import { ScheduleCard } from "./schedule-card";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { useCrewList } from "@/services/crew";
import { useDocumentGlobalList } from "@/services/documents";
import {
  useDailyFlightLogList,
  type DailyFlightLog,
} from "@/services/daily-flight-log";
import {
  computeDelay,
  isOnTime,
  isDepartureOverdue,
  isArrivalOverdue,
  isConfirmationOverdue,
} from "@/lib/schedule-delay";
import { useNow } from "@/hooks/use-now";
import { findCrewBySeat } from "@/lib/crew-seat";
import { countMissingCrewSeats } from "@/lib/crew-auto-assign-day";
import { CrewAutoAssignDayDialog } from "./crew-auto-assign-day-dialog";
import { cn } from "@/lib/utils";

// 상태 전이 옵션 — 상세 패널과 동일하게 6개 모두 노출(FE 사전 가드 없음, 룰은 BE 강제).
const SCHEDULE_STATUS_OPTIONS = Object.keys(SCHEDULE_STATUS);

type ScheduleGroup = {
  /** 그룹 안정 키 — contract 모드에서는 contractId/__orphan__, date 모드에서는 YYYY-MM-DD/__nodate__ */
  groupKey: string;
  groupLabel: string;
  schedules: Schedule[];
};

function groupByContract(
  schedules: Schedule[],
  t: (m: { ko: string; en: string }) => string,
): ScheduleGroup[] {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.reservationContractId ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  const groups: ScheduleGroup[] = [];
  for (const [contractId, list] of map) {
    // 그룹 내 정렬: flightDate asc → etd asc (없으면 맨 뒤)
    list.sort((a, b) => {
      const da = a.flightDate ?? "￿";
      const db = b.flightDate ?? "￿";
      if (da !== db) return da.localeCompare(db);
      const ea = a.etd ?? "￿";
      const eb = b.etd ?? "￿";
      return ea.localeCompare(eb);
    });
    const contractLabel =
      contractId === "__orphan__"
        ? t({ ko: "기타", en: "Others" })
        : contractId;
    groups.push({
      groupKey: contractId,
      groupLabel: contractLabel,
      schedules: list,
    });
  }
  // 그룹 정렬: contractId asc, __orphan__ 은 맨 뒤
  groups.sort((a, b) => {
    if (a.groupKey === "__orphan__") return 1;
    if (b.groupKey === "__orphan__") return -1;
    return a.groupKey.localeCompare(b.groupKey);
  });
  return groups;
}

function groupByDate(
  schedules: Schedule[],
  t: (m: { ko: string; en: string }) => string,
): ScheduleGroup[] {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.flightDate ?? "__nodate__";
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  const groups: ScheduleGroup[] = [];
  for (const [dateKey, list] of map) {
    // 그룹 내 정렬: etd asc (없으면 맨 뒤)
    list.sort((a, b) => {
      const ea = a.etd ?? "￿";
      const eb = b.etd ?? "￿";
      return ea.localeCompare(eb);
    });
    const dateLabel =
      dateKey === "__nodate__"
        ? t({ ko: "날짜 미정", en: "No date" })
        : dateKey;
    groups.push({ groupKey: dateKey, groupLabel: dateLabel, schedules: list });
  }
  // 그룹 정렬: 날짜 asc, __nodate__ 은 맨 뒤
  groups.sort((a, b) => {
    if (a.groupKey === "__nodate__") return 1;
    if (b.groupKey === "__nodate__") return -1;
    return a.groupKey.localeCompare(b.groupKey);
  });
  return groups;
}

type AircraftSubgroup = {
  /** 복합키: `${dateKey}|||${aircraftId | "__noaircraft__"}` — 접기 상태 키로 사용 */
  subKey: string;
  aircraftLabel: string;
  schedules: Schedule[];
};

/** 기체 서브그룹 최소 편수. 이 수 이상일 때만 서브헤더·접기·OFP tri-state 를 표시. */
const MIN_AIRCRAFT_GROUP = 2;

/** date 뷰 전용: 날짜 그룹 안을 aircraftId 별로 분류.
 * - subgroups: 같은 aircraftId 편수 ≥ MIN_AIRCRAFT_GROUP → 서브헤더 + 접기 + OFP tri-state.
 * - singles : 편수 = 1 → 날짜 직속 평면 행(서브헤더 없음). */
function getAircraftSubgroups(
  dateKey: string,
  schedules: Schedule[],
  t: (m: { ko: string; en: string }) => string,
): { subgroups: AircraftSubgroup[]; singles: Schedule[] } {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.aircraftId ?? "__noaircraft__";
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  const subgroups: AircraftSubgroup[] = [];
  const singleSchedules: Schedule[] = [];
  for (const [aircraftKey, list] of map) {
    // 서브그룹·단독 모두 etd asc 정렬
    list.sort((a, b) => {
      const ea = a.etd ?? "￿";
      const eb = b.etd ?? "￿";
      return ea.localeCompare(eb);
    });
    if (list.length >= MIN_AIRCRAFT_GROUP) {
      subgroups.push({
        subKey: `${dateKey}|||${aircraftKey}`,
        aircraftLabel:
          aircraftKey === "__noaircraft__"
            ? t({ ko: "기체 미지정", en: "No aircraft" })
            : aircraftKey,
        schedules: list,
      });
    } else {
      singleSchedules.push(...list);
    }
  }
  // 서브그룹 정렬: aircraftId asc, __noaircraft__ 은 맨 뒤
  subgroups.sort((a, b) => {
    const ak = a.subKey.split("|||")[1];
    const bk = b.subKey.split("|||")[1];
    if (ak === "__noaircraft__") return 1;
    if (bk === "__noaircraft__") return -1;
    return ak.localeCompare(bk);
  });
  // 단독 편 정렬: etd asc
  singleSchedules.sort((a, b) => {
    const ea = a.etd ?? "￿";
    const eb = b.etd ?? "￿";
    return ea.localeCompare(eb);
  });
  return { subgroups, singles: singleSchedules };
}

/** 미확정 연결편 후보 체인 — 같은 체인에 속한 모든 레그가 동일 객체를 공유한다. */
interface CandidateChain {
  key: string;
  legs: Schedule[];
}

/** 확정 전 연결편 "후보" — 스케줄 id → 체인.
 * BE 는 확정(POST /ofps) 전까지 tripId/legSequence 를 주지 않으므로(docs/6-erd.md §3.10 비고)
 * 목록에 아무 단서가 없다. 같은 기체·같은 날의 공간(도착지=다음 출발지)·시간 연속 편을
 * 휴리스틱으로 묶어 "후보" 로만 보여준다.
 * 감지·안내 전용 — 승무원 배정·전파의 기준은 언제나 tripId 다(schedule-crew-tab 과 동일 원칙). */
function buildCandidateChains(
  schedules: Schedule[],
): Map<string, CandidateChain> {
  const out = new Map<string, CandidateChain>();
  const unconfirmed = schedules.filter((s) => !s.tripId && s.id);
  if (unconfirmed.length < 2) return out;
  for (const chain of computeConnectedFlights(unconfirmed, {
    keyOf: (s) => [s.aircraftId ?? ""],
  })) {
    if (!chain.isMultiLeg) continue;
    const entry: CandidateChain = {
      key: `${chain.key}|${chain.legs[0]?.id ?? ""}`,
      legs: chain.legs,
    };
    for (const leg of chain.legs) if (leg.id) out.set(leg.id, entry);
  }
  return out;
}

/** 렌더된 서브그룹이 "정확히 하나의 후보 체인 전체" 일 때만 그 체인을 반환.
 * 부분만 겹치면(체인 중간에 끊긴 편이 섞임) 헤더 일괄 확정이 사용자가 보는 범위와
 * 어긋나므로 노출하지 않는다 — 그 경우엔 행 배지 팝오버로만 확정한다. */
function subgroupCandidateChain(
  list: Schedule[],
  chains: Map<string, CandidateChain>,
): CandidateChain | null {
  const headId = list[0]?.id;
  const chain = headId ? chains.get(headId) : undefined;
  if (!chain || chain.legs.length !== list.length) return null;
  return list.every((s) => s.id && chains.get(s.id)?.key === chain.key)
    ? chain
    : null;
}

/** 후보 체인의 공간 경로 — "RKSS → RKSW → RKPK". legs 는 (date, etd) 오름차순 보장. */
function candidateRoute(legs: Schedule[]): string {
  const points = [
    legs[0]?.departureHeliportId,
    ...legs.map((l) => l.arrivalHeliportId),
  ];
  return points.map((p) => p ?? "-").join(" → ");
}

/** getTripRun 의 후보판 — 렌더 배열 인접 원소의 체인 키를 비교해 run 위치를 판정.
 * 인접 기반이라 레그가 흩어져 렌더되면 자동으로 단독 취급되어 레일이 안 그려진다(TripRail 과 동일 degrade). */
function getCandidateRun(
  list: Schedule[],
  i: number,
  chains: Map<string, CandidateChain>,
): { inTrip: boolean; isStart: boolean; isEnd: boolean } {
  const keyAt = (j: number) => {
    const id = list[j]?.id;
    return id ? chains.get(id)?.key : undefined;
  };
  const key = keyAt(i);
  if (!key) return { inTrip: false, isStart: false, isEnd: false };
  return {
    inTrip: true,
    isStart: keyAt(i - 1) !== key,
    isEnd: keyAt(i + 1) !== key,
  };
}

/** 미확정 연결편 후보 레일 — 확정본 TripRail 과 같은 자리(left-2)에 그리되 색·선·노드를 모두 달리한다.
 * 색만으로는 구분이 불충분하다: 다크 토큰 명도가 info(0.72) 대 muted-foreground(0.70) 로 0.02 차이라
 * 채도로만 갈리고, 색맹 사용자에겐 아예 구분되지 않는다(WCAG 1.4.1).
 * → 노드를 다른 아이콘 계열(점선 원/물음표)로 바꿔 형태만으로도 "확정 아님" 이 읽히게 한다.
 * 세로선은 w-px+bg 로는 점선이 안 되므로 border-l + border-dashed 로 그린다. */
function CandidateTripRail({
  pos,
  visible,
}: {
  pos: { inTrip: boolean; isStart: boolean; isEnd: boolean };
  visible: boolean;
}) {
  if (!pos.inTrip || !visible || (pos.isStart && pos.isEnd)) return null;
  const isMiddle = !pos.isStart && !pos.isEnd;
  const nodeClass =
    "pointer-events-none absolute left-2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 text-muted-foreground";
  return (
    <>
      {/* 세로 점선 — w-0 이라 -translate-x-1/2 가 먹지 않아 선 두께의 절반만 보정해 노드 중심과 맞춘다. */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-2 w-0 -translate-x-[0.75px] border-l-[1.5px] border-dashed border-muted-foreground/50",
          pos.isStart
            ? "top-1/2 bottom-0"
            : pos.isEnd
              ? "top-0 bottom-1/2"
              : "top-0 bottom-0",
        )}
      />
      {isMiddle ? (
        <CircleHelp aria-hidden className={nodeClass} />
      ) : (
        <CircleDashed aria-hidden className={nodeClass} />
      )}
    </>
  );
}

/** 후보 배지 = 확정 진입점. 확정 버튼이 그리드 상단 툴바에만 있으면 사용자가
 * "체크박스 N개 찍기 → 시선을 화면 위로 이동 → 버튼 찾기" 를 거쳐야 한다.
 * 이미 체인을 감지해 배지까지 띄운 자리에서 바로 확정할 수 있게 팝오버를 단다.
 * (설명 문구는 기존 툴팁에 있던 것을 그대로 옮겼다 — 툴팁+팝오버 동시 부착은
 *  같은 트리거에 두 겹 레이어가 겹쳐 뜨므로 팝오버 한쪽으로 일원화.) */
function CandidateTripPopover({
  chain,
  canConfirm,
  isTripMutating,
  onConfirm,
  t,
}: {
  chain: CandidateChain;
  canConfirm: boolean;
  isTripMutating: boolean;
  onConfirm: (scheduleIds: string[]) => void;
  t: (m: { ko: string; en: string }) => string;
}) {
  const [open, setOpen] = React.useState(false);
  const legCount = chain.legs.length;
  const head = chain.legs[0];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Badge
          variant="outline"
          data-testid="schedule-row-trip-candidate-chip"
          className="h-5 gap-0.5 px-1 text-xs cursor-pointer border-dashed border-muted-foreground/40 bg-muted/50 text-muted-foreground hover:border-info/40 hover:bg-info/10 hover:text-info transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          <CircleHelp className="h-3 w-3 shrink-0" />
          {t({ ko: "후보", en: "Candidate" })}
        </Badge>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-auto max-w-xs space-y-2 p-3"
      >
        <p className="text-sm font-semibold">
          {t({
            ko: "미확정 연결편 후보",
            en: "Unconfirmed connection candidate",
          })}
        </p>
        <p className="font-mono text-xs text-muted-foreground">
          {[head?.aircraftId, head?.flightDate]
            .filter(Boolean)
            .concat(t({ ko: `${legCount}편`, en: `${legCount} legs` }))
            .join(" · ")}
        </p>
        <p className="font-mono text-xs">{candidateRoute(chain.legs)}</p>
        <p className="text-xs text-muted-foreground">
          {t({
            ko: "도착지와 시각이 이어져 연결편으로 추정되지만 아직 확정되지 않았습니다. 확정 전에는 승무원이 이 편에만 배정됩니다.",
            en: "Arrival and departure line up like a connected trip, but it is not confirmed yet. Until then, crew are assigned to this leg only.",
          })}
        </p>
        {canConfirm && (
          <Button
            size="sm"
            variant="outline"
            className="w-full border-info/30 text-info hover:bg-info/10 hover:text-info"
            disabled={isTripMutating}
            data-testid="candidate-confirm-trip-button"
            onClick={() => {
              setOpen(false);
              onConfirm(chain.legs.map((l) => l.id as string));
            }}
          >
            <Link2 className="mr-2 h-4 w-4" />
            {t({
              ko: `이 ${legCount}편 연결편 확정`,
              en: `Confirm these ${legCount} legs`,
            })}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

interface ScheduleListPanelProps {
  schedules: Schedule[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "date";
  onViewModeChange: (mode: "card" | "grid" | "date") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (schedule: Schedule) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  /** status bar 활성 status. ScheduleStatusCards 로 그대로 전달. */
  activeStatus?: string;
  /** status bar 클릭 콜백. null = All 로 해제. */
  onStatusClick?: (status: string | null) => void;
  /** URL ?date= 진입 시 필터 UI 동기화용 외부 주입 값. ScheduleFilters 로 전달. */
  filterOverrides?: FilterRecord;
  /** 운항일지 보기 — 우측 패널 오버레이로 진입 */
  onViewDailyLog?: (log: DailyFlightLog, sourceRect?: DOMRect) => void;
  /** 운항일지 생성 — 우측 패널 오버레이로 진입 */
  onCreateDailyLog?: (date: string, schedules: Schedule[], sourceRect?: DOMRect) => void;
  /** 활성 운항일지 날짜 — 이 날짜 외 그룹을 dim 처리 */
  activeDailyLogDate?: string | null;
  /** OFP 다중선택 — 선택된 스케줄 id 집합 (grid/date 뷰에서 체크박스 노출) */
  ofpSelection?: Set<string>;
  /** OFP 체크박스 토글 */
  onToggleOfp?: (id: string) => void;
  /** 스케줄들을 연결편(trip)으로 확정 — POST /ofps.
   * 인자 생략 시 체크박스 선택 집합(ofpSelection), 명시 시 그 id 들이 대상. */
  onConfirmTrip?: (scheduleIds?: string[]) => void;
  /** 선택된 스케줄이 속한 연결편 해제 — DELETE /ofps/{tripId} */
  onReleaseTrip?: () => void;
  /** 연결편 확정/해제 진행 중 — 버튼 disable */
  isTripMutating?: boolean;
  /** 선택된 스케줄들 일괄 삭제 (동일 다중선택 집합 대상) */
  onBulkDelete?: () => void;
}

export function ScheduleListPanel({
  schedules,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading = false,
  isError = false,
  activeStatus,
  onStatusClick,
  filterOverrides,
  onViewDailyLog,
  onCreateDailyLog,
  activeDailyLogDate,
  ofpSelection,
  onToggleOfp,
  onConfirmTrip,
  onReleaseTrip,
  isTripMutating = false,
  onBulkDelete,
}: ScheduleListPanelProps) {
  const { t } = useLanguage();
  // OFP 체크박스 컬럼은 grid/date 테이블 뷰에서만, 토글 핸들러가 있을 때 노출.
  const selectable = !!onToggleOfp;
  const ofpCount = ofpSelection?.size ?? 0;
  // 선택 집합에 이미 연결편(trip) 소속 레그가 있으면 "연결편 해제" 버튼 노출.
  const hasSelectedTrip = schedules.some(
    (s) => s.id && ofpSelection?.has(s.id) && s.tripId,
  );
  const { canWrite } = usePermissions();
  // 실제 시간 기준 "출발 미기록(ETD 경과)" 경고를 자동 반영하기 위한 60초 tick.
  const now = useNow();
  // 오늘 날짜(로컬, YYYY-MM-DD) — date 뷰 그룹 키(flightDate)와 비교해 TODAY 배지 표시. 자정 넘으면 tick 으로 롤오버.
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(
    new Set(),
  );

  // 기체별 묶기 토글 — date 뷰 전용. localStorage 영속(SSR 안전).
  const [groupByAircraft, setGroupByAircraft] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem("schedule.groupByAircraft");
    return stored === null ? true : stored === "true";
  });
  React.useEffect(() => {
    localStorage.setItem("schedule.groupByAircraft", String(groupByAircraft));
  }, [groupByAircraft]);

  // 일일 운항일지 — 날짜(logDate)별 기존 로그 맵. 있으면 헤더 버튼이 "보기", 없으면 "생성".
  const dailyLogsQuery = useDailyFlightLogList();
  const dailyLogByDate = new Map<string, DailyFlightLog>();
  for (const log of dailyLogsQuery.data ?? [])
    if (log.logDate) dailyLogByDate.set(log.logDate, log);

  function toggleGroup(contractId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(contractId)) {
        next.delete(contractId);
      } else {
        next.add(contractId);
      }
      return next;
    });
  }

  // PIC 이름 lookup 용 crew master. react-query 캐시가 schedule-detail-panel 의
  // 동일 호출과 공유되어 추가 fetch 없음.
  const crewListQuery = useCrewList({});
  const crewById = new Map<string, { crewName?: string }>();
  for (const c of crewListQuery.data ?? []) {
    if (c.employeeNo) crewById.set(c.employeeNo, { crewName: c.crewName });
  }

  // PIC/SIC 등 좌석별 승무원 이름 셀 — crew master 에서 이름 lookup (없으면 crewId mono).
  // max-w 56px — 기체/노선/일자 컬럼에 min-width 하한을 새로 배정하면서 확보한 폭을
  // 이 컬럼에서 회수한 값(§ 테이블 폭 예산). 한글 이름 3음절(예: "김정훈")은 이 폭 안에서
  // 그대로 보이고, 그 이상만 ellipsis 로 축약된다.
  const renderCrewByRole = (schedule: Schedule, role: "C" | "F") => {
    const member = findCrewBySeat(schedule.crew, role);
    if (!member?.crewId) {
      return <span className="text-muted-foreground text-xs">-</span>;
    }
    const master = crewById.get(member.crewId);
    const label = master?.crewName ?? member.crewId;
    return (
      <span
        className={cn(
          "block max-w-[56px] truncate text-xs",
          !master?.crewName && "font-mono text-muted-foreground",
        )}
        title={label}
      >
        {label}
      </span>
    );
  };

  // 스케줄 status 전이 — 상세 패널과 동일 컨벤션. CANCELED 는 사유 입력(PromptDialog) 경유.
  const statusMutation = useChangeScheduleStatus();
  const [cancelTarget, setCancelTarget] = React.useState<Schedule | null>(null);

  const changeStatus = async (schedule: Schedule, target: string) => {
    if (!schedule.id) return;
    if (target === "CANCELED") {
      setCancelTarget(schedule);
      return;
    }
    // 전이 룰은 BE 가 강제 — 거부 시 apiClient 가 toast.error 자동 표시.
    try {
      await statusMutation.mutateAsync({
        id: schedule.id,
        body: { status: target },
      });
      toast.success(
        t({
          ko: `상태가 ${target} 로 변경되었습니다.`,
          en: `Status changed to ${target}.`,
        }),
      );
    } catch (err) {
      console.error("[changeStatus] failed", {
        id: schedule.id,
        to: target,
        error: err,
      });
    }
  };

  const confirmCancel = async (reason: string) => {
    const schedule = cancelTarget;
    if (!schedule?.id) return;
    try {
      await statusMutation.mutateAsync({
        id: schedule.id,
        body: { status: "CANCELED", cancelReason: reason.trim() },
      });
      toast.success(
        t({
          ko: "상태가 CANCELED 로 변경되었습니다.",
          en: "Status changed to CANCELED.",
        }),
      );
    } catch (err) {
      console.error("[changeStatus] failed", {
        id: schedule.id,
        to: "CANCELED",
        error: err,
      });
    }
  };

  // 날짜 그룹 일괄 확정 — 그날 '계획(PLANNED)' 스케줄을 모두 CONFIRMED 로 전이.
  // BE 일괄 상태 endpoint 가 없어 스케줄별 순차 fan-out(전이 룰은 BE 강제).
  const [bulkConfirmTarget, setBulkConfirmTarget] = React.useState<{
    label: string;
    schedules: Schedule[];
  } | null>(null);
  const [bulkConfirming, setBulkConfirming] = React.useState(false);

  // 날짜 그룹 승무원 자동배정 — 그날 C/F 좌석 결손 편을 대상으로 미리보기 다이얼로그를 연다.
  const [autoAssignTarget, setAutoAssignTarget] = React.useState<{
    label: string;
    schedules: Schedule[];
  } | null>(null);

  const runBulkConfirm = async () => {
    const targets = (bulkConfirmTarget?.schedules ?? []).filter((s) => s.id);
    setBulkConfirmTarget(null);
    if (targets.length === 0) return;
    const total = targets.length;
    // 단일 토스트를 같은 id 로 in-place 업데이트해 진행 카운트(n/N)를 실시간 노출.
    const toastId = "schedule-bulk-confirm";
    setBulkConfirming(true);
    toast.loading(
      t({ ko: `확정 중… (0/${total})`, en: `Confirming… (0/${total})` }),
      { id: toastId },
    );
    let ok = 0;
    let fail = 0;
    for (const s of targets) {
      try {
        await statusMutation.mutateAsync({
          id: s.id as string,
          body: { status: "CONFIRMED" },
        });
        ok += 1;
      } catch {
        fail += 1;
      }
      const done = ok + fail;
      if (done < total) {
        toast.loading(
          t({ ko: `확정 중… (${done}/${total})`, en: `Confirming… (${done}/${total})` }),
          { id: toastId },
        );
      }
    }
    setBulkConfirming(false);
    if (fail === 0) {
      toast.success(
        t({ ko: `${ok}건을 확정했습니다.`, en: `Confirmed ${ok} schedule(s).` }),
        { id: toastId },
      );
    } else if (ok === 0) {
      toast.error(
        t({
          ko: `${fail}건 모두 확정하지 못했습니다.`,
          en: `Failed to confirm all ${fail} schedule(s).`,
        }),
        { id: toastId },
      );
    } else {
      toast.warning(
        t({
          ko: `${ok}건 확정 · ${fail}건 실패`,
          en: `${ok} confirmed · ${fail} failed`,
        }),
        { id: toastId },
      );
    }
  };

  // PDF(파일) 보유 여부 — 타입별 전사 문서 목록 1회씩(총 4회) 조회 후 키 Set 으로 매핑.
  // 행마다 조회하지 않고, Documentation 패널과 react-query 캐시 공유라 추가 부하 최소.
  // 배지 색 = 데이터 저장(fplId/tripId/wbId/briefingSheetId), PDF 아이콘 = 아래 Set 보유 여부.
  // 키: FPL/W&B/BRIEF 는 scheduleId, OFP 는 ofpId(=schedule.tripId) 로 매핑됨.
  const fplDocsQuery = useDocumentGlobalList("fpl");
  const ofpDocsQuery = useDocumentGlobalList("ofp");
  const wbDocsQuery = useDocumentGlobalList("wb");
  const briefDocsQuery = useDocumentGlobalList("briefing-sheet");
  const pdfByLabel: Record<string, Set<string>> = {
    FPL: new Set(),
    OFP: new Set(),
    "W&B": new Set(),
    BRIEF: new Set(),
  };
  for (const d of fplDocsQuery.data ?? [])
    if (d.scheduleId) pdfByLabel.FPL.add(d.scheduleId);
  for (const d of ofpDocsQuery.data ?? [])
    if (d.ofpId) pdfByLabel.OFP.add(d.ofpId);
  for (const d of wbDocsQuery.data ?? [])
    if (d.scheduleId) pdfByLabel["W&B"].add(d.scheduleId);
  for (const d of briefDocsQuery.data ?? [])
    if (d.scheduleId) pdfByLabel.BRIEF.add(d.scheduleId);

  // 브리핑 앵커 lookup — 브리핑은 연결편이면 1편째 스케줄에만 저장된다
  // (schedule-briefing-tab 의 앵커 규칙). 2편째 이후 행이 자기 자신만 보면 브리핑이
  // 있는데도 "미작성"으로 뜬다. 행마다 collectTripLegs 를 돌리면 목록 길이의 제곱이
  // 되므로 tripId → 1편째 스케줄 맵을 한 번만 만든다.
  const briefAnchorByTrip = new Map<string, Schedule>();
  for (const legs of collectTripChains(schedules)) {
    const lead = legs[0];
    if (lead?.tripId) briefAnchorByTrip.set(lead.tripId, lead);
  }

  // 미확정 연결편 후보 — 렌더 루프(레일)와 콜사인 셀(배지)이 함께 쓰므로 목록당 한 번만 계산.
  const candidateChains = buildCandidateChains(schedules);

  // 비행시간(분) → "1h 25m" / "45m" 형태
  const formatFlightTime = (mins: number | undefined): string | null => {
    if (mins == null) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  // delay 분을 시각 단서로 표시: |diff| ≤ ON_TIME_THRESHOLD_MIN(10m) = success(정시),
  // 양수 초과 = warning pill(지연, 아이콘 강조), 음수 초과 = success(조기), null = muted.
  const renderDelay = (mins: number | null) => {
    if (mins === null) {
      return <span className="text-muted-foreground">-</span>;
    }
    if (isOnTime(mins)) {
      return <span className="text-success">on time</span>;
    }
    if (mins > 0) {
      return (
        <span className="inline-flex h-4 items-center gap-0.5 rounded-md bg-warning/15 border border-warning/30 text-warning px-1 font-medium leading-none">
          <AlertTriangle className="h-3 w-3 shrink-0" />+{mins}m
        </span>
      );
    }
    return <span className="text-success">{mins}m</span>;
  };

  const columns: ColumnDef<Schedule>[] = [
    {
      header: t({ ko: "콜사인", en: "Callsign" }),
      cell: (schedule) => {
        const depOverdue = isDepartureOverdue(schedule, now);
        const arrOverdue = isArrivalOverdue(schedule, now);
        const overdue = depOverdue || arrOverdue;
        const unconfirmedSoon = isConfirmationOverdue(schedule, now);
        return (
          <span className="inline-flex items-center gap-1">
            {overdue && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  hideArrow
                  className="bg-popover text-popover-foreground border border-border shadow-md"
                >
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {depOverdue
                        ? t({ ko: "출발 미기록", en: "Departure not recorded" })
                        : t({ ko: "도착 미기록", en: "Arrival not recorded" })}
                    </p>
                    <p className="text-xs opacity-80">
                      {depOverdue
                        ? t({
                            ko: "ETD가 지났지만 ATD가 입력되지 않았습니다.",
                            en: "ETD has passed but ATD is not entered.",
                          })
                        : t({
                            ko: "ETA가 지났지만 ATA가 입력되지 않았습니다.",
                            en: "ETA has passed but ATA is not entered.",
                          })}
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            )}
            {unconfirmedSoon && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  hideArrow
                  className="bg-popover text-popover-foreground border border-border shadow-md"
                >
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {t({ ko: "미확정", en: "Unconfirmed" })}
                    </p>
                    <p className="text-xs opacity-80">
                      {t({
                        ko: "출발이 임박했지만 아직 확정되지 않았습니다.",
                        en: "Departure is approaching but not yet confirmed.",
                      })}
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            )}
            {schedule.callsign ? (
              <span className="font-mono text-xs">{schedule.callsign}</span>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
            {schedule.tripId &&
              (() => {
                const tripId = schedule.tripId as string;
                const legSequence = schedule.legSequence;
                const isFirstLeg = legSequence === 1;
                const isFinalLeg = schedule.isTerminalLeg === true;
                const legEdgeLabel =
                  isFirstLeg && isFinalLeg
                    ? { ko: "단독 leg", en: "SINGLE LEG" }
                    : isFinalLeg
                      ? { ko: "최종 leg", en: "FINAL LEG" }
                      : isFirstLeg
                        ? { ko: "첫 leg", en: "FIRST LEG" }
                        : null;
                return (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge
                        variant="outline"
                        data-testid="schedule-row-trip-chip"
                        className="h-5 gap-0.5 px-1 text-xs cursor-default border-info/20 bg-info/10 text-info"
                      >
                        <Link2 className="h-3 w-3 shrink-0" />
                        {typeof legSequence === "number" ? `L${legSequence}` : null}
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      hideArrow
                      className="bg-popover text-popover-foreground border border-border shadow-md"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold">
                          {typeof legSequence === "number"
                            ? t({ ko: `연결편 ${legSequence}편째`, en: `Leg ${legSequence}` })
                            : t({ ko: "연결편", en: "Connected trip" })}
                        </p>
                        <p className="font-mono text-xs opacity-80">
                          · #{tripId.slice(0, 8)}
                        </p>
                        {legEdgeLabel && (
                          <p className="text-xs opacity-70">{t(legEdgeLabel)}</p>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })()}
            {/* 미확정 후보 배지 — 첫/끝 leg 는 레일이 절반만 보여 스캔 시 놓치기 쉽고,
                텍스트라 다크모드·색맹 무관하게 항상 읽힌다. 트립 칩과 상호 배타.
                클릭하면 그 자리에서 체인 전체를 연결편으로 확정할 수 있다. */}
            {!schedule.tripId &&
              schedule.id != null &&
              (() => {
                const chain = candidateChains.get(schedule.id);
                if (!chain) return null;
                return (
                  <CandidateTripPopover
                    chain={chain}
                    canConfirm={canWrite("schedule") && !!onConfirmTrip}
                    isTripMutating={isTripMutating}
                    onConfirm={(ids) => onConfirmTrip?.(ids)}
                    t={t}
                  />
                );
              })()}
          </span>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "기체", en: "Aircraft" }),
      // 운항 식별 핵심 컬럼 — min-width(하한)는 반드시 <td> 자체(cellClassName)에 걸어야
      // 컬럼 폭 계산에 반영된다. 접힘 애니메이션용 내부 wrapper 가 display:grid+
      // overflow:hidden 이라 그 안쪽 <span>의 min-width 는 intrinsic width 기여가 0으로
      // 잘려 테이블에 전달되지 않는다(overflow:hidden 요소는 스크롤 컨테이너 취급).
      // span 에는 비정상적으로 긴 값 대비 ceiling(max-width)만 남긴다.
      cell: (schedule) => (
        <span
          className="block max-w-[160px] truncate font-mono"
          title={schedule.aircraftId ?? undefined}
        >
          {schedule.aircraftId ?? "-"}
        </span>
      ),
      cellClassName: "whitespace-nowrap min-w-[90px]",
    },
    {
      header: t({ ko: "노선", en: "Route" }),
      // 회항(divertedYn) 시 도착지가 변경된 것이므로 노선 셀에 회항 배지 + 사유 Tooltip.
      // 운항 식별 핵심 컬럼 — min-width(하한)는 <td>(cellClassName)에 배정한다(위 기체
      // 컬럼과 동일 원칙 — span min-width 는 접힘 wrapper의 overflow:hidden 에 막혀
      // 컬럼 폭 계산에 반영되지 않는다). "RKSS → RKSW" 11자 + 셀 좌우 패딩(px-3×2=24px)
      // 이 font-scale 1.286(앱 최대 프리셋 18px)에서도 통째로 보이도록 계산한 폭
      // (116.1px + 24px ≈ 140px, 여유 포함 144px).
      cell: (schedule) => (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="max-w-[220px] truncate"
            title={`${schedule.departureHeliportId ?? "-"} → ${schedule.arrivalHeliportId ?? "-"}`}
          >
            {schedule.departureHeliportId ?? "-"} →{" "}
            {schedule.arrivalHeliportId ?? "-"}
          </span>
          {schedule.divertedYn === true && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <Badge
                    variant="outline"
                    className="h-5 gap-0.5 px-1 text-xs cursor-default bg-orange-500/10 text-orange-600 border-orange-500/30 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30"
                  >
                    <Navigation className="h-3 w-3 shrink-0" />
                    {t({ ko: "회항", en: "Diverted" })}
                  </Badge>
                </span>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {t({ ko: "회항 처리됨", en: "Diverted" })}
                  </p>
                  {schedule.divertReason && (
                    <p className="text-xs opacity-80">
                      {schedule.divertReason}
                    </p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </span>
      ),
      cellClassName: "font-medium whitespace-nowrap min-w-[144px]",
    },
    {
      header: t({ ko: "일자", en: "Date" }),
      // 운항 식별 핵심 컬럼 — min-width(하한)는 <td>(cellClassName)에 배정한다(위 기체/노선
      // 컬럼과 동일 원칙). flightDate 는 항상 YYYY-MM-DD 고정 10자라(기체/노선과 달리
      // 가변 길이 데이터가 아님) truncate 안전판은 두지 않는다. "2026-08-05" + 셀 좌우
      // 패딩(24px)이 font-scale 1.286(앱 최대 프리셋 18px)에서도 통째로 보이도록 계산한
      // 폭(103.8px + 24px ≈ 128px).
      cell: (schedule) => (
        <span
          className="block whitespace-nowrap font-mono text-sm font-medium text-foreground"
          title={schedule.flightDate ?? undefined}
        >
          {schedule.flightDate ?? "-"}
        </span>
      ),
      cellClassName: "whitespace-nowrap min-w-[128px]",
    },
    {
      header: t({
        ko: "운항 시각 (계획 → 실제)",
        en: "Times (Planned → Actual)",
      }),
      // 헤더 라벨만 유일하게 길어 다른 컬럼과 달리 줄바꿈을 허용한다(th 기본 nowrap 을
      // headerClassName 으로 opt-out).
      headerClassName: "whitespace-normal",
      cell: (schedule) => {
        const etd = formatLocalTime(schedule.etd);
        const eta = formatLocalTime(schedule.eta);
        const atd = formatLocalTime(schedule.atd);
        const ata = formatLocalTime(schedule.ata);
        const depDelay = computeDelay(schedule.etd, schedule.atd);
        const arrDelay = computeDelay(schedule.eta, schedule.ata);
        const depOverdue = isDepartureOverdue(schedule, now);
        const arrOverdue = isArrivalOverdue(schedule, now);
        const row = (
          label: string,
          planned: string,
          actual: string,
          delay: number | null,
          overdue = false,
          overdueText = "",
        ) => (
          <div className="flex items-center gap-1 font-mono text-xs">
            <span className="text-xs font-semibold text-muted-foreground w-6">
              {label}
            </span>
            <span className="text-muted-foreground">{planned || "-"}</span>
            <span className="text-muted-foreground">→</span>
            {overdue && !actual ? (
              // ET_ 경과 + AT_ 미기록 — 지연 +Nm pill 과 동일한 배지 형태(아이콘 + 텍스트), destructive 톤.
              // h-4 + leading-none + py 제거 → pill 높이를 글자 줄(16px)에 맞춰 행이 커지지 않게 한다.
              <span className="inline-flex h-4 items-center gap-0.5 rounded-md bg-destructive/15 border border-destructive/30 text-destructive px-1 font-medium leading-none">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                {overdueText}
              </span>
            ) : (
              <>
                <span
                  className={cn(
                    actual
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {actual || "-"}
                </span>
                <span className="pl-1.5">{renderDelay(delay)}</span>
              </>
            )}
          </div>
        );
        return (
          <div className="leading-tight space-y-0.5">
            {row(
              t({ ko: "출발", en: "DEP" }),
              etd,
              atd,
              depDelay,
              depOverdue,
              t({ ko: "ATD 미기록", en: "ATD missing" }),
            )}
            {row(
              t({ ko: "도착", en: "ARR" }),
              eta,
              ata,
              arrDelay,
              arrOverdue,
              t({ ko: "ATA 미기록", en: "ATA missing" }),
            )}
          </div>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "비행시간", en: "Flight Time" }),
      cell: (schedule) => {
        const formatted = formatFlightTime(schedule.flightTimeMinutes);
        return formatted ? (
          <span
            className="block max-w-[70px] truncate font-mono text-xs"
            title={formatted}
          >
            {formatted}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">-</span>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "기장", en: "PIC" }),
      cell: (schedule) => renderCrewByRole(schedule, "C"),
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "부기장", en: "SIC" }),
      cell: (schedule) => renderCrewByRole(schedule, "F"),
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "문서", en: "Docs" }),
      cell: (schedule) => {
        // done = 데이터 저장 → 배지 색. hasPdf = 생성/업로드된 PDF 존재 → 파일체크 아이콘.
        // pdfKey = PDF Set 조회 키: OFP 는 tripId(=ofpId), BRIEF 는 연결편 1편째
        // 스케줄 id(연결편 전체가 브리핑 1건을 공유), 나머지는 자기 scheduleId.
        const briefAnchor =
          (schedule.tripId ? briefAnchorByTrip.get(schedule.tripId) : undefined) ??
          schedule;
        const docs = [
          { label: "FPL", initial: "F", done: !!schedule.fplId, pdfKey: schedule.id },
          { label: "OFP", initial: "O", done: !!schedule.tripId, pdfKey: schedule.tripId },
          { label: "W&B", initial: "W", done: !!schedule.wbId, pdfKey: schedule.id },
          {
            label: "BRIEF",
            initial: "B",
            done: !!briefAnchor.briefingSheetId,
            pdfKey: briefAnchor.id,
          },
        ].map((d) => ({
          ...d,
          hasPdf: d.pdfKey ? pdfByLabel[d.label].has(d.pdfKey) : false,
        }));
        return (
          <div className="flex items-center justify-center gap-1">
            {docs.map((d) => (
              <Tooltip key={d.label}>
                <TooltipTrigger asChild>
                  {/* 이니셜 칩(20×20 고정폭) — 라벨 텍스트를 단일 이니셜로 축약해 컬럼 폭 절약.
                      전체명·상태는 툴팁으로. done = 데이터 저장 → success 톤. */}
                  <span className="relative inline-flex cursor-default">
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-sm border text-xs font-mono font-semibold",
                        d.done
                          ? "bg-success/15 text-success border-success/40"
                          : "bg-muted text-muted-foreground border-border",
                      )}
                    >
                      {d.initial}
                    </span>
                    {/* hasPdf = PDF 생성됨 → 우상단 녹색 체크. */}
                    {d.hasPdf && (
                      <Check className="absolute -top-1 -right-1 size-3 text-success" />
                    )}
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  hideArrow
                  className="bg-popover text-popover-foreground border border-border shadow-md"
                >
                  <div className="space-y-1">
                    <p className="font-semibold">{d.label}</p>
                    <p className="text-xs opacity-80">
                      {d.done
                        ? t({ ko: "데이터 저장됨", en: "Data saved" })
                        : t({ ko: "데이터 없음", en: "No data" })}
                    </p>
                    <p className="text-xs opacity-70">
                      {d.hasPdf
                        ? t({ ko: "PDF 생성됨", en: "PDF generated" })
                        : t({ ko: "PDF 없음", en: "No PDF" })}
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "상태", en: "Status" }),
      // 배지 클릭 → 상태 전이 메뉴(6개 모두 노출). 행 선택과 겹치지 않게 stopPropagation.
      cell: (schedule) => {
        if (!schedule.status) return null;
        const current = schedule.status.toUpperCase().replace(/-/g, "_");
        const unconfirmedSoon = isConfirmationOverdue(schedule, now);
        // 트리거 버튼 — 미확정이면 빨간 원 표식에 사유 Tooltip 을 부착(아래).
        const trigger = (
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              aria-label={t({ ko: "상태 변경", en: "Change status" })}
              className="group relative inline-flex cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:ring-offset-0"
              data-testid="schedule-status-trigger"
            >
              {/* 호버 시 ring+shadow 로 "클릭 가능한 컨트롤"임을 시각화.
                  ring-current = 배지 텍스트 색(=status 의미색)을 그대로 반영해 status 별로 ring 색이 달라진다. */}
              <StatusBadge
                config={SCHEDULE_STATUS}
                value={schedule.status}
                className="transition-all group-hover:ring-1 group-hover:ring-inset group-hover:ring-current group-hover:shadow-sm"
              />
              {/* 미확정(PLANNED + 출발 임박) — 배지 우상단 빨간 ! 표식.
                  설명 Tooltip 은 이 빨간 원 위에 호버할 때만 노출(배지 전체가 아님). */}
              {unconfirmedSoon && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* 원 지름은 글자(text-xs=12px)보다 커야 한다 — 종전 h-3.5(14px)는 9px 글자 기준이었다. */}
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-xs font-bold leading-none text-destructive-foreground shadow-sm ring-1 ring-background">
                      !
                    </span>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    hideArrow
                    className="bg-popover text-popover-foreground border border-border shadow-md"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">
                        {t({ ko: "미확정", en: "Unconfirmed" })}
                      </p>
                      <p className="text-xs opacity-80">
                        {t({
                          ko: "출발이 임박했지만 아직 확정되지 않았습니다.",
                          en: "Departure is approaching but not yet confirmed.",
                        })}
                      </p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              )}
            </button>
          </DropdownMenuTrigger>
        );
        return (
          <span className="inline-block pt-1.5 pr-1.5">
            <DropdownMenu>
              {/* 미확정 사유 Tooltip 은 trigger 내부 빨간 원에 부착됨(위 StatusBadge 참조). */}
              {trigger}
              <DropdownMenuContent
                align="start"
                onClick={(e) => e.stopPropagation()}
              >
                {SCHEDULE_STATUS_OPTIONS.map((s) => (
                  <DropdownMenuItem
                    key={s}
                    disabled={s === current || statusMutation.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      changeStatus(schedule, s);
                    }}
                    // hover/focus 기본 bg-accent(채도 있는 블루-그레이)가 배지의
                    // 반투명 의미색(/10~20 알파)을 압도해 묻히는 문제 해결.
                    // neutral muted 배경으로 대체하면 배지 색이 그 위에서 유지됨.
                    className="gap-2 focus:bg-muted/60 dark:focus:bg-muted/80 focus:text-foreground"
                  >
                    <StatusBadge config={SCHEDULE_STATUS} value={s} />
                    {s === current && (
                      <Check className="ml-auto h-3.5 w-3.5 text-primary" />
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        );
      },
    },
    {
      header: t({ ko: "승객", en: "Pax" }),
      cell: (schedule) => schedule.passengerCount ?? 0,
      cellClassName: "text-center pr-3",
    },
  ];

  const renderContent = () => {
    if (isLoading) {
      return (
        <div data-testid="schedule-list-loading">
          {viewMode === "grid" ? (
            <SkeletonTable columns={columns.length} />
          ) : (
            <SkeletonCard count={4} />
          )}
        </div>
      );
    }
    if (isError) {
      return (
        <Card className="p-8" data-testid="schedule-list-error">
          <div className="text-center text-destructive">
            <p className="text-sm">
              {t({
                ko: "스케줄을 불러오지 못했습니다",
                en: "Failed to load schedules",
              })}
            </p>
          </div>
        </Card>
      );
    }
    if (schedules.length === 0) {
      return (
        <Card className="p-8" data-testid="schedule-list-empty">
          <div className="text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {t({ ko: "스케줄이 없습니다", en: "No schedules found" })}
            </p>
          </div>
        </Card>
      );
    }

    switch (viewMode) {
      case "card":
        return (
          <PaginatedList
            items={schedules}
            pageSize={20}
            selectedKey={selectedId}
            getKey={(schedule) => schedule.id}
            renderItem={(schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                // 브리핑은 연결편 1편째에만 저장되므로 그 편의 보유 여부를 넘긴다.
                // 단독편이면 자기 자신이라 종전과 동일하다.
                briefingId={
                  (schedule.tripId
                    ? briefAnchorByTrip.get(schedule.tripId)
                    : undefined
                  )?.briefingSheetId ?? schedule.briefingSheetId
                }
                isSelected={selectedId === schedule.id}
                onSelect={onSelect}
              />
            )}
          />
        );
      case "grid":
      case "date": {
        const validSchedules = schedules.filter(
          (s): s is Schedule & { id: string } => Boolean(s.id),
        );
        const groups =
          viewMode === "grid"
            ? groupByContract(validSchedules, t)
            : groupByDate(validSchedules, t);
        if (groups.length === 0) {
          return (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({ ko: "스케줄이 없습니다", en: "No schedules found" })}
                </p>
              </div>
            </Card>
          );
        }
        return (
          // border/rounded chrome 만 담당. 스크롤은 외부 ScrollArea 가 처리 (thumb 이 grid 바깥에 위치).
          // overflow-clip: 모서리에서 자르되 새 scroll container 를 만들지 않음 → sticky thead 는
          // 외부 ScrollArea Viewport 에 정상 정착 (overflow-hidden 은 sticky containing block 을 새로 만들어 깨짐).
          <div className="rounded-lg border border-border bg-background overflow-x-auto md:overflow-clip">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 z-20 bg-muted">
                <tr>
                  {selectable && (
                    <th className="bg-muted px-2 py-2 border-b border-border w-9" />
                  )}
                  {columns.map((col, idx) => (
                    <th
                      key={col.header}
                      className={cn(
                        // 기본은 whitespace-nowrap — 헤더가 한글이면 nowrap 없이 좁아질 때
                        // 음절 단위(예: "승"/"객")로 줄바꿈돼 세로로 쌓인다(§9 --font-scale
                        // 확대 시 특히). 줄바꿈이 필요한 컬럼(라벨이 유독 긴 경우)만
                        // col.headerClassName 으로 whitespace-normal 을 opt-in 한다.
                        // cn()이 twMerge 라 headerClassName 이 나중에 병합돼 이 컬럼만
                        // 정상적으로 오버라이드된다.
                        "bg-muted px-3 py-2 text-center font-semibold text-muted-foreground text-xs border-b border-border whitespace-nowrap",
                        idx === columns.length - 1 && "pr-3",
                        col.headerClassName,
                      )}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const isExpanded = !collapsedGroups.has(group.groupKey);
                  const isPlaceholder =
                    group.groupKey === "__orphan__" ||
                    group.groupKey === "__nodate__";
                  // date 뷰 + 실제 날짜 그룹에서만 운항일지 버튼 노출. 기존 로그 있으면 "보기".
                  const dailyLogTarget =
                    viewMode === "date" && !isPlaceholder
                      ? group.groupKey
                      : null;
                  const existingDailyLog = dailyLogTarget
                    ? dailyLogByDate.get(dailyLogTarget)
                    : undefined;
                  const isDimmed =
                    activeDailyLogDate != null &&
                    viewMode === "date" &&
                    group.groupKey !== activeDailyLogDate;
                  // 그날 '계획(PLANNED)' 스케줄 — 일괄 확정(→CONFIRMED) 대상.
                  const plannedInGroup =
                    viewMode === "date" && !isPlaceholder
                      ? group.schedules.filter(
                          (s) =>
                            s.status?.toUpperCase().replace(/-/g, "_") ===
                            "PLANNED",
                        )
                      : [];
                  // 그날 C/F 좌석이 결손인 편 수 — 승무원 자동배정 버튼 라벨/노출 조건.
                  const missingCrewSeatCount =
                    viewMode === "date" && !isPlaceholder
                      ? countMissingCrewSeats(group.schedules)
                      : 0;

                  /** 그룹의 모든 행 rect 를 union 해 하나의 DOMRect 반환 */
                  function getGroupSourceRect(): DOMRect | undefined {
                    const rows = document.querySelectorAll(
                      `[data-dfl-group="${CSS.escape(group.groupKey)}"]`,
                    );
                    if (rows.length === 0) return undefined;
                    let left = Infinity,
                      top = Infinity,
                      right = -Infinity,
                      bottom = -Infinity;
                    rows.forEach((row) => {
                      const r = row.getBoundingClientRect();
                      if (r.left < left) left = r.left;
                      if (r.top < top) top = r.top;
                      if (r.right > right) right = r.right;
                      if (r.bottom > bottom) bottom = r.bottom;
                    });
                    return new DOMRect(left, top, right - left, bottom - top);
                  }

                  // date 뷰 + groupByAircraft ON 일 때만 기체 분류. 그 외(grid 뷰 or 토글 OFF)는 null.
                  const aircraftSplit =
                    viewMode === "date" && groupByAircraft
                      ? getAircraftSubgroups(group.groupKey, group.schedules, t)
                      : null;

                  return (
                    <React.Fragment key={group.groupKey}>
                      {/* 섹션 헤더 row */}
                      <tr
                        data-dfl-group={group.groupKey}
                        className={cn(
                          "bg-muted/40 border-t-2 border-primary/30 hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                          isDimmed &&
                            "opacity-40 motion-safe:transition-opacity motion-safe:duration-300",
                        )}
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => toggleGroup(group.groupKey)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleGroup(group.groupKey);
                          }
                        }}
                      >
                        <td
                          colSpan={columns.length + (selectable ? 1 : 0)}
                          className="px-3 py-2"
                        >
                          <div className="flex items-center gap-2 text-sm">
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 transition-transform shrink-0 text-muted-foreground",
                                isExpanded ? "rotate-90" : "rotate-0",
                              )}
                            />
                            {viewMode === "grid" ? (
                              <FileText className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <CalendarDays className="h-3.5 w-3.5 text-primary" />
                            )}
                            <span
                              className={
                                isPlaceholder
                                  ? "font-semibold"
                                  : "font-mono font-semibold"
                              }
                            >
                              {group.groupLabel}
                            </span>
                            {viewMode === "date" &&
                              group.groupKey === todayStr && (
                                <Badge
                                  className="h-5 text-xs border-transparent bg-primary text-primary-foreground"
                                  data-testid="schedule-group-today-badge"
                                >
                                  {t({ ko: "오늘", en: "TODAY" })}
                                </Badge>
                              )}
                            <span className="text-muted-foreground">·</span>
                            <Badge
                              variant="outline"
                              className="font-mono text-xs"
                            >
                              {group.schedules.length}{" "}
                              {t({ ko: "운항", en: "flights" })}
                            </Badge>
                            {plannedInGroup.length > 0 &&
                              canWrite("schedule") && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1 rounded-md border border-info/30 bg-info/5 px-2 h-6 text-xs text-info hover:bg-info/10 transition-colors shrink-0"
                                      data-testid="bulk-confirm-day-button"
                                      disabled={bulkConfirming}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setBulkConfirmTarget({
                                          label: group.groupLabel,
                                          schedules: plannedInGroup,
                                        });
                                      }}
                                    >
                                      {bulkConfirming ? (
                                        <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                                      ) : (
                                        <CheckCheck className="h-3 w-3 shrink-0" />
                                      )}
                                      {bulkConfirming
                                        ? t({ ko: "확정 중…", en: "Confirming…" })
                                        : t({
                                            ko: `일괄 확정 (${plannedInGroup.length})`,
                                            en: `Confirm all (${plannedInGroup.length})`,
                                          })}
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent
                                    side="top"
                                    hideArrow
                                    className="bg-popover text-popover-foreground border border-border shadow-md"
                                  >
                                    {t({
                                      ko: "그날 계획(PLANNED) 스케줄을 모두 확정(CONFIRMED)합니다.",
                                      en: "Confirm all PLANNED schedules of this day.",
                                    })}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            {missingCrewSeatCount > 0 && canWrite("schedule") && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/5 px-2 h-6 text-xs text-primary hover:bg-primary/10 transition-colors shrink-0"
                                    data-testid="crew-auto-assign-day-button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAutoAssignTarget({
                                        label: group.groupLabel,
                                        schedules: group.schedules,
                                      });
                                    }}
                                  >
                                    <Wand2 className="h-3 w-3 shrink-0" />
                                    {t({
                                      ko: `승무원 자동배정 (${missingCrewSeatCount})`,
                                      en: `Auto assign crew (${missingCrewSeatCount})`,
                                    })}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent
                                  side="top"
                                  hideArrow
                                  className="bg-popover text-popover-foreground border border-border shadow-md"
                                >
                                  {t({
                                    ko: "그날 기장(C)/부기장(F) 결손 편에 미리보기 후 일괄 배정합니다.",
                                    en: "Preview and bulk-assign missing Captain (C)/First Officer (F) seats for this day.",
                                  })}
                                </TooltipContent>
                              </Tooltip>
                            )}
                            {dailyLogTarget &&
                              (existingDailyLog ? (
                                <button
                                  type="button"
                                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 h-6 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
                                  data-testid="view-daily-flight-log-button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const sourceRect = getGroupSourceRect();
                                    onViewDailyLog?.(existingDailyLog, sourceRect);
                                  }}
                                >
                                  <Eye className="h-3 w-3 shrink-0" />
                                  {t({
                                    ko: "운항일지 보기",
                                    en: "View Log",
                                  })}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/5 px-2 h-6 text-xs text-primary hover:bg-primary/10 transition-colors shrink-0"
                                  data-testid="create-daily-flight-log-button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const sourceRect = getGroupSourceRect();
                                    onCreateDailyLog?.(
                                      group.groupKey,
                                      group.schedules,
                                      sourceRect,
                                    );
                                  }}
                                >
                                  <ClipboardList className="h-3 w-3 shrink-0" />
                                  {t({
                                    ko: "운항일지 생성",
                                    en: "Create Log",
                                  })}
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                      {/* schedule rows — 펼침/접힘 애니메이션을 위해 항상 mount 하고
                          각 셀 안쪽 div 를 grid-rows 0fr↔1fr 트릭으로 collapse 시킨다.
                          (tr 은 div 로 감쌀 수 없어 셀 단위로 높이를 접는다.)
                          date 뷰: 기체 서브헤더 + 기체별 schedule 행(2단 계층).
                          grid 뷰: schedule 행 단일 계층(기존 동작). */}
                      {viewMode === "date" && aircraftSplit != null ? (
                        <>
                          {/* 다편 기체 서브그룹 (≥ MIN_AIRCRAFT_GROUP 편): 서브헤더 + 접기 + OFP tri-state */}
                          {aircraftSplit.subgroups.map((sub) => {
                            const isSubExpanded =
                              isExpanded && !collapsedGroups.has(sub.subKey);
                            // OFP tri-state: 서브그룹 내 전체·부분 선택 계산
                            const allChecked = sub.schedules.every(
                              (s) =>
                                s.id != null &&
                                (ofpSelection?.has(s.id) ?? false),
                            );
                            const someChecked = sub.schedules.some(
                              (s) =>
                                s.id != null &&
                                (ofpSelection?.has(s.id) ?? false),
                            );
                            const subTriState: boolean | "indeterminate" =
                              allChecked
                                ? true
                                : someChecked
                                  ? "indeterminate"
                                  : false;
                            // 서브그룹이 통째로 하나의 미확정 후보 체인이면 헤더에서 바로 확정.
                            const headerChain = subgroupCandidateChain(
                              sub.schedules,
                              candidateChains,
                            );
                            return (
                              <React.Fragment key={sub.subKey}>
                                {/* 레벨2: 기체 서브헤더 행 */}
                                <tr
                                  data-dfl-group={group.groupKey}
                                  className={cn(
                                    "bg-muted/20 hover:bg-muted/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                                    isDimmed &&
                                      "opacity-40 motion-safe:transition-opacity motion-safe:duration-300",
                                  )}
                                  role="button"
                                  tabIndex={isExpanded ? 0 : -1}
                                  aria-expanded={isSubExpanded}
                                  aria-label={t({
                                    ko: `기체 그룹 접기: ${sub.aircraftLabel}`,
                                    en: `Collapse aircraft group: ${sub.aircraftLabel}`,
                                  })}
                                  onClick={() => {
                                    if (isExpanded) toggleGroup(sub.subKey);
                                  }}
                                  onKeyDown={(e) => {
                                    if (
                                      (e.key === "Enter" || e.key === " ") &&
                                      isExpanded
                                    ) {
                                      e.preventDefault();
                                      toggleGroup(sub.subKey);
                                    }
                                  }}
                                >
                                  {selectable && (
                                    <td
                                      className={cn(
                                        "px-2 text-center align-middle",
                                        isExpanded && "border-b border-border",
                                      )}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <div
                                        className={cn(
                                          "grid transition-[grid-template-rows] duration-200 ease-out",
                                          isExpanded
                                            ? "grid-rows-[1fr]"
                                            : "grid-rows-[0fr]",
                                        )}
                                      >
                                        <div className="overflow-hidden">
                                          <div className="py-1.5 flex justify-center">
                                            <Checkbox
                                              checked={subTriState}
                                              onCheckedChange={() => {
                                                if (allChecked) {
                                                  sub.schedules.forEach((s) => {
                                                    if (
                                                      s.id &&
                                                      ofpSelection?.has(s.id)
                                                    )
                                                      onToggleOfp?.(s.id);
                                                  });
                                                } else {
                                                  sub.schedules.forEach((s) => {
                                                    if (
                                                      s.id &&
                                                      !(
                                                        ofpSelection?.has(
                                                          s.id,
                                                        ) ?? false
                                                      )
                                                    )
                                                      onToggleOfp?.(s.id);
                                                  });
                                                }
                                              }}
                                              aria-label={t({
                                                ko: "기체 그룹 전체 선택",
                                                en: "Select all in aircraft group",
                                              })}
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  <td
                                    colSpan={columns.length}
                                    className={cn(
                                      "align-middle",
                                      isExpanded && "border-b border-border",
                                    )}
                                  >
                                    <div
                                      className={cn(
                                        "grid transition-[grid-template-rows] duration-200 ease-out",
                                        isExpanded
                                          ? "grid-rows-[1fr]"
                                          : "grid-rows-[0fr]",
                                      )}
                                    >
                                      <div className="overflow-hidden">
                                        <div className="py-1.5 pl-8 pr-3 flex items-center gap-2 text-xs">
                                          <ChevronRight
                                            className={cn(
                                              "h-3.5 w-3.5 transition-transform shrink-0 text-muted-foreground",
                                              isSubExpanded
                                                ? "rotate-90"
                                                : "rotate-0",
                                            )}
                                          />
                                          <Plane className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                          <span className="font-mono font-medium text-foreground">
                                            {sub.aircraftLabel}
                                          </span>
                                          <Badge
                                            variant="outline"
                                            className="font-mono text-xs"
                                          >
                                            {sub.schedules.length}{" "}
                                            {t({ ko: "편", en: "legs" })}
                                          </Badge>
                                          {headerChain &&
                                            canWrite("schedule") &&
                                            onConfirmTrip && (
                                              // 테이블 폭이 넓어 우측 끝(ml-auto)에 붙이면
                                              // 툴바 버튼과 같은 "멀리 있는 버튼" 문제가 재현된다.
                                              // 그룹 라벨 바로 옆에 둬 대상과 시선을 붙인다.
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-6 gap-1 px-2 text-xs border-info/30 text-info hover:bg-info/10 hover:text-info"
                                                disabled={isTripMutating}
                                                data-testid="group-confirm-trip-button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onConfirmTrip(
                                                    headerChain.legs.map(
                                                      (l) => l.id as string,
                                                    ),
                                                  );
                                                }}
                                              >
                                                <Link2 className="h-3 w-3" />
                                                {t({
                                                  ko: `연결편 확정 (${headerChain.legs.length})`,
                                                  en: `Confirm trip (${headerChain.legs.length})`,
                                                })}
                                              </Button>
                                            )}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                                {/* 레벨3: 기체별 schedule 행 */}
                                {sub.schedules.map((schedule, legIdx) => {
                                  const isSelected = selectedId === schedule.id;
                                  const tripRun = getTripRun(
                                    sub.schedules,
                                    legIdx,
                                  );
                                  const candidateRun = getCandidateRun(
                                    sub.schedules,
                                    legIdx,
                                    candidateChains,
                                  );
                                  return (
                                    <tr
                                      key={schedule.id}
                                      data-dfl-group={group.groupKey}
                                      className={cn(
                                        "cursor-pointer transition-colors",
                                        isSelected
                                          ? "bg-primary/5 dark:bg-primary/10 font-medium text-foreground [&_.text-muted-foreground]:text-foreground/80"
                                          : "hover:bg-muted/50 dark:hover:bg-muted/70",
                                        isDimmed &&
                                          "opacity-40 motion-safe:transition-opacity motion-safe:duration-300",
                                      )}
                                      onClick={() => onSelect(schedule)}
                                    >
                                      {selectable && (
                                        <td
                                          className={cn(
                                            "px-2 text-center align-middle",
                                            isSubExpanded &&
                                              "border-b border-border",
                                          )}
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <div
                                            className={cn(
                                              "grid transition-[grid-template-rows] duration-200 ease-out",
                                              isSubExpanded
                                                ? "grid-rows-[1fr]"
                                                : "grid-rows-[0fr]",
                                            )}
                                          >
                                            <div className="overflow-hidden">
                                              <div className="py-2 flex justify-center">
                                                <Checkbox
                                                  checked={
                                                    schedule.id
                                                      ? ofpSelection?.has(
                                                          schedule.id,
                                                        ) ?? false
                                                      : false
                                                  }
                                                  onCheckedChange={() =>
                                                    schedule.id &&
                                                    onToggleOfp?.(schedule.id)
                                                  }
                                                  aria-label={t({
                                                    ko: "OFP 선택",
                                                    en: "Select for OFP",
                                                  })}
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </td>
                                      )}
                                      {columns.map((col, idx) => (
                                        <td
                                          key={idx}
                                          className={cn(
                                            "px-3 text-center align-middle",
                                            idx === 0 && "relative",
                                            isSubExpanded &&
                                              "border-b border-border",
                                            isSelected &&
                                              isSubExpanded &&
                                              "shadow-[inset_0_1px_0_var(--color-primary),inset_0_-1px_0_var(--color-primary)]",
                                            col.cellClassName,
                                          )}
                                        >
                                          {idx === 0 &&
                                            (schedule.tripId ? (
                                              <TripRail
                                                pos={tripRun}
                                                visible={isSubExpanded}
                                              />
                                            ) : (
                                              <CandidateTripRail
                                                pos={candidateRun}
                                                visible={isSubExpanded}
                                              />
                                            ))}
                                          <div
                                            className={cn(
                                              "grid transition-[grid-template-rows] duration-200 ease-out",
                                              isSubExpanded
                                                ? "grid-rows-[1fr]"
                                                : "grid-rows-[0fr]",
                                            )}
                                          >
                                            <div className="overflow-hidden">
                                              <div className="py-2">
                                                {col.cell
                                                  ? col.cell(schedule)
                                                  : col.accessorKey != null
                                                    ? (() => {
                                                        const v =
                                                          schedule[
                                                            col.accessorKey!
                                                          ];
                                                        return v != null
                                                          ? String(v)
                                                          : "-";
                                                      })()
                                                    : "-"}
                                              </div>
                                            </div>
                                          </div>
                                        </td>
                                      ))}
                                    </tr>
                                  );
                                })}
                              </React.Fragment>
                            );
                          })}
                          {/* 개별 운항 구분 레이블 — 다편 기체 서브그룹 ↔ 단독 편 경계선.
                              양쪽 모두 존재 + 날짜 그룹 펼침 상태일 때만 렌더. */}
                          {isExpanded &&
                            aircraftSplit.subgroups.length > 0 &&
                            aircraftSplit.singles.length > 0 && (
                              <tr
                                role="presentation"
                                aria-hidden
                                data-dfl-group={group.groupKey}
                                className="bg-muted/10"
                              >
                                <td
                                  colSpan={
                                    columns.length + (selectable ? 1 : 0)
                                  }
                                >
                                  <div className="flex items-center gap-2 px-3 py-1">
                                    <span className="shrink-0 text-xs font-medium tracking-wide text-muted-foreground">
                                      {t({
                                        ko: "개별 운항",
                                        en: "Individual Flights",
                                      })}
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="shrink-0 font-mono text-xs"
                                    >
                                      {t({
                                        ko: `${aircraftSplit.singles.length}편`,
                                        en: `${aircraftSplit.singles.length} legs`,
                                      })}
                                    </Badge>
                                    <span className="flex-1 border-t border-border/40" />
                                  </div>
                                </td>
                              </tr>
                            )}
                          {/* 단독 편 (= 1 편): 서브헤더 없이 날짜 직속 평면 행.
                              date 헤더 접힘(isExpanded)에 따라 함께 숨겨진다. */}
                          {aircraftSplit.singles.map((schedule, legIdx) => {
                            const isSelected = selectedId === schedule.id;
                            const tripRun = getTripRun(
                              aircraftSplit.singles,
                              legIdx,
                            );
                            return (
                              <tr
                                key={schedule.id}
                                data-dfl-group={group.groupKey}
                                className={cn(
                                  "cursor-pointer transition-colors",
                                  isSelected
                                    ? "bg-primary/5 dark:bg-primary/10 font-medium text-foreground [&_.text-muted-foreground]:text-foreground/80"
                                    : "hover:bg-muted/50 dark:hover:bg-muted/70",
                                  isDimmed &&
                                    "opacity-40 motion-safe:transition-opacity motion-safe:duration-300",
                                )}
                                onClick={() => onSelect(schedule)}
                              >
                                {selectable && (
                                  <td
                                    className={cn(
                                      "px-2 text-center align-middle",
                                      isExpanded && "border-b border-border",
                                    )}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div
                                      className={cn(
                                        "grid transition-[grid-template-rows] duration-200 ease-out",
                                        isExpanded
                                          ? "grid-rows-[1fr]"
                                          : "grid-rows-[0fr]",
                                      )}
                                    >
                                      <div className="overflow-hidden">
                                        <div className="py-2 flex justify-center">
                                          <Checkbox
                                            checked={
                                              schedule.id
                                                ? ofpSelection?.has(
                                                    schedule.id,
                                                  ) ?? false
                                                : false
                                            }
                                            onCheckedChange={() =>
                                              schedule.id &&
                                              onToggleOfp?.(schedule.id)
                                            }
                                            aria-label={t({
                                              ko: "OFP 선택",
                                              en: "Select for OFP",
                                            })}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                )}
                                {columns.map((col, idx) => (
                                  <td
                                    key={idx}
                                    className={cn(
                                      "px-3 text-center align-middle",
                                      idx === 0 && "relative",
                                      isExpanded && "border-b border-border",
                                      isSelected &&
                                        isExpanded &&
                                        "shadow-[inset_0_1px_0_var(--color-primary),inset_0_-1px_0_var(--color-primary)]",
                                      col.cellClassName,
                                    )}
                                  >
                                    {idx === 0 && (
                                      <TripRail
                                        pos={tripRun}
                                        visible={isExpanded}
                                      />
                                    )}
                                    <div
                                      className={cn(
                                        "grid transition-[grid-template-rows] duration-200 ease-out",
                                        isExpanded
                                          ? "grid-rows-[1fr]"
                                          : "grid-rows-[0fr]",
                                      )}
                                    >
                                      <div className="overflow-hidden">
                                        <div className="py-2">
                                          {col.cell
                                            ? col.cell(schedule)
                                            : col.accessorKey != null
                                              ? (() => {
                                                  const v =
                                                    schedule[col.accessorKey!];
                                                  return v != null
                                                    ? String(v)
                                                    : "-";
                                                })()
                                              : "-"}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </>
                      ) : (
                        // grid 뷰 또는 date 뷰 + groupByAircraft=false: 단일 계층 schedule 행
                        group.schedules.map((schedule, legIdx) => {
                          const isSelected = selectedId === schedule.id;
                          const tripRun = getTripRun(
                            group.schedules,
                            legIdx,
                          );
                          const candidateRun = getCandidateRun(
                            group.schedules,
                            legIdx,
                            candidateChains,
                          );
                          return (
                            <tr
                              key={schedule.id}
                              data-dfl-group={group.groupKey}
                              className={cn(
                                "cursor-pointer transition-colors",
                                isSelected
                                  ? // 옅은 틴트 + 상하 primary 라인으로 선택 표시 (좌측 컬러 바 지양).
                                    // fill 을 낮추고 본문을 text-foreground 로 끌어올려 light/dark 모두 셀 내용 대비 확보.
                                    "bg-primary/5 dark:bg-primary/10 font-medium text-foreground [&_.text-muted-foreground]:text-foreground/80"
                                  : "hover:bg-muted/50 dark:hover:bg-muted/70",
                                isDimmed &&
                                  "opacity-40 motion-safe:transition-opacity motion-safe:duration-300",
                              )}
                              onClick={() => onSelect(schedule)}
                            >
                              {selectable && (
                                <td
                                  className={cn(
                                    "px-2 text-center align-middle",
                                    isExpanded && "border-b border-border",
                                  )}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div
                                    className={cn(
                                      "grid transition-[grid-template-rows] duration-200 ease-out",
                                      isExpanded
                                        ? "grid-rows-[1fr]"
                                        : "grid-rows-[0fr]",
                                    )}
                                  >
                                    <div className="overflow-hidden">
                                      <div className="py-2 flex justify-center">
                                        <Checkbox
                                          checked={
                                            schedule.id
                                              ? ofpSelection?.has(
                                                  schedule.id,
                                                ) ?? false
                                              : false
                                          }
                                          onCheckedChange={() =>
                                            schedule.id &&
                                            onToggleOfp?.(schedule.id)
                                          }
                                          aria-label={t({
                                            ko: "OFP 선택",
                                            en: "Select for OFP",
                                          })}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              )}
                              {columns.map((col, idx) => (
                                // 구분선·선택 라인은 행 전체 높이로 정렬되도록 td 에 두되,
                                // 접힘 시 0 높이 잔상이 남지 않게 isExpanded 로 토글한다.
                                // 선택 라인은 border-collapse 영향을 받지 않는 inset box-shadow 사용.
                                <td
                                  key={idx}
                                  className={cn(
                                    "px-3 text-center align-middle",
                                    idx === 0 && "relative",
                                    isExpanded && "border-b border-border",
                                    isSelected &&
                                      isExpanded &&
                                      "shadow-[inset_0_1px_0_var(--color-primary),inset_0_-1px_0_var(--color-primary)]",
                                    col.cellClassName,
                                  )}
                                >
                                  {idx === 0 &&
                                    (schedule.tripId ? (
                                      <TripRail
                                        pos={tripRun}
                                        visible={isExpanded}
                                      />
                                    ) : (
                                      <CandidateTripRail
                                        pos={candidateRun}
                                        visible={isExpanded}
                                      />
                                    ))}
                                  {/* grid-rows 0fr↔1fr 트릭으로 셀 콘텐츠 높이를 부드럽게 접고 편다. */}
                                  <div
                                    className={cn(
                                      "grid transition-[grid-template-rows] duration-200 ease-out",
                                      isExpanded
                                        ? "grid-rows-[1fr]"
                                        : "grid-rows-[0fr]",
                                    )}
                                  >
                                    <div className="overflow-hidden">
                                      <div className="py-2">
                                        {col.cell
                                          ? col.cell(schedule)
                                          : col.accessorKey != null
                                            ? (() => {
                                                const v =
                                                  schedule[col.accessorKey!];
                                                return v != null
                                                  ? String(v)
                                                  : "-";
                                              })()
                                            : "-"}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              ))}
                            </tr>
                          );
                        })
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      {/* 상태 → CANCELED 전이 사유 입력 (상세 패널과 동일 흐름) */}
      <PromptDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title={t({ ko: "스케줄 취소", en: "Cancel Schedule" })}
        description={t({
          ko: "이 스케줄을 취소합니다. 취소 사유를 입력해 주세요.",
          en: "Cancel this schedule. Please enter a reason.",
        })}
        label={t({ ko: "취소 사유", en: "Cancel reason" })}
        placeholder={t({
          ko: "예) 고객 요청, 기체 정비, 기상 …",
          en: "e.g. customer request, maintenance, weather …",
        })}
        defaultValue={cancelTarget?.cancelReason ?? ""}
        required
        confirmText={t({ ko: "스케줄 취소", en: "Cancel schedule" })}
        cancelText={t({ ko: "닫기", en: "Close" })}
        onConfirm={confirmCancel}
      />
      {/* 날짜 그룹 일괄 확정 (PLANNED → CONFIRMED) */}
      <ConfirmationModal
        open={bulkConfirmTarget !== null}
        onOpenChange={(open) => {
          if (!open) setBulkConfirmTarget(null);
        }}
        type="info"
        title={t({ ko: "스케줄 일괄 확정", en: "Confirm schedules" })}
        description={t({
          ko: `${bulkConfirmTarget?.label ?? ""} 의 계획(PLANNED) 스케줄 ${bulkConfirmTarget?.schedules.length ?? 0}건을 확정(CONFIRMED)합니다.`,
          en: `Confirm ${bulkConfirmTarget?.schedules.length ?? 0} PLANNED schedule(s) on ${bulkConfirmTarget?.label ?? ""}.`,
        })}
        confirmText={t({ ko: "일괄 확정", en: "Confirm all" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        onConfirm={runBulkConfirm}
      />
      {/* 날짜 그룹 승무원 자동배정 — 미리보기 후 적용/되돌리기 */}
      <CrewAutoAssignDayDialog
        open={autoAssignTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAutoAssignTarget(null);
        }}
        dateLabel={autoAssignTarget?.label ?? ""}
        daySchedules={autoAssignTarget?.schedules ?? []}
        crewMaster={crewListQuery.data ?? []}
      />
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} valueOverrides={filterOverrides} />
        <ScheduleStatusCards
          schedules={schedules}
          activeStatus={activeStatus}
          onStatusClick={onStatusClick}
        />
        <div className="flex justify-end items-center gap-2">
          {selectable && ofpCount > 0 && canWrite("schedule") && onBulkDelete && (
            <Button
              size="sm"
              variant="destructive"
              onClick={onBulkDelete}
              data-testid="bulk-delete-button"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {t({ ko: `삭제 (${ofpCount})`, en: `Delete (${ofpCount})` })}
            </Button>
          )}
          {selectable &&
            ofpCount > 0 &&
            canWrite("schedule") &&
            hasSelectedTrip &&
            onReleaseTrip && (
              <Button
                size="sm"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={onReleaseTrip}
                disabled={isTripMutating}
                data-testid="release-trip-button"
              >
                <Link2Off className="mr-2 h-4 w-4" />
                {t({ ko: "연결편 해제", en: "Release trip" })}
              </Button>
            )}
          {selectable &&
            ofpCount > 0 &&
            canWrite("schedule") &&
            onConfirmTrip && (
              <Button
                size="sm"
                variant="outline"
                className="border-info/30 text-info hover:bg-info/10 hover:text-info"
                onClick={() => onConfirmTrip()}
                disabled={isTripMutating || hasSelectedTrip}
                data-testid="confirm-trip-button"
              >
                <Link2 className="mr-2 h-4 w-4" />
                {t({ ko: `연결편 확정 (${ofpCount})`, en: `Confirm trip (${ofpCount})` })}
              </Button>
            )}
          {/* 기체별 묶기 토글 — date 뷰일 때만 노출.
              fleet-schedule "운항 있는 기체" 토글과 동일 컨벤션(Filter 아이콘 + 라벨 + Switch). */}
          {viewMode === "date" && (
            <label
              htmlFor="schedule-group-by-aircraft"
              className="flex items-center gap-2 h-8 px-2.5 rounded-lg border border-input bg-background hover:bg-accent transition-colors text-xs font-medium cursor-pointer select-none"
              title={t({ ko: "기체별 묶기", en: "Group by aircraft" })}
            >
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="whitespace-nowrap">
                {t({ ko: "기체별 묶기", en: "Group by aircraft" })}
              </span>
              <Switch
                id="schedule-group-by-aircraft"
                checked={groupByAircraft}
                onCheckedChange={setGroupByAircraft}
                aria-label={t({ ko: "기체별 묶기", en: "Group by aircraft" })}
              />
            </label>
          )}
          <div className="flex items-center gap-1 h-8 border border-border rounded-lg p-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "card" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("card")}
                  aria-label={t({ ko: "카드 보기", en: "Card view" })}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "카드 보기", en: "Card view" })}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("grid")}
                  aria-label={t({ ko: "계약 그룹", en: "Group by contract" })}
                >
                  <TableOfContents className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "계약 그룹", en: "Group by contract" })}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "date" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("date")}
                  aria-label={t({ ko: "날짜 그룹", en: "Group by date" })}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "날짜 그룹", en: "Group by date" })}
              </TooltipContent>
            </Tooltip>
          </div>
          {canWrite("schedule") && (
            <Button size="sm" onClick={onCreate}>
              <Plus className="mr-0 sm:mr-2 h-4 w-4" />
              <span className="hidden sm:inline">
                {t({ ko: "새 스케줄", en: "New Schedule" })}
              </span>
            </Button>
          )}
        </div>
      </div>
      {/* grid/date 모드: ScrollArea 는 카드/타임라인과 동일 패턴(pr-3, border 없음 → thumb 은 grid 바깥).
          Radix Viewport 내부 wrapper div(display:table) 가 sticky 를 깨므로 인라인 셀렉터로 block 강제. */}
      {viewMode === "grid" || viewMode === "date" ? (
        <ScrollArea className="flex-1 min-h-0 pr-3 [&>[data-slot=scroll-area-viewport]>div]:!block">
          <div className="pb-4">{renderContent()}</div>
        </ScrollArea>
      ) : (
        <ScrollArea className="flex-1 min-h-0 pr-3">
          <div className="space-y-3 pb-4">{renderContent()}</div>
        </ScrollArea>
      )}
    </div>
  );
}
