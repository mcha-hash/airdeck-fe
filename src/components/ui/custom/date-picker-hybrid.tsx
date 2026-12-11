"use client";

import * as React from "react";
import {
  format,
  getMonth,
  getYear,
  setMonth,
  setYear,
  isValid,
  parse,
} from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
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
  minDate?: string; // "YYYY-MM-DD" inclusive
  maxDate?: string; // "YYYY-MM-DD" inclusive
  disabled?: boolean;
  id?: string;
}

// "YYYY-MM-DD" → 로컬 자정 Date. UTC 파싱으로 인한 하루 밀림 방지.
function parseLocalDate(v: string): Date {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function DatePickerHybrid({
  value,
  onChange,
  className,
  placeholder = "YYYY-MM-DD",
  minDate,
  maxDate,
  disabled = false,
  id,
}: DatePickerProps) {
  const { t } = useLanguage();

  // --- 상태 관리 ---
  const [inputValue, setInputValue] = React.useState("");
  const [isPopoverOpen, setIsPopoverOpen] = React.useState(false);

  // 달력 네비게이션용 상태 (useEffect 보다 먼저 선언해야 함)
  const dateObj = value ? new Date(value) : undefined;
  const [month, setMonthState] = React.useState<Date>(dateObj || new Date());

  // value(외부 props)가 변경되면 내부 텍스트(inputValue)도 동기화
  React.useEffect(() => {
    if (value) {
      setInputValue(value);
      // 달력의 기준 달(Month)도 선택된 날짜로 이동
      setMonthState(new Date(value));
    } else {
      setInputValue("");
    }
  }, [value]);

  const currentYear = new Date().getFullYear();
  // 과거 100년 + 미래 50년 — 만료일/면허 갱신 등 미래 시점이 필요한 필드 지원.
  // 내림차순 (미래 → 과거) 으로 정렬해 최신 연도가 위에 위치.
  const PAST_YEARS = 100;
  const FUTURE_YEARS = 50;
  const years = Array.from(
    { length: PAST_YEARS + FUTURE_YEARS + 1 },
    (_, i) => currentYear + FUTURE_YEARS - i,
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

  // --- 핸들러 1: 텍스트 입력 (자동 하이픈 & 입력 제한) ---
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^0-9-]/g, ""); // 숫자와 하이픈만 허용

    // 백스페이스가 아닐 때만 자동 하이픈 추가
    const isDeleting = val.length < inputValue.length;

    if (!isDeleting) {
      // YYYY-MM-DD 형식 유지를 위한 하이픈 자동 삽입
      if (val.length === 4) val += "-";
      if (val.length === 7) val += "-";
    }

    // 최대 길이 제한 (YYYY-MM-DD = 10자)
    if (val.length > 10) val = val.slice(0, 10);

    setInputValue(val);
  };

  // --- 핸들러 2: 포커스 해제 (Validation & Commit) ---
  const handleBlur = () => {
    // 1. 입력이 비어있으면 초기화
    if (!inputValue.trim()) {
      if (onChange) onChange("");
      return;
    }

    // 2. 형식 체크 (YYYY-MM-DD 정규식)
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(inputValue)) {
      revertToValid();
      return;
    }

    // 3. 존재하지 않는 날짜 체크 (예: 2월 30일 -> 3월 2일로 변환되는 것 방지)
    const parsedDate = parse(inputValue, "yyyy-MM-dd", new Date());

    // date-fns의 isValid 체크 AND 포맷팅 후 문자열이 입력값과 동일한지 체크 (핵심!)
    if (
      isValid(parsedDate) &&
      format(parsedDate, "yyyy-MM-dd") === inputValue
    ) {
      if ((minDate && inputValue < minDate) || (maxDate && inputValue > maxDate)) {
        revertToValid();
        return;
      }
      if (onChange) onChange(inputValue);
      setMonthState(parsedDate); // 달력 뷰도 해당 날짜로 이동
    } else {
      revertToValid(); // 유효하지 않으면 이전 값으로 롤백
    }
  };

  // 유효하지 않을 때 이전 값으로 되돌리는 함수
  const revertToValid = () => {
    if (value) {
      setInputValue(value);
    } else {
      setInputValue("");
    }
  };

  // 엔터 키 누르면 blur 처리
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    }
  };

  // --- 핸들러 3: 달력 UI 조작 ---
  const handleYearChange = (selectedYear: string) => {
    const newDate = setYear(month, parseInt(selectedYear));
    setMonthState(newDate);
  };

  const handleMonthChange = (selectedMonth: string) => {
    const newDate = setMonth(month, months.indexOf(selectedMonth));
    setMonthState(newDate);
  };

  const handleCalendarSelect = (newDate: Date | undefined) => {
    if (newDate && onChange) {
      // 로컬 시간대 이슈 방지 (YYYY-MM-DD 문자열로 변환)
      const formatted = format(newDate, "yyyy-MM-dd");
      onChange(formatted);
      setInputValue(formatted); // 입력창도 즉시 업데이트
      setMonthState(newDate);
      setIsPopoverOpen(false); // 날짜 선택 시 팝오버 닫기
    }
  };

  return (
    <div
      className={cn(
        "flex items-center h-10 w-full rounded-md border border-input bg-background px-2 py-2 text-sm ring-offset-background",
        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      {/* 1. 팝오버 (아이콘 버튼 클릭 시에만 열림) */}
      <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 mr-2 text-muted-foreground hover:bg-chart-1"
            tabIndex={-1} // 탭 이동 제외 (Input 우선)
            disabled={disabled}
            aria-label={t("ui.custom.date-picker-hybrid.pickADate")}
            data-testid="date-picker-trigger"
          >
            <CalendarIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-0" align="start">
          <div className="flex items-center gap-4 p-4 pb-0">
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

          <Calendar
            mode="single"
            selected={dateObj}
            onSelect={handleCalendarSelect}
            month={month}
            onMonthChange={setMonthState}
            fixedWeeks
            disabled={[
              ...(minDate ? [{ before: parseLocalDate(minDate) }] : []),
              ...(maxDate ? [{ after: parseLocalDate(maxDate) }] : []),
            ]}
          />
        </PopoverContent>
      </Popover>

      {/* 2. 텍스트 입력창 (메인) */}
      <input
        id={id}
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        maxLength={10}
        disabled={disabled}
        className="w-full bg-transparent outline-none placeholder:text-muted-foreground font-mono disabled:cursor-not-allowed"
      />
    </div>
  );
}
