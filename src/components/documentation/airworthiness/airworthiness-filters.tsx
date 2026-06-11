"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface AirworthinessFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// 감항증명서는 aircraft(기단) 단위 — logbook 과 동일 필터 구조.
const airworthinessFilterConfig: FilterFieldConfig[] = [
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
    placeholder: "AC-...",
    minWidth: "160px",
  },
];

export function AirworthinessFilters({ onFilter }: AirworthinessFiltersProps) {
  return (
    <DynamicFilters
      filterConfig={airworthinessFilterConfig}
      onFilter={onFilter}
    />
  );
}
