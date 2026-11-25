"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface LogbookFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// logbook 은 aircraft(기단) 단위 — schedule 필터 대신 등록번호/모델 검색. (BE v0.61.2 부터 pilot → aircraft 전환)
const logbookFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.logbook.logbook-filters.label" },
    placeholder: { key: "documentation.logbook.logbook-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "aircraft",
    label: { key: "documentation.logbook.logbook-filters.label_2" },
    placeholder: "HL...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.logbook.logbook-filters.label_3" },
    placeholder: "LOGBOOK-...",
    minWidth: "160px",
  },
];

export function LogbookFilters({ onFilter }: LogbookFiltersProps) {
  return (
    <DynamicFilters filterConfig={logbookFilterConfig} onFilter={onFilter} />
  );
}
