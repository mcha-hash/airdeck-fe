"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin } from "lucide-react";
import type { Heliport } from "@/services/heliport";

interface HeliportCardProps {
  heliport: Heliport;
  isSelected: boolean;
  onSelect: (heliport: Heliport) => void;
}

const statusColor: Record<string, string> = {
  ACTIVE: "bg-green-500/10 text-green-600 border-green-500/20",
  INACTIVE: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

export function HeliportCard({
  heliport,
  isSelected,
  onSelect,
}: HeliportCardProps) {
  const color =
    statusColor[(heliport.status ?? "").toUpperCase()] ??
    "bg-gray-500/10 text-gray-600 border-gray-500/20";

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
          <Badge variant="outline" className={`text-xs px-2 py-1 ${color}`}>
            {heliport.status ?? "-"}
          </Badge>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          <span>{heliport.region ?? heliport.address ?? "-"}</span>
        </div>
      </CardContent>
    </Card>
  );
}
