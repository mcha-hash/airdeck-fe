"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, Plane } from "lucide-react";
import type { Crew } from "@/services/crew";
import { StatusBadge } from "@/components/common/status-badge";
import { CREW_STATUS } from "@/lib/status";
import { cn } from "@/lib/utils";

interface CrewCardProps {
  crew: Crew;
  isSelected: boolean;
  onSelect: (crew: Crew) => void;
}

export function CrewCard({ crew, isSelected, onSelect }: CrewCardProps) {
  const hours = crew.totalFlightHours ?? 0;
  const hasHistory = hours > 0;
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
            {hasHistory ? (
              <Badge
                variant="outline"
                className="text-[10px] gap-1 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                title="비행 이력 있음 — 삭제 불가, 비활성화 권장"
              >
                <Plane className="h-2.5 w-2.5" />
                이력 있음
              </Badge>
            ) : null}
          </div>
        </div>
        <div
          className={cn(
            "mt-2 text-xs",
            hasHistory
              ? "text-amber-700 dark:text-amber-400 font-medium"
              : "text-muted-foreground"
          )}
        >
          총 비행시간: {hours.toFixed(1)}h
        </div>
      </CardContent>
    </Card>
  );
}
