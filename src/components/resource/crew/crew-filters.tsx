"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { CREW_ROLE, CREW_STATUS, MISSION_TYPE } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface CrewFilterValues {
  keyword?: string;
  status?: string;
  crewRole?: string;
  mission?: string;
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
    options: [ALL_OPTION, ...Object.keys(CREW_ROLE)],
    minWidth: "120px",
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(CREW_STATUS)],
    minWidth: "120px",
  },
  {
    type: "select",
    name: "mission",
    label: { ko: "임무", en: "Mission" },
    options: [ALL_OPTION, ...Object.keys(MISSION_TYPE)],
    minWidth: "120px",
  },
];

export function CrewFilters({ onFilter }: CrewFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
