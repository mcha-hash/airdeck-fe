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
    label: "Keyword",
    placeholder: "등록번호 / 기종 / 제조사",
  },
];

export function FleetFilters({ onFilter }: FleetFiltersProps) {
  return <DynamicFilters filterConfig={fleetFilterConfig} onFilter={onFilter} />;
}
