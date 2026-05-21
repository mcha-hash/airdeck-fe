"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface FlightExperienceRetentionFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const filterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { ko: "날짜 기간", en: "Date Period" },
    placeholder: { ko: "날짜 선택", en: "Select date" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "employeeNo",
    label: { ko: "사번", en: "Employee No" },
    placeholder: "P001 / C002 ...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "crewName",
    label: { ko: "크루 이름", en: "Crew Name" },
    placeholder: { ko: "이름 검색", en: "Search by name" },
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { ko: "파일명", en: "Filename" },
    placeholder: "retention-...",
    minWidth: "160px",
  },
];

export function FlightExperienceRetentionFilters({ onFilter }: FlightExperienceRetentionFiltersProps) {
  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
