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
    label: "Keyword",
    placeholder: "이름 / 연락처",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function PassengersFilters({ onFilter }: PassengersFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
