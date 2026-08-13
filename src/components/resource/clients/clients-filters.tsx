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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "회사명 / 대표자 / 사업자번호", en: "Company / CEO / Biz No." },
  },
  {
    type: "select",
    name: "category",
    label: { ko: "카테고리", en: "Category" },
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
