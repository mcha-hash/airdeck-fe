"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface RouteSegmentDefaultFilterValues {
  keyword?: string;
}

interface RouteSegmentDefaultFiltersProps {
  onFilter: (filters: RouteSegmentDefaultFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "출발 / 도착 / 비고", en: "Dep / Arr / Remark" },
  },
];

export function RouteSegmentDefaultFilters({
  onFilter,
}: RouteSegmentDefaultFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
