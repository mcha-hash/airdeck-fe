"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/custom/card-customized";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Calendar,
  ArrowRight,
  Users,
  Plane,
  Clock,
  User,
  AlertTriangle,
} from "lucide-react";
import type { FlightSchedule, FlightStatus } from "@/types/mock-types";
import { cn } from "@/lib/utils";

interface ScheduleCardProps {
  schedule: FlightSchedule;
  isSelected: boolean;
  onSelect: (schedule: FlightSchedule) => void;
}

const statusColors: Record<FlightStatus, string> = {
  planned: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "in-flight": "bg-green-500/10 text-green-600 border-green-500/20",
  finished: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  canceled: "bg-red-500/10 text-red-600 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

const InfoRow = ({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  className?: string;
}) => (
  <div className={cn("flex items-center gap-2 text-sm", className)}>
    <Icon className="h-4 w-4 text-muted-foreground" />
    <span className="font-medium text-foreground">{label}:</span>
    <span className="text-muted-foreground">{value}</span>
  </div>
);

export function ScheduleCard({
  schedule,
  isSelected,
  onSelect,
}: ScheduleCardProps) {
  return (
    <Card
      className={cn(
        `cursor-pointer transition-all hover:shadow-md group`,
        isSelected && "border-primary bg-primary/5 shadow-md"
      )}
      onClick={() => onSelect(schedule)}
    >
      <CardHeader className="p-0">
        {" "}
        {/* Adjusted to remove padding, etc. */}
        <div className="flex items-center justify-between p-3 space-y-0">
          <div className="flex items-center gap-2">
            <Plane className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-bold text-base text-foreground">
              {schedule.aircraftId}
            </span>
            <span className="font-mono text-sm text-muted-foreground">
              {schedule.origin}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-sm text-muted-foreground">
              {schedule.destination}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {schedule.isDelayed && (
              <Badge
                variant="outline"
                className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                Delayed
              </Badge>
            )}
            <Badge
              variant="outline"
              className={cn("text-xs", statusColors[schedule.status] || "")}
            >
              {schedule.status}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <div className="px-3">
        <Separator />
      </div>

      <CardContent className="p-3 text-xs">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          <div className="flex items-center gap-2" title="Scheduled Time">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <span className="font-semibold text-foreground">
                {schedule.etd}
              </span>
              <span className="text-muted-foreground"> (ETD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span className="font-semibold text-foreground">
                {schedule.eta}
              </span>
              <span className="text-muted-foreground"> (ETA)</span>
            </div>
          </div>

          <div className="flex items-center gap-2" title="Actual Time">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <span
                className={cn(
                  "font-semibold",
                  schedule.atd ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {schedule.atd || "N/A"}
              </span>
              <span className="text-muted-foreground"> (ATD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span
                className={cn(
                  "font-semibold",
                  schedule.ata ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {schedule.ata || "N/A"}
              </span>
              <span className="text-muted-foreground"> (ATA)</span>
            </div>
          </div>

          <div className="flex items-center gap-2" title="Date">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.scheduledDate}
            </span>
          </div>

          <div className="flex items-center gap-2" title="PIC / PAX">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.pic || "N/A"}
            </span>
            <Separator orientation="vertical" className="h-4" />
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">{schedule.pax}</span>
          </div>
        </div>

        {schedule.isDelayed && schedule.delayReason && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-yellow-500/5 p-2 border border-yellow-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-yellow-600 mt-0.5" />
            <div className="text-yellow-700">
              <span className="font-semibold">Delay: </span>
              {schedule.delayReason} ({schedule.delayMinutes} min)
            </div>
          </div>
        )}
        {schedule.status === "canceled" && schedule.cancellationReason && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-red-500/5 p-2 border border-red-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 mt-0.5" />
            <div className="text-red-700">
              <span className="font-semibold">Cancellation: </span>
              {schedule.cancellationReason}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
