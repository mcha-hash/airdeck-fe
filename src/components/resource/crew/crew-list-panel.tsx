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
  Shield,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { CrewFilters } from "@/components/resource/crew/crew-filters";
import type { CrewMember } from "@/types/mock-types";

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
        {/* TODO: Create and add CrewStatusCards component */}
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
            New Crew
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {crew.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No crew members found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            crew.map((member) => (
              <Card
                key={member.id}
                className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                  selectedId === member.id
                    ? "border-primary bg-primary/4"
                    : "hover:border-primary/50"
                }`}
                onClick={() => onSelect(member)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                        {member.name}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        ID: {member.employeeId}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs px-2 py-1 ${
                        roleColors[member.role] || ""
                      }`}
                    >
                      {member.role.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <div
                      className="flex items-center gap-2"
                      title="Qualifications"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground truncate">
                        {member.qualifications.join(", ")}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-1"
                      title="Flight Hours"
                    >
                      <span className="font-medium text-foreground">
                        {member.flightHours}
                      </span>
                      <span>hrs</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Employee ID
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Name
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Role
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Qualifications
                      </th>
                      <th className="px-3 py-2 text-right font-semibold text-muted-foreground">
                        Flight Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {crew.map((member) => (
                      <tr
                        key={member.id}
                        className={`border-b border-border cursor-pointer transition-colors ${
                          selectedId === member.id
                            ? "bg-primary/10"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => onSelect(member)}
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          {member.employeeId}
                        </td>
                        <td className="px-3 py-2 font-medium">{member.name}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5 ${
                              roleColors[member.role] || ""
                            }`}
                          >
                            {member.role.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 truncate max-w-[200px]">
                          {member.qualifications.join(", ")}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {member.flightHours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
