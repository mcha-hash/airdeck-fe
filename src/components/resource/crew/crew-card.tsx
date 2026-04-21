"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User } from "lucide-react";
import type { Crew } from "@/services/crew";
import { StatusBadge } from "@/components/common/status-badge";
import { CREW_STATUS } from "@/lib/status";

interface CrewCardProps {
  crew: Crew;
  isSelected: boolean;
  onSelect: (crew: Crew) => void;
}

export function CrewCard({ crew, isSelected, onSelect }: CrewCardProps) {
  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(crew)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              {crew.crewName ?? "-"}
            </h3>
            <p className="text-xs text-muted-foreground font-mono">
              {crew.employeeNo ?? "-"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            {crew.crewRole ? (
              <Badge variant="outline" className="text-xs">
                {crew.crewRole}
              </Badge>
            ) : null}
            {crew.status ? (
              <StatusBadge
                config={CREW_STATUS}
                value={(crew.status ?? "").toUpperCase()}
              />
            ) : null}
          </div>
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          총 비행시간: {crew.totalFlightHours ?? 0}h
        </div>
      </CardContent>
    </Card>
  );
}
