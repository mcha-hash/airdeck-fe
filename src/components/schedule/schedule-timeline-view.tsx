"use client";

import * as React from "react";
import type { FlightSchedule, FlightStatus } from "@/types/mock-types";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarIcon } from "lucide-react";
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
import { CalendarWithSelects } from "@/components/ui/custom/calendar-with-selects"; // New import
import {
  format,
  addDays,
  eachDayOfInterval,
  isWithinInterval,
  startOfDay,
  endOfDay,
} from "date-fns";

interface ScheduleTimelineViewProps {
  schedules: FlightSchedule[];
  selectedId: string | null;
  onSelect: (schedule: FlightSchedule) => void;
}

const statusColors: Record<FlightStatus, { bg: string; border: string }> = {
  planned: { bg: "bg-gray-500/10", border: "border-gray-500/30" },
  confirmed: { bg: "bg-blue-500/10", border: "border-blue-500/30" },
  "in-flight": { bg: "bg-green-500/10", border: "border-green-500/30" },
  finished: { bg: "bg-purple-500/10", border: "border-purple-500/30" },
  canceled: { bg: "bg-red-500/10", border: "border-red-500/30" },
  pending: { bg: "bg-yellow-500/10", border: "border-yellow-500/30" },
};

// 시간을 분으로 변환하는 함수
const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  if (isNaN(hours) || isNaN(minutes)) return 0;
  return hours * 60 + minutes;
};

// 스케줄 바의 스타일(위치, 너비)을 계산하는 함수
const getBarStyles = (schedule: FlightSchedule): React.CSSProperties => {
  const startMinutes = timeToMinutes(schedule.etd);
  const endMinutes = timeToMinutes(schedule.eta);
  const durationMinutes =
    endMinutes >= startMinutes
      ? endMinutes - startMinutes
      : 24 * 60 - startMinutes + endMinutes;

  const totalMinutesInDay = 24 * 60;
  const left = (startMinutes / totalMinutesInDay) * 100;
  const width = (durationMinutes / totalMinutesInDay) * 100;

  return { left: `${left}%`, width: `${width}%` };
};

// 중복되는 Popover UI를 별도 컴포넌트로 분리
function SchedulePopover({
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
        className="w-64 text-sm z-30 bg-background/90"
        align="start"
      >
        <div className="space-y-2">
          <p className="font-bold">
            {schedule.aircraftId} ({schedule.origin} → {schedule.destination})
          </p>
          <Separator />
          <p>
            <span className="font-semibold">Time:</span> {schedule.etd} -{" "}
            {schedule.eta}
          </p>
          <p>
            <span className="font-semibold">Status:</span>{" "}
            <Badge
              className={cn(
                statusColors[schedule.status].bg,
                "text-foreground"
              )}
            >
              {schedule.status}
            </Badge>
          </p>
          <p>
            <span className="font-semibold">PIC:</span> {schedule.pic || "N/A"}
          </p>
          <p>
            <span className="font-semibold">PAX:</span> {schedule.pax}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface MultiDayTimelineViewProps {
  schedulesByAircraft: Record<string, Record<string, FlightSchedule[]>>;
  aircrafts: string[];
  days: Date[];
  selectedId: string | null;
  onSelect: (schedule: FlightSchedule) => void;
}

// 여러 날짜를 표시하는 타임라인 뷰
function MultiDayTimelineView({
  schedulesByAircraft,
  aircrafts,
  days,
  selectedId,
  onSelect,
}: MultiDayTimelineViewProps) {
  return (
    <div className="overflow-x-auto border rounded-lg">
      <div
        className="grid min-w-[700px]"
        style={{ gridTemplateColumns: `80px repeat(${days.length}, 1fr)` }}
      >
        <div className="sticky left-0 z-20 bg-background font-semibold content-center text-center border-r border-b text-sm">
          A/C
        </div>
        {days.map((day) => (
          <div
            key={day.toString()}
            className="text-center font-semibold text-sm p-2 border-r border-b last:border-r-0"
          >
            {format(day, "MM/dd")}
          </div>
        ))}
        {aircrafts.map((aircraftId) => (
          <React.Fragment key={aircraftId}>
            <div className="sticky left-0 z-10 bg-background font-semibold text-sm border-r border-b flex items-center justify-center h-16">
              {aircraftId}
            </div>
            {days.map((day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              const daySchedules =
                schedulesByAircraft[aircraftId]?.[dateStr] || [];
              return (
                <div
                  key={dateStr}
                  className="relative border-r last:border-r-0 border-b h-16"
                >
                  {daySchedules.map((schedule) => (
                    <SchedulePopover key={schedule.id} schedule={schedule}>
                      <div
                        style={getBarStyles(schedule)}
                        className={cn(
                          "absolute top-1/2 -translate-y-1/2 h-12 rounded-md p-2 flex items-center justify-between cursor-pointer transition-all text-xs",
                          statusColors[schedule.status].bg,
                          statusColors[schedule.status].border,
                          "border",
                          selectedId === schedule.id &&
                            "ring-2 ring-primary z-10"
                        )}
                        onClick={() => onSelect(schedule)}
                      >
                        <div className="font-medium text-foreground whitespace-nowrap overflow-hidden">
                          <p className="truncate">
                            {schedule.origin} → {schedule.destination}
                          </p>
                          <p className="text-muted-foreground">
                            {schedule.etd} - {schedule.eta}
                          </p>
                        </div>
                      </div>
                    </SchedulePopover>
                  ))}
                </div>
              );
            })}
          </React.Fragment>
        ))}
        {aircrafts.length === 0 && (
          <div className="col-span-full text-center p-8 text-muted-foreground">
            No schedules found for the selected period.
          </div>
        )}
      </div>
    </div>
  );
}

interface SingleDayTimelineViewProps {
  schedulesByAircraft: Record<string, Record<string, FlightSchedule[]>>;
  aircrafts: string[];
  day: Date;
  selectedId: string | null;
  onSelect: (schedule: FlightSchedule) => void;
}

// 하루의 스케줄을 시간대별로 표시하는 타임라인 뷰
function SingleDayTimelineView({
  schedulesByAircraft,
  aircrafts,
  day,
  selectedId,
  onSelect,
}: SingleDayTimelineViewProps) {
  const hours = Array.from(
    { length: 24 },
    (_, i) => `${String(i).padStart(2, "0")}:00`
  );
  const dateStr = format(day, "yyyy-MM-dd");

  const hourHeaderRef = React.useRef<HTMLDivElement>(null);
  const [hourHeaderWidth, setHourHeaderWidth] = React.useState(0);

  React.useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        setHourHeaderWidth(entries[0].contentRect.width);
      }
    });

    if (hourHeaderRef.current) {
      observer.observe(hourHeaderRef.current);
    }

    return () => {
      if (hourHeaderRef.current) {
        observer.unobserve(hourHeaderRef.current);
      }
    };
  }, []);

  const averageHourSlotWidth = hourHeaderWidth / 24;
  const shouldShortenHours = averageHourSlotWidth < 38; // Adjust threshold as needed

  return (
    <div className="overflow-x-auto border rounded-lg w-full ">
      <div
        className="grid w-full"
        style={{ gridTemplateColumns: `80px minmax(700px, 1fr)` }}
      >
        <div className="sticky left-0 z-20 bg-background font-semibold text-sm p-2 border-r border-b text-center ">
          A/C
        </div>
        <div
          ref={hourHeaderRef}
          className="relative border-b grid grid-cols-24"
        >
          {hours.map((hour, index) => (
            <div
              key={hour}
              className="content-center text-center font-medium text-sm  border-r last:border-r-0"
            >
              {shouldShortenHours ? String(index).padStart(2, "0") : hour}
            </div>
          ))}
        </div>
        {aircrafts.length > 0 ? (
          aircrafts.map((aircraftId) => {
            const daySchedules =
              schedulesByAircraft[aircraftId]?.[dateStr] || [];
            return (
              <React.Fragment key={aircraftId}>
                <div className="sticky left-0 z-10 bg-background font-semibold text-sm border-r border-b flex justify-center items-center h-16">
                  {aircraftId}
                </div>
                <div className="relative border-b h-16">
                  <div className="absolute inset-0 grid grid-cols-24 ">
                    {hours.map((_, i) => (
                      <div
                        key={i}
                        className="h-full border-r last:border-r-0"
                      ></div>
                    ))}
                  </div>
                  <div className="absolute inset-0">
                    {daySchedules.map((schedule) => (
                      <SchedulePopover key={schedule.id} schedule={schedule}>
                        <div
                          style={getBarStyles(schedule)}
                          className={cn(
                            "absolute top-1/2 -translate-y-1/2 h-10 rounded-md p-0 flex items-center justify-between cursor-pointer transition-all text-xs",
                            statusColors[schedule.status].bg,
                            statusColors[schedule.status].border,
                            "border",
                            selectedId === schedule.id &&
                              "ring-2 ring-primary z-10"
                          )}
                          onClick={() => onSelect(schedule)}
                        >
                          <div className="font-medium text-foreground whitespace-nowrap overflow-hidden pl-1 ">
                            <p className="truncate">
                              {schedule.origin} → {schedule.destination}
                            </p>
                            <p className="text-muted-foreground">
                              {schedule.etd} - {schedule.eta}
                            </p>
                          </div>
                        </div>
                      </SchedulePopover>
                    ))}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        ) : (
          <div className="col-span-2 text-center p-8 text-muted-foreground">
            No schedules found for the selected period.
          </div>
        )}
      </div>
    </div>
  );
}

export function ScheduleTimelineView({
  schedules,
  selectedId,
  onSelect,
}: ScheduleTimelineViewProps) {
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

  const { aircrafts, schedulesByAircraft } = React.useMemo(() => {
    if (!startDate) {
      return { aircrafts: [], schedulesByAircraft: {} };
    }

    const interval = {
      start: startOfDay(startDate),
      end: endOfDay(addDays(startDate, durationDays - 1)),
    };

    const filteredSchedules = schedules.filter((s) => {
      const scheduleDate = new Date(s.scheduledDate);
      return isWithinInterval(scheduleDate, interval);
    });

    const aircrafts = [
      ...new Set(filteredSchedules.map((s) => s.aircraftId)),
    ].sort();

    const schedulesByAircraft: Record<
      string,
      Record<string, FlightSchedule[]>
    > = {};
    aircrafts.forEach((ac) => {
      schedulesByAircraft[ac] = {};
      days.forEach((day) => {
        const dateStr = format(day, "yyyy-MM-dd");
        schedulesByAircraft[ac][dateStr] = [];
      });
    });

    filteredSchedules.forEach((s) => {
      if (schedulesByAircraft[s.aircraftId]?.[s.scheduledDate]) {
        schedulesByAircraft[s.aircraftId][s.scheduledDate].push(s);
      }
    });

    return { aircrafts, schedulesByAircraft };
  }, [schedules, startDate, durationDays, days]);

  const isSingleDayView = durationDays === 1;

  return (
    <div className="w-full">
      <div className="flex items-center gap-4 mb-4 mt-1">
        <h3 className="text-md font-semibold">Timeline Range:</h3>
        <Select
          value={String(durationDays)}
          onValueChange={(value) => setDurationDays(Number(value))}
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Select days" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">1 Day</SelectItem>
            <SelectItem value="3">3 Days</SelectItem>
            <SelectItem value="7">7 Days</SelectItem>
            <SelectItem value="15">15 Days</SelectItem>
            <SelectItem value="30">30 Days</SelectItem>
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn("w-fit justify-start text-left font-normal")}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {startDate ? (
                `${format(startDate, "yyyy.MM.dd")} ~ ${format(
                  addDays(startDate, durationDays - 1),
                  "yyyy.MM.dd"
                )}`
              ) : (
                <span>Pick a date</span>
              )}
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

      {isSingleDayView && days[0] ? (
        <SingleDayTimelineView
          schedulesByAircraft={schedulesByAircraft}
          aircrafts={aircrafts}
          day={days[0]}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : (
        <MultiDayTimelineView
          schedulesByAircraft={schedulesByAircraft}
          aircrafts={aircrafts}
          days={days}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}
