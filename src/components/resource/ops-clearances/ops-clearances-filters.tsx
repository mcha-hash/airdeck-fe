"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { OPS_CLEARANCE_STATUS } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface OpsClearanceFilterValues {
  keyword?: string;
  status?: string;
}

interface OpsClearancesFiltersProps {
  onFilter: (filters: OpsClearanceFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.ops-clearances.ops-clearances-filters.label" },
    placeholder: { key: "resource.ops-clearances.ops-clearances-filters.placeholder" },
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(OPS_CLEARANCE_STATUS)],
    minWidth: "120px",
  },
];

export function OpsClearancesFilters({ onFilter }: OpsClearancesFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
