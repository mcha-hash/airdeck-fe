"use client";

import * as React from "react";
import { format, getMonth, getYear, setMonth, setYear } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DatePickerProps {
  value?: string; // "YYYY-MM-DD"
  onChange?: (date: string) => void;
  className?: string;
  placeholder?: string;
}

export function BirthDatePicker({
  value,
  onChange,
  className,
  placeholder = "Pick a date",
}: DatePickerProps) {
  const date = value ? new Date(value) : undefined;

  // 달력의 현재 보여지는 달(Month)을 제어하기 위한 상태
  const [month, setMonthState] = React.useState<Date>(date || new Date());

  // 연도 선택 범위 생성 (현재 연도부터 100년 전까지)
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => currentYear - i);

  // 월 이름 데이터
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const handleYearChange = (selectedYear: string) => {
    const newDate = setYear(month, parseInt(selectedYear));
    setMonthState(newDate); // 달력 뷰 이동
    // 만약 날짜가 이미 선택되어 있다면, 선택된 날짜의 연도도 변경 (선택사항)
    if (date && onChange) {
      const newSelectedDate = setYear(date, parseInt(selectedYear));
      onChange(format(newSelectedDate, "yyyy-MM-dd"));
    }
  };

  const handleMonthChange = (selectedMonth: string) => {
    const newDate = setMonth(month, months.indexOf(selectedMonth));
    setMonthState(newDate); // 달력 뷰 이동
    if (date && onChange) {
      const newSelectedDate = setMonth(date, months.indexOf(selectedMonth));
      onChange(format(newSelectedDate, "yyyy-MM-dd"));
    }
  };

  const handleSelect = (newDate: Date | undefined) => {
    if (newDate && onChange) {
      // 로컬 시간대 기준 날짜 문자열 생성
      const offset = newDate.getTimezoneOffset() * 60000;
      const localISOTime = new Date(newDate.getTime() - offset)
        .toISOString()
        .slice(0, 10);
      onChange(localISOTime);
      setMonthState(newDate); // 선택 후 달력 뷰 유지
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
        {/* 🟩 상단: 연도/월 선택 Select 박스 추가 */}
        <div className="flex items-center gap-2 p-3 pb-0">
          <Select
            onValueChange={handleYearChange}
            value={getYear(month).toString()}
          >
            <SelectTrigger className="h-8 w-[100px]">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent className="max-h-[200px]">
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            onValueChange={handleMonthChange}
            value={months[getMonth(month)]}
          >
            <SelectTrigger className="h-8 w-[110px]">
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent className="max-h-[200px]">
              {months.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 하단: 달력 */}
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          month={month} // 제어된 달(Month) 상태 주입
          onMonthChange={setMonthState} // 화살표 클릭 시 상태 업데이트
          initialFocus
          fixedWeeks
        />
      </PopoverContent>
    </Popover>
  );
}
