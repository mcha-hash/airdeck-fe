"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { MILITARY_PERMIT_STATUS } from "@/lib/status";
import { L } from "@/lib/i18n/common";

export interface MilitaryPermitFilterValues {
  keyword?: string;
  status?: string;
}

interface MilitaryPermitsFiltersProps {
  onFilter: (filters: MilitaryPermitFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "허가번호 / 발급부대", en: "Permit No / Authority" },
  },
  {
    type: "select",
    name: "status",
    label: L.status,
    options: [ALL_OPTION, ...Object.keys(MILITARY_PERMIT_STATUS)],
    minWidth: "120px",
  },
];

export function MilitaryPermitsFilters({ onFilter }: MilitaryPermitsFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
