"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface OpsClearanceFilterValues {
  keyword?: string;
}

interface OpsClearancesFiltersProps {
  onFilter: (filters: OpsClearanceFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "허가번호 / 승인자 / 스케줄", en: "Clearance No / Approver / Schedule" },
  },
];

export function OpsClearancesFilters({ onFilter }: OpsClearancesFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
