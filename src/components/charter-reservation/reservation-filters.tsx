"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { flightPurposes, permitStatuses } from "../../data/mock-data";

interface ReservationFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const reservationFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "reservationNo",
    label: "Reservation No.",
    placeholder: "RES-2024-001",
  },
  {
    type: "text",
    name: "companyName",
    label: "Company",
    placeholder: "Company name",
  },
  {
    type: "select",
    name: "flightPurpose",
    label: "Purpose",
    options: flightPurposes,
    minWidth: "120px",
  },
  {
    type: "select",
    name: "permitStatus",
    label: "Status",
    options: permitStatuses,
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
