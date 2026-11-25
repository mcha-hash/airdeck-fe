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
    label: { key: "documentation.briefing.briefing-filters.label" },
    placeholder: { key: "documentation.briefing.briefing-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "scheduleNo",
    label: { key: "documentation.briefing.briefing-filters.label_2" },
    placeholder: "SCH-2026-...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "aerodrome",
    label: { key: "documentation.briefing.briefing-filters.label_3" },
    placeholder: "RKSS / RKPC...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.briefing.briefing-filters.label_4" },
    placeholder: "briefing-...",
    minWidth: "160px",
  },
];

export function BriefingFilters({ onFilter }: BriefingFiltersProps) {
  return (
    <DynamicFilters filterConfig={briefingFilterConfig} onFilter={onFilter} />
  );
}
