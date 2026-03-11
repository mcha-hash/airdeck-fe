"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  User,
  Users,
  Building2,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { PassengersFilters } from "@/components/resource/passengers/passengers-filters";
import type { Passenger } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { PassengerCard } from "./passenger-card";

interface PassengersListPanelProps {
  passengers: Passenger[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (passenger: Passenger) => void;
  onCreate: () => void;
}

const groupColors: Record<string, string> = {
  internal: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  external: "bg-green-500/10 text-green-600 border-green-500/20",
};

const columns: ColumnDef<Passenger>[] = [
  {
    header: "Name",
    accessorKey: "name",
    cellClassName: "font-medium",
  },
  {
    header: "Company",
    accessorKey: "company",
  },
  {
    header: "Group",
    cell: (passenger) => (
      <Badge
        variant="outline"
        className={`text-xs px-2 py-0.5 ${
          groupColors[passenger.group] || ""
        }`}
      >
        {passenger.group}
      </Badge>
    ),
  },
  {
    header: "DOB",
    accessorKey: "dob",
  },
];

export function PassengersListPanel({
  passengers,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: PassengersListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <PassengersFilters onFilter={onFilter} />
        {/* TODO: Create and add PassengerStatusCards component if needed */}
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
            New Passenger
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {passengers.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No passengers found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            passengers.map((passenger) => (
              <PassengerCard
                key={passenger.id}
                passenger={passenger}
                isSelected={selectedId === passenger.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={passengers}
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