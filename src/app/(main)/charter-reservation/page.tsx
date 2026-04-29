"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { ReservationListPanel } from "@/components/charter-reservation/reservation-list-panel";
import { ReservationDetailPanel } from "@/components/charter-reservation/reservation-detail-panel";
import { Plus } from "lucide-react";
import {
  useReservationList,
  type Reservation,
} from "@/services/reservation";
import { useCompanyList } from "@/services/company";
import { useScheduleList } from "@/services/schedule";
import { useLanguage } from "@/components/layout/language-provider";
import type { FilterRecord } from "@/components/common/dynamic-filters";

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

export default function ReservationPage() {
  const { t } = useLanguage();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");
  const [filters, setFilters] = React.useState<ReservationFilters>({});
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const listParams = React.useMemo(() => {
    const params: { status?: string; startDate?: string; endDate?: string } = {};
    if (filters.status && filters.status !== "All") {
      params.status = filters.status;
    }
    const start = toYmd(filters.dateRange?.from);
    const end = toYmd(filters.dateRange?.to);
    if (start) params.startDate = start;
    if (end) params.endDate = end;
    return params;
  }, [filters.status, filters.dateRange]);

  const listQuery = useReservationList(listParams);
  const companyQuery = useCompanyList({});
  // 카드/그리드에 segs·next·aircrafts 를 채우기 위해 현재 필터 기간의 전체 스케줄을 1회 조회.
  // reservationContractId 는 생략하여 기간 내 모든 예약의 스케줄을 한 번에 집계한다.
  const scheduleQuery = useScheduleList({
    startDate: listParams.startDate,
    endDate: listParams.endDate,
  });

  const companyMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of companyQuery.data ?? []) {
      // PK 정책상 businessNo 기준 (reservation.companyId 값이 businessNo)
      if (c.businessNo && c.companyName) map[c.businessNo] = c.companyName;
    }
    return map;
  }, [companyQuery.data]);

  const companyOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const c of companyQuery.data ?? []) {
      if (c.companyName) set.add(c.companyName);
    }
    return Array.from(set).sort();
  }, [companyQuery.data]);

  const contractNoOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of listQuery.data ?? []) {
      if (r.contractNo) set.add(r.contractNo);
    }
    return Array.from(set).sort();
  }, [listQuery.data]);

  const { scheduleCountMap, nextFlightDateMap, aircraftsMap } = React.useMemo(() => {
    const countMap: Record<string, number> = {};
    const nextMap: Record<string, string> = {};
    const aircraftsByReservation: Record<string, Set<string>> = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (const s of scheduleQuery.data ?? []) {
      const rid = s.reservationContractId;
      if (!rid) continue;
      countMap[rid] = (countMap[rid] ?? 0) + 1;
      if (s.flightDate) {
        const [y, m, d] = s.flightDate.split("-").map(Number);
        if (y && m && d) {
          const date = new Date(y, m - 1, d);
          if (date >= today) {
            const current = nextMap[rid];
            if (!current || s.flightDate < current) {
              nextMap[rid] = s.flightDate;
            }
          }
        }
      }
      const acft = s.aircraftId;
      if (acft) {
        if (!aircraftsByReservation[rid]) {
          aircraftsByReservation[rid] = new Set();
        }
        aircraftsByReservation[rid].add(acft);
      }
    }
    const acftMap: Record<string, string[]> = {};
    for (const [rid, set] of Object.entries(aircraftsByReservation)) {
      acftMap[rid] = Array.from(set).sort();
    }
    return {
      scheduleCountMap: countMap,
      nextFlightDateMap: nextMap,
      aircraftsMap: acftMap,
    };
  }, [scheduleQuery.data]);

  const filteredReservations: Reservation[] = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    return raw.filter((r) => {
      if (
        filters.contractNo &&
        !(r.contractNo ?? "")
          .toLowerCase()
          .includes(filters.contractNo.toLowerCase())
      ) {
        return false;
      }
      if (filters.companyName) {
        const name = (r.companyId && companyMap[r.companyId]) ?? "";
        if (!name.toLowerCase().includes(filters.companyName.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [listQuery.data, filters.contractNo, filters.companyName, companyMap]);

  const handleFilter = (next: FilterRecord) => {
    setFilters(next as ReservationFilters);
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
        title={{ ko: "예약 관리", en: "Charter Reservation" }}
        description={{ ko: "차터 예약 계약을 등록·확인·관리합니다", en: "Register, review, and manage charter reservation contracts" }}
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
                    {t({ ko: "선택된 예약 없음", en: "No Reservation Selected" })}
                  </p>
                  <p className="text-xs mb-4">
                    {t({ ko: "목록에서 예약을 선택하여 상세를 확인하세요", en: "Select a reservation from the list to view details" })}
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
