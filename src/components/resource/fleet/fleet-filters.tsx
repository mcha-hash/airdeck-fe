"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { FLEET_STATUS, AIRCRAFT_TYPE } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface FleetFilterValues {
  keyword?: string;
  status?: string;
  aircraftType?: string;
}

interface FleetFiltersProps {
  onFilter: (filters: FleetFilterValues) => void;
}

const fleetFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { key: "resource.fleet.fleet-filters.label" },
    placeholder: { key: "resource.fleet.fleet-filters.placeholder" },
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(FLEET_STATUS)],
    minWidth: "120px",
  },
  {
    type: "select",
    name: "aircraftType",
    label: { key: "resource.fleet.fleet-filters.label_2" },
    options: [ALL_OPTION, ...Object.keys(AIRCRAFT_TYPE)],
    minWidth: "130px",
  },
];

export function FleetFilters({ onFilter }: FleetFiltersProps) {
  return <DynamicFilters filterConfig={fleetFilterConfig} onFilter={onFilter} />;
}
