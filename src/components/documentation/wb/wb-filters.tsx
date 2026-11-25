"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface WbFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const wbFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.wb.wb-filters.label" },
    placeholder: { key: "documentation.wb.wb-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "regMark",
    label: { key: "documentation.wb.wb-filters.label_2" },
    placeholder: "HL9609...",
    minWidth: "140px",
  },
  {
    type: "text",
    name: "status",
    label: { key: "documentation.wb.wb-filters.label_3" },
    placeholder: "WB_...",
    minWidth: "160px",
  },
];

export function WbFilters({ onFilter }: WbFiltersProps) {
  return (
    <DynamicFilters filterConfig={wbFilterConfig} onFilter={onFilter} />
  );
}
