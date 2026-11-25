"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface VipTypeFilterValues {
  keyword?: string;
}

interface VipTypeFiltersProps {
  onFilter: (filters: VipTypeFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.vip-types.vip-type-filters.label" },
    placeholder: { key: "resource.vip-types.vip-type-filters.placeholder" },
  },
];

export function VipTypeFilters({ onFilter }: VipTypeFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
