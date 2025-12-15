"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import type { Heliport } from "@/types/mock-types";

interface HeliportsFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

const heliportTypes: readonly Heliport["type"][] = [
  "heliport",
  "hospital",
  "private",
  "offshore",
];
const allHeliportTypes = ["All", ...heliportTypes] as const;

const heliportsFilterConfig: FilterFieldConfig[] = [
  {
    type: "text",
    name: "name",
    label: "Heliport Name",
    placeholder: "e.g., Jamsil",
  },
  {
    type: "text",
    name: "code",
    label: "Heliport Code",
    placeholder: "e.g., RKTP",
  },
  {
    type: "text",
    name: "location",
    label: "Location",
    placeholder: "e.g., Seoul",
  },
  {
    type: "select",
    name: "type",
    label: "Type",
    options: allHeliportTypes,
    minWidth: "120px",
  },
];

export function HeliportsFilters({ onFilter }: HeliportsFiltersProps) {
  return (
    <DynamicFilters filterConfig={heliportsFilterConfig} onFilter={onFilter} />
  );
}
