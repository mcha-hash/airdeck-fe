"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface BriefingFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const briefingFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { ko: "날짜 기간", en: "Date Period" },
    placeholder: { ko: "날짜 선택", en: "Select date" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "scheduleNo",
    label: { ko: "스케줄 번호", en: "Schedule No" },
    placeholder: "SCH-2026-...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "aerodrome",
    label: { ko: "비행장", en: "Aerodrome" },
    placeholder: "RKSS / RKPC...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { ko: "파일명", en: "Filename" },
    placeholder: "briefing-...",
    minWidth: "160px",
  },
];

export function BriefingFilters({ onFilter }: BriefingFiltersProps) {
  return (
    <DynamicFilters filterConfig={briefingFilterConfig} onFilter={onFilter} />
  );
}
