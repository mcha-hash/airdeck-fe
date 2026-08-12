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
import {
  useScheduleList,
  useBulkDeleteSchedules,
  useChangeScheduleStatus,
  type Schedule,
} from "@/services/schedule";
import { useCreateOfp, useDeleteOfp, useValidateOfp } from "@/services/ofp";
import { type DailyFlightLog } from "@/services/daily-flight-log";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { toast } from "sonner";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  type FilterRecord,
  getPresetRange,
} from "@/components/common/dynamic-filters";
import { cn } from "@/lib/utils";
import { useIsMobileView } from "@/hooks/use-mobile";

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
  // 선택 없음일 때 좌측 목록(테이블)에 더 넓은 폭을 준다 — 우측 "선택된 스케줄 없음"
  // 플레이스홀더가 40%(약 580px/1440)를 차지하던 낭비를 줄이고, 12개 컬럼 테이블이
  // 읽을 수 있는 폭을 확보한다. 사용자가 드래그로 직접 조절하면(userResizedWidth)
  // 그 뒤로는 선택 상태 전환에 따른 자동 조정을 멈춘다.
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const userResizedWidth = React.useRef(false);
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

  // 선택 상태 전환에 맞춰 좌/우 분할을 재조정 — 선택 없음(70:30)일 때 목록 폭을
  // 넓히고, 선택되면 상세 패널이 정상 폭(60:40)을 되찾게 한다. 사용자가 직접
  // 드래그한 뒤에는 이 자동 조정을 멈춰 수동 조절을 존중한다.
  React.useEffect(() => {
    if (userResizedWidth.current) return;
    setLeftPanelWidth(selectedId ? 60 : 70);
  }, [selectedId]);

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

  // OFP 다중선택 — 체크된 스케줄 id 집합(연결편 확정/해제·일괄삭제 대상).
  const [ofpSelection, setOfpSelection] = React.useState<Set<string>>(
    new Set(),
  );

  const toggleOfp = (id: string) =>
    setOfpSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // 상태 확정 자격 — BE 의 CONFIRMED 진입 조건(SCH_029: 항공기·출발/도착 헬리포트·ETD·ETA)
  // 을 FE 가 선반영. 이미 CONFIRMED 이상이거나 CANCELED 인 레그는 대상에서 제외(역전이 방지).
  const canConfirmStatus = (s: Schedule) => {
    const status = (s.status ?? "").toUpperCase();
    if (status !== "PENDING" && status !== "PLANNED") return false;
    return Boolean(
      s.aircraftId &&
        s.departureHeliportId &&
        s.arrivalHeliportId &&
        s.etd &&
        s.eta,
    );
  };

  // 연결편 확정 — validate(게이트) → 상태 확정(best-effort) → POST /ofps(주 동작) 순.
  // validate 는 저장하지 않는 dry-run 이라, 묶이지 않을 조합이면 아무것도 바꾸지 않고 중단한다.
  // 상태 확정은 부수 동작이라 실패해도 연결편 확정을 막지 않는다(개별 사유 토스트는 apiClient).
  // 순서 = flightDate·etd 오름차순 (buildOfpDraft 정렬과 동일 규칙).
  const createOfpMutation = useCreateOfp();
  const validateOfpMutation = useValidateOfp();
  const tripStatusMutation = useChangeScheduleStatus();
  // scheduleIds 생략 = 체크박스 선택 집합, 명시 = 후보 배지 팝오버·기체 그룹 헤더에서
  // 감지된 체인 전체(체크박스를 거치지 않는 원클릭 경로).
  const handleConfirmTrip = async (explicitIds?: string[]) => {
    const pool = explicitIds ? new Set(explicitIds) : ofpSelection;
    const picked = schedules
      .filter((s) => s.id && pool.has(s.id))
      .sort((a, b) => {
        const d = (a.flightDate ?? "").localeCompare(b.flightDate ?? "");
        if (d !== 0) return d;
        return String(a.etd ?? "").localeCompare(String(b.etd ?? ""));
      });
    if (picked.length === 0) return;
    const scheduleIds = picked.map((s) => s.id as string);

    // 1) dry-run 검증 — 시간 겹침 등 위반이면 여기서 끝(저장·상태 변경 없음).
    try {
      const verdict = await validateOfpMutation.mutateAsync({ scheduleIds });
      if (verdict.valid === false) {
        toast.error(
          verdict.message ??
            t({
              ko: "선택한 레그를 연결편으로 묶을 수 없습니다.",
              en: "Selected legs cannot be grouped into a trip.",
            }),
        );
        return;
      }
    } catch {
      // 검증 호출 실패 사유 토스트는 apiClient 가 표시.
      return;
    }

    // 2) 상태 확정 — 자격 있는 레그만 순차 fan-out(BE 일괄 상태 endpoint 없음).
    const statusTargets = picked.filter(canConfirmStatus);
    let statusOk = 0;
    let statusFail = 0;
    for (const s of statusTargets) {
      try {
        await tripStatusMutation.mutateAsync({
          id: s.id as string,
          body: { status: "CONFIRMED" },
        });
        statusOk += 1;
      } catch {
        statusFail += 1;
      }
    }

    // 3) 연결편 확정 — 상태 확정 결과와 무관하게 항상 실행.
    try {
      await createOfpMutation.mutateAsync({ scheduleIds });
      const base = t({
        ko: `${picked.length}개 레그를 연결편으로 확정했습니다.`,
        en: `Confirmed ${picked.length} leg(s) as a trip.`,
      });
      const detail =
        statusOk > 0 || statusFail > 0
          ? t({
              ko: ` 상태 확정 ${statusOk}건${statusFail > 0 ? ` · ${statusFail}건 실패` : ""}.`,
              en: ` ${statusOk} status confirmed${statusFail > 0 ? ` · ${statusFail} failed` : ""}.`,
            })
          : "";
      if (statusFail > 0) toast.warning(base + detail);
      else toast.success(base + detail);
      setOfpSelection(new Set());
    } catch {
      // 검증 실패(시간 겹침 등) 사유 토스트는 apiClient 가 표시.
    }
  };

  // 연결편 해제 — 선택 스케줄이 속한 trip(들)을 DELETE /ofps/{tripId} 로 해제.
  const deleteOfpMutation = useDeleteOfp();
  const [releaseTripOpen, setReleaseTripOpen] = React.useState(false);
  const selectedTripIds = Array.from(
    new Set(
      schedules
        .filter((s) => s.id && ofpSelection.has(s.id) && s.tripId)
        .map((s) => s.tripId as string),
    ),
  );
  const confirmReleaseTrips = async () => {
    if (selectedTripIds.length === 0) return;
    let ok = 0;
    for (const id of selectedTripIds) {
      try {
        await deleteOfpMutation.mutateAsync(id);
        ok += 1;
      } catch {
        // 사유 토스트는 apiClient 가 표시.
      }
    }
    if (ok > 0) {
      toast.success(
        t({
          ko: `연결편 ${ok}건을 해제했습니다.`,
          en: `Released ${ok} trip(s).`,
        }),
      );
      setOfpSelection(new Set());
    }
  };

  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const bulkDeleteMutation = useBulkDeleteSchedules();

  const confirmBulkDelete = () => {
    const ids = Array.from(ofpSelection);
    if (ids.length === 0) return;
    bulkDeleteMutation.mutate(ids, {
      onSuccess: () => {
        toast.success(
          t({
            ko: `${ids.length}건의 스케줄을 삭제했습니다.`,
            en: `Deleted ${ids.length} schedule(s).`,
          }),
        );
        setOfpSelection(new Set());
        if (selectedId && ofpSelection.has(selectedId)) setSelectedId(null);
      },
    });
  };

  const showDetail = selectedId !== null || isCreating;

  // detail 응답에 일부 필드(aircraftId/heliportId 등) 가 누락되어 와도 list 응답으로 보강하기 위함.
  const selectedSchedule = schedules.find((s) => s.id === selectedId);

  const isMobileView = useIsMobileView();
  // 모바일(<1024px)에서는 카드 뷰로 강제. 데스크톱은 viewMode state 그대로.
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;

  // ── 공유 JSX const ─────────────────────────────────────────────────────────
  // 데스크톱·모바일 분기에서 재사용. 렌더 시점에 클로저를 통해 최신 state 를 참조.

  const leftPanelJsx = (
    <ScheduleListPanel
      schedules={schedules}
      selectedId={selectedId}
      viewMode={effectiveViewMode}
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
      ofpSelection={ofpSelection}
      onToggleOfp={toggleOfp}
      onConfirmTrip={handleConfirmTrip}
      onReleaseTrip={() => setReleaseTripOpen(true)}
      isTripMutating={
        createOfpMutation.isPending ||
        deleteOfpMutation.isPending ||
        validateOfpMutation.isPending ||
        tripStatusMutation.isPending
      }
      onBulkDelete={() => setBulkDeleteOpen(true)}
    />
  );

  // 상세/빈상태 — 데스크톱 rightPanel + 모바일 showDetail 시 사용.
  const detailPanelJsx = showDetail ? (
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
  );

  // 운항일지 오버레이 — 데스크톱·모바일 공통 (absolute inset-0).
  const dailyLogOverlayJsx = dailyLog ? (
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
        schedules={dailyLog.mode === "create" ? dailyLog.schedules : []}
        onClose={requestCloseDailyLog}
      />
    </div>
  ) : null;

  // 데스크톱 전용 rightPanel — rightRegionRef 는 이 경로에서만 부착.
  // DailyLogFlyGhost 는 rightRegionRef 타겟 좌표가 필요하므로 데스크톱 전용.
  const rightRegionJsx = (
    <div ref={rightRegionRef} className="relative h-full min-h-0">
      {detailPanelJsx}
      {dailyLogOverlayJsx}
      {flyGhost && (
        <DailyLogFlyGhost
          sourceRect={flyGhost.sourceRect}
          targetRect={flyGhost.targetRect}
          onDone={() => setFlyGhost(null)}
        />
      )}
    </div>
  );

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
        {isMobileView === true ? (
          // 모바일(<1024px): 리스트 항상 렌더 + 디테일 오버레이.
          // - leftPanelJsx(리스트) 항상 mount → 스크롤/상태 보존.
          // - showDetail → detailPanelJsx 를 z-20 슬라이드인 오버레이로 렌더.
          //   (리스트 thead 가 sticky z-20 이라 z-10 이면 헤더가 디테일 위로 비침 → z-20 + 후순위 DOM 으로 덮음)
          // - dailyLog·ofp 오버레이는 detailPanelJsx 보다 뒤(후순위)라 디테일 위에 표시.
          // - DailyLogFlyGhost 는 타겟 영역(rightRegionRef) 없으므로 생략.
          <div className="relative h-full min-h-0 w-full">
            <div className="h-full min-h-0 w-full">
              {leftPanelJsx}
            </div>
            {showDetail && (
              <div className="absolute inset-0 z-20 bg-background animate-in slide-in-from-right-8 duration-300 motion-reduce:animate-none">
                {detailPanelJsx}
              </div>
            )}
            {dailyLogOverlayJsx}
          </div>
        ) : (
          // 데스크톱(undefined=SSR 기본 포함): 기존 ResizablePanel 레이아웃 그대로.
          <ResizablePanel
            leftPanelWidth={leftPanelWidth}
            onResize={(width) => {
              userResizedWidth.current = true;
              setLeftPanelWidth(width);
            }}
            minWidth={30}
            maxWidth={70}
            rightMinWidthPx={400}
            leftPanel={leftPanelJsx}
            rightPanel={rightRegionJsx}
          />
        )}
      </div>
      <ConfirmationModal
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        type="danger"
        title={t({ ko: "스케줄 일괄 삭제", en: "Delete schedules" })}
        description={t({
          ko: `선택한 ${ofpSelection.size}건의 스케줄을 삭제합니다. 이 작업은 되돌릴 수 없습니다.`,
          en: `Delete ${ofpSelection.size} selected schedule(s). This cannot be undone.`,
        })}
        confirmText={t({ ko: "삭제", en: "Delete" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        onConfirm={confirmBulkDelete}
      />
      <ConfirmationModal
        open={releaseTripOpen}
        onOpenChange={setReleaseTripOpen}
        type="danger"
        title={t({ ko: "연결편 해제", en: "Release trip" })}
        description={t({
          ko: `선택한 스케줄이 속한 연결편 ${selectedTripIds.length}건을 해제합니다. 묶인 모든 레그의 연결이 풀리고 OFP 문서도 함께 삭제됩니다.`,
          en: `Release ${selectedTripIds.length} trip(s) containing the selected schedules. All linked legs will be unlinked and the OFP document deleted.`,
        })}
        confirmText={t({ ko: "해제", en: "Release" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        confirmKey="r"
        onConfirm={confirmReleaseTrips}
      />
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
