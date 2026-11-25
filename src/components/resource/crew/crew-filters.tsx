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
    label: { key: "resource.crew.crew-filters.label" },
    placeholder: { key: "resource.crew.crew-filters.placeholder" },
  },
  {
    type: "select",
    name: "crewRole",
    label: { key: "resource.crew.crew-filters.label_2" },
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
    label: { key: "resource.crew.crew-filters.label_3" },
    options: [ALL_OPTION, ...Object.keys(MISSION_TYPE)],
    minWidth: "120px",
  },
];

export function CrewFilters({ onFilter }: CrewFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
