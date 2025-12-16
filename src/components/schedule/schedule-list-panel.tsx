"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Plane,
  Calendar,
  ArrowRight,
  Users,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { ScheduleFilters } from "@/components/schedule/schedule-filters";
import type { FlightSchedule, FlightStatus } from "@/types/mock-types";

interface ScheduleListPanelProps {
  schedules: FlightSchedule[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (schedule: FlightSchedule) => void;
  onCreate: () => void;
}

const statusColors: Record<FlightStatus, string> = {
  planned: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "in-flight": "bg-green-500/10 text-green-600 border-green-500/20",
  finished: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  canceled: "bg-red-500/10 text-red-600 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

export function ScheduleListPanel({
  schedules,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: ScheduleListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} />
        {/* TODO: Create and add ScheduleStatusCards component */}
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Schedule
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {schedules.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No schedules found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            schedules.map((schedule) => (
              <Card
                key={schedule.id}
                className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                  selectedId === schedule.id
                    ? "border-primary bg-primary/4"
                    : "hover:border-primary/50"
                }`}
                onClick={() => onSelect(schedule)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                        {schedule.origin}
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        {schedule.destination}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Aircraft: {schedule.aircraftId}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs px-2 py-1 ${
                        statusColors[schedule.status] || ""
                      }`}
                    >
                      {schedule.status}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div
                      className="flex items-center gap-2"
                      title="Scheduled Date & Time"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground">
                        {schedule.scheduledDate} {schedule.etd}
                      </span>
                    </div>
                    <div className="flex items-center gap-1" title="Passengers">
                      <Users className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground">
                        {schedule.pax}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Flight No.
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Aircraft
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Route
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Schedule
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Status
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground">
                        Pax
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((schedule) => (
                      <tr
                        key={schedule.id}
                        className={`border-b border-border cursor-pointer transition-colors ${
                          selectedId === schedule.id
                            ? "bg-primary/10"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => onSelect(schedule)}
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          {schedule.id}
                        </td>
                        <td className="px-3 py-2">{schedule.aircraftId}</td>
                        <td className="px-3 py-2 font-medium">
                          {schedule.origin} → {schedule.destination}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                          {schedule.scheduledDate}
                          <br />
                          <span className="text-xs">
                            {schedule.etd} ~ {schedule.eta}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5 ${
                              statusColors[schedule.status] || ""
                            }`}
                          >
                            {schedule.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {schedule.pax}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
