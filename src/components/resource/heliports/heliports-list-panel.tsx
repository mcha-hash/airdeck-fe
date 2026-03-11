"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MapPin, LayoutList, TableOfContents } from "lucide-react";
import { HeliportsFilters } from "@/components/resource/heliports/heliports-filters";
import type { Heliport } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { HeliportCard } from "./heliport-card";

interface HeliportsListPanelProps {
  heliports: Heliport[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (heliport: Heliport) => void;
  onCreate: () => void;
}

const typeColors: Record<string, string> = {
  heliport: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  hospital: "bg-red-500/10 text-red-600 border-red-500/20",
  private: "bg-green-500/10 text-green-600 border-green-500/20",
  offshore: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

const columns: ColumnDef<Heliport>[] = [
  {
    header: "Code",
    accessorKey: "code",
    cellClassName: "whitespace-nowrap",
  },
  {
    header: "Name",
    accessorKey: "name",
    cellClassName: "font-medium",
  },
  {
    header: "Location",
    accessorKey: "location",
  },
  {
    header: "Type",
    cell: (heliport) => (
      <Badge
        variant="outline"
        className={`text-xs px-2 py-0.5 ${
          typeColors[heliport.type] || ""
        }`}
      >
        {heliport.type}
      </Badge>
    ),
  },
];

export function HeliportsListPanel({
  heliports,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: HeliportsListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <HeliportsFilters onFilter={onFilter} />
        {/* TODO: Create and add HeliportStatusCards component */}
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
            New Heliport
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {heliports.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No heliports found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            heliports.map((heliport) => (
              <HeliportCard
                key={heliport.id}
                heliport={heliport}
                isSelected={selectedId === heliport.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={heliports}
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