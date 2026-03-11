"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin } from "lucide-react";
import type { Heliport } from "@/types/mock-types";

interface HeliportCardProps {
  heliport: Heliport;
  isSelected: boolean;
  onSelect: (heliport: Heliport) => void;
}

const typeColors: Record<string, string> = {
    heliport: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    hospital: "bg-red-500/10 text-red-600 border-red-500/20",
    private: "bg-green-500/10 text-green-600 border-green-500/20",
    offshore: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

export function HeliportCard({ heliport, isSelected, onSelect }: HeliportCardProps) {
  return (
    <Card
      key={heliport.id}
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected
          ? "border-primary bg-primary/4"
          : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(heliport)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground">
              {heliport.name}
            </h3>
            <p className="text-sm text-muted-foreground">
              Code: {heliport.code}
            </p>
          </div>
          <Badge
            variant="outline"
            className={`text-xs px-2 py-1 ${
              typeColors[heliport.type] || ""
            }`}
          >
            {heliport.type}
          </Badge>
        </div>
        <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
          <div className="flex items-center gap-2" title="Location">
            <MapPin className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground">
              {heliport.location}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
