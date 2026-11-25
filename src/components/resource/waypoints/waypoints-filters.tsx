"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface WaypointFilterValues {
  keyword?: string;
}

interface WaypointsFiltersProps {
  onFilter: (filters: WaypointFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.waypoints.waypoints-filters.label" },
    placeholder: { key: "resource.waypoints.waypoints-filters.placeholder" },
  },
];

export function WaypointsFilters({ onFilter }: WaypointsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
