"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import type { Client } from "@/types/mock-types";

interface ClientsFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const contractStatuses: readonly Client["contractStatus"][] = [
  "active",
  "pending",
  "expired",
];
const allContractStatuses = ["All", ...contractStatuses] as const;

const clientsFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "companyName",
    label: "Company Name",
    placeholder: "e.g., Samsung",
  },
  {
    type: "text",
    name: "contactPerson",
    label: "Contact Person",
    placeholder: "e.g., Alex Park",
  },
  {
    type: "select",
    name: "contractStatus",
    label: "Status",
    options: allContractStatuses,
    minWidth: "120px",
  },
];

export function ClientsFilters({ onFilter }: ClientsFiltersProps) {
  return (
    <DynamicFilters filterConfig={clientsFilterConfig} onFilter={onFilter} />
  );
}
