"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface EventLogFilterValues {
  keyword?: string;
  severity?: string;
  eventCategory?: string;
}

interface EventLogFiltersProps {
  onFilter: (filters: EventLogFilterValues) => void;
  categories: string[];
}

export function EventLogFilters({ onFilter, categories }: EventLogFiltersProps) {
  const config: FilterFieldConfig[] = [
    {
      type: "text",
      name: "keyword",
      label: { key: "event-logs.event-log-filters.label" },
      placeholder: { key: "event-logs.event-log-filters.placeholder" },
    },
    {
      type: "select",
      name: "severity",
      label: { key: "event-logs.event-log-filters.label_2" },
      options: [ALL_OPTION, "INFO", "WARNING", "ERROR", "CRITICAL", "DEBUG"],
      minWidth: "120px",
    },
    {
      type: "select",
      name: "eventCategory",
      label: { key: "event-logs.event-log-filters.label_3" },
      options: [ALL_OPTION, ...categories],
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
