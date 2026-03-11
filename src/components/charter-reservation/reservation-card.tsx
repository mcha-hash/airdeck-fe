"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Users,
  Plane,
  Calendar,
  ArrowRight,
  Clock,
  MapPin,
} from "lucide-react";
import { Reservation } from "@/types/mock-types";

interface ReservationCardProps {
  reservation: Reservation;
  isSelected: boolean;
  onSelect: (reservation: Reservation) => void;
}

const flightPurposeColors: Record<string, string> = {
  VIP: "bg-lime-500/5 text-lime-600 border-lime-500/30",
  Medical: "bg-pink-500/5 text-pink-600 border-pink-500/30",
  Cargo: "bg-amber-500/5 text-amber-600 border-amber-500/30",
  Survey: "bg-green-500/5 text-green-600 border-green-500/30",
  Training: "bg-blue-500/5 text-blue-600  border-blue-500/30",
  Charter: "bg-purple-500/5 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/5 text-red-600 border-red-500/30",
};

const permitStatusColors: Record<string, string> = {
  Approved: "bg-success text-success-foreground",
  Pending: "bg-warning text-warning-foreground",
  Rejected: "bg-destructive text-destructive-foreground",
  "In Review": "bg-accent text-accent-foreground",
};

const getRouteNodes = (segments: any[]) => {
  if (!segments || segments.length === 0) return [];
  return [segments[0].origin, ...segments.map((s) => s.destination)];
};

export function ReservationCard({
  reservation,
  isSelected,
  onSelect,
}: ReservationCardProps) {
  const routeNodes = getRouteNodes(reservation.flightSegments);

  return (
    <Card
      key={reservation.id}
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(reservation)}
    >
      <CardContent className="p-4">
        {/* 상단: 헤더 정보 */}
        <div className="flex items-start justify-between mb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {reservation.reservationNo}
              </span>
              <Badge
                variant="outline"
                className={`text-xs px-1.5 py-0 h-5 border-0 ${
                  permitStatusColors[reservation.permitStatus]
                }`}
              >
                {reservation.permitStatus}
              </Badge>
            </div>
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              {reservation.companyName}
              <Badge
                variant="secondary"
                className={`text-xs px-1.5 py-0 font-normal border ${
                  flightPurposeColors[reservation.flightPurpose]
                } bg-transparent`}
              >
                {reservation.flightPurpose}
              </Badge>
            </h3>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground flex items-center justify-end gap-1 mb-0.5">
              <Calendar className="h-3 w-3" />
              Creation Date
            </div>
            <span className="text-xs font-medium">
              {reservation.reservationDate}
            </span>
          </div>
        </div>

        {/* 중단: 점선 */}
        <div className="mb-4">
          {routeNodes.length > 0 ? (
            <div className="flex items-center w-full">
              {routeNodes.map((node, index) => (
                <React.Fragment key={index}>
                  <div
                    className={`font-semibold text-sm ${
                      index === 0 || index === routeNodes.length - 1
                        ? "text-foreground"
                        : "text-foreground"
                    }`}
                  >
                    {node}
                  </div>
                  {index < routeNodes.length - 1 && (
                    <div className="flex-1 mx-2 flex items-center justify-center min-w-[50px]">
                      <div
                        className={`w-full h-6 border rounded-full flex items-center justify-center relative transition-colors ${
                          isSelected ? "border-primary/0" : "border-primary/0"
                        }`}
                      >
                        <div className="absolute top-1/2 left-0 w-full px-2 -translate-y-1/2">
                          <div
                            className={`w-full border-t border-dashed ${
                              isSelected
                                ? "border-primary/60"
                                : "border-primary/20"
                            }`}
                          ></div>
                        </div>
                        <div className={`rounded-full relative `}>
                          <Plane
                            className={`h-2.5 w-2.5 rotate-45 ${
                              isSelected
                                ? "text-primary/90"
                                : "text-muted-foreground"
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <MapPin className="h-3 w-3" /> No route defined
            </div>
          )}
        </div>

        {/* 하단: 요약 정보 */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-secondary px-2 py-1 rounded-md border border-border/80">
              <Clock className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.flightPeriodStart}
              </span>
              <ArrowRight className="h-3 w-3 opacity-50" />
              <span className="font-medium text-foreground">
                {reservation.flightPeriodEnd}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" title="Passengers">
              <Users className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.passengers?.length || 0}
              </span>
              <span className="hidden sm:inline">Pax</span>
            </div>
            <Separator orientation="vertical" className="h-3" />
            <div className="flex items-center gap-1" title="Segments">
              <Plane className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.flightSegments?.length || 0}
              </span>
              <span className="hidden sm:inline">Segs</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
