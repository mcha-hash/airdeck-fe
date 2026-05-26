"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface LogbookFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// logbook 은 crew(pilot) 단위 — schedule 필터 대신 crew(사번/이름) 검색.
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
    name: "crew",
    label: { ko: "사번 / 성명", en: "Emp No / Name" },
    placeholder: "EMP-...",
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
