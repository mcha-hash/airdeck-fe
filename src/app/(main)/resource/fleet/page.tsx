"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { FleetListPanel } from "@/components/resource/fleet-list-panel";
import { mockAircraft } from "@/data/mock-data";
import type { Aircraft } from "@/types/mock-types";

export default function FleetPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Aircraft | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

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
                    ? "New Aircraft"
                    : `Details for ${selectedItem?.registrationMark}`}
                </h2>
                <Button variant="ghost" onClick={handleCloseDetail}>
                  Close
                </Button>
              </div>
              <div className="border rounded-lg p-4 h-full bg-background">
                {selectedItem && !isCreating ? (
                  <div className="space-y-2">
                    <p>
                      <strong>Registration:</strong>{" "}
                      {selectedItem.registrationMark}
                    </p>
                    <p>
                      <strong>Model:</strong> {selectedItem.model}
                    </p>
                    <p>
                      <strong>Status:</strong> {selectedItem.status}
                    </p>
                    <p>
                      <strong>Home Base:</strong> {selectedItem.homeBase}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {isCreating
                      ? "Form for creating a new aircraft will appear here."
                      : "Details will appear here."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  No Aircraft Selected
                </p>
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

