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
    label: { key: "documentation.daily-flight-log.daily-flight-log-filters.label" },
    placeholder: { key: "documentation.daily-flight-log.daily-flight-log-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: { key: "documentation.daily-flight-log.daily-flight-log-filters.label_2" },
    placeholder: "Captain Kang...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "route",
    label: { key: "documentation.daily-flight-log.daily-flight-log-filters.label_3" },
    placeholder: "Gimpo (GMP)...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "modifier",
    label: { key: "documentation.daily-flight-log.daily-flight-log-filters.label_4" },
    placeholder: "Kim Admin...",
    minWidth: "140px",
  },
];

export function DailyFlightLogFilters({ onFilter }: DailyFlightLogFiltersProps) {
  return (
    <DynamicFilters filterConfig={dailyFlightLogFilterConfig} onFilter={onFilter} />
  );
}
