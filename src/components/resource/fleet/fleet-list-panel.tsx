"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Plane,
  MapPin,
  CheckCircle,
  XCircle,
  Wrench,
  Ban,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { FleetFilters } from "@/components/resource/fleet/fleet-filters";
import type { Aircraft } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { FleetCard } from "./fleet-card";

interface FleetListPanelProps {
  aircrafts: Aircraft[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (aircraft: Aircraft) => void;
  onCreate: () => void;
}

const statusInfo: Record<
  Aircraft["status"],
  { color: string; icon: React.ElementType }
> = {
  available: {
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  "in-flight": {
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  maintenance: {
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  grounded: {
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: Ban,
  },
};

const columns: ColumnDef<Aircraft>[] = [
  {
    header: "Registration",
    accessorKey: "registrationMark",
    cellClassName: "font-medium",
  },
  {
    header: "Model",
    accessorKey: "model",
  },
  {
    header: "Home Base",
    accessorKey: "homeBase",
  },
  {
    header: "Status",
    cell: (aircraft) => {
      const StatusIcon = statusInfo[aircraft.status].icon;
      return (
        <Badge
          variant="outline"
          className={`text-xs px-2 py-0.5 flex items-center gap-1 ${
            statusInfo[aircraft.status].color || ""
          }`}
        >
          <StatusIcon className="h-3 w-3" />
          {aircraft.status}
        </Badge>
      );
    },
  },
];

export function FleetListPanel({
  aircrafts,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: FleetListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <FleetFilters onFilter={onFilter} />
        {/* TODO: Create and add FleetStatusCards component */}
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
            New Aircraft
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {aircrafts.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Plane className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No aircraft found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            aircrafts.map((aircraft) => (
                <FleetCard
                    key={aircraft.id}
                    aircraft={aircraft}
                    isSelected={selectedId === aircraft.id}
                    onSelect={onSelect}
                />
            ))
          ) : (
            <DataTable
              data={aircrafts}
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