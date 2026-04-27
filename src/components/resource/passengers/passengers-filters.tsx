"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface PassengerFilterValues {
  keyword?: string;
  status?: string;
}

interface PassengersFiltersProps {
  onFilter: (filters: PassengerFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "이름 / 연락처", en: "Name / Phone" },
  },
  {
    type: "select",
    name: "status",
    label: { ko: "상태", en: "Status" },
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function PassengersFilters({ onFilter }: PassengersFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
