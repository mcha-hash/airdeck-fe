"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ClientsListPanel } from "@/components/resource/clients/clients-list-panel";
import { ClientsDetailPanel } from "@/components/resource/clients/clients-detail-panel";
import { mockClients } from "@/data/mock-data";
import type { Client } from "@/types/mock-types";

export default function ClientsPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Client | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");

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

  const handleSave = (data: Partial<Client>) => {
    const updatedClients = clients.map((c) =>
      c.id === data.id ? { ...c, ...data } : c
    );
    setClients(updatedClients);
    setFilteredClients(updatedClients);
    if(selectedItem?.id === data.id) {
      setSelectedItem({ ...selectedItem, ...data } as Client);
    }
  };

  const handleDelete = (id: string) => {
    const updatedClients = clients.filter((c) => c.id !== id);
    setClients(updatedClients);
    setFilteredClients(updatedClients);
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
          <ClientsListPanel
            clients={filteredClients}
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
            <ClientsDetailPanel
              client={isCreating ? null : selectedItem}
              onClose={handleCloseDetail}
              onSave={handleSave}
              onDelete={handleDelete}
            />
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
