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
    label: "Date Period",
    placeholder: "Select date",
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: "PIC / SIC",
    placeholder: "Captain Kang...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "route",
    label: "Route",
    placeholder: "Gimpo (GMP)...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "modifier",
    label: "Modifier",
    placeholder: "Kim Admin...",
    minWidth: "140px",
  },
];

export function DailyFlightLogFilters({ onFilter }: DailyFlightLogFiltersProps) {
  return (
    <DynamicFilters filterConfig={dailyFlightLogFilterConfig} onFilter={onFilter} />
  );
}
