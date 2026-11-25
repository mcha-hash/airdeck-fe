"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { HELIPORT_STATUS } from "@/lib/status";
import { CATEGORY_META } from "./heliport-category-badge";
import { L } from "@/lib/i18n/common";

export interface HeliportFilterValues {
  keyword?: string;
  status?: string;
  heliportType?: string;
}

interface HeliportsFiltersProps {
  onFilter: (filters: HeliportFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.heliports.heliports-filters.label" },
    placeholder: { key: "resource.heliports.heliports-filters.placeholder" },
  },
  {
    type: "select",
    name: "heliportType",
    label: { key: "resource.heliports.heliports-filters.label_2" },
    options: [ALL_OPTION, ...Object.keys(CATEGORY_META)],
    minWidth: "130px",
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(HELIPORT_STATUS)],
    minWidth: "120px",
  },
];

export function HeliportsFilters({ onFilter }: HeliportsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
