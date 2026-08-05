"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { OPS_CLEARANCE_STATUS } from "@/lib/status";

export interface OpsClearanceFilterValues {
  keyword?: string;
  status?: string;
}

interface OpsClearancesFiltersProps {
  onFilter: (filters: OpsClearanceFilterValues) => void;
}

const config: FilterFieldConfig[] = [
  {
    type: "text",
    name: "keyword",
    label: { ko: "키워드", en: "Keyword" },
    placeholder: { ko: "허가번호 / 승인자 / 스케줄", en: "Clearance No / Approver / Schedule" },
  },
  {
    type: "select",
    name: "status",
    label: { ko: "상태", en: "Status" },
    options: [ALL_OPTION, ...Object.keys(OPS_CLEARANCE_STATUS)],
    minWidth: "120px",
  },
];

export function OpsClearancesFilters({ onFilter }: OpsClearancesFiltersProps) {
  return <DynamicFilters filterConfig={config} onFilter={onFilter} />;
}
