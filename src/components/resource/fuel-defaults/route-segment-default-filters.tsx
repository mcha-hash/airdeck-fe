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
    label: { key: "resource.fuel-defaults.route-segment-default-filters.label" },
    placeholder: { key: "resource.fuel-defaults.route-segment-default-filters.placeholder" },
  },
];

export function RouteSegmentDefaultFilters({
  onFilter,
}: RouteSegmentDefaultFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
