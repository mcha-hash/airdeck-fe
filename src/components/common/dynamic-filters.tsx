"use client";

import { translate, type Msg } from "@/lib/i18n";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CalendarIcon,
  Search,
  Filter,
  ChevronsUpDown,
  Check,
  ChevronDown,
} from "lucide-react";
import { addDays, endOfMonth, format, startOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker"; // DateRange 타입 import
import { useLanguage } from "@/components/layout/language-provider";
import { useIsMobileView } from "@/hooks/use-mobile";

export type DateRangePresetKey = "today" | "next7" | "next30" | "thisMonth";

// 한영 번역 맵 타입
type LangMap = Msg;

export type FilterValue = string | { from?: Date; to?: Date } | undefined;

// select/combobox 옵션 — 문자열이면 값·표시 텍스트가 동일(기존 동작 그대로).
// LangMap 이면 표시 텍스트만 언어별로 갈리고, 실제 값(state·onFilter 로 전달되는 값)은
// 항상 en 을 사용한다 — "All" 같은 옵션이 언어와 무관하게 동일한 문자열로 비교/저장되어야 하기 때문.
export type FilterOption = string | LangMap;

// 필터 select/combobox 의 "전체" 옵션 공용 상수 — 값은 항상 "All" 로 고정(optionValue 가 en 사용).
export const ALL_OPTION: FilterOption = { key: "common.dynamic-filters.allOption" };

export type FilterFieldConfig = {
  type: "text" | "select" | "combobox" | "date-range";
  name: string;
  label: string | LangMap;
  placeholder?: string | LangMap;
  options?: readonly FilterOption[];
  defaultValue?: FilterValue;
  minWidth?: string;
  presets?: readonly DateRangePresetKey[]; // date-range 전용 빠른 선택 버튼
};

// FilterOption → 실제 값(en 고정 — 화면 언어와 무관해야 한다)
function optionValue(option: FilterOption): string {
  return typeof option === "string" ? option : translate("en", option);
}

// FilterOption → 표시 텍스트(언어별)
function optionLabel(option: FilterOption, t: (m: LangMap) => string): string {
  return typeof option === "string" ? option : t(option);
}

// preset 라벨은 aria-label 용 — 한영화 대상
type PresetLangMap = Msg;
const PRESET_LABEL_MAP: Record<DateRangePresetKey, PresetLangMap> = {
  today: { key: "common.dynamic-filters.today" },
  next7: { key: "common.dynamic-filters.next7" },
  next30: { key: "common.dynamic-filters.next30" },
  thisMonth: { key: "common.dynamic-filters.thisMonth" },
};

// 좁은 셀에서도 한 줄에 들어가도록 표시는 축약, 접근성 라벨은 풀 표기 유지.
const PRESET_SHORT: Record<DateRangePresetKey, string> = {
  today: "1D",
  next7: "7D",
  next30: "30D",
  thisMonth: "1M",
};

export function getPresetRange(key: DateRangePresetKey): { from: Date; to: Date } {
  const now = new Date();
  switch (key) {
    case "today":
      return { from: now, to: now };
    case "next7":
      return { from: now, to: addDays(now, 6) };
    case "next30":
      return { from: now, to: addDays(now, 29) };
    case "thisMonth":
      return { from: startOfMonth(now), to: endOfMonth(now) };
  }
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function isSamePresetRange(
  range: { from?: Date; to?: Date } | undefined,
  preset: DateRangePresetKey
): boolean {
  if (!range?.from || !range?.to) return false;
  const target = getPresetRange(preset);
  return ymd(range.from) === ymd(target.from) && ymd(range.to) === ymd(target.to);
}

function findMatchedPreset(
  range: { from?: Date; to?: Date } | undefined,
  presets: readonly DateRangePresetKey[] | undefined
): DateRangePresetKey | "" {
  if (!presets || !range?.from || !range?.to) return "";
  return presets.find((p) => isSamePresetRange(range, p)) ?? "";
}

export type FilterRecord = Record<string, FilterValue>;

interface DynamicFiltersProps {
  filterConfig: FilterFieldConfig[];
  onFilter: (filters: FilterRecord) => void;
  /** 외부 주입 값 — URL ?date= 등으로 부모가 특정 필드를 강제할 때 내부 필터 상태에 병합한다.
   *  표시 동기화 전용 (onFilter 는 호출하지 않음 — 부모가 이미 자체 상태로 fetch 중). */
  valueOverrides?: FilterRecord;
  /** 모바일(<1024px)에서 필터 카드를 기본 접힘으로 표시할지 여부. 기본값 true.
   *  false 로 지정하면 모바일에서도 항상 펼침(기존 동작). */
  collapsibleOnMobile?: boolean;
}

// date-range 는 날짜 단위 의미라 from 을 자정으로 내린다. 현재 시각(예: 14:32)을 그대로 쓰면
// 소비처가 `parseISO(createdAt.slice(0,10))`(= 자정) 과 비교할 때 오늘 등록분이 구간 밖으로
// 밀려나, 날짜를 안 건드리고 검색만 눌러도 오늘 자료가 사라진다.
const createDefaultDateRange = () => {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date();
  to.setDate(to.getDate() + 1);
  return { from, to };
};

const getInitialState = (config: FilterFieldConfig[]) => {
  const initialState: FilterRecord = {};
  config.forEach((field) => {
    if (field.defaultValue) {
      initialState[field.name] = field.defaultValue;
    } else {
      switch (field.type) {
        case "text":
          initialState[field.name] = "";
          break;
        case "select":
          initialState[field.name] = "All";
          break;
        case "combobox":
          initialState[field.name] = "";
          break;
        case "date-range":
          initialState[field.name] = createDefaultDateRange();
          break;
        default:
          initialState[field.name] = "";
          break;
      }
    }
  });
  return initialState;
};

export function DynamicFilters({
  filterConfig,
  onFilter,
  valueOverrides,
  collapsibleOnMobile = true,
}: DynamicFiltersProps) {
  const { t } = useLanguage();
  const isMobileView = useIsMobileView();
  const [filters, setFilters] = React.useState<FilterRecord>(() =>
    getInitialState(filterConfig)
  );
  // 접힘 상태 — 초기값 true(펼침). SSR/데스크톱은 항상 true 유지.
  // 모바일이 확인되면 아래 effect 에서 false 로 전환.
  const [open, setOpen] = React.useState(true);

  // 최초 1회: 모바일임이 확인되면 기본 접힘으로 전환.
  const didInitCollapse = React.useRef(false);
  React.useEffect(() => {
    if (isMobileView === undefined || didInitCollapse.current) return;
    didInitCollapse.current = true;
    if (isMobileView && collapsibleOnMobile) {
      setOpen(false);
    }
  }, [isMobileView, collapsibleOnMobile]);

  // 외부 주입 값 동기화 — 내용 기준 key 로 비교해 같은 값 재주입 시 무한 루프 방지.
  // (Date 는 JSON.stringify 가 ISO 문자열로 직렬화 → 내용 변화만 감지.)
  const overridesKey = valueOverrides ? JSON.stringify(valueOverrides) : "";
  // valueOverrides 를 ref 로 추적 — effect dep 은 overridesKey(내용 기반 비교)만 유지하면서
  // 최신 원본 값(Date 객체 포함)을 읽을 수 있다.
  const valueOverridesRef = React.useRef(valueOverrides);
  React.useEffect(() => {
    valueOverridesRef.current = valueOverrides;
  });
  React.useEffect(() => {
    if (!overridesKey) return;
    const latest = valueOverridesRef.current;
    if (!latest) return;
    setFilters((prev) => ({ ...prev, ...latest }));
    // overridesKey 가 valueOverrides 내용 변화를 대표
  }, [overridesKey]);

  const handleValueChange = (name: string, value: FilterValue) => {
    setFilters((prev) => {
      const fieldConfig = filterConfig.find((f) => f.name === name);
      if (fieldConfig?.type === "date-range" && value === undefined) {
        return { ...prev, [name]: { from: undefined, to: undefined } };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleSearch = () => {
    onFilter(filters);
  };

  const handleClear = () => {
    const initialState = getInitialState(filterConfig);
    setFilters(initialState);
    const clearedForOnFilter = { ...initialState };
    // defaultValue 가 지정된 date-range 는 그대로 적용 (예: Schedule next7, Reservation thisMonth).
    // defaultValue 가 없는 date-range 만 빈 범위로 비움.
    filterConfig.forEach((field) => {
      if (field.type === "date-range" && !field.defaultValue) {
        clearedForOnFilter[field.name] = { from: undefined, to: undefined };
      }
    });
    onFilter(clearedForOnFilter);
  };

  const activeFilterCount = Object.entries(filters).reduce((count, [key, value]) => {
    const field = filterConfig.find((f) => f.name === key);
    if (!field) return count;
    if (field.type === "select") return value !== "All" ? count + 1 : count;
    if (field.type === "combobox") return !!value ? count + 1 : count;
    if (field.type === "date-range") {
      const dr = value as { from?: Date; to?: Date } | undefined;
      return !!dr?.from || !!dr?.to ? count + 1 : count;
    }
    return !!value ? count + 1 : count;
  }, 0);
  const hasFilters = activeFilterCount > 0;

  const renderField = (field: FilterFieldConfig, idx: number) => {
    const {
      type,
      name,
      options,
      minWidth = "140px",
    } = field;
    // label/placeholder 가 LangMap 이면 현재 언어로 해석
    const label = typeof field.label === "string" ? field.label : t(field.label);
    const placeholder = field.placeholder === undefined
      ? undefined
      : typeof field.placeholder === "string"
        ? field.placeholder
        : t(field.placeholder);
    const value = filters[name];

    return (
      <div key={`${name}-${idx}`} className="flex-1 space-y-1" style={{ minWidth }}>
        <Label
          htmlFor={name}
          className="text-xs font-medium text-muted-foreground"
        >
          {label}
        </Label>
        {(() => {
          switch (type) {
            case "text":
              return (
                <Input
                  id={name}
                  placeholder={placeholder}
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => handleValueChange(name, e.target.value)}
                  onKeyDown={(e) => {
                    // IME(한글) 조합 중 Enter 는 조합 확정용이므로 검색 트리거 제외.
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      handleSearch();
                    }
                  }}
                  className="h-8 text-sm"
                />
              );
            case "select":
              return (
                <Select
                  value={typeof value === "string" ? value : undefined}
                  onValueChange={(val) => handleValueChange(name, val)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.isArray(options) && options.map((option, idx) => {
                      const optVal = optionValue(option);
                      return (
                        <SelectItem key={`${name}-${optVal}-${idx}`} value={optVal}>
                          {optionLabel(option, t)}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              );
            case "combobox":
              return (
                <ComboboxField
                  name={name}
                  placeholder={placeholder}
                  options={options ?? []}
                  value={value as string}
                  onChange={(v) => handleValueChange(name, v)}
                />
              );
            case "date-range":
              const dateRange = value as { from?: Date; to?: Date };
              const matchedPreset = findMatchedPreset(dateRange, field.presets);
              return (
                <div className="flex items-center gap-1">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "h-8 flex-1 min-w-0 justify-start text-left font-normal text-sm",
                          !dateRange?.from && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                        {dateRange?.from ? (
                          dateRange.to ? (
                            <>
                              {format(dateRange.from, "MM/dd")} ~{" "}
                              {format(dateRange.to, "MM/dd")}
                            </>
                          ) : (
                            format(dateRange.from, "MM/dd/yyyy")
                          )
                        ) : (
                          placeholder || t("common.dynamic-filters.selectPeriod")
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="range"
                        defaultMonth={dateRange?.from}
                        selected={dateRange as DateRange}
                        onSelect={(range) => handleValueChange(name, range)}
                        numberOfMonths={2}
                      />
                    </PopoverContent>
                  </Popover>
                  {field.presets?.length ? (
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      value={matchedPreset}
                      onValueChange={(v) => {
                        if (!v) return;
                        handleValueChange(
                          name,
                          getPresetRange(v as DateRangePresetKey)
                        );
                      }}
                      className="shrink-0"
                      data-testid={`${name}-presets`}
                    >
                      {field.presets.map((p) => (
                        <ToggleGroupItem
                          key={p}
                          value={p}
                          aria-label={t(PRESET_LABEL_MAP[p])}
                          className="h-7 px-1 min-w-0 text-xs font-medium"
                        >
                          {PRESET_SHORT[p]}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  ) : null}
                </div>
              );
            default:
              return null;
          }
        })()}
      </div>
    );
  };

  // 모바일 접힘 레이아웃
  if (isMobileView === true && collapsibleOnMobile) {
    return (
      <Card>
        <CardContent className="p-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="w-full flex items-center gap-2 text-xs font-medium text-foreground"
          >
            <Filter className="h-3.5 w-3.5 shrink-0" />
            <span>{t("common.dynamic-filters.filters")}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold h-4 min-w-4 px-1 leading-none tabular-nums">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 ml-auto shrink-0 transition-transform duration-200",
                open && "rotate-180"
              )}
            />
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-200 ease-out",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <div className="overflow-hidden">
              <div className="flex flex-wrap items-end gap-2 pt-2">
                {filterConfig.map((field, idx) => renderField(field, idx))}
                <div className="flex items-center gap-1.5">
                  <Button onClick={handleSearch} size="sm" className="h-8 text-sm">
                    <Search className="mr-1.5 h-3.5 w-3.5" />
                    {t("common.dynamic-filters.search")}
                  </Button>
                  {hasFilters && (
                    <Button
                      onClick={handleClear}
                      variant="ghost"
                      size="sm"
                      className="h-8 text-sm"
                    >
                      {t("common.dynamic-filters.clear")}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 데스크톱: 기존 마크업 그대로(변경 없음)
  return (
    <Card>
      <CardContent className="p-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>{t("common.dynamic-filters.filters")}</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {filterConfig.map((field, idx) => renderField(field, idx))}
            <div className="flex items-center gap-1.5">
              <Button onClick={handleSearch} size="sm" className="h-8 text-sm">
                <Search className="mr-1.5 h-3.5 w-3.5" />
                {t("common.dynamic-filters.search")}
              </Button>
              {hasFilters && (
                <Button
                  onClick={handleClear}
                  variant="ghost"
                  size="sm"
                  className="h-8 text-sm"
                >
                  {t("common.dynamic-filters.clear")}
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface ComboboxFieldProps {
  name: string;
  placeholder?: string;
  options: readonly FilterOption[];
  value: string;
  onChange: (v: string) => void;
}

function ComboboxField({
  name,
  placeholder,
  options,
  value,
  onChange,
}: ComboboxFieldProps) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  // FilterOption(string | LangMap) → { value, label } 정규화. 기존 string[] 입력은
  // value === label 이라 렌더·검색 동작이 그대로 유지된다.
  const normalizedOptions = options.map((o) => ({
    value: optionValue(o),
    label: optionLabel(o, t),
  }));
  const q = query.trim().toLowerCase();
  const filtered = q
    ? normalizedOptions.filter((o) => o.label.toLowerCase().includes(q))
    : normalizedOptions;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={name}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-8 w-full justify-between text-sm font-normal"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || placeholder || t("common.dynamic-filters.select")}
          </span>
          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0"
        align="start"
        style={{ width: "var(--radix-popover-trigger-width)" }}
      >
        <div className="p-2 border-b border-border">
          <Input
            placeholder={t("common.dynamic-filters.search_2")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 text-sm"
            autoFocus
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          <button
            type="button"
            className={cn(
              "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between text-muted-foreground",
              !value && "bg-accent/50"
            )}
            onClick={() => {
              onChange("");
              setQuery("");
              setOpen(false);
            }}
          >
            <span>{t("common.dynamic-filters.allOption")}</span>
            {!value && <Check className="h-3.5 w-3.5" />}
          </button>
          {filtered.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              {t("common.dynamic-filters.noMatches")}
            </div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={cn(
                  "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between",
                  value === opt.value && "bg-accent"
                )}
                onClick={() => {
                  onChange(opt.value);
                  setQuery("");
                  setOpen(false);
                }}
              >
                <span className="truncate">{opt.label}</span>
                {value === opt.value && (
                  <Check className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
