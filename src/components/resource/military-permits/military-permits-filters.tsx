"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface MilitaryPermitFilterValues {
  keyword?: string;
}

interface MilitaryPermitsFiltersProps {
  onFilter: (filters: MilitaryPermitFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "허가번호 / 발급부대", en: "Permit No / Authority" },
  },
];

export function MilitaryPermitsFilters({ onFilter }: MilitaryPermitsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
