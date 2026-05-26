"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface FlightExperienceCertificateFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// 2026-05-26 BE PK 가 employeeNo 로 바뀐 후 crew 단위 grouping — schedule 필터 제거, crew 검색.
const filterConfig: FilterFieldConfig[] = [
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
    placeholder: "experience-cert-...",
    minWidth: "160px",
  },
];

export function FlightExperienceCertificateFilters({
  onFilter,
}: FlightExperienceCertificateFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
