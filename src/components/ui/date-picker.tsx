"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DatePickerProps {
  value?: string; // "YYYY-MM-DD" string format from your data
  onChange?: (date: string) => void;
  className?: string;
}

export function DatePicker({ value, onChange, className }: DatePickerProps) {
  // string "YYYY-MM-DD" -> Date Object 변환
  const date = value ? new Date(value) : undefined;

  const handleSelect = (newDate: Date | undefined) => {
    if (newDate && onChange) {
      // Date Object -> "YYYY-MM-DD" string 변환 (ISO 포맷의 앞부분만 사용)
      // timezone 이슈 방지를 위한 간단한 처리가 필요할 수 있습니다.
      // 여기서는 로컬 시간 기준으로 날짜 문자열을 만듭니다.
      const offset = newDate.getTimezoneOffset() * 60000;
      const localISOTime = new Date(newDate.getTime() - offset)
        .toISOString()
        .slice(0, 10);
      onChange(localISOTime);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "w-full h-8 justify-start text-left font-normal px-3 text-sm", // h-8 text-sm은 기존 input과 맞춤
            !date && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
          {date ? format(date, "PPP") : <span>Pick a date</span>}
        </Button>
      </PopoverTrigger>
      {/* 🟩 여기서 달력 팝업 스타일을 자유롭게 지정 가능 */}
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
