"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

interface ReservationFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

export const reservationStatuses = [
  "All",
  "Requested",
  "Quoting",
  "Quoted",
  "Holding",
  "Confirmed",
  "Canceled",
];

const reservationFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "contractNo",
    label: "Contract No.",
    placeholder: "R-2026-001",
  },
  {
    type: "text",
    name: "companyName",
    label: "Company",
    placeholder: "Company name",
  },
  {
    type: "select",
    name: "status",
    label: "Status",
    options: reservationStatuses,
    minWidth: "120px",
  },
  {
    type: "date-range",
    name: "dateRange",
    label: "Flight Period",
    placeholder: "Select period",
    minWidth: "200px",
  },
];

export function ReservationFilters({ onFilter }: ReservationFiltersProps) {
  return (
    <DynamicFilters filterConfig={reservationFilterConfig} onFilter={onFilter} />
  );
}
