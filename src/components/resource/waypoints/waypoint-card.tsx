"use client";

import { Card, CardContent } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import type { Waypoint } from "@/services/waypoint";

interface WaypointCardProps {
  waypoint: Waypoint;
  isSelected: boolean;
  onSelect: (waypoint: Waypoint) => void;
}

export function WaypointCard({
  waypoint,
  isSelected,
  onSelect,
}: WaypointCardProps) {
  const hasCoords =
    typeof waypoint.latitude === "number" &&
    typeof waypoint.longitude === "number";

  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(waypoint)}
    >
      <CardContent className="p-3">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-xs font-mono font-semibold text-foreground shrink-0">
            {waypoint.waypointCode ?? "-"}
          </span>
          <span className="text-sm font-semibold truncate flex-1 min-w-0">
            {waypoint.waypointName ?? "-"}
          </span>
          {hasCoords ? (
            <span className="text-xs font-mono text-muted-foreground shrink-0 whitespace-nowrap">
              {waypoint.latitude!.toFixed(4)}, {waypoint.longitude!.toFixed(4)}
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
