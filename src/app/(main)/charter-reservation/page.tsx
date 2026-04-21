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

  const companyMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of companyQuery.data ?? []) {
      if (c.id && c.companyName) map[c.id] = c.companyName;
    }
    return map;
  }, [companyQuery.data]);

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

  const handleFilter = (next: Record<string, any>) => {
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
        title="Charter reservation"
        description="Integrated management of regular/charter reservations"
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
                    No Reservation Selected
                  </p>
                  <p className="text-xs mb-4">
                    Select a reservation from the list to view details
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Create New Reservation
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
