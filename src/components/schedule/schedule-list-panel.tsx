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
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { ScheduleCard } from "./schedule-card";
import { ScheduleTimelineView } from "./schedule-timeline-view";
import { Badge } from "@/components/ui/badge";

interface ScheduleListPanelProps {
  schedules: Schedule[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "timeline";
  onViewModeChange: (mode: "card" | "grid" | "timeline") => void;
  onFilter: (filters: Record<string, any>) => void;
  onSelect: (schedule: Schedule) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
}

const statusColors: Record<string, string> = {
  planned: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "in-flight": "bg-green-500/10 text-green-600 border-green-500/20",
  finished: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  canceled: "bg-red-500/10 text-red-600 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

const columns: ColumnDef<Schedule>[] = [
  {
    header: "Schedule No.",
    accessorKey: "scheduleNo",
    cellClassName: "whitespace-nowrap",
  },
  {
    header: "Aircraft",
    accessorKey: "aircraftRegistration",
  },
  {
    header: "Route",
    cell: (schedule) =>
      `${schedule.departureHeliportCode ?? "-"} → ${
        schedule.arrivalHeliportCode ?? "-"
      }`,
    cellClassName: "font-medium",
  },
  {
    header: "Schedule",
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
    header: "Status",
    cell: (schedule) =>
      schedule.status ? (
        <Badge
          variant="outline"
          className={`text-xs px-2 py-0.5 ${
            statusColors[schedule.status] ?? ""
          }`}
        >
          {schedule.status}
        </Badge>
      ) : null,
  },
  {
    header: "Pax",
    cell: (schedule) => schedule.passengerCount ?? 0,
    cellClassName: "text-center",
  },
];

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
  const renderContent = () => {
    if (isLoading) {
      return (
        <Card className="p-8" data-testid="schedule-list-loading">
          <div className="text-center text-muted-foreground">
            <p className="text-sm">Loading schedules...</p>
          </div>
        </Card>
      );
    }
    if (isError) {
      return (
        <Card className="p-8" data-testid="schedule-list-error">
          <div className="text-center text-destructive">
            <p className="text-sm">Failed to load schedules</p>
          </div>
        </Card>
      );
    }
    if (schedules.length === 0) {
      return (
        <Card className="p-8" data-testid="schedule-list-empty">
          <div className="text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No schedules found</p>
          </div>
        </Card>
      );
    }

    switch (viewMode) {
      case "card":
        return (
          <div className="space-y-2 pb-0">
            {schedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                isSelected={selectedId === schedule.id}
                onSelect={onSelect}
              />
            ))}
          </div>
        );
      case "grid":
        return (
          <DataTable
            data={schedules.filter(
              (s): s is Schedule & { id: string } => Boolean(s.id)
            )}
            columns={columns}
            selectedId={selectedId}
            onRowClick={onSelect}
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
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} />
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
            New Schedule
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
