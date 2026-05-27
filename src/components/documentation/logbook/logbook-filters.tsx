"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface LogbookFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// logbook 은 aircraft(기단) 단위 — schedule 필터 대신 등록번호/모델 검색. (BE v0.61.2 부터 pilot → aircraft 전환)
const logbookFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { ko: "등록 기간", en: "Created Period" },
    placeholder: { ko: "날짜 선택", en: "Select date" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "aircraft",
    label: { ko: "등록번호 / 모델", en: "Reg No / Model" },
    placeholder: "HL...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { ko: "파일명", en: "Filename" },
    placeholder: "LOGBOOK-...",
    minWidth: "160px",
  },
];

export function LogbookFilters({ onFilter }: LogbookFiltersProps) {
  return (
    <DynamicFilters filterConfig={logbookFilterConfig} onFilter={onFilter} />
  );
}
