"use client";

import * as React from "react";
import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

interface ReservationFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
  companyOptions?: readonly string[];
  contractNoOptions?: readonly string[];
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

export function ReservationFilters({
  onFilter,
  companyOptions = [],
  contractNoOptions = [],
}: ReservationFiltersProps) {
  const reservationFilterConfig: FilterFieldConfig[] = React.useMemo(
    () => [
      {
        type: "combobox",
        name: "contractNo",
        label: "Contract No.",
        placeholder: "Select contract",
        options: contractNoOptions,
        minWidth: "160px",
      },
      {
        type: "combobox",
        name: "companyName",
        label: "Company",
        placeholder: "Select company",
        options: companyOptions,
        minWidth: "160px",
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
    ],
    [companyOptions, contractNoOptions]
  );

  return (
    <DynamicFilters filterConfig={reservationFilterConfig} onFilter={onFilter} />
  );
}
