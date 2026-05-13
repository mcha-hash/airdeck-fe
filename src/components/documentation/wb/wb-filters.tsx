"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface WbFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const wbFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { ko: "운항 기간", en: "Date Period" },
    placeholder: { ko: "날짜 선택", en: "Select date" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "regMark",
    label: { ko: "등록기호", en: "Reg Mark" },
    placeholder: "HL9609...",
    minWidth: "140px",
  },
  {
    type: "text",
    name: "status",
    label: { ko: "파일명", en: "Filename" },
    placeholder: "WB_...",
    minWidth: "160px",
  },
];

export function WbFilters({ onFilter }: WbFiltersProps) {
  return (
    <DynamicFilters filterConfig={wbFilterConfig} onFilter={onFilter} />
  );
}
