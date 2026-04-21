"use client";

import * as React from "react";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface ScheduleTimelineViewProps {
  schedules: Schedule[];
  selectedId: string | null;
  onSelect: (schedule: Schedule) => void;
}

const statusColors: Record<string, { bg: string; border: string }> = {
  planned: { bg: "bg-gray-500/10", border: "border-gray-500/30" },
  confirmed: { bg: "bg-blue-500/10", border: "border-blue-500/30" },
  "in-flight": { bg: "bg-green-500/10", border: "border-green-500/30" },
  finished: { bg: "bg-purple-500/10", border: "border-purple-500/30" },
  canceled: { bg: "bg-red-500/10", border: "border-red-500/30" },
  pending: { bg: "bg-yellow-500/10", border: "border-yellow-500/30" },
};

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function getBarStyles(schedule: Schedule): React.CSSProperties {
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const startMinutes = timeToMinutes(etd);
  const endMinutes = timeToMinutes(eta);
  const duration =
    endMinutes >= startMinutes
      ? endMinutes - startMinutes
      : 24 * 60 - startMinutes + endMinutes;
  const total = 24 * 60;
  return {
    left: `${(startMinutes / total) * 100}%`,
    width: `${Math.max((duration / total) * 100, 2)}%`,
  };
}

function groupByAircraft(schedules: Schedule[]): Map<string, Schedule[]> {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.aircraftRegistration ?? s.aircraftId ?? "Unassigned";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return map;
}

export function ScheduleTimelineView({
  schedules,
  selectedId,
  onSelect,
}: ScheduleTimelineViewProps) {
  const grouped = React.useMemo(() => groupByAircraft(schedules), [schedules]);
  const hours = Array.from({ length: 24 }, (_, i) => i);

  if (schedules.length === 0) {
    return (
      <div
        className="p-8 text-center text-sm text-muted-foreground"
        data-testid="schedule-timeline-empty"
      >
        No schedules in selected period
      </div>
    );
  }

  return (
    <div
      className="w-full min-w-[960px] border rounded-lg bg-card"
      data-testid="schedule-timeline-view"
    >
      <div className="flex items-center border-b px-3 py-2 text-xs text-muted-foreground">
        <div className="w-32 shrink-0 font-semibold">Aircraft</div>
        <div className="relative flex-1">
          <div className="flex w-full">
            {hours.map((h) => (
              <div key={h} className="flex-1 text-center text-xxs">
                {String(h).padStart(2, "0")}
              </div>
            ))}
          </div>
        </div>
      </div>

      {Array.from(grouped.entries()).map(([aircraft, list]) => (
        <div
          key={aircraft}
          className="flex items-stretch border-b last:border-b-0"
        >
          <div className="w-32 shrink-0 px-3 py-2 text-sm font-medium flex items-center border-r">
            {aircraft}
          </div>
          <div className="relative flex-1 h-12">
            {list.map((schedule) => {
              const status = schedule.status ?? "planned";
              const colors = statusColors[status] ?? statusColors.planned;
              const isSelected = selectedId === schedule.id;
              return (
                <Popover key={schedule.id ?? Math.random()}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onSelect(schedule)}
                      style={getBarStyles(schedule)}
                      className={cn(
                        "absolute top-2 bottom-2 rounded border text-xxs px-1 truncate hover:brightness-110",
                        colors.bg,
                        colors.border,
                        isSelected && "ring-2 ring-primary"
                      )}
                    >
                      {schedule.departureHeliportCode ?? "-"} →{" "}
                      {schedule.arrivalHeliportCode ?? "-"}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 text-sm">
                    <div className="space-y-1">
                      <div className="font-semibold">
                        {schedule.scheduleNo ?? "-"}
                      </div>
                      <div>
                        {schedule.departureHeliportName ?? "-"} →{" "}
                        {schedule.arrivalHeliportName ?? "-"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatLocalTime(schedule.etd)} -{" "}
                        {formatLocalTime(schedule.eta)}
                      </div>
                      <Badge variant="outline">{status}</Badge>
                    </div>
                  </PopoverContent>
                </Popover>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export { groupByAircraft };
