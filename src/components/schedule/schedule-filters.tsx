"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import type { FlightStatus } from "@/types/mock-types";

interface ScheduleFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const flightStatuses: readonly (FlightStatus | "All")[] = [
  "All",
  "planned",
  "confirmed",
  "in-flight",
  "finished",
  "canceled",
  "pending",
];

const scheduleFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "aircraftId",
    label: "Aircraft ID",
    placeholder: "e.g., HL9201",
  },
  {
    type: "text",
    name: "origin",
    label: "Origin",
    placeholder: "e.g., RKSS",
  },
  {
    type: "text",
    name: "destination",
    label: "Destination",
    placeholder: "e.g., RKPC",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: flightStatuses,
    minWidth: "120px",
  },
  {
    type: "date-range",
    name: "dateRange",
    label: "Scheduled Period",
    placeholder: "Select period",
    minWidth: "200px",
  },
];

export function ScheduleFilters({ onFilter }: ScheduleFiltersProps) {
  return (
    <DynamicFilters filterConfig={scheduleFilterConfig} onFilter={onFilter} />
  );
}
