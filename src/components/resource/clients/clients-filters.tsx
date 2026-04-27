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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "회사명 / 대표자 / 사업자번호", en: "Company / CEO / Biz No." },
  },
  {
    type: "select",
    name: "status",
    label: { ko: "상태", en: "Status" },
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function ClientsFilters({ onFilter }: ClientsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
