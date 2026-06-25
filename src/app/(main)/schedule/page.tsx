"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ScheduleListPanel } from "@/components/schedule/schedule-list-panel";
import { ScheduleDetailPanel } from "@/components/schedule/schedule-detail-panel";
import { DailyFlightLogOverlay } from "@/components/schedule/daily-flight-log-overlay";
import { DailyLogFlyGhost } from "@/components/schedule/daily-log-fly-ghost";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { type DailyFlightLog } from "@/services/daily-flight-log";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  type FilterRecord,
  getPresetRange,
} from "@/components/common/dynamic-filters";
import { cn } from "@/lib/utils";

interface ScheduleFilters {
  contractId?: string;
  aircraftId?: string;
  origin?: string;
  destination?: string;
  status?: string;
  dateRange?: { from: Date | undefined; to: Date | undefined };
}

function toYmd(date: Date | undefined): string | undefined {
  if (!date) return undefined;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function SchedulePageInner() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(60);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid" | "date">(
    "date",
  );
  // 디폴트 dateRange: 오늘 ~ +6일 (next7). ScheduleFilters 의 defaultValue 와 일치해야
  // mount 직후 UI 표시와 실제 fetch params 가 동기화됨.
  const [filters, setFilters] = React.useState<ScheduleFilters>(() => ({
    dateRange: getPresetRange("next7"),
  }));

  // 외부 진입 (?id=...&date=YYYY-MM-DD) 변경 시 선택 + 날짜 필터 동기화.
  // - dashboard timeline → /schedule?id=...&date=... 로 들어올 때 그 날짜의
  //   list 를 함께 fetch 해 fallbackSchedule lookup 이 성공하도록 한다.
  React.useEffect(() => {
    const id = searchParams.get("id");
    if (id) {
      setSelectedId(id);
      setIsCreating(false);
    }
    const date = searchParams.get("date");
    if (date) {
      const d = new Date(`${date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        setFilters((prev) => ({
          ...prev,
          dateRange: { from: d, to: d },
        }));
      }
    }
  }, [searchParams]);

  const listParams: { startDate?: string; endDate?: string; status?: string } =
    {};
  if (filters.status && filters.status !== "All") {
    listParams.status = filters.status;
  }
  const _start = toYmd(filters.dateRange?.from);
  const _end = toYmd(filters.dateRange?.to);
  if (_start) listParams.startDate = _start;
  if (_end) listParams.endDate = _end;

  const listQuery = useScheduleList(listParams);

  const _raw = listQuery.data ?? [];
  const _hasDateFilter = Boolean(
    filters.dateRange?.from || filters.dateRange?.to,
  );
  const _today = new Date();
  const _todayYmd = `${_today.getFullYear()}-${String(_today.getMonth() + 1).padStart(2, "0")}-${String(_today.getDate()).padStart(2, "0")}`;

  const schedules: Schedule[] = _raw
    .filter((s) => {
      if (
        filters.contractId &&
        (s.reservationContractId ?? "") !== filters.contractId
      )
        return false;
      if (
        filters.aircraftId &&
        !(s.aircraftId ?? "")
          .toLowerCase()
          .includes(filters.aircraftId.toLowerCase())
      )
        return false;
      if (
        filters.origin &&
        !(s.departureHeliportId ?? "")
          .toLowerCase()
          .includes(filters.origin.toLowerCase())
      )
        return false;
      if (
        filters.destination &&
        !(s.arrivalHeliportId ?? "")
          .toLowerCase()
          .includes(filters.destination.toLowerCase())
      )
        return false;
      if (!_hasDateFilter && s.flightDate && s.flightDate < _todayYmd)
        return false;
      return true;
    })
    .sort((a, b) => {
      const da = a.flightDate ?? "9999-99-99";
      const db = b.flightDate ?? "9999-99-99";
      if (da !== db) return da.localeCompare(db);
      const ta = a.etd ?? "99:99:99";
      const tb = b.etd ?? "99:99:99";
      return ta.localeCompare(tb);
    });

  const handleFilter = (next: FilterRecord) => {
    // status bar 가 status 를 단일 컨트롤하므로 filter UI 가 status 를 갱신하지 않도록 보존.
    setFilters((prev) => ({
      ...(next as ScheduleFilters),
      status: prev.status,
    }));
  };

  // status bar 클릭 → filters.status 갱신 (null = All 해제).
  const handleStatusClick = (status: string | null) => {
    setFilters((prev) => ({
      ...prev,
      status: status ?? "All",
    }));
  };

  const handleSelect = (schedule: Schedule) => {
    if (schedule.id) {
      setSelectedId(schedule.id);
      setIsCreating(false);
    }
  };

  const handleCreate = () => {
    setSelectedId(null);
    setIsCreating(true);
  };

  // 글로벌 단축키 `n` — KeyboardShortcuts 에서 디스패치한 `airdeck:create` event 수신.
  // 폼 입력 등 보호는 글로벌 layer 에서 이미 처리됨.
  React.useEffect(() => {
    const onCreateShortcut = () => handleCreate();
    window.addEventListener("airdeck:create", onCreateShortcut);
    return () => window.removeEventListener("airdeck:create", onCreateShortcut);
  }, []);

  const handleClose = () => {
    setSelectedId(null);
    setIsCreating(false);
  };

  const handleSaved = (id: string) => {
    setSelectedId(id);
    setIsCreating(false);
  };

  const handleDeleted = () => {
    setSelectedId(null);
    setIsCreating(false);
  };

  const [dailyLog, setDailyLog] = React.useState<
    | { mode: "view"; log: DailyFlightLog }
    | { mode: "create"; date: string; schedules: Schedule[] }
    | null
  >(null);
  const [dflClosing, setDflClosing] = React.useState(false);
  const rightRegionRef = React.useRef<HTMLDivElement>(null);
  const [flyGhost, setFlyGhost] = React.useState<{
    sourceRect: DOMRect;
    targetRect: DOMRect;
  } | null>(null);

  // 좌측 리스트 Focus 디밍 대상 날짜 — dailyLog 파생이 아니라 별도 state.
  // 닫기 시작(requestClose) 즉시 null 로 만들어, 디밍 해제 transition 이 오버레이
  // 퇴장 애니메이션과 동시에 진행되도록 동기화(파생이면 언마운트 후에야 풀려 어색함).
  const [activeDailyLogDate, setActiveDailyLogDate] = React.useState<
    string | null
  >(null);

  function requestCloseDailyLog() {
    setActiveDailyLogDate(null);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDailyLog(null);
      setDflClosing(false);
    } else {
      setDflClosing(true);
    }
  }

  const handleViewDailyLog = (log: DailyFlightLog, sourceRect?: DOMRect) => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && sourceRect) {
      const targetRect = rightRegionRef.current?.getBoundingClientRect();
      if (targetRect) {
        setFlyGhost({ sourceRect, targetRect });
      }
    }
    setActiveDailyLogDate(log.logDate ?? null);
    setDailyLog({ mode: "view", log });
    setDflClosing(false);
  };

  const handleCreateDailyLog = (
    date: string,
    schedules: Schedule[],
    sourceRect?: DOMRect,
  ) => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && sourceRect) {
      const targetRect = rightRegionRef.current?.getBoundingClientRect();
      if (targetRect) {
        setFlyGhost({ sourceRect, targetRect });
      }
    }
    setActiveDailyLogDate(date);
    setDailyLog({ mode: "create", date, schedules });
    setDflClosing(false);
  };

  const showDetail = selectedId !== null || isCreating;

  // detail 응답에 일부 필드(aircraftId/heliportId 등) 가 누락되어 와도 list 응답으로 보강하기 위함.
  const selectedSchedule = schedules.find((s) => s.id === selectedId);

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "운항 스케줄", en: "Operational Schedule" }}
        description={{
          ko: "일자별 운항 스케줄을 등록·확인·관리합니다",
          en: "Schedule, daily flight management",
        }}
      />
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          rightMinWidthPx={400}
          leftPanel={
            <ScheduleListPanel
              schedules={schedules}
              selectedId={selectedId}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelect}
              onCreate={handleCreate}
              activeStatus={filters.status}
              onStatusClick={handleStatusClick}
              filterOverrides={{ dateRange: filters.dateRange }}
              isLoading={listQuery.isLoading}
              isError={listQuery.isError}
              onViewDailyLog={handleViewDailyLog}
              onCreateDailyLog={handleCreateDailyLog}
              activeDailyLogDate={activeDailyLogDate}
            />
          }
          rightPanel={
            <div ref={rightRegionRef} className="relative h-full min-h-0">
              {showDetail ? (
                <ScheduleDetailPanel
                  scheduleId={selectedId}
                  fallbackSchedule={selectedSchedule}
                  isCreating={isCreating}
                  onSaved={handleSaved}
                  onClose={handleClose}
                  onDeleted={handleDeleted}
                />
              ) : (
                <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                  <div className="text-center text-muted-foreground">
                    <p className="text-sm font-medium mb-2">
                      {t({
                        ko: "선택된 스케줄 없음",
                        en: "No Schedule Selected",
                      })}
                    </p>
                    <p className="text-xs mb-4">
                      {t({
                        ko: "목록에서 스케줄을 선택하여 상세를 확인하세요",
                        en: "Select a schedule from the list to view details",
                      })}
                    </p>
                    {canWrite("schedule") && (
                      <Button onClick={handleCreate} variant="outline" size="sm">
                        <Plus className="mr-2 h-4 w-4" />
                        {t({ ko: "새 스케줄 생성", en: "Create New Schedule" })}
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {dailyLog && (
                <div
                  className={cn(
                    "absolute inset-0 z-20 bg-background",
                    dflClosing
                      ? // fill-mode-forwards: 퇴장 애니메이션 종료 후 언마운트 전까지 최종
                        // 상태(opacity 0)를 유지 — 한 프레임 opacity 1 로 되돌아가며 반짝이는 깜빡임 방지.
                        "animate-out fade-out slide-out-to-left-8 duration-300 fill-mode-forwards motion-reduce:animate-none"
                      : "animate-in fade-in slide-in-from-left-8 duration-300 motion-reduce:animate-none",
                  )}
                  onAnimationEnd={(e) => {
                    // 자식(스피너·Popover·툴팁 등)의 animationend 버블링 무시 —
                    // 컨테이너 자신의 퇴장 애니메이션 종료에만 언마운트.
                    if (e.target !== e.currentTarget) return;
                    if (dflClosing) {
                      setDailyLog(null);
                      setDflClosing(false);
                    }
                  }}
                >
                  <DailyFlightLogOverlay
                    mode={dailyLog.mode}
                    log={dailyLog.mode === "view" ? dailyLog.log : null}
                    date={dailyLog.mode === "create" ? dailyLog.date : null}
                    schedules={
                      dailyLog.mode === "create" ? dailyLog.schedules : []
                    }
                    onClose={requestCloseDailyLog}
                  />
                </div>
              )}
              {flyGhost && (
                <DailyLogFlyGhost
                  sourceRect={flyGhost.sourceRect}
                  targetRect={flyGhost.targetRect}
                  onDone={() => setFlyGhost(null)}
                />
              )}
            </div>
          }
        />
      </div>
    </div>
  );
}

// useSearchParams 가 prerender 시 CSR bailout — Suspense wrap 으로 정적 셸 분리.
export default function SchedulePage() {
  return (
    <React.Suspense>
      <SchedulePageInner />
    </React.Suspense>
  );
}
