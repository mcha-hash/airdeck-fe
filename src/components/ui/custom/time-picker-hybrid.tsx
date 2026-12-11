"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/components/layout/language-provider";

interface TimePickerProps {
  value?: string; // "HH:mm" 형식
  onChange?: (time: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  /** value 가 비어있을 때 표시/편집 기준으로 쓸 시각("HH:mm"). 미지정 시 00:00. */
  baseValue?: string;
}

export function TimePickerHybrid({
  value,
  onChange,
  className,
  // placeholder prop은 외부 API 인터페이스 용도로 노출되지만 현재 내부적으로 미사용
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  placeholder = "Pick a time",
  disabled = false,
  baseValue,
}: TimePickerProps) {
  const { t } = useLanguage();
  const hours = Array.from({ length: 24 }, (_, i) =>
    i.toString().padStart(2, "0")
  );
  const minutes = Array.from({ length: 60 }, (_, i) =>
    i.toString().padStart(2, "0")
  );

  // value 가 있으면 그 값, 없으면 baseValue(예: ETD/ETA) 를 기준으로 표시·편집. 둘 다 없으면 00:00.
  const effective = value || baseValue || "";
  const [selectedHour, selectedMinute] = effective
    ? effective.split(":")
    : ["00", "00"];

  const hourRef = React.useRef<HTMLInputElement>(null);
  const minuteRef = React.useRef<HTMLInputElement>(null);

  // 팝오버 open 시 선택된 시/분을 목록 가운데로 스크롤 (스크롤 안 해도 보이게).
  const [open, setOpen] = React.useState(false);
  const hourListRef = React.useRef<HTMLDivElement>(null);
  const minuteListRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const ITEM = 32; // h-8
      const VIEW = 200; // 목록 높이
      const center = (idx: number) =>
        Math.max(0, idx * ITEM - VIEW / 2 + ITEM / 2);
      // 현재 표시값은 input ref 에서 읽음 (reactive 의존성 없이 open 시 1회 정렬).
      const hIdx = Number.parseInt(hourRef.current?.value || "0", 10) || 0;
      const mIdx = Number.parseInt(minuteRef.current?.value || "0", 10) || 0;
      if (hourListRef.current) hourListRef.current.scrollTop = center(hIdx);
      if (minuteListRef.current) minuteListRef.current.scrollTop = center(mIdx);
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  // --- 핵심 로직: 시간 입력 (Rolling / Shift Logic) ---
  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/[^0-9]/g, ""); // 숫자만 남김

    // 1. 뒤에서부터 2글자를 가져옴 (예: "023" -> "23", "235" -> "35")
    let newVal = rawVal.slice(-2);

    // 2. 만약 가져온 2글자가 23보다 크면? (예: "35") -> 마지막 입력한 1글자만 취함 ("5")
    if (parseInt(newVal, 10) > 23) {
      newVal = rawVal.slice(-1);
    }

    // 3. 포맷팅 (빈 문자열이면 00 처리를 위해 일단 그대로 둠, Blur에서 처리)
    if (onChange) onChange(`${newVal}:${selectedMinute}`);

    // 4. 사용자가 유효한 2자리를 완성했으면 분(Minute)으로 이동
    // (단, "2"를 쳤는데 "02"가 된 경우가 아니라, 진짜 2글자를 쳤을 때)
    if (newVal.length === 2 && minuteRef.current) {
      // 약간의 딜레이를 주어 입력이 씹히는 것 방지
      setTimeout(() => {
        minuteRef.current?.focus();
        minuteRef.current?.select();
      }, 0);
    }
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/[^0-9]/g, "");

    // 1. 뒤에서부터 2글자 (Shift)
    let newVal = rawVal.slice(-2);

    // 2. 59분 초과 체크
    if (parseInt(newVal, 10) > 59) {
      newVal = rawVal.slice(-1);
    }

    if (onChange) onChange(`${selectedHour}:${newVal}`);
  };

  // 백스페이스 로직: 분(Minute)이 비워지면 시(Hour)로 이동
  const handleMinuteKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === "Backspace" &&
      e.currentTarget.value === "" &&
      hourRef.current
    ) {
      e.preventDefault(); // 기본 동작 막고
      hourRef.current.focus(); // 이동
    }
  };

  // --- 핸들러: 목록 클릭 ---
  const handleHourClick = (hour: string) => {
    if (onChange) onChange(`${hour}:${selectedMinute}`);
  };

  const handleMinuteClick = (minute: string) => {
    if (onChange) onChange(`${selectedHour}:${minute}`);
  };

  // --- 핸들러: 포커스 해제 시 (0 -> 00 변환) ---
  const handleBlur = (type: "hour" | "minute") => {
    if (!onChange) return;
    let h = selectedHour;
    let m = selectedMinute;

    if (type === "hour") {
      // 비어있거나 한 글자면 0 채우기
      if (!h) h = "00";
      else if (h.length === 1) h = h.padStart(2, "0");
    }
    if (type === "minute") {
      if (!m) m = "00";
      else if (m.length === 1) m = m.padStart(2, "0");
    }
    onChange(`${h}:${m}`);
  };

  // 탭 등으로 포커스 잡혔을 때 전체 선택 (그래야 바로 덮어쓰기 편함)
  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
    // value 가 비어 표시만 baseValue(ETD/ETA)로 되어 있던 경우, 진입 즉시 그 값을 실제로 커밋.
    // → 정시(ATD=ETD)처럼 보이는 값을 안 건드려도 기록(dirty) 가능. 미포커스 시엔 빈 값 유지(미기록 경고 보존).
    if (!value && baseValue && onChange) onChange(baseValue);
  };

  return (
    <div
      className={cn(
        "flex items-center h-10 w-full rounded-md border border-input bg-background px-2 py-2 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 mr-2 text-muted-foreground hover:bg-chart-1"
            tabIndex={-1}
            disabled={disabled}
            data-testid="time-picker-trigger"
          >
            <Clock className="h-4 w-4" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-0" align="start">
          <div className="flex flex-col sm:flex-row p-4 gap-4">
            <div className="flex flex-col items-center gap-2">
              <Label className="text-xs font-semibold">{t("ui.custom.time-picker-hybrid.hour")}</Label>
              <div
                ref={hourListRef}
                className="h-[200px] w-[60px] overflow-y-auto border rounded-md custom-scrollbar"
              >
                {hours.map((hour) => (
                  <div
                    key={hour}
                    data-testid="time-picker-hour"
                    data-value={hour}
                    onClick={() => handleHourClick(hour)}
                    className={cn(
                      "flex items-center justify-center h-8 cursor-pointer text-sm hover:bg-accent hover:text-accent-foreground transition-colors",
                      selectedHour === hour &&
                        "bg-primary text-primary-foreground font-medium"
                    )}
                  >
                    {hour}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-start pt-8">
              <span className="text-muted-foreground font-bold">:</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <Label className="text-xs font-semibold">{t("ui.custom.time-picker-hybrid.min")}</Label>
              <div
                ref={minuteListRef}
                className="h-[200px] w-[60px] overflow-y-auto border rounded-md custom-scrollbar"
              >
                {minutes.map((minute) => (
                  <div
                    key={minute}
                    data-testid="time-picker-minute"
                    data-value={minute}
                    onClick={() => handleMinuteClick(minute)}
                    className={cn(
                      "flex items-center justify-center h-8 cursor-pointer text-sm hover:bg-accent hover:text-accent-foreground transition-colors",
                      selectedMinute === minute &&
                        "bg-primary text-primary-foreground font-medium"
                    )}
                  >
                    {minute}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* maxLength를 제거했습니다. 
        사용자가 3글자째를 누르는 순간 JS가 감지해서 앞을 잘라내야 하기 때문입니다.
      */}
      <input
        ref={hourRef}
        type="text"
        inputMode="numeric" // 모바일 키패드 숫자판 나오게 설정
        value={selectedHour}
        onChange={handleHourChange}
        onBlur={() => handleBlur("hour")}
        onFocus={handleFocus}
        disabled={disabled}
        className="bg-transparent text-left outline-none p-0 placeholder:text-muted-foreground font-mono w-5 disabled:cursor-not-allowed"
        placeholder="HH"
      />
      <span className="mx-1 text-center text-muted-foreground w-1"> : </span>
      <input
        ref={minuteRef}
        type="text"
        inputMode="numeric"
        value={selectedMinute}
        onChange={handleMinuteChange}
        onBlur={() => handleBlur("minute")}
        onFocus={handleFocus}
        onKeyDown={handleMinuteKeyDown}
        disabled={disabled}
        className=" bg-transparent text-left outline-none p-0 placeholder:text-muted-foreground font-mono w-5 disabled:cursor-not-allowed"
        placeholder="MM"
      />
    </div>
  );
}
