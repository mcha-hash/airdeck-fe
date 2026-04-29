"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Calendar,
  LayoutList,
  TableOfContents,
  GanttChartSquare,
} from "lucide-react";
import { ScheduleFilters } from "@/components/schedule/schedule-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { ScheduleStatusCards } from "@/components/schedule/schedule-status-cards";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { SkeletonTable } from "@/components/common/skeleton-table";
import { ScheduleCard } from "./schedule-card";
import { ScheduleTimelineView } from "./schedule-timeline-view";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface ScheduleListPanelProps {
  schedules: Schedule[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "timeline";
  onViewModeChange: (mode: "card" | "grid" | "timeline") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (schedule: Schedule) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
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
}: ScheduleListPanelProps) {
  const { t } = useLanguage();

  const columns = React.useMemo<ColumnDef<Schedule>[]>(
    () => [
      {
        header: t({ ko: "스케줄 번호", en: "Schedule No." }),
        accessorKey: "scheduleNo",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "기체", en: "Aircraft" }),
        accessorKey: "aircraftId",
      },
      {
        header: t({ ko: "노선", en: "Route" }),
        cell: (schedule) =>
          `${schedule.departureHeliportId ?? "-"} → ${
            schedule.arrivalHeliportId ?? "-"
          }`,
        cellClassName: "font-medium",
      },
      {
        header: t({ ko: "일정", en: "Schedule" }),
        cell: (schedule) => (
          <div>
            {schedule.flightDate ?? "-"}
            <br />
            <span className="text-xs">
              {formatLocalTime(schedule.etd) || "-"} ~{" "}
              {formatLocalTime(schedule.eta) || "-"}
            </span>
          </div>
        ),
        cellClassName: "text-muted-foreground whitespace-nowrap",
      },
      {
        header: t({ ko: "상태", en: "Status" }),
        cell: (schedule) =>
          schedule.status ? (
            <StatusBadge config={SCHEDULE_STATUS} value={schedule.status} />
          ) : null,
      },
      {
        header: t({ ko: "승객", en: "Pax" }),
        cell: (schedule) => schedule.passengerCount ?? 0,
        cellClassName: "text-center",
      },
    ],
    [t]
  );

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
            <p className="text-sm">{t({ ko: "스케줄을 불러오지 못했습니다", en: "Failed to load schedules" })}</p>
          </div>
        </Card>
      );
    }
    if (schedules.length === 0) {
      return (
        <Card className="p-8" data-testid="schedule-list-empty">
          <div className="text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">{t({ ko: "스케줄이 없습니다", en: "No schedules found" })}</p>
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
                isSelected={selectedId === schedule.id}
                onSelect={onSelect}
              />
            )}
          />
        );
      case "grid":
        return (
          <PaginatedDataTable
            data={schedules.filter(
              (s): s is Schedule & { id: string } => Boolean(s.id)
            )}
            columns={columns}
            selectedId={selectedId}
            onRowClick={onSelect}
            pageSize={20}
          />
        );
      case "timeline":
        return (
          <div className="w-full min-w-0 overflow-visible">
            <ScheduleTimelineView
              schedules={schedules}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} />
        <ScheduleStatusCards schedules={schedules} />
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "timeline" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("timeline")}
            >
              <GanttChartSquare className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            {t({ ko: "새 스케줄", en: "New Schedule" })}
          </Button>
        </div>
      </div>
      {viewMode === "timeline" ? (
        <div className="flex-1 min-h-0 overflow-auto pr-4">
          {renderContent()}
        </div>
      ) : (
        <ScrollArea className="flex-1 min-h-0 pr-4">
          {renderContent()}
        </ScrollArea>
      )}
    </div>
  );
}
