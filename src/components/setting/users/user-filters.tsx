"use client";

import {
  ALL_OPTION,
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
    ALL_OPTION,
    ...((roles ?? []).map((r) => r.userId).filter(Boolean) as string[]),
  ];

  const userFilterConfig: FilterFieldConfig[] = [
    {
      type: "text",
      name: "fullName",
      label: { key: "setting.users.user-filters.label" },
      placeholder: { key: "setting.users.user-filters.placeholder" },
    },
    {
      type: "text",
      name: "userId",
      label: { key: "setting.users.user-filters.label_2" },
      placeholder: { key: "setting.users.user-filters.placeholder_2" },
    },
    {
      type: "select",
      name: "role",
      label: { key: "setting.users.user-filters.label_3" },
      options: roleOptions,
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={userFilterConfig} onFilter={onFilter} />;
}
