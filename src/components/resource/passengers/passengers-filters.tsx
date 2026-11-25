"use client";

import * as React from "react";
import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { PASSENGER_STATUS } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface PassengerFilterValues {
  keyword?: string;
  status?: string;
  companyName?: string;
}

interface PassengersFiltersProps {
  onFilter: (filters: PassengerFilterValues) => void;
  companyOptions?: readonly string[];
}

export function PassengersFilters({
  onFilter,
  companyOptions = [],
}: PassengersFiltersProps) {
  const config: FilterFieldConfig[] = React.useMemo(
    () => [
      {
        type: "text",
        name: "keyword",
        label: { key: "resource.passengers.passengers-filters.label" },
        placeholder: { key: "resource.passengers.passengers-filters.placeholder" },
      },
      {
        type: "combobox",
        name: "companyName",
        label: { key: "resource.passengers.passengers-filters.label_2" },
        placeholder: { key: "resource.passengers.passengers-filters.placeholder_2" },
        options: companyOptions,
        minWidth: "160px",
      },
      {
        type: "select",
        name: "status",
        label: L.status,
        options: [ALL_OPTION, ...Object.keys(PASSENGER_STATUS)],
        minWidth: "120px",
      },
    ],
    [companyOptions]
  );

  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
