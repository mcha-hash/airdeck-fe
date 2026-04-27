"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface FleetFilterValues {
  keyword?: string;
}

interface FleetFiltersProps {
  onFilter: (filters: FleetFilterValues) => void;
}

const fleetFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "등록번호 / 기종 / 제조사", en: "Reg. No. / Model / Manufacturer" },
  },
];

export function FleetFilters({ onFilter }: FleetFiltersProps) {
  return <DynamicFilters filterConfig={fleetFilterConfig} onFilter={onFilter} />;
}
