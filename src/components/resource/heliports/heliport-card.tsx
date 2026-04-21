"use client";

import { Card, CardContent } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import type { Heliport } from "@/services/heliport";
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";

interface HeliportCardProps {
  heliport: Heliport;
  isSelected: boolean;
  onSelect: (heliport: Heliport) => void;
}

export function HeliportCard({
  heliport,
  isSelected,
  onSelect,
}: HeliportCardProps) {
  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(heliport)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground font-mono">
              {heliport.heliportCode ?? "-"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {heliport.heliportName ?? "-"}
            </p>
          </div>
          <StatusBadge
            config={HELIPORT_STATUS}
            value={(heliport.status ?? "").toUpperCase()}
          />
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          <span>{heliport.region ?? heliport.address ?? "-"}</span>
        </div>
      </CardContent>
    </Card>
  );
}
