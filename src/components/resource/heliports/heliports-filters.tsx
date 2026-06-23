"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { HELIPORT_STATUS } from "@/lib/status";

export interface HeliportFilterValues {
  keyword?: string;
  status?: string;
}

interface HeliportsFiltersProps {
  onFilter: (filters: HeliportFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "코드 / 이름 / 지역", en: "Code / Name / Region" },
  },
  {
    type: "select",
    name: "status",
    label: { ko: "상태", en: "Status" },
    options: ["All", ...Object.keys(HELIPORT_STATUS)],
    minWidth: "120px",
  },
];

export function HeliportsFilters({ onFilter }: HeliportsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
