"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface FlightExperienceRetentionFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// crew(employeeNo + 이름) 통합 검색 — certificate 컨벤션과 동일. 단일 텍스트 필드로 사번/한글/영문명 모두 매칭.
const filterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.flight-experience-retention.flight-experience-retention-filters.label" },
    placeholder: { key: "documentation.flight-experience-retention.flight-experience-retention-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "crew",
    label: { key: "documentation.flight-experience-retention.flight-experience-retention-filters.label_2" },
    placeholder: "EMP-...",
    minWidth: "180px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.flight-experience-retention.flight-experience-retention-filters.label_3" },
    placeholder: "retention-...",
    minWidth: "160px",
  },
];

export function FlightExperienceRetentionFilters({
  onFilter,
}: FlightExperienceRetentionFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
