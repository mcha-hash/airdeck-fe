"use client";
import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { ReservationListPanel } from "@/components/charter-reservation/reservation-list-panel";
import type {
  ScheduleDayTick,
  ScheduleFlightDetail,
} from "@/components/charter-reservation/reservation-timeline-view";
import { ReservationDetailPanel } from "@/components/charter-reservation/reservation-detail-panel";
import { Plus } from "lucide-react";
import { useReservationList, type Reservation } from "@/services/reservation";
import { useCompanyList } from "@/services/company";
import { useQueries } from "@tanstack/react-query";
import {
  fetchScheduleList,
  formatLocalTime,
  scheduleKeys,
} from "@/services/schedule";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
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
  const { canWrite } = usePermissions();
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
  // 카드/그리드의 segs·next·aircrafts 는 예약별로 reservationContractId 필터 쿼리로 집계한다.
  // 목록 조회 `{}` 는 BE 페이지네이션/기본 날짜창에 잘려 전체를 돌려주지 않으므로(segs 가 실제보다 적게 표기됨),
  // detail panel 과 동일한 per-contract 쿼리를 재사용한다. queryKey 가 동일해 detail 진입 시 캐시도 공유된다.
  const _reservationsForCount = listQuery.data ?? [];
  const scheduleCountQueries = useQueries({
    queries: _reservationsForCount.map((r) => ({
      queryKey: scheduleKeys.list({ reservationContractId: r.id }),
      queryFn: () => fetchScheduleList({ reservationContractId: r.id }),
      enabled: Boolean(r.id),
    })),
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
  // 현재 날짜 필터(filters.dateRange) 범위 내 운항 편수. 타임라인 블럭의 (필터/전체) 표기에 사용.
  const scheduleFilteredCountMap: Record<string, number> = {};
  // 타임라인 바 하단 일 단위 운항 틱. 같은 날 여러 편은 count 로 합산, status 는 그날 첫 스케줄 대표값.
  const scheduleDatesMap: Record<string, ScheduleDayTick[]> = {};
  const nextFlightDateMap: Record<string, string> = {};
  const _aircraftsByReservation: Record<string, Set<string>> = {};
  const _today = new Date();
  _today.setHours(0, 0, 0, 0);
  _reservationsForCount.forEach((r, i) => {
    const rid = r.id;
    if (!rid) return;
    const schedules = scheduleCountQueries[i]?.data ?? [];
    scheduleCountMap[rid] = schedules.length;
    let filtered = 0;
    const byDay = new Map<
      string,
      { status: string; count: number; flights: ScheduleFlightDetail[] }
    >();
    for (const s of schedules) {
      const fd = s.flightDate;
      if (fd) {
        // 편별 호버 툴팁용 상세 — 콜사인/노선/시각 + PIC·SIC 결손 단계화(취소편 제외)
        const crew = s.crew ?? [];
        const hasPic = crew.some(
          (c) => (c.role ?? "").toUpperCase() === "C",
        );
        const hasSic = crew.some(
          (c) => (c.role ?? "").toUpperCase() === "F",
        );
        const canceled = (s.status ?? "").toUpperCase() === "CANCELED";
        const flight: ScheduleFlightDetail = {
          id: s.id ?? undefined,
          callsign: s.callsign ?? undefined,
          scheduleNo: s.scheduleNo ?? undefined,
          status: s.status ?? "",
          dep: s.departureHeliportId ?? undefined,
          arr: s.arrivalHeliportId ?? undefined,
          etd: formatLocalTime(s.etd),
          eta: formatLocalTime(s.eta),
          missingPic: !hasPic && !canceled,
          missingSic: hasPic && !hasSic && !canceled,
        };
        const ex = byDay.get(fd);
        if (ex) {
          ex.count++;
          ex.flights.push(flight);
        } else {
          byDay.set(fd, {
            status: s.status ?? "",
            count: 1,
            flights: [flight],
          });
        }
      }
      if (
        fd &&
        (!listParams.startDate || fd >= listParams.startDate) &&
        (!listParams.endDate || fd <= listParams.endDate)
      ) {
        filtered++;
      }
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
    scheduleFilteredCountMap[rid] = filtered;
    scheduleDatesMap[rid] = Array.from(byDay, ([date, v]) => ({
      date,
      status: v.status,
      count: v.count,
      // 같은 날 여러 편은 ETD 오름차순 (시각 없는 편은 뒤로)
      flights: v.flights.sort((a, b) =>
        (a.etd || "99:99").localeCompare(b.etd || "99:99"),
      ),
    })).sort((a, b) => a.date.localeCompare(b.date));
  });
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
        title={{ ko: "전세 운송 관리", en: "Charter" }}
        description={{
          ko: "전세 운송 계약을 등록·확인·관리합니다",
          en: "Register, review, and manage charters",
        }}
      />
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          mobileShow={showDetail ? "right" : "left"}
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
              scheduleFilteredCountMap={scheduleFilteredCountMap}
              scheduleDatesMap={scheduleDatesMap}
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
                      ko: "선택된 전세 운송 없음",
                      en: "No Charter Selected",
                    })}
                  </p>
                  <p className="text-xs mb-4">
                    {t({
                      ko: "목록에서 전세 운송을 선택하여 상세를 확인하세요",
                      en: "Select a charter from the list to view details",
                    })}
                  </p>
                  {canWrite("reservation") && (
                    <Button onClick={handleCreate} variant="outline" size="sm">
                      <Plus className="mr-2 h-4 w-4" />
                      {t({ ko: "전세 운송 추가", en: "New Charter" })}
                    </Button>
                  )}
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
