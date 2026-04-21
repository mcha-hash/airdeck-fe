"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plane, CheckCircle, Wrench, Ban } from "lucide-react";
import type { Aircraft } from "@/services/aircraft";

interface FleetCardProps {
  aircraft: Aircraft;
  isSelected: boolean;
  onSelect: (aircraft: Aircraft) => void;
}

const statusInfo: Record<string, { color: string; icon: React.ElementType }> = {
  AVAILABLE: {
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  IN_FLIGHT: {
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  MAINTENANCE: {
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  GROUNDED: {
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: Ban,
  },
};

const FALLBACK_STATUS = {
  color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  icon: Plane,
};

function getStatusInfo(status?: string) {
  if (!status) return FALLBACK_STATUS;
  return statusInfo[status.toUpperCase()] ?? FALLBACK_STATUS;
}

export function FleetCard({ aircraft, isSelected, onSelect }: FleetCardProps) {
  const info = getStatusInfo(aircraft.status);
  const StatusIcon = info.icon;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(aircraft)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground">
              {aircraft.registrationNo}
            </h3>
            <p className="text-sm text-muted-foreground">
              {aircraft.aircraftModel ?? aircraft.aircraftType ?? "-"}
            </p>
          </div>
          <Badge
            variant="outline"
            className={`text-xs px-2 py-1 flex items-center gap-1.5 ${info.color}`}
          >
            <StatusIcon className="h-3 w-3" />
            {aircraft.status ?? "-"}
          </Badge>
        </div>
        <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground gap-3">
          {aircraft.aircraftType && (
            <span className="font-medium text-foreground">
              {aircraft.aircraftType}
            </span>
          )}
          {typeof aircraft.maxPassenger === "number" && (
            <span>Max Pax: {aircraft.maxPassenger}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
