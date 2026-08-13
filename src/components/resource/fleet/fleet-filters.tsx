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
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "등록번호 / 기종 / 제조사", en: "Reg. No. / Model / Manufacturer" },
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
    label: { ko: "기체 타입", en: "Aircraft Type" },
    options: [ALL_OPTION, ...Object.keys(AIRCRAFT_TYPE)],
    minWidth: "130px",
  },
];

export function FleetFilters({ onFilter }: FleetFiltersProps) {
  return <DynamicFilters filterConfig={fleetFilterConfig} onFilter={onFilter} />;
}
