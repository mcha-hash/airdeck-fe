"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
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
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { cn } from "@/lib/utils";

interface ScheduleCardProps {
  schedule: Schedule;
  isSelected: boolean;
  onSelect: (schedule: Schedule) => void;
}

const statusColors: Record<string, string> = {
  planned: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "in-flight": "bg-green-500/10 text-green-600 border-green-500/20",
  finished: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  canceled: "bg-red-500/10 text-red-600 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

export function ScheduleCard({
  schedule,
  isSelected,
  onSelect,
}: ScheduleCardProps) {
  const status = schedule.status ?? "";
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const atd = formatLocalTime(schedule.atd);
  const ata = formatLocalTime(schedule.ata);

  return (
    <Card
      data-testid={`schedule-card-${schedule.id ?? ""}`}
      className={cn(
        "cursor-pointer transition-all hover:shadow-md group",
        isSelected && "border-primary bg-primary/5 shadow-md"
      )}
      onClick={() => onSelect(schedule)}
    >
      <CardHeader className="p-0">
        <div className="flex items-center justify-between p-3 space-y-0">
          <div className="flex items-center gap-2">
            <Plane className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-bold text-base text-foreground">
              {schedule.aircraftRegistration || schedule.scheduleNo || "-"}
            </span>
            <span className="font-mono text-sm text-muted-foreground">
              {schedule.departureHeliportCode ?? "-"}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-sm text-muted-foreground">
              {schedule.arrivalHeliportCode ?? "-"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {schedule.delayYn && (
              <Badge
                variant="outline"
                className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                Delayed
              </Badge>
            )}
            {status && (
              <Badge
                variant="outline"
                className={cn("text-xs", statusColors[status] ?? "")}
              >
                {status}
              </Badge>
            )}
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
              <span className="font-semibold text-foreground">{etd || "-"}</span>
              <span className="text-muted-foreground"> (ETD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span className="font-semibold text-foreground">{eta || "-"}</span>
              <span className="text-muted-foreground"> (ETA)</span>
            </div>
          </div>

          <div className="flex items-center gap-2" title="Actual Time">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <span
                className={cn(
                  "font-semibold",
                  atd ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {atd || "N/A"}
              </span>
              <span className="text-muted-foreground"> (ATD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span
                className={cn(
                  "font-semibold",
                  ata ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {ata || "N/A"}
              </span>
              <span className="text-muted-foreground"> (ATA)</span>
            </div>
          </div>

          <div className="flex items-center gap-2" title="Date">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.flightDate ?? "-"}
            </span>
          </div>

          <div className="flex items-center gap-2" title="PIC / PAX">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.picName ?? "N/A"}
            </span>
            <Separator orientation="vertical" className="h-4" />
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.passengerCount ?? 0}
            </span>
          </div>
        </div>

        {schedule.delayYn && schedule.delayMinutes ? (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-yellow-500/5 p-2 border border-yellow-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-yellow-600 mt-0.5" />
            <div className="text-yellow-700">
              <span className="font-semibold">Delay: </span>
              {schedule.delayMinutes} min
            </div>
          </div>
        ) : null}
        {status === "canceled" && schedule.cancelReason && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-red-500/5 p-2 border border-red-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 mt-0.5" />
            <div className="text-red-700">
              <span className="font-semibold">Cancellation: </span>
              {schedule.cancelReason}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
