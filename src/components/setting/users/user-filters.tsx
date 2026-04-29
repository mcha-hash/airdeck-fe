"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";
import { useRoleList } from "@/services/role";

interface UserFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

export function UserFilters({ onFilter }: UserFiltersProps) {
  const { data: roles } = useRoleList();

  const roleOptions = [
    "All",
    ...((roles ?? []).map((r) => r.userId).filter(Boolean) as string[]),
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
      name: "userId",
      label: "User ID",
      placeholder: "Search user ID",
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
