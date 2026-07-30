"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { ChevronDown, Filter, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobileView } from "@/hooks/use-mobile";
import { useLanguage } from "@/components/layout/language-provider";

export type NotamEffectiveMode = "now" | "today" | "date";

export interface NotamFilterValues {
  effectiveMode: NotamEffectiveMode;
  effectiveDate: string; // "YYYY-MM-DD" — effectiveMode==="date" 일 때만 사용
  inForce: boolean; // 취소·교체된 원본 제외 여부
  search: string; // ecode/notamNo 대상 단순 검색어
}

interface NotamFiltersBarProps {
  value: NotamFilterValues;
  onChange: (value: NotamFilterValues) => void;
}

// 초기 상태 — "초기화" 가 되돌릴 기준값이자 활성 필터 판정 기준.
const DEFAULTS = { effectiveMode: "now" as const, inForce: true, search: "" };

// 타이핑 즉시 반영하되, 지도 오버레이·배지·목록 3곳이 매 키 입력마다 재계산되지 않도록.
const SEARCH_DEBOUNCE_MS = 250;

export function NotamFiltersBar({ value, onChange }: NotamFiltersBarProps) {
  const { t } = useLanguage();
  const isMobileView = useIsMobileView();
  const [open, setOpen] = React.useState(false);

  // 검색어는 입력 반응성을 위해 로컬에서 먼저 받고 디바운스 후 상위로 올린다.
  const [searchDraft, setSearchDraft] = React.useState(value.search);
  // 초기화 등 외부에서 값이 바뀌면 입력창도 따라간다.
  React.useEffect(() => {
    setSearchDraft(value.search);
  }, [value.search]);
  // onChange/value 를 deps 에 넣으면 매 렌더 타이머가 재설정된다 → ref 로 고정.
  const commitRef = React.useRef({ value, onChange });
  React.useEffect(() => {
    commitRef.current = { value, onChange };
  });
  React.useEffect(() => {
    if (searchDraft === commitRef.current.value.search) return;
    const timer = window.setTimeout(() => {
      const { value: v, onChange: fn } = commitRef.current;
      fn({ ...v, search: searchDraft });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const activeCount =
    (value.effectiveMode !== DEFAULTS.effectiveMode ? 1 : 0) +
    (value.inForce !== DEFAULTS.inForce ? 1 : 0) +
    (value.search.trim() ? 1 : 0);

  const handleClear = () => {
    setSearchDraft("");
    onChange({ ...value, ...DEFAULTS });
  };

  const controls = (
    <div className="flex flex-wrap items-end gap-2">
      {/* 유효시각 — 지금/오늘/날짜지정. DatePicker 는 모드와 무관하게 자리를 유지해
          모드를 바꿔도 옆 컨트롤이 좌우로 밀리지 않는다. */}
      <div className="shrink-0 space-y-1">
        <Label className="text-xs font-medium text-muted-foreground">
          {t({ ko: "유효시각", en: "Effective at" })}
        </Label>
        <div className="flex items-center gap-1">
          <ToggleGroup
            type="single"
            variant="outline"
            value={value.effectiveMode}
            onValueChange={(v) => {
              if (!v) return;
              onChange({ ...value, effectiveMode: v as NotamEffectiveMode });
            }}
          >
            <ToggleGroupItem value="now" className="h-8 px-2 text-xs">
              {t({ ko: "지금", en: "Now" })}
            </ToggleGroupItem>
            <ToggleGroupItem value="today" className="h-8 px-2 text-xs">
              {t({ ko: "오늘", en: "Today" })}
            </ToggleGroupItem>
            <ToggleGroupItem value="date" className="h-8 px-2 text-xs">
              {t({ ko: "날짜지정", en: "Date" })}
            </ToggleGroupItem>
          </ToggleGroup>
          <DatePickerHybrid
            value={value.effectiveDate}
            onChange={(v) => onChange({ ...value, effectiveDate: v })}
            disabled={value.effectiveMode !== "date"}
            className="h-8 w-[150px]"
          />
        </div>
      </div>

      {/* in-force 토글 */}
      <div className="flex shrink-0 items-center gap-2 pb-1.5">
        <Switch
          id="notam-in-force"
          checked={value.inForce}
          onCheckedChange={(checked) => onChange({ ...value, inForce: checked })}
        />
        <Label
          htmlFor="notam-in-force"
          className="text-xs font-medium text-muted-foreground"
        >
          {t({ ko: "유효(in-force)만", en: "In-force only" })}
        </Label>
      </div>

      {/* 텍스트 검색 — ecode + notamNo. 전폭 바에서 혼자 늘어나지 않게 상한을 둔다. */}
      <div className="w-full min-w-[180px] space-y-1 sm:w-auto sm:max-w-xs sm:flex-1">
        <Label
          htmlFor="notam-search"
          className="text-xs font-medium text-muted-foreground"
        >
          {t({ ko: "검색", en: "Search" })}
        </Label>
        <div className="relative">
          <Input
            id="notam-search"
            placeholder={t({ ko: "NOTAM 번호 / 본문", en: "NOTAM No. / Text" })}
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            className="h-8 pr-8 text-sm"
          />
          {searchDraft && (
            <button
              type="button"
              onClick={() => setSearchDraft("")}
              aria-label={t({ ko: "검색어 지우기", en: "Clear search" })}
              className="absolute top-1/2 right-1 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {activeCount > 0 && (
        <Button
          onClick={handleClear}
          variant="ghost"
          size="sm"
          className="h-8 shrink-0 text-sm"
        >
          {t({ ko: "초기화", en: "Clear" })}
        </Button>
      )}
    </div>
  );

  const countBadge = activeCount > 0 && (
    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums">
      {activeCount}
    </span>
  );

  // 모바일 — 기본 접힘. 지도가 주인공인 화면이라 상단 세로 공간을 아낀다.
  // (DynamicFilters 모바일 분기와 동일한 패턴)
  if (isMobileView === true) {
    return (
      <Card>
        <CardContent className="p-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="flex w-full items-center gap-2 text-xs font-medium text-foreground"
          >
            <Filter className="h-3.5 w-3.5 shrink-0" />
            <span>{t({ ko: "필터", en: "Filters" })}</span>
            {countBadge}
            <ChevronDown
              className={cn(
                "ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-200 ease-out",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="overflow-hidden">
              <div className="pt-2">{controls}</div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 데스크톱 — "필터" 라벨 줄은 두지 않는다(지도 세로 공간 확보). 활성 개수만
  // 컨트롤 행 왼쪽 끝 아이콘에 배지로 붙인다.
  return (
    <Card>
      <CardContent className="flex items-end gap-2 p-3">
        <div className="flex shrink-0 items-center gap-1 pb-1.5 text-muted-foreground">
          <Filter className="h-3.5 w-3.5" />
          {countBadge}
        </div>
        <div className="min-w-0 flex-1">{controls}</div>
      </CardContent>
    </Card>
  );
}
