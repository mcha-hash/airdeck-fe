"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface AirworthinessFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// 감항증명서는 aircraft(기단) 단위 — logbook 과 동일 필터 구조.
const airworthinessFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.airworthiness.airworthiness-filters.label" },
    placeholder: { key: "documentation.airworthiness.airworthiness-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "aircraft",
    label: { key: "documentation.airworthiness.airworthiness-filters.label_2" },
    placeholder: "HL...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.airworthiness.airworthiness-filters.label_3" },
    placeholder: "AC-...",
    minWidth: "160px",
  },
];

export function AirworthinessFilters({ onFilter }: AirworthinessFiltersProps) {
  return (
    <DynamicFilters
      filterConfig={airworthinessFilterConfig}
      onFilter={onFilter}
    />
  );
}
