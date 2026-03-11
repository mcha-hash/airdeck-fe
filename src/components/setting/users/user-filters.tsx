"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";

interface UserFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const userRoles = ["All", "Administrator", "Dispatcher", "Pilot", "Manager"] as const;

const userFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "name",
    label: "User Name",
    placeholder: "Search name",
  },
  {
    type: "text",
    name: "username",
    label: "Username",
    placeholder: "Search username",
  },
  {
    type: "select",
    name: "role",
    label: "Role",
    options: userRoles,
    minWidth: "140px",
  },
];

export function UserFilters({ onFilter }: UserFiltersProps) {
  return <DynamicFilters filterConfig={userFilterConfig} onFilter={onFilter} />;
}
