"use client";

import * as React from "react";
import { getMonth, getYear, setMonth, setYear } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
// DayPicker 관련 타입을 가져와서 활용
import { DateRange } from "react-day-picker";

type SelectedValue = Date | DateRange | Date[] | undefined;

// mode에 따른 타입을 명확히 구분하기 위한 인터페이스 확장
interface CalendarWithSelectsProps {
  selected?: SelectedValue;
  onSelect?: (date: SelectedValue) => void;
  initialFocus?: boolean;
  mode?: "single" | "range" | "multiple";
  month?: Date;
  onMonthChange?: (month: Date) => void;
  fixedWeeks?: boolean;
  numberOfMonths?: number;
}

export function CalendarWithSelects({
  selected,
  onSelect,
  // initialFocus는 외부 API 인터페이스 용도로 노출되지만 현재 내부적으로 미사용
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  initialFocus,
  mode = "single",
  month: controlledMonth,
  onMonthChange,
  fixedWeeks,
  numberOfMonths,
}: CalendarWithSelectsProps) {
  const [monthState, setMonthState] = React.useState<Date>(
    controlledMonth ||
      (Array.isArray(selected)
        ? selected[0]
        : selected instanceof Date
        ? selected
        : new Date()) // 타입 가드 추가
  );

  const displayMonth = controlledMonth || monthState;

  React.useEffect(() => {
    if (controlledMonth && controlledMonth !== monthState) {
      setMonthState(controlledMonth);
    }
  }, [controlledMonth, monthState]);

  const currentYear = new Date().getFullYear();
  const startYear = currentYear - 100;
  const endYear = currentYear + 10;
  const yearRangeLength = endYear - startYear + 1;
  const years = Array.from(
    { length: yearRangeLength },
    (_, i) => startYear + i
  );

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
    const newDate = setYear(displayMonth, parseInt(selectedYear));
    setMonthState(newDate);
    onMonthChange?.(newDate);
  };

  const handleMonthChange = (selectedMonth: string) => {
    const newDate = setMonth(displayMonth, months.indexOf(selectedMonth));
    setMonthState(newDate);
    onMonthChange?.(newDate);
  };

  // handleSelect의 매개변수 타입을 SelectedValue로 처리하여 Calendar와의 타입 충돌 방지
  const handleSelect = (newDate: SelectedValue) => {
    onSelect?.(newDate);

    // mode가 single일 때만 선택 시 해당 월로 이동하는 로직 처리
    if (mode === "single" && newDate instanceof Date) {
      setMonthState(newDate);
      onMonthChange?.(newDate);
    }
  };

  return (
    <div className="p-3">
      <div className="flex items-center justify-center gap-2">
        <Select
          onValueChange={handleYearChange}
          value={getYear(displayMonth).toString()}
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
          value={months[getMonth(displayMonth)]}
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

      {React.createElement(Calendar as React.ComponentType<Record<string, unknown>>, {
        mode,
        selected,
        onSelect: handleSelect,
        month: displayMonth,
        className: "px-0 py-0 pt-2",
        onMonthChange: setMonthState,
        fixedWeeks,
        numberOfMonths,
      })}
    </div>
  );
}
