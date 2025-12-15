"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { PassengersListPanel } from "@/components/resource/passengers-list-panel";
import { mockPassengers } from "@/data/mock-data";
import type { Passenger } from "@/types/mock-types";

export default function PassengersPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Passenger | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);

  const [passengers, setPassengers] =
    React.useState<Passenger[]>(mockPassengers);
  const [filteredPassengers, setFilteredPassengers] =
    React.useState<Passenger[]>(mockPassengers);

  const handleFilter = (filters: {
    name: string;
    company: string;
    group: string;
  }) => {
    let filtered = [...passengers];

    if (filters.name) {
      filtered = filtered.filter((p) =>
        p.name.toLowerCase().includes(filters.name.toLowerCase())
      );
    }
    if (filters.company) {
      filtered = filtered.filter((p) =>
        p.company.toLowerCase().includes(filters.company.toLowerCase())
      );
    }
    if (filters.group && filters.group !== "All") {
      filtered = filtered.filter((p) => p.group === filters.group);
    }

    setFilteredPassengers(filtered);
  };

  const handleSelectItem = (item: Passenger) => {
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
          <PassengersListPanel
            passengers={filteredPassengers}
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
                    ? "New Passenger"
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
                      <strong>Date of Birth:</strong> {selectedItem.dob}
                    </p>
                    <p>
                      <strong>Company:</strong> {selectedItem.company}
                    </p>
                    <p>
                      <strong>Position:</strong> {selectedItem.position}
                    </p>
                    <p>
                      <strong>Group:</strong> {selectedItem.group}
                    </p>
                    <p>
                      <strong>Phone:</strong> {selectedItem.phone}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {isCreating
                      ? "Form for creating a new passenger will appear here."
                      : "Details will appear here."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  No Passenger Selected
                </p>
                <p className="text-xs mb-4">
                  Select a passenger from the list to view details
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Create New Passenger
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}

