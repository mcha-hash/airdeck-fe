"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { HeliportsListPanel } from "@/components/resource/heliports-list-panel";
import { mockHeliports } from "@/data/mock-data";
import type { Heliport } from "@/types/mock-types";

export default function HeliportsPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Heliport | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);

  const [heliports, setHeliports] =
    React.useState<Heliport[]>(mockHeliports);
  const [filteredHeliports, setFilteredHeliports] =
    React.useState<Heliport[]>(mockHeliports);

  const handleFilter = (filters: {
    name: string;
    code: string;
    location: string;
    type: string;
  }) => {
    let filtered = [...heliports];

    if (filters.name) {
      filtered = filtered.filter((h) =>
        h.name.toLowerCase().includes(filters.name.toLowerCase())
      );
    }
    if (filters.code) {
      filtered = filtered.filter((h) =>
        h.code.toLowerCase().includes(filters.code.toLowerCase())
      );
    }
    if (filters.location) {
      filtered = filtered.filter((h) =>
        h.location.toLowerCase().includes(filters.location.toLowerCase())
      );
    }
    if (filters.type && filters.type !== "All") {
      filtered = filtered.filter((h) => h.type === filters.type);
    }

    setFilteredHeliports(filtered);
  };

  const handleSelectItem = (item: Heliport) => {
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
          <HeliportsListPanel
            heliports={filteredHeliports}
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
                    ? "New Heliport"
                    : `Details for ${selectedItem?.name}`}
                </h2>
                <Button variant="ghost" onClick={handleCloseDetail}>
                  Close
                </Button>
              </div>
              <div className="border rounded-lg p-4 h-full bg-background">
                {selectedItem && !isCreating ? (
                  <div className="space-y-2">
                    <p>
                      <strong>Name:</strong> {selectedItem.name}
                    </p>
                    <p>
                      <strong>Code:</strong> {selectedItem.code}
                    </p>
                    <p>
                      <strong>Location:</strong> {selectedItem.location}
                    </p>
                    <p>
                      <strong>Type:</strong> {selectedItem.type}
                    </p>
                    <p>
                      <strong>Coordinates:</strong> Lat:{" "}
                      {selectedItem.coordinates.lat}, Lng:{" "}
                      {selectedItem.coordinates.lng}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {isCreating
                      ? "Form for creating a new heliport will appear here."
                      : "Details will appear here."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  No Heliport Selected
                </p>
                <p className="text-xs mb-4">
                  Select a heliport from the list to view details
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Create New Heliport
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}

