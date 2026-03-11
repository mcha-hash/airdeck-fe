"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Users,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { CrewFilters } from "./crew-filters";
import type { CrewMember } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { CrewCard } from "./crew-card";

interface CrewListPanelProps {
  crew: CrewMember[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (crewMember: CrewMember) => void;
  onCreate: () => void;
}

const roleColors: Record<string, string> = {
  pic: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic: "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

const columns: ColumnDef<CrewMember>[] = [
  {
    header: "Employee ID",
    accessorKey: "employeeId",
    cellClassName: "whitespace-nowrap font-mono",
  },
  {
    header: "Name",
    accessorKey: "name",
    cellClassName: "font-semibold",
  },
  {
    header: "Role",
    cell: (member) => (
      <Badge
        variant="outline"
        className={`text-[10px] px-2 py-0 h-5 uppercase tracking-wider ${roleColors[member.role] || ""}`}
      >
        {member.role}
      </Badge>
    ),
  },
  {
    header: "Qualifications",
    accessorKey: "qualifications",
    cell: (member) => (
      <div className="flex flex-wrap gap-1">
        {member.qualifications.slice(0, 2).map(q => (
          <Badge key={q} variant="secondary" className="text-[9px] px-1 h-4">{q}</Badge>
        ))}
        {member.qualifications.length > 2 && <span className="text-[9px] text-muted-foreground">+{member.qualifications.length - 2}</span>}
      </div>
    ),
  },
  {
    header: "Flight Hours",
    accessorKey: "flightHours",
    cell: (member) => (
      <span className="tabular-nums font-medium">{member.flightHours.toLocaleString()}h</span>
    ),
    cellClassName: "text-right",
  },
];

export function CrewListPanel({
  crew,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: CrewListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <CrewFilters onFilter={onFilter} />
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-muted/20">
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
          <Button size="sm" onClick={onCreate} className="h-8 text-xs">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Crew Member
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-4">
          {crew.length === 0 ? (
            <Card className="p-12 border-dashed bg-muted/5">
              <div className="text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">No crew members found</p>
                <p className="text-xs mt-1">Try adjusting your filters</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            crew.map((member) => (
              <CrewCard
                key={member.id}
                crewMember={member}
                isSelected={selectedId === member.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={crew}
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
