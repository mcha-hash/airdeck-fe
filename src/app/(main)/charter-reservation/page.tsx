"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { ReservationListPanel } from "@/components/charter-reservation/reservation-list-panel";
import { ReservationDetailPanel } from "@/components/charter-reservation/reservation-detail-panel";
import { Plus } from "lucide-react";
import { useReservationList, type Reservation } from "@/services/reservation";
import { useCompanyList } from "@/services/company";
import { useScheduleList } from "@/services/schedule";
import { useLanguage } from "@/components/layout/language-provider";
import {
  getPresetRange,
  type FilterRecord,
} from "@/components/common/dynamic-filters";

interface ReservationFilters {
  contractNo?: string;
  companyName?: string;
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

function ReservationPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(60);
  const [viewMode, setViewMode] = React.useState<"card" | "grid" | "timeline">("timeline");
  // 디폴트 dateRange: 이번 달 (thisMonth). ReservationFilters 의 defaultValue 와 일치시켜
  // 페이지 진입 시 BE 쿼리에도 startDate/endDate 가 즉시 적용되도록 한다.
  // (DynamicFilters 는 사용자가 Search 누르기 전엔 onFilter 호출 안 함.)
  const [filters, setFilters] = React.useState<ReservationFilters>(() => ({
    dateRange: getPresetRange("thisMonth"),
  }));
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const listParams: { status?: string; startDate?: string; endDate?: string } =
    {};
  if (filters.status && filters.status !== "All") {
    listParams.status = filters.status;
  }
  const _rStart = toYmd(filters.dateRange?.from);
  const _rEnd = toYmd(filters.dateRange?.to);
  if (_rStart) listParams.startDate = _rStart;
  if (_rEnd) listParams.endDate = _rEnd;

  const listQuery = useReservationList(listParams);

  // 외부 진입 (?id=contractNo) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
  const appliedExternalIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const id = searchParams.get("id");
    if (!id) {
      appliedExternalIdRef.current = null;
      return;
    }
    if (appliedExternalIdRef.current === id) return;
    const data = listQuery.data;
    if (!data) return;
    const match = data.find((r) => r.id === id || r.contractNo === id);
    if (match && match.id) {
      setSelectedId(match.id);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const companyQuery = useCompanyList({});
  // 카드/그리드에 segs·next·aircrafts 를 채우기 위해 현재 필터 기간의 전체 스케줄을 1회 조회.
  // reservationContractId 는 생략하여 기간 내 모든 예약의 스케줄을 한 번에 집계한다.
  const scheduleQuery = useScheduleList({
    startDate: listParams.startDate,
    endDate: listParams.endDate,
  });

  const companyMap: Record<string, string> = {};
  for (const c of companyQuery.data ?? []) {
    // PK 정책상 businessNo 기준 (reservation.companyId 값이 businessNo)
    if (c.businessNo && c.companyName) companyMap[c.businessNo] = c.companyName;
  }

  const _companyNameSet = new Set<string>();
  for (const c of companyQuery.data ?? []) {
    if (c.companyName) _companyNameSet.add(c.companyName);
  }
  const companyOptions = Array.from(_companyNameSet).sort();

  const _contractNoSet = new Set<string>();
  for (const r of listQuery.data ?? []) {
    if (r.contractNo) _contractNoSet.add(r.contractNo);
  }
  const contractNoOptions = Array.from(_contractNoSet).sort();

  const scheduleCountMap: Record<string, number> = {};
  const nextFlightDateMap: Record<string, string> = {};
  const _aircraftsByReservation: Record<string, Set<string>> = {};
  const _today = new Date();
  _today.setHours(0, 0, 0, 0);
  for (const s of scheduleQuery.data ?? []) {
    const rid = s.reservationContractId;
    if (!rid) continue;
    scheduleCountMap[rid] = (scheduleCountMap[rid] ?? 0) + 1;
    if (s.flightDate) {
      const [y, m, d] = s.flightDate.split("-").map(Number);
      if (y && m && d) {
        const date = new Date(y, m - 1, d);
        if (date >= _today) {
          const current = nextFlightDateMap[rid];
          if (!current || s.flightDate < current) {
            nextFlightDateMap[rid] = s.flightDate;
          }
        }
      }
    }
    const acft = s.aircraftId;
    if (acft) {
      if (!_aircraftsByReservation[rid])
        _aircraftsByReservation[rid] = new Set();
      _aircraftsByReservation[rid].add(acft);
    }
  }
  const aircraftsMap: Record<string, string[]> = {};
  for (const [rid, set] of Object.entries(_aircraftsByReservation)) {
    aircraftsMap[rid] = Array.from(set).sort();
  }

  const _rawReservations = listQuery.data ?? [];
  const _hasDateFilter = Boolean(
    filters.dateRange?.from || filters.dateRange?.to,
  );
  const _todayDate = new Date();
  const _todayYmd = `${_todayDate.getFullYear()}-${String(_todayDate.getMonth() + 1).padStart(2, "0")}-${String(_todayDate.getDate()).padStart(2, "0")}`;

  const filteredReservations: Reservation[] = _rawReservations
    .filter((r) => {
      if (
        filters.contractNo &&
        !(r.contractNo ?? "")
          .toLowerCase()
          .includes(filters.contractNo.toLowerCase())
      )
        return false;
      if (filters.companyName) {
        const name = (r.companyId && companyMap[r.companyId]) ?? "";
        if (!name.toLowerCase().includes(filters.companyName.toLowerCase()))
          return false;
      }
      // dateRange 미설정 시에만 과거 자동 숨김. endDate 가 null/undefined 인 open-ended 계약은 노출 유지.
      if (!_hasDateFilter && r.endDate && r.endDate < _todayYmd) return false;
      return true;
    })
    .sort((a, b) => {
      const ka = a.contractNo ?? "￿";
      const kb = b.contractNo ?? "￿";
      return ka.localeCompare(kb);
    });

  const handleFilter = (next: FilterRecord) => {
    // status bar 가 status 를 단일 컨트롤하므로 filter UI 가 status 를 갱신하지 않도록 보존.
    setFilters((prev) => ({
      ...(next as ReservationFilters),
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

  const handleSelect = (reservation: Reservation) => {
    if (reservation.id) {
      setSelectedId(reservation.id);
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

  const showDetail = selectedId !== null || isCreating;

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "예약 관리", en: "Reservation" }}
        description={{
          ko: "예약 계약을 등록·확인·관리합니다",
          en: "Register, review, and manage reservation contracts",
        }}
      />
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={
            <ReservationListPanel
              reservations={filteredReservations}
              selectedId={selectedId}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelect}
              onCreate={handleCreate}
              isLoading={listQuery.isLoading}
              isError={listQuery.isError}
              companyMap={companyMap}
              scheduleCountMap={scheduleCountMap}
              nextFlightDateMap={nextFlightDateMap}
              aircraftsMap={aircraftsMap}
              companyOptions={companyOptions}
              contractNoOptions={contractNoOptions}
              activeStatus={filters.status}
              onStatusClick={handleStatusClick}
            />
          }
          rightPanel={
            showDetail ? (
              <ReservationDetailPanel
                reservationId={selectedId}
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
                      ko: "선택된 예약 없음",
                      en: "No Reservation Selected",
                    })}
                  </p>
                  <p className="text-xs mb-4">
                    {t({
                      ko: "목록에서 예약을 선택하여 상세를 확인하세요",
                      en: "Select a reservation from the list to view details",
                    })}
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    {t({ ko: "새 예약 생성", en: "Create New Reservation" })}
                  </Button>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}

// useSearchParams 가 prerender 시 CSR bailout — Suspense wrap 으로 정적 셸 분리.
export default function ReservationPage() {
  return (
    <React.Suspense>
      <ReservationPageInner />
    </React.Suspense>
  );
}
