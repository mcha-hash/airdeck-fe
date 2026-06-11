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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "코드 / 이름", en: "Code / Name" },
  },
];

export function VipTypeFilters({ onFilter }: VipTypeFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
