"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import type { Passenger } from "@/types/mock-types";

interface PassengersFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const passengerGroups: readonly Passenger["group"][] = ["internal", "external"];
const allPassengerGroups = ["All", ...passengerGroups] as const;

const passengersFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "name",
    label: "Passenger Name",
    placeholder: "e.g., John Kim",
  },
  {
    type: "text",
    name: "company",
    label: "Company",
    placeholder: "e.g., Samsung",
  },
  {
    type: "select",
    name: "group",
    label: "Group",
    options: allPassengerGroups,
    minWidth: "120px",
  },
];

export function PassengersFilters({ onFilter }: PassengersFiltersProps) {
  return (
    <DynamicFilters filterConfig={passengersFilterConfig} onFilter={onFilter} />
  );
}
