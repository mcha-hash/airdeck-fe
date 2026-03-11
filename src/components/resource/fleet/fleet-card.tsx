"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Plane,
  MapPin,
  CheckCircle,
  Wrench,
  Ban,
} from "lucide-react";
import type { Aircraft } from "@/types/mock-types";

interface FleetCardProps {
  aircraft: Aircraft;
  isSelected: boolean;
  onSelect: (aircraft: Aircraft) => void;
}

const statusInfo: Record<
  Aircraft["status"],
  { color: string; icon: React.ElementType }
> = {
  available: {
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  "in-flight": {
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  maintenance: {
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  grounded: {
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: Ban,
  },
};

export function FleetCard({ aircraft, isSelected, onSelect }: FleetCardProps) {
    const StatusIcon = statusInfo[aircraft.status].icon;
    return (
        <Card
        key={aircraft.id}
        className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
            isSelected
            ? "border-primary bg-primary/4"
            : "hover:border-primary/50"
        }`}
        onClick={() => onSelect(aircraft)}
        >
        <CardContent className="p-4">
            <div className="flex items-start justify-between">
            <div className="space-y-1">
                <h3 className="font-bold text-base text-foreground">
                {aircraft.registrationMark}
                </h3>
                <p className="text-sm text-muted-foreground">
                {aircraft.model}
                </p>
            </div>
            <Badge
                variant="outline"
                className={`text-xs px-2 py-1 flex items-center gap-1.5 ${
                statusInfo[aircraft.status].color || ""
                }`}
            >
                <StatusIcon className="h-3 w-3" />
                {aircraft.status}
            </Badge>
            </div>
            <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
            <div
                className="flex items-center gap-2"
                title="Home Base"
            >
                <MapPin className="h-3.5 w-3.5" />
                <span className="font-medium text-foreground">
                {aircraft.homeBase}
                </span>
            </div>
            </div>
        </CardContent>
        </Card>
    );
}
