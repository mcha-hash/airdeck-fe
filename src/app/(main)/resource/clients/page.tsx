"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ClientsListPanel } from "@/components/resource/clients-list-panel";
import { mockClients } from "@/data/mock-data";
import type { Client } from "@/types/mock-types";

export default function ClientsPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Client | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const [clients, setClients] = React.useState<Client[]>(mockClients);
  const [filteredClients, setFilteredClients] =
    React.useState<Client[]>(mockClients);

  const handleFilter = (filters: {
    companyName: string;
    contactPerson: string;
    contractStatus: string;
  }) => {
    let filtered = [...clients];

    if (filters.companyName) {
      filtered = filtered.filter((c) =>
        c.companyName.toLowerCase().includes(filters.companyName.toLowerCase())
      );
    }
    if (filters.contactPerson) {
      filtered = filtered.filter((c) =>
        c.contactPerson
          .toLowerCase()
          .includes(filters.contactPerson.toLowerCase())
      );
    }
    if (filters.contractStatus && filters.contractStatus !== "All") {
      filtered = filtered.filter(
        (c) => c.contractStatus === filters.contractStatus
      );
    }

    setFilteredClients(filtered);
  };

  const handleSelectItem = (item: Client) => {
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
          <ClientsListPanel
            clients={filteredClients}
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
                    ? "New Client"
                    : `Details for ${selectedItem?.companyName}`}
                </h2>
                <Button variant="ghost" onClick={handleCloseDetail}>
                  Close
                </Button>
              </div>
              <div className="border rounded-lg p-4 h-full bg-background">
                {selectedItem && !isCreating ? (
                  <div className="space-y-2">
                    <p>
                      <strong>Company:</strong> {selectedItem.companyName}
                    </p>
                    <p>
                      <strong>Contact:</strong> {selectedItem.contactPerson}
                    </p>
                    <p>
                      <strong>Email:</strong> {selectedItem.contactEmail}
                    </p>
                    <p>
                      <strong>Phone:</strong> {selectedItem.contactPhone}
                    </p>
                    <p>
                      <strong>Address:</strong> {selectedItem.address}
                    </p>
                    <p>
                      <strong>Status:</strong> {selectedItem.contractStatus}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {isCreating
                      ? "Form for creating a new client will appear here."
                      : "Details will appear here."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">No Client Selected</p>
                <p className="text-xs mb-4">
                  Select a client from the list to view details
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Create New Client
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}

