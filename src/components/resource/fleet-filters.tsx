"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import type { Aircraft } from "@/types/mock-types";

interface FleetFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const aircraftStatuses: readonly Aircraft["status"][] = [
  "available",
  "in-flight",
  "maintenance",
  "grounded",
];
const allAircraftStatuses = ["All", ...aircraftStatuses] as const;

const fleetFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "registrationMark",
    label: "Registration Mark",
    placeholder: "e.g., HL9201",
  },
  {
    type: "text",
    name: "model",
    label: "Model",
    placeholder: "e.g., AW139",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: allAircraftStatuses,
    minWidth: "120px",
  },
  {
    type: "text",
    name: "homeBase",
    label: "Home Base",
    placeholder: "e.g., GMP",
  },
];

export function FleetFilters({ onFilter }: FleetFiltersProps) {
  return <DynamicFilters filterConfig={fleetFilterConfig} onFilter={onFilter} />;
}
