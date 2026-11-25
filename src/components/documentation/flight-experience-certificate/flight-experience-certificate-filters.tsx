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
    label: { key: "documentation.flight-experience-certificate.flight-experience-certificate-filters.label" },
    placeholder: { key: "documentation.flight-experience-certificate.flight-experience-certificate-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: { key: "documentation.flight-experience-certificate.flight-experience-certificate-filters.label_2" },
    placeholder: "EMP-...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.flight-experience-certificate.flight-experience-certificate-filters.label_3" },
    placeholder: "experience-cert-...",
    minWidth: "160px",
  },
];

export function FlightExperienceCertificateFilters({
  onFilter,
}: FlightExperienceCertificateFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
