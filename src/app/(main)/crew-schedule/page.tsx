"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { CrewListPanel } from "@/components/crew/crew-list-panel";
import { mockCrew } from "@/data/mock-data";
import type { CrewMember } from "@/types/mock-types";

export default function CrewPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const [selectedItem, setSelectedItem] = React.useState<CrewMember | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");

  const [crew, setCrew] = React.useState<CrewMember[]>(mockCrew);
  const [filteredCrew, setFilteredCrew] =
    React.useState<CrewMember[]>(mockCrew);

  const handleFilter = (filters: {
    name: string;
    employeeId: string;
    role: string;
    qualification: string;
  }) => {
    let filtered = [...crew];

    if (filters.name) {
      filtered = filtered.filter((c) =>
        c.name.toLowerCase().includes(filters.name.toLowerCase())
      );
    }
    if (filters.employeeId) {
      filtered = filtered.filter((c) =>
        c.employeeId.toLowerCase().includes(filters.employeeId.toLowerCase())
      );
    }
    if (filters.role && filters.role !== "All") {
      filtered = filtered.filter((c) => c.role === filters.role);
    }
    if (filters.qualification) {
      filtered = filtered.filter((c) =>
        c.qualifications.some((q) =>
          q.toLowerCase().includes(filters.qualification.toLowerCase())
        )
      );
    }

    setFilteredCrew(filtered);
  };

  const handleSelectItem = (item: CrewMember) => {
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
        title="Crew management"
        description="Integrated crew data management"
      ></PageHeader>
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={
            <CrewListPanel
              crew={filteredCrew}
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
              <div className="p-6 h-full">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">
                    {isCreating
                      ? "New Crew Member"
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
                        <strong>Employee ID:</strong> {selectedItem.employeeId}
                      </p>
                      <p>
                        <strong>Role:</strong> {selectedItem.role.toUpperCase()}
                      </p>
                      <p>
                        <strong>Flight Hours:</strong>{" "}
                        {selectedItem.flightHours}
                      </p>
                      <p>
                        <strong>Qualifications:</strong>{" "}
                        {selectedItem.qualifications.join(", ")}
                      </p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      {isCreating
                        ? "Form for creating a new crew member will appear here."
                        : "Details will appear here."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <p className="text-sm font-medium mb-2">No Crew Selected</p>
                  <p className="text-xs mb-4">
                    Select a crew member from the list to view details
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Create New Crew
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
