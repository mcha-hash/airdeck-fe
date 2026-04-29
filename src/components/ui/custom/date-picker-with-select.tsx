"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarWithSelects } from "./calendar-with-selects"; // New import

interface DatePickerProps {
  value?: string; // "YYYY-MM-DD"
  onChange?: (date: string) => void;
  className?: string;
  placeholder?: string;
}

export function DatePickerWithSelect({
  value,
  onChange,
  className,
  placeholder = "Pick a date",
}: DatePickerProps) {
  const date = value ? new Date(value) : undefined;

  const handleSelect = (newDate: Date | import("react-day-picker").DateRange | Date[] | undefined) => {
    const d = newDate instanceof Date ? newDate : undefined;
    if (d && onChange) {
      const localISOTime = format(d, "yyyy-MM-dd");
      onChange(localISOTime);
    } else if (onChange) {
      onChange("");
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "w-full h-8 justify-start text-left font-normal px-3 text-sm",
            !date && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
          {date ? format(date, "yyyy-MM-dd") : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <CalendarWithSelects
          mode="single"
          selected={date}
          onSelect={handleSelect}
          fixedWeeks
        />
      </PopoverContent>
    </Popover>
  );
}
