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
      label: { ko: "이름", en: "User Name" },
      placeholder: { ko: "이름 검색", en: "Search name" },
    },
    {
      type: "text",
      name: "userId",
      label: { ko: "사용자 ID", en: "User ID" },
      placeholder: { ko: "사용자 ID 검색", en: "Search user ID" },
    },
    {
      type: "select",
      name: "role",
      label: { ko: "역할", en: "Role" },
      options: roleOptions,
      minWidth: "140px",
    },
  ];

  return <DynamicFilters filterConfig={userFilterConfig} onFilter={onFilter} />;
}
