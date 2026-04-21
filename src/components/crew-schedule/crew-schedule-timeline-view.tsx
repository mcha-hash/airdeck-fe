"use client";

import * as React from "react";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import type { Crew } from "@/services/crew";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarIcon, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarWithSelects } from "@/components/ui/custom/calendar-with-selects";
import { format, addDays, eachDayOfInterval } from "date-fns";

interface CrewScheduleTimelineViewProps {
  crew: Crew[];
  schedules: Schedule[];
  selectedId: string | null;
  onSelect: (crewMember: Crew) => void;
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

function getBarStyles(schedule: Schedule) {
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const startMinutes = timeToMinutes(etd);
  const endMinutes = timeToMinutes(eta);
  let duration = endMinutes - startMinutes;
  if (duration < 0) duration += 24 * 60;
  const total = 24 * 60;
  return {
    style: {
      left: `${(startMinutes / total) * 100}%`,
      width: `${(duration / total) * 100}%`,
      minWidth: "24px",
    } as React.CSSProperties,
    durationMinutes: duration,
  };
}

function FlightPopover({
  schedule,
  children,
}: {
  schedule: Schedule;
  children: React.ReactNode;
}) {
  const status = schedule.status ?? "planned";
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="w-72 p-0 text-sm z-30 bg-background shadow-2xl border-border"
        align="start"
      >
        <div className="p-3 space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold text-base leading-none tracking-tight">
                {schedule.aircraftRegistration ?? schedule.scheduleNo ?? "-"}
              </p>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                {schedule.departureHeliportCode ?? "-"} →{" "}
                {schedule.arrivalHeliportCode ?? "-"}
              </p>
            </div>
            <Badge
              className={cn(
                statusColors[status]?.bg ?? "",
                "text-foreground border-none px-2 py-0 h-5 text-[10px] font-bold uppercase tracking-wider"
              )}
            >
              {status}
            </Badge>
          </div>
          <Separator className="opacity-50" />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold">
                Schedule
              </p>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary/60" />
                <span className="text-xs font-semibold tabular-nums">
                  {formatLocalTime(schedule.etd)} -{" "}
                  {formatLocalTime(schedule.eta)}
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold">
                PIC
              </p>
              <div className="flex items-center gap-1.5">
                <User className="h-3 w-3 text-primary" />
                <span className="text-xs font-medium">
                  {schedule.picName ?? "N/A"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function CrewScheduleTimelineView({
  crew,
  schedules,
  selectedId,
  onSelect,
}: CrewScheduleTimelineViewProps) {
  const [startDate, setStartDate] = React.useState<Date | undefined>(
    new Date()
  );
  const [durationDays, setDurationDays] = React.useState<number>(7);

  const days = React.useMemo(() => {
    if (!startDate) return [];
    return eachDayOfInterval({
      start: startDate,
      end: addDays(startDate, durationDays - 1),
    });
  }, [startDate, durationDays]);

  const schedulesByCrew = React.useMemo(() => {
    const map: Record<string, Record<string, Schedule[]>> = {};
    const safeCrew = crew || [];
    const safeSchedules = schedules || [];

    safeCrew.forEach((member) => {
      const key = member.crewName ?? "";
      if (!key) return;
      map[key] = {};
      days.forEach((day) => {
        map[key][format(day, "yyyy-MM-dd")] = [];
      });
    });

    safeSchedules.forEach((s) => {
      const pic = s.picName;
      const date = s.flightDate ?? "";
      if (pic && map[pic] && map[pic][date]) {
        map[pic][date].push(s);
      }
    });

    return map;
  }, [crew, schedules, days]);

  return (
    <div
      className="w-full h-full flex flex-col space-y-4"
      data-testid="crew-schedule-timeline"
    >
      <div className="flex items-center gap-4 mb-2 flex-none">
        <h3 className="text-sm font-semibold">Timeline Range:</h3>
        <Select
          value={String(durationDays)}
          onValueChange={(value) => setDurationDays(Number(value))}
        >
          <SelectTrigger className="w-[110px] h-8 text-xs font-medium">
            <SelectValue placeholder="Days" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">1 Day</SelectItem>
            <SelectItem value="3">3 Days</SelectItem>
            <SelectItem value="7">7 Days</SelectItem>
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs font-medium"
            >
              <CalendarIcon className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
              {startDate ? format(startDate, "yyyy.MM.dd") : "Pick date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarWithSelects
              mode="single"
              selected={startDate}
              onSelect={(date) =>
                setStartDate(Array.isArray(date) ? date[0] : date)
              }
              month={startDate}
              onMonthChange={setStartDate}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>

      {crew.length === 0 ? (
        <div
          className="flex-1 flex items-center justify-center border rounded-xl text-sm text-muted-foreground"
          data-testid="crew-timeline-empty"
        >
          No crew members found
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto border rounded-xl bg-card shadow-sm custom-scrollbar relative">
          <div
            className="grid transition-all duration-200"
            style={{
              gridTemplateColumns: `140px repeat(${days.length}, 1fr)`,
              minWidth: "1000px",
            }}
          >
            <div className="sticky left-0 z-20 bg-muted/90 backdrop-blur-sm font-bold text-center border-r border-b text-[11px] py-4 flex items-center justify-center uppercase tracking-wider text-muted-foreground">
              Crew Member
            </div>
            {days.map((day) => (
              <div
                key={day.toString()}
                className="text-center font-bold text-[11px] py-4 border-r border-b last:border-r-0 bg-muted/50 uppercase tracking-tight text-muted-foreground"
              >
                {format(day, "MM/dd (eee)")}
              </div>
            ))}

            {crew.map((member) => {
              const name = member.crewName ?? "";
              return (
                <React.Fragment key={member.id ?? member.employeeNo}>
                  <div
                    className={cn(
                      "sticky left-0 z-10 bg-background border-r border-b px-3 py-5 flex flex-col justify-center cursor-pointer hover:bg-accent/50 transition-colors",
                      selectedId === member.id && "bg-accent/80"
                    )}
                    onClick={() => onSelect(member)}
                  >
                    <div className="font-bold text-xs truncate flex items-center gap-1.5">
                      <div className="h-5 w-5 rounded-full bg-primary/5 flex items-center justify-center">
                        <User className="h-3 w-3 text-primary/70" />
                      </div>
                      {name || "Unnamed"}
                    </div>
                    <div className="text-[10px] text-muted-foreground truncate uppercase mt-1 font-medium">
                      {member.crewRole ?? "-"} • {member.employeeNo ?? "-"}
                    </div>
                  </div>
                  {days.map((day) => {
                    const dateStr = format(day, "yyyy-MM-dd");
                    const daySchedules = schedulesByCrew[name]?.[dateStr] ?? [];
                    return (
                      <div
                        key={dateStr}
                        className="relative border-r last:border-r-0 border-b h-20 bg-muted/5 hover:bg-muted/10 transition-colors"
                      >
                        {daySchedules.map((schedule) => {
                          const { style, durationMinutes } = getBarStyles(
                            schedule
                          );
                          const threshold =
                            durationDays === 1
                              ? 45
                              : durationDays === 3
                              ? 90
                              : 150;
                          const showText = durationMinutes >= threshold;
                          const status = schedule.status ?? "planned";
                          return (
                            <FlightPopover
                              key={schedule.id ?? Math.random()}
                              schedule={schedule}
                            >
                              <div
                                style={style}
                                className={cn(
                                  "absolute top-1/2 -translate-y-1/2 h-14 rounded-lg p-2 flex flex-col justify-center cursor-pointer transition-all border shadow-sm overflow-hidden hover:shadow-md",
                                  statusColors[status]?.bg ?? "",
                                  statusColors[status]?.border ?? ""
                                )}
                              >
                                {showText && (
                                  <div className="text-[10px] font-bold leading-none truncate">
                                    {schedule.departureHeliportCode ?? "-"}→
                                    {schedule.arrivalHeliportCode ?? "-"}
                                  </div>
                                )}
                                {showText && durationMinutes >= threshold + 60 && (
                                  <div className="text-[9px] text-muted-foreground leading-tight mt-1 truncate tabular-nums">
                                    {formatLocalTime(schedule.etd)}-
                                    {formatLocalTime(schedule.eta)}
                                  </div>
                                )}
                              </div>
                            </FlightPopover>
                          );
                        })}
                      </div>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export { getBarStyles };
