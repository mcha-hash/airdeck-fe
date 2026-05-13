"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface DailyFlightLogFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const dailyFlightLogFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { ko: "날짜 기간", en: "Date Period" },
    placeholder: { ko: "날짜 선택", en: "Select date" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: { ko: "PIC / SIC", en: "PIC / SIC" },
    placeholder: "Captain Kang...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "route",
    label: { ko: "경로", en: "Route" },
    placeholder: "Gimpo (GMP)...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "modifier",
    label: { ko: "담당자", en: "Modifier" },
    placeholder: "Kim Admin...",
    minWidth: "140px",
  },
];

export function DailyFlightLogFilters({ onFilter }: DailyFlightLogFiltersProps) {
  return (
    <DynamicFilters filterConfig={dailyFlightLogFilterConfig} onFilter={onFilter} />
  );
}
