"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface ClientFilterValues {
  keyword?: string;
  status?: string;
}

interface ClientsFiltersProps {
  onFilter: (filters: ClientFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: "Keyword",
    placeholder: "회사명 / 대표자 / 사업자번호",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function ClientsFilters({ onFilter }: ClientsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
