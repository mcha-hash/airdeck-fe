"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

export interface CrewFilterValues {
  keyword?: string;
  status?: string;
  crewRole?: string;
}

interface CrewFiltersProps {
  onFilter: (filters: CrewFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: "Keyword",
    placeholder: "이름 / 사번",
  },
  {
    type: "select",
    name: "crewRole",
    label: "Role",
    options: ["All", "PIC", "SIC", "CABIN"],
    minWidth: "120px",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function CrewFilters({ onFilter }: CrewFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
