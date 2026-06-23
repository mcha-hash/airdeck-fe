"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Fuel } from "lucide-react";
import type { RouteSegmentDefaultResponse } from "@/services/route-segment-default";

interface RouteSegmentDefaultCardProps {
  item: RouteSegmentDefaultResponse;
  isSelected: boolean;
  onSelect: (item: RouteSegmentDefaultResponse) => void;
}

export function RouteSegmentDefaultCard({
  item,
  isSelected,
  onSelect,
}: RouteSegmentDefaultCardProps) {
  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5" : "hover:border-primary/30"
      }`}
      onClick={() => onSelect(item)}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-600">
              <Fuel className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold leading-none font-mono">
                  {item.departureHeliportCode ?? "-"}{" "}
                  <span className="text-muted-foreground font-normal">→</span>{" "}
                  {item.arrivalHeliportCode ?? "-"}
                </p>
              </div>
              {item.remark && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                  {item.remark}
                </p>
              )}
            </div>
          </div>
          {item.defaultFuelKg != null && (
            <Badge
              variant="outline"
              className="shrink-0 text-xs h-5 px-1.5 font-mono bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
            >
              {item.defaultFuelKg} kg
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
