"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import type { CrewMember } from "@/types/mock-types";

interface CrewScheduleCardProps {
  crewMember: CrewMember;
  isSelected: boolean;
  onSelect: (crewMember: CrewMember) => void;
}

const roleColors: Record<string, string> = {
  pic: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic: "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

export function CrewScheduleCard({ crewMember, isSelected, onSelect }: CrewScheduleCardProps) {
  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5" : "hover:border-primary/30"
      }`}
      onClick={() => onSelect(crewMember)}
    >
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
              {crewMember.name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-bold leading-none">{crewMember.name}</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider">{crewMember.employeeId}</p>
            </div>
          </div>
          <Badge variant="outline" className={`text-[9px] h-5 ${roleColors[crewMember.role]}`}>
            {crewMember.role.toUpperCase()}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
