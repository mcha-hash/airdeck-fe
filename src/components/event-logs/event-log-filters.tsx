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
      label: { ko: "키워드", en: "Keyword" },
      placeholder: { ko: "제목/소스테이블/사용자", en: "Title/source table/user" },
    },
    {
      type: "select",
      name: "severity",
      label: { ko: "심각도", en: "Severity" },
      options: [ALL_OPTION, "INFO", "WARNING", "ERROR", "CRITICAL", "DEBUG"],
      minWidth: "120px",
    },
    {
      type: "select",
      name: "eventCategory",
      label: { ko: "카테고리", en: "Category" },
      options: [ALL_OPTION, ...categories],
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
