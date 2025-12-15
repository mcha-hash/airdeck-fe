"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, User, Users, Shield } from "lucide-react";
import { CrewFilters } from "@/components/crew/crew-filters";
import type { CrewMember } from "@/types/mock-types";

interface CrewListPanelProps {
  crew: CrewMember[];
  selectedId: string | null;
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
          ) : (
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
                    <div className="flex items-center gap-2" title="Qualifications">
                      <Shield className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground truncate">
                        {member.qualifications.join(", ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1" title="Flight Hours">
                      <span className="font-medium text-foreground">
                        {member.flightHours}
                      </span>
                      <span>hrs</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
