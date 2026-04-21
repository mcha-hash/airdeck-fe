"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Users, Calendar, ArrowRight, Clock, MapPin } from "lucide-react";
import type { Reservation } from "@/services/reservation";
import { StatusBadge } from "@/components/common/status-badge";
import { RESERVATION_STATUS, RESERVATION_PURPOSE } from "@/lib/status";

interface ReservationCardProps {
  reservation: Reservation;
  isSelected: boolean;
  onSelect: (reservation: Reservation) => void;
  scheduleCount?: number;
  companyName?: string;
}

export function ReservationCard({
  reservation,
  isSelected,
  onSelect,
  scheduleCount = 0,
  companyName,
}: ReservationCardProps) {
  const status = reservation.status ?? "";
  const purpose = reservation.purpose ?? "";

  return (
    <Card
      data-testid={`reservation-card-${reservation.id ?? ""}`}
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(reservation)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {reservation.contractNo || "-"}
              </span>
              {status && (
                <StatusBadge config={RESERVATION_STATUS} value={status} />
              )}
            </div>
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              {companyName || reservation.companyId || "-"}
              {purpose && (
                <StatusBadge config={RESERVATION_PURPOSE} value={purpose} />
              )}
            </h3>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground flex items-center justify-end gap-1 mb-0.5">
              <Calendar className="h-3 w-3" />
              Created
            </div>
            <span className="text-xs font-medium">
              {reservation.createdAt
                ? reservation.createdAt.slice(0, 10)
                : "-"}
            </span>
          </div>
        </div>

        <div className="mb-4 text-xs text-muted-foreground flex items-center gap-2">
          <MapPin className="h-3 w-3" />
          <span>{reservation.region || "No region"}</span>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-secondary px-2 py-1 rounded-md border border-border/80">
              <Clock className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.startDate || "-"}
              </span>
              <ArrowRight className="h-3 w-3 opacity-50" />
              <span className="font-medium text-foreground">
                {reservation.endDate || "-"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" title="Passengers">
              <Users className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.passengerCount ?? 0}
              </span>
              <span className="hidden sm:inline">Pax</span>
            </div>
            <Separator orientation="vertical" className="h-3" />
            <div className="flex items-center gap-1" title="Schedules">
              <Calendar className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {scheduleCount}
              </span>
              <span className="hidden sm:inline">Segs</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
