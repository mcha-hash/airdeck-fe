"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Users, Calendar, ArrowRight, Clock, MapPin } from "lucide-react";
import type { Reservation } from "@/services/reservation";

interface ReservationCardProps {
  reservation: Reservation;
  isSelected: boolean;
  onSelect: (reservation: Reservation) => void;
  scheduleCount?: number;
  companyName?: string;
}

const purposeColors: Record<string, string> = {
  VIP: "bg-lime-500/5 text-lime-600 border-lime-500/30",
  Medical: "bg-pink-500/5 text-pink-600 border-pink-500/30",
  Cargo: "bg-amber-500/5 text-amber-600 border-amber-500/30",
  Survey: "bg-green-500/5 text-green-600 border-green-500/30",
  Training: "bg-blue-500/5 text-blue-600 border-blue-500/30",
  Charter: "bg-purple-500/5 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/5 text-red-600 border-red-500/30",
};

const statusColors: Record<string, string> = {
  Confirmed: "bg-success text-success-foreground",
  Requested: "bg-warning text-warning-foreground",
  Quoting: "bg-accent text-accent-foreground",
  Quoted: "bg-accent text-accent-foreground",
  Holding: "bg-warning text-warning-foreground",
  Canceled: "bg-destructive text-destructive-foreground",
};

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
                <Badge
                  variant="outline"
                  className={`text-xs px-1.5 py-0 h-5 border-0 ${statusColors[status] ?? ""}`}
                >
                  {status}
                </Badge>
              )}
            </div>
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              {companyName || reservation.companyId || "-"}
              {purpose && (
                <Badge
                  variant="secondary"
                  className={`text-xs px-1.5 py-0 font-normal border ${purposeColors[purpose] ?? ""} bg-transparent`}
                >
                  {purpose}
                </Badge>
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
