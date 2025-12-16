"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { FleetListPanel } from "@/components/resource/fleet/fleet-list-panel";
import { FleetDetailPanel } from "@/components/resource/fleet/fleet-detail-panel";
import { mockAircraft } from "@/data/mock-data";
import type { Aircraft } from "@/types/mock-types";

export default function FleetPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Aircraft | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");

  const [aircrafts, setAircrafts] = React.useState<Aircraft[]>(mockAircraft);
  const [filteredAircrafts, setFilteredAircrafts] =
    React.useState<Aircraft[]>(mockAircraft);

  const handleFilter = (filters: {
    registrationMark: string;
    model: string;
    status: string;
    homeBase: string;
  }) => {
    let filtered = [...aircrafts];

    if (filters.registrationMark) {
      filtered = filtered.filter((a) =>
        a.registrationMark
          .toLowerCase()
          .includes(filters.registrationMark.toLowerCase())
      );
    }
    if (filters.model) {
      filtered = filtered.filter((a) =>
        a.model.toLowerCase().includes(filters.model.toLowerCase())
      );
    }
    if (filters.status && filters.status !== "All") {
      filtered = filtered.filter((a) => a.status === filters.status);
    }
    if (filters.homeBase) {
      filtered = filtered.filter((a) =>
        a.homeBase.toLowerCase().includes(filters.homeBase.toLowerCase())
      );
    }

    setFilteredAircrafts(filtered);
  };

  const handleSelectItem = (item: Aircraft) => {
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

  const handleSave = (data: Partial<Aircraft>) => {
    const updatedAircrafts = aircrafts.map((a) =>
      a.id === data.id ? { ...a, ...data } : a
    );
    setAircrafts(updatedAircrafts);
    setFilteredAircrafts(updatedAircrafts);
    if(selectedItem?.id === data.id) {
      setSelectedItem({ ...selectedItem, ...data } as Aircraft);
    }
  };

  const handleDelete = (id: string) => {
    const updatedAircrafts = aircrafts.filter((a) => a.id !== id);
    setAircrafts(updatedAircrafts);
    setFilteredAircrafts(updatedAircrafts);
    if (selectedItem?.id === id) {
      setSelectedItem(null);
    }
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <ResizablePanel
        leftPanelWidth={leftPanelWidth}
        onResize={setLeftPanelWidth}
        minWidth={30}
        maxWidth={70}
        leftPanel={
          <FleetListPanel
            aircrafts={filteredAircrafts}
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
            <FleetDetailPanel
              aircraft={isCreating ? null : selectedItem}
              onClose={handleCloseDetail}
              onSave={handleSave}
              onDelete={handleDelete}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">No Aircraft Selected</p>
                <p className="text-xs mb-4">
                  Select an aircraft from the list to view details
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Create New Aircraft
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
