"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

interface CrewScheduleFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const crewRoles = ["All", "pic", "sic", "crew"] as const;

const crewFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "name",
    label: "Crew Name",
    placeholder: "Name",
  },
  {
    type: "text",
    name: "employeeId",
    label: "Employee ID",
    placeholder: "Employee ID",
  },
  {
    type: "select",
    name: "role",
    label: "Role",
    options: crewRoles,
    minWidth: "120px",
  },
];

export function CrewScheduleFilters({ onFilter }: CrewScheduleFiltersProps) {
  return <DynamicFilters filterConfig={crewFilterConfig} onFilter={onFilter} />;
}
