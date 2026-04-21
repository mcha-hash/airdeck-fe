"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { useRoleList } from "@/services/role";

interface UserFiltersProps {
  onFilter: (filters: Record<string, string>) => void;
}

export function UserFilters({ onFilter }: UserFiltersProps) {
  const { data: roles } = useRoleList();

  const roleOptions = [
    "All",
    ...((roles ?? []).map((r) => r.name).filter(Boolean) as string[]),
  ];

  const userFilterConfig: FilterFieldConfig[] = [
    {
      type: "text",
      name: "fullName",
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
      options: roleOptions,
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={userFilterConfig} onFilter={onFilter} />;
}
