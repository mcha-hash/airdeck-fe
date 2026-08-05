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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "헬리포트 / 허가번호", en: "Heliport / Clearance No" },
  },
  {
    type: "select",
    name: "status",
    label: { ko: "만료 상태", en: "Expiry Status" },
    options: [ALL_OPTION, "EXPIRED", "EXPIRING", "VALID"],
    minWidth: "140px",
  },
];

export function HeliportClearancesFilters({
  onFilter,
}: HeliportClearancesFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
