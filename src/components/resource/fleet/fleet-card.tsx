"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { Aircraft } from "@/services/aircraft";
import { StatusBadge } from "@/components/common/status-badge";
import { FLEET_STATUS } from "@/lib/status";

interface FleetCardProps {
  aircraft: Aircraft;
  isSelected: boolean;
  onSelect: (aircraft: Aircraft) => void;
}

export function FleetCard({ aircraft, isSelected, onSelect }: FleetCardProps) {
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
          <StatusBadge
            config={FLEET_STATUS}
            value={(aircraft.status ?? "").toUpperCase()}
          />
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
