"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Building2,
  User,
  Phone,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { ClientsFilters } from "@/components/resource/clients/clients-filters";
import type { Client } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { ClientCard } from "./client-card";
import { cn } from "@/lib/utils"; //🟩 유틸리티 함수 추가

interface ClientsListPanelProps {
  clients: Client[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (client: Client) => void;
  onCreate: () => void;
}

const statusColors: Record<string, string> = {
  active: "bg-green-500/10 text-green-600 border-green-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  expired: "bg-red-500/10 text-red-600 border-red-500/20",
};

const columns: ColumnDef<Client>[] = [
  {
    header: "Company Name",
    accessorKey: "companyName",
    cellClassName: "font-medium",
  },
  {
    header: "Contact Person",
    accessorKey: "contactPerson",
  },
  {
    header: "Contact Phone",
    accessorKey: "contactPhone",
  },
  {
    header: "Status",
    cell: (client) => (
      <Badge
        variant="outline"
        className={`text-xs px-2 py-0.5 ${
          statusColors[client.contractStatus] || ""
        }`}
      >
        {client.contractStatus}
      </Badge>
    ),
  },
];

export function ClientsListPanel({
  clients,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: ClientsListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container">
      <div className="flex-none space-y-4">
        <ClientsFilters onFilter={onFilter} />
        {/* TODO: Create and add ClientStatusCards component */}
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
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Client
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {clients.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Building2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No clients found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {clients.map((client) => (
                <ClientCard
                  key={client.id}
                  client={client}
                  isSelected={selectedId === client.id}
                  onSelect={onSelect}
                />
              ))}
            </div>
          ) : (
            <DataTable
              data={clients}
              columns={columns}
              selectedId={selectedId}
              onRowClick={onSelect}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
