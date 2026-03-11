"use client";

import * as React from "react";
import type {
  FlightSchedule,
  FlightStatus,
  CrewMember,
} from "@/types/mock-types";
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
import {
  format,
  addDays,
  eachDayOfInterval,
  startOfDay,
  endOfDay,
} from "date-fns";

interface CrewScheduleTimelineViewProps {
  crew: CrewMember[];
  schedules: FlightSchedule[];
  selectedId: string | null;
  onSelect: (crewMember: CrewMember) => void;
}

const statusColors: Record<FlightStatus, { bg: string; border: string }> = {
  planned: { bg: "bg-gray-500/10", border: "border-gray-500/30" },
  confirmed: { bg: "bg-blue-500/10", border: "border-blue-500/30" },
  "in-flight": { bg: "bg-green-500/10", border: "border-green-500/30" },
  finished: { bg: "bg-purple-500/10", border: "border-purple-500/30" },
  canceled: { bg: "bg-red-500/10", border: "border-red-500/30" },
  pending: { bg: "bg-yellow-500/10", border: "border-yellow-500/30" },
};

const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  if (isNaN(hours) || isNaN(minutes)) return 0;
  return hours * 60 + minutes;
};

const getBarStyles = (schedule: FlightSchedule) => {
  const startMinutes = timeToMinutes(schedule.etd);
  const endMinutes = timeToMinutes(schedule.eta);
  let durationMinutes = endMinutes - startMinutes;
  if (durationMinutes < 0) durationMinutes += 24 * 60;

  const totalMinutesInDay = 24 * 60;
  const left = (startMinutes / totalMinutesInDay) * 100;
  const width = (durationMinutes / totalMinutesInDay) * 100;

  return {
    style: { 
      left: `${left}%`, 
      width: `${width}%`,
      minWidth: "24px",
    } as React.CSSProperties,
    durationMinutes
  };
};

function FlightPopover({
  schedule,
  children,
}: {
  schedule: FlightSchedule;
  children: React.ReactNode;
}) {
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
                {schedule.aircraftId}
              </p>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                {schedule.origin} → {schedule.destination}
              </p>
            </div>
            <Badge
              className={cn(
                statusColors[schedule.status].bg,
                "text-foreground border-none px-2 py-0 h-5 text-[10px] font-bold uppercase tracking-wider",
              )}
            >
              {schedule.status}
            </Badge>
          </div>
          
          <Separator className="opacity-50" />
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Schedule</p>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary/60" />
                <span className="text-xs font-semibold tabular-nums">{schedule.etd} - {schedule.eta}</span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Duration</p>
              <div className="text-xs font-semibold tabular-nums">{schedule.ete}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">PIC</p>
              <div className="flex items-center gap-1.5">
                <div className="h-4 w-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-2.5 w-2.5 text-primary" />
                </div>
                <span className="text-xs font-medium">{schedule.pic || "N/A"}</span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">SIC</p>
              <div className="flex items-center gap-1.5">
                <div className="h-4 w-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-2.5 w-2.5 text-primary" />
                </div>
                <span className="text-xs font-medium">{schedule.sic || "N/A"}</span>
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
    new Date(),
  );
  const [durationDays, setDurationDays] = React.useState<number>(7);

  const days = React.useMemo(() => {
    if (!startDate) return [];
    return eachDayOfInterval({
      start: startDate,
      end: addDays(startDate, durationDays - 1),
    });
  }, [startDate, durationDays]);

  // 승무원별로 스케줄 그룹화 (PIC 또는 SIC로 참여한 모든 스케줄)
  const schedulesByCrew = React.useMemo(() => {
    const map: Record<string, Record<string, FlightSchedule[]>> = {};

    // crew와 schedules가 undefined일 경우를 대비한 안전한 처리
    const safeCrew = crew || [];
    const safeSchedules = schedules || [];

    safeCrew.forEach((member) => {
      map[member.name] = {};
      days.forEach((day) => {
        map[member.name][format(day, "yyyy-MM-dd")] = [];
      });
    });

    safeSchedules.forEach((s) => {
      // PIC 매핑
      if (s.pic && map[s.pic] && map[s.pic][s.scheduledDate]) {
        map[s.pic][s.scheduledDate].push(s);
      }
      // SIC 매핑
      if (s.sic && map[s.sic] && map[s.sic][s.scheduledDate]) {
        map[s.sic][s.scheduledDate].push(s);
      }
    });

    return map;
  }, [crew, schedules, days]);

  return (
    <div className="w-full h-full flex flex-col space-y-4">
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

      <div className="flex-1 overflow-x-auto border rounded-xl bg-card shadow-sm custom-scrollbar relative">
        <div
          className="grid transition-all duration-200"
          style={{ 
            gridTemplateColumns: `140px repeat(${days.length}, 1fr)`,
            minWidth: "1000px" 
          }}
        >
          {/* Header Row */}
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

          {/* Data Rows */}
          {crew.map((member) => (
            <React.Fragment key={member.id}>
              <div
                className={cn(
                  "sticky left-0 z-10 bg-background border-r border-b px-3 py-5 flex flex-col justify-center cursor-pointer hover:bg-accent/50 transition-colors shadow-[2px_0_5px_rgba(0,0,0,0.02)]",
                  selectedId === member.id && "bg-accent/80",
                )}
                onClick={() => onSelect(member)}
              >
                <div className="font-bold text-xs truncate flex items-center gap-1.5">
                  <div className="h-5 w-5 rounded-full bg-primary/5 flex items-center justify-center">
                    <User className="h-3 w-3 text-primary/70" />
                  </div>
                  {member.name}
                </div>
                <div className="text-[10px] text-muted-foreground truncate uppercase mt-1 font-medium tracking-tight">
                  {member.role} • {member.employeeId}
                </div>
              </div>
              {days.map((day) => {
                const dateStr = format(day, "yyyy-MM-dd");
                const daySchedules =
                  schedulesByCrew[member.name]?.[dateStr] || [];
                return (
                  <div
                    key={dateStr}
                    className="relative border-r last:border-r-0 border-b h-20 bg-muted/5 hover:bg-muted/10 transition-colors"
                  >
                    {daySchedules.map((schedule) => {
                      const { style, durationMinutes } = getBarStyles(schedule);
                      
                      // 텍스트 노출 여부 결정 (잘릴 것 같으면 표시하지 않음)
                      const textThreshold = durationDays === 1 ? 45 : durationDays === 3 ? 90 : 150;
                      const showText = durationMinutes >= textThreshold;

                      return (
                        <FlightPopover key={schedule.id} schedule={schedule}>
                          <div
                            style={style}
                            title={`${schedule.aircraftId}: ${schedule.origin}→${schedule.destination} (${schedule.etd}-${schedule.eta})`}
                            className={cn(
                              "absolute top-1/2 -translate-y-1/2 h-14 rounded-lg p-2 flex flex-col justify-center cursor-pointer transition-all border shadow-sm overflow-hidden hover:shadow-md hover:scale-[1.05] active:scale-[0.98] group z-0 hover:z-10",
                              statusColors[schedule.status].bg,
                              statusColors[schedule.status].border,
                            )}
                          >
                            {showText && (
                              <div className="text-[10px] font-bold leading-none truncate px-0.5 group-hover:text-primary transition-colors whitespace-nowrap">
                                {schedule.origin}→{schedule.destination}
                              </div>
                            )}
                            {showText && durationMinutes >= (textThreshold + 60) && (
                              <div className="text-[9px] text-muted-foreground leading-tight mt-1 truncate px-0.5 font-medium tabular-nums whitespace-nowrap">
                                {schedule.etd}-{schedule.eta}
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
          ))}
        </div>
      </div>
    </div>
  );
}
