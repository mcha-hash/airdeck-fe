"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ScheduleListPanel } from "@/components/schedule/schedule-list-panel";
import { mockFlightSchedules } from "@/data/mock-data";
import type { FlightSchedule } from "@/types/mock-types";

export default function SchedulePage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const [selectedItem, setSelectedItem] = React.useState<FlightSchedule | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);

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
              onFilter={handleFilter}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <div className="p-6 h-full">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">
                    {isCreating
                      ? "New Schedule"
                      : `Details for ${selectedItem?.id}`}
                  </h2>
                  <Button variant="ghost" onClick={handleCloseDetail}>
                    Close
                  </Button>
                </div>
                <div className="border rounded-lg p-4 h-full bg-background">
                  {selectedItem && !isCreating ? (
                    <div className="space-y-2">
                      <p>
                        <strong>ID:</strong> {selectedItem.id}
                      </p>
                      <p>
                        <strong>Aircraft:</strong> {selectedItem.aircraftId}
                      </p>
                      <p>
                        <strong>Route:</strong> {selectedItem.origin} to{" "}
                        {selectedItem.destination}
                      </p>
                      <p>
                        <strong>Date:</strong> {selectedItem.scheduledDate}
                      </p>
                      <p>
                        <strong>Status:</strong> {selectedItem.status}
                      </p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      {isCreating
                        ? "Form for creating a new schedule will appear here."
                        : "Details will appear here."}
                    </p>
                  )}
                </div>
              </div>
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
