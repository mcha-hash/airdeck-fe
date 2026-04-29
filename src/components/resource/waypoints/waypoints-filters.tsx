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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "코드 / 이름 / 좌표", en: "Code / Name / Coords" },
  },
];

export function WaypointsFilters({ onFilter }: WaypointsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
