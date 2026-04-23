"use client";

import {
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
      label: "Keyword",
      placeholder: "제목/소스테이블/사용자",
    },
    {
      type: "select",
      name: "severity",
      label: "Severity",
      options: ["All", "INFO", "WARNING", "ERROR", "CRITICAL", "DEBUG"],
      minWidth: "120px",
    },
    {
      type: "select",
      name: "eventCategory",
      label: "Category",
      options: ["All", ...categories],
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
