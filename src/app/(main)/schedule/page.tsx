"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ScheduleListPanel } from "@/components/schedule/schedule-list-panel";
import { ScheduleDetailPanel } from "@/components/schedule/schedule-detail-panel";
import { mockFlightSchedules } from "@/data/mock-data";
import type { FlightSchedule } from "@/types/mock-types";

export default function SchedulePage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const [selectedItem, setSelectedItem] = React.useState<FlightSchedule | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid" | "timeline">("card");

  const [schedules, setSchedules] =
    React.useState<FlightSchedule[]>(mockFlightSchedules);
  const [filteredSchedules, setFilteredSchedules] =
    React.useState<FlightSchedule[]>(mockFlightSchedules);

  const handleFilter = (filters: {
    aircraftId: string;
    origin: string;
    destination: string;
    status: string;
    dateRange: { from: Date | undefined; to: Date | undefined };
  }) => {
    let filtered = [...schedules];

    if (filters.aircraftId) {
      filtered = filtered.filter((s) =>
        s.aircraftId.toLowerCase().includes(filters.aircraftId.toLowerCase())
      );
    }
    if (filters.origin) {
      filtered = filtered.filter((s) =>
        s.origin.toLowerCase().includes(filters.origin.toLowerCase())
      );
    }
    if (filters.destination) {
      filtered = filtered.filter((s) =>
        s.destination.toLowerCase().includes(filters.destination.toLowerCase())
      );
    }
    if (filters.status && filters.status !== "All") {
      filtered = filtered.filter((s) => s.status === filters.status);
    }
    if (filters.dateRange.from || filters.dateRange.to) {
      filtered = filtered.filter((s) => {
        const scheduleDate = new Date(s.scheduledDate);
        if (filters.dateRange.from && scheduleDate < filters.dateRange.from)
          return false;
        if (filters.dateRange.to && scheduleDate > filters.dateRange.to)
          return false;
        return true;
      });
    }

    setFilteredSchedules(filtered);
  };

  const handleSelectItem = (item: FlightSchedule) => {
    setSelectedItem(item);
    setIsCreating(false);
  };

  const handleCreate = () => {
    setSelectedItem(null);
    setIsCreating(true);
  };

  const handleCloseDetail = () => {
    setIsCreating(false);
    setSelectedItem(null);
  };

  const handleSave = (data: Partial<FlightSchedule>) => {
    const updatedSchedules = schedules.map((s) =>
      s.id === data.id ? { ...s, ...data } : s
    );
    setSchedules(updatedSchedules);
    setFilteredSchedules(updatedSchedules);
    if (selectedItem?.id === data.id) {
      setSelectedItem((prev) => {
        if (!prev) return null;
        const updatedItem = { ...prev };
        for (const key in data) {
          if (data[key as keyof Partial<FlightSchedule>] !== undefined) {
            (updatedItem as any)[key] =
              data[key as keyof Partial<FlightSchedule>];
          }
        }
        return updatedItem;
      });
    }
  };

  const handleDelete = (id: string) => {
    const updatedSchedules = schedules.filter((s) => s.id !== id);
    setSchedules(updatedSchedules);
    setFilteredSchedules(updatedSchedules);
    if (selectedItem?.id === id) {
      setSelectedItem(null);
    }
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Schedule Management"
        description="Schedule, daily flight management"
      ></PageHeader>
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={
            <ScheduleListPanel
              schedules={filteredSchedules}
              selectedId={selectedItem?.id || null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <ScheduleDetailPanel
                schedule={isCreating ? null : selectedItem}
                onClose={handleCloseDetail}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <p className="text-sm font-medium mb-2">
                    No Schedule Selected
                  </p>
                  <p className="text-xs mb-4">
                    Select a schedule from the list to view details
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Create New Schedule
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
