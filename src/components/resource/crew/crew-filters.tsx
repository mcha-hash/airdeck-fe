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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "이름 / 사번", en: "Name / Employee No." },
  },
  {
    type: "select",
    name: "crewRole",
    label: { ko: "역할", en: "Role" },
    options: ["All", "PIC", "SIC", "CABIN"],
    minWidth: "120px",
  },
  {
    type: "select",
    name: "status",
    label: { ko: "상태", en: "Status" },
    options: ["All", "ACTIVE", "INACTIVE"],
    minWidth: "120px",
  },
];

export function CrewFilters({ onFilter }: CrewFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
