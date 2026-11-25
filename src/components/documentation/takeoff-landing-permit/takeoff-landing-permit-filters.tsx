"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface TakeoffLandingPermitFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const filterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.takeoff-landing-permit.takeoff-landing-permit-filters.label" },
    placeholder: { key: "documentation.takeoff-landing-permit.takeoff-landing-permit-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "scheduleNo",
    label: { key: "documentation.takeoff-landing-permit.takeoff-landing-permit-filters.label_2" },
    placeholder: "SCH-2026-...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "aerodrome",
    label: { key: "documentation.takeoff-landing-permit.takeoff-landing-permit-filters.label_3" },
    placeholder: "RKSS / RKPC...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.takeoff-landing-permit.takeoff-landing-permit-filters.label_4" },
    placeholder: "permit-...",
    minWidth: "160px",
  },
];

export function TakeoffLandingPermitFilters({ onFilter }: TakeoffLandingPermitFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
