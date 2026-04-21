"use client";

import { Card, CardContent } from "@/components/ui/card";
import { UserCircle } from "lucide-react";
import type { Passenger } from "@/services/passenger";
import { StatusBadge } from "@/components/common/status-badge";
import { PASSENGER_STATUS } from "@/lib/status";

interface PassengerCardProps {
  passenger: Passenger;
  isSelected: boolean;
  onSelect: (passenger: Passenger) => void;
}

export function PassengerCard({
  passenger,
  isSelected,
  onSelect,
}: PassengerCardProps) {
  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(passenger)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-primary" />
              {passenger.passengerName ?? "-"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {passenger.internalExternal === "INTERNAL" ? "내부" : passenger.nationality ?? "-"}
            </p>
          </div>
          {passenger.status ? (
            <StatusBadge
              config={PASSENGER_STATUS}
              value={(passenger.status ?? "").toUpperCase()}
            />
          ) : null}
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          {passenger.phone ?? "-"}
        </div>
      </CardContent>
    </Card>
  );
}
