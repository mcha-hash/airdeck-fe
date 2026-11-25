"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  TableOfContents,
  LayoutList,
  Plus,
  Calendar,
  GanttChartSquare,
} from "lucide-react";

import { ReservationFilters } from "@/components/charter-reservation/reservation-filters";
import { ReservationStatusCards } from "@/components/charter-reservation/reservation-status-cards";
import type { Reservation } from "@/services/reservation";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { SkeletonTable } from "@/components/common/skeleton-table";
import { ReservationCard } from "./reservation-card";
import {
  ReservationTimelineView,
  type ScheduleDayTick,
} from "./reservation-timeline-view";
import { StatusBadge } from "@/components/common/status-badge";
import { RESERVATION_STATUS, RESERVATION_PURPOSE } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { useIsMobileView } from "@/hooks/use-mobile";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { L } from "@/lib/i18n/common";

interface ReservationListPanelProps {
  reservations: Reservation[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "timeline";
  onViewModeChange: (mode: "card" | "grid" | "timeline") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (reservation: Reservation) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  companyMap?: Record<string, string>;
  scheduleCountMap?: Record<string, number>;
  /** reservation.id → 현재 날짜 필터 범위 내 운항 편수 (타임라인 블럭의 필터/전체 표기용) */
  scheduleFilteredCountMap?: Record<string, number>;
  /** reservation.id → 일 단위 운항 틱 (타임라인 바 하단 날짜 마커용) */
  scheduleDatesMap?: Record<string, ScheduleDayTick[]>;
  nextFlightDateMap?: Record<string, string>;
  aircraftsMap?: Record<string, string[]>;
  companyOptions?: readonly string[];
  contractNoOptions?: readonly string[];
  /** status bar 활성 status. ReservationStatusCards 로 그대로 전달. */
  activeStatus?: string;
  /** status bar 클릭 콜백. null = All 로 해제. */
  onStatusClick?: (status: string | null) => void;
}

export function ReservationListPanel({
  reservations,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading = false,
  isError = false,
  companyMap = {},
  scheduleCountMap = {},
  scheduleFilteredCountMap = {},
  scheduleDatesMap = {},
  nextFlightDateMap = {},
  aircraftsMap = {},
  companyOptions = [],
  contractNoOptions = [],
  activeStatus,
  onStatusClick,
}: ReservationListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const isMobileView = useIsMobileView();
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;

  const columns: ColumnDef<Reservation>[] = [
    {
      header: t("charter-reservation.reservation-list-panel.contractNo"),
      accessorKey: "contractNo",
    },
    {
      header: t("charter-reservation.reservation-list-panel.company"),
      cell: (reservation) =>
        (reservation.companyId && companyMap[reservation.companyId]) || "-",
      cellClassName: "max-w-[150px] truncate",
    },
    {
      header: t("charter-reservation.reservation-list-panel.purpose"),
      cell: (reservation) =>
        reservation.purpose ? (
          <StatusBadge
            config={RESERVATION_PURPOSE}
            value={reservation.purpose}
          />
        ) : null,
    },
    {
      header: t(L.status),
      cell: (reservation) =>
        reservation.status ? (
          <StatusBadge config={RESERVATION_STATUS} value={reservation.status} />
        ) : null,
    },
    {
      header: t("charter-reservation.reservation-list-panel.period"),
      cell: (reservation) => (
        <div>
          {reservation.startDate || "-"}
          <br />
          <span className="text-sm">{reservation.endDate || "-"}</span>
        </div>
      ),
      cellClassName: "text-muted-foreground whitespace-nowrap",
    },
    {
      header: t("charter-reservation.reservation-list-panel.pax"),
      cell: (reservation) => reservation.passengerCount ?? 0,
      cellClassName: "text-center",
    },
    {
      header: t("charter-reservation.reservation-list-panel.segs"),
      cell: (reservation) =>
        (reservation.id && scheduleCountMap[reservation.id]) ?? 0,
      cellClassName: "text-center",
    },
    {
      header: t("charter-reservation.reservation-list-panel.nextFlight"),
      cell: (reservation) => {
        const d = reservation.id && nextFlightDateMap[reservation.id];
        return d ? <span className="font-mono text-xs">{d}</span> : "-";
      },
      cellClassName: "text-muted-foreground whitespace-nowrap",
    },
  ];
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-2 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <ReservationFilters
          onFilter={onFilter}
          companyOptions={companyOptions}
          contractNoOptions={contractNoOptions}
        />
        <ReservationStatusCards
          reservations={reservations}
          activeStatus={activeStatus}
          onStatusClick={onStatusClick}
        />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={effectiveViewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => onViewModeChange("card")}
              data-testid="reservation-view-card"
              aria-label={t(L.cardView)}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={effectiveViewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => onViewModeChange("grid")}
              aria-label={t(L.gridView)}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={effectiveViewMode === "timeline" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => onViewModeChange("timeline")}
              aria-label={t("charter-reservation.reservation-list-panel.timelineView")}
            >
              <GanttChartSquare className="h-3.5 w-3.5" />
            </Button>
          </div>

          {canWrite("reservation") && (
            // data-demo-region: 시연 흐름 바(Shift+D)가 "요청 접수" 배지로 이 버튼만 좁게 지목한다.
            <Button size="sm" onClick={onCreate} data-demo-region="charter-intake">
              <Plus className="mr-2 h-4 w-4" />
              {t("charter-reservation.reservation-list-panel.newCharter")}
            </Button>
          )}
        </div>
      </div>

      {effectiveViewMode === "timeline" ? (
        // §7 예외 패턴 (가로 스크롤 + 가로 sticky 좌/상 컬럼): 외부 wrapper(overflow-hidden) +
        // ScrollArea type="always". 타임라인 그리드(minWidth 1180)가 가로 스크롤되며 sticky 라벨/헤더를 가짐.
        <div className="flex-1 min-h-0 overflow-hidden">
          {/* pr-3: 세로 thumb 가 콘텐츠 밖 여백에 위치 / 내부 pb-3: 가로 thumb 가 마지막 행과 겹치지 않게 (schedule-list-panel 패턴) */}
          <ScrollArea type="always" className="h-full w-full pr-3">
            <div className="pb-3">
              {isLoading ? (
                <div data-testid="reservation-list-loading">
                  <SkeletonCard count={4} />
                </div>
              ) : isError ? (
                <Card className="p-8" data-testid="reservation-list-error">
                  <div className="text-center text-destructive">
                    <p className="text-sm">
                      {t("charter-reservation.reservation-list-panel.failedToLoadCharters")}
                    </p>
                  </div>
                </Card>
              ) : (
                <ReservationTimelineView
                  reservations={reservations}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  companyMap={companyMap}
                  scheduleCountMap={scheduleCountMap}
                  scheduleFilteredCountMap={scheduleFilteredCountMap}
                  scheduleDatesMap={scheduleDatesMap}
                  nextFlightDateMap={nextFlightDateMap}
                />
              )}
            </div>
          </ScrollArea>
        </div>
      ) : (
        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-2 pb-0">
            {isLoading ? (
              <div data-testid="reservation-list-loading">
                {effectiveViewMode === "grid" ? (
                  <SkeletonTable columns={columns.length} />
                ) : (
                  <SkeletonCard count={4} />
                )}
              </div>
            ) : isError ? (
              <Card className="p-8" data-testid="reservation-list-error">
                <div className="text-center text-destructive">
                  <p className="text-sm">
                    {t("charter-reservation.reservation-list-panel.failedToLoadCharters")}
                  </p>
                </div>
              </Card>
            ) : reservations.length === 0 ? (
              <Card className="p-8" data-testid="reservation-list-empty">
                <div className="text-center text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">
                    {t("charter-reservation.reservation-list-panel.noChartersFound")}
                  </p>
                </div>
              </Card>
            ) : effectiveViewMode === "card" ? (
              <PaginatedList
                items={reservations}
                pageSize={20}
                renderItem={(reservation) => (
                  <ReservationCard
                    key={reservation.id}
                    reservation={reservation}
                    isSelected={selectedId === reservation.id}
                    onSelect={onSelect}
                    companyName={
                      (reservation.companyId &&
                        companyMap[reservation.companyId]) ||
                      undefined
                    }
                    scheduleCount={
                      (reservation.id && scheduleCountMap[reservation.id]) || 0
                    }
                    nextFlightDate={
                      (reservation.id && nextFlightDateMap[reservation.id]) ||
                      undefined
                    }
                    aircrafts={
                      (reservation.id && aircraftsMap[reservation.id]) || []
                    }
                  />
                )}
              />
            ) : (
              <PaginatedDataTable
                data={reservations.filter(
                  (r): r is Reservation & { id: string } => Boolean(r.id),
                )}
                columns={columns}
                selectedId={selectedId}
                onRowClick={onSelect}
                pageSize={20}
              />
            )}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
