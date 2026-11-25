"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface FlightCareerCertificateFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// 2026-05-26 BE PK 가 employeeNo 로 바뀐 후 crew 단위 grouping — schedule 필터 제거, crew 검색.
const filterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.flight-career-certificate.flight-career-certificate-filters.label" },
    placeholder: { key: "documentation.flight-career-certificate.flight-career-certificate-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: { key: "documentation.flight-career-certificate.flight-career-certificate-filters.label_2" },
    placeholder: "EMP-...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.flight-career-certificate.flight-career-certificate-filters.label_3" },
    placeholder: "career-cert-...",
    minWidth: "160px",
  },
];

export function FlightCareerCertificateFilters({
  onFilter,
}: FlightCareerCertificateFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
