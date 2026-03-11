"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";
import type { CrewMember } from "@/types/mock-types";

interface CrewCardProps {
  crewMember: CrewMember;
  isSelected: boolean;
  onSelect: (crewMember: CrewMember) => void;
}

const roleColors: Record<string, string> = {
  pic: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic: "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

export function CrewCard({ crewMember, isSelected, onSelect }: CrewCardProps) {
  return (
    <Card
      key={crewMember.id}
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected
          ? "border-primary bg-primary/4"
          : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(crewMember)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              {crewMember.name}
            </h3>
            <p className="text-sm text-muted-foreground">
              ID: {crewMember.employeeId}
            </p>
          </div>
          <Badge
            variant="outline"
            className={`text-xs px-2 py-1 ${
              roleColors[crewMember.role] || ""
            }`}
          >
            {crewMember.role.toUpperCase()}
          </Badge>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <div
            className="flex items-center gap-2"
            title="Qualifications"
          >
            <Shield className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground truncate">
              {crewMember.qualifications.join(", ")}
            </span>
          </div>
          <div
            className="flex items-center gap-1"
            title="Flight Hours"
          >
            <span className="font-medium text-foreground">
              {crewMember.flightHours}
            </span>
            <span>hrs</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
