"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2 } from "lucide-react";
import type { Passenger } from "@/types/mock-types";

interface PassengerCardProps {
  passenger: Passenger;
  isSelected: boolean;
  onSelect: (passenger: Passenger) => void;
}

const groupColors: Record<string, string> = {
  internal: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  external: "bg-green-500/10 text-green-600 border-green-500/20",
};

export function PassengerCard({ passenger, isSelected, onSelect }: PassengerCardProps) {
  return (
    <Card
      key={passenger.id}
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected
          ? "border-primary bg-primary/4"
          : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(passenger)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground">
              {passenger.name}
            </h3>
            <div className="text-sm text-muted-foreground flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5" />
              {passenger.company}
            </div>
          </div>
          <Badge
            variant="outline"
            className={`text-xs px-2 py-1 ${
              groupColors[passenger.group] || ""
            }`}
          >
            {passenger.group}
          </Badge>
        </div>
        <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
          <p>DOB: {passenger.dob}</p>
        </div>
      </CardContent>
    </Card>
  );
}
