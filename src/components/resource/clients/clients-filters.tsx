"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { COMPANY_CATEGORY, COMPANY_STATUS } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface ClientFilterValues {
  keyword?: string;
  status?: string;
  category?: string;
}

interface ClientsFiltersProps {
  onFilter: (filters: ClientFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.clients.clients-filters.label" },
    placeholder: { key: "resource.clients.clients-filters.placeholder" },
  },
  {
    type: "select",
    name: "category",
    label: { key: "resource.clients.clients-filters.label_2" },
    options: [ALL_OPTION, ...Object.keys(COMPANY_CATEGORY)],
    minWidth: "130px",
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(COMPANY_STATUS)],
    minWidth: "120px",
  },
];

export function ClientsFilters({ onFilter }: ClientsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
