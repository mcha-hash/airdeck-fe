"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface HeliportClearanceFilterValues {
  keyword?: string;
  status?: string;
}

interface HeliportClearancesFiltersProps {
  onFilter: (filters: HeliportClearanceFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.heliport-clearances.heliport-clearances-filters.label" },
    placeholder: { key: "resource.heliport-clearances.heliport-clearances-filters.placeholder" },
  },
  {
    type: "select",
    name: "status",
    label: { key: "resource.heliport-clearances.heliport-clearances-filters.label_2" },
    options: [ALL_OPTION, "EXPIRED", "EXPIRING", "VALID"],
    minWidth: "140px",
  },
];

export function HeliportClearancesFilters({
  onFilter,
}: HeliportClearancesFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
