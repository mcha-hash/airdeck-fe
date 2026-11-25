"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface FplFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

// FPL 문서 list (PDF) 기준 필터 — Document 모델 에는 flightRules 가 없으므로
// 운항일·스케줄 번호·비행장·파일명 4종으로 구성. (briefing 패널과 동일 패턴)
const fplFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.fpl.fpl-filters.label" },
    placeholder: { key: "documentation.fpl.fpl-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "scheduleNo",
    label: { key: "documentation.fpl.fpl-filters.label_2" },
    placeholder: "SCH-2026-...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "aerodrome",
    label: { key: "documentation.fpl.fpl-filters.label_3" },
    placeholder: "RKSS / RKPC...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.fpl.fpl-filters.label_4" },
    placeholder: "FPL_...",
    minWidth: "160px",
  },
];

export function FplFilters({ onFilter }: FplFiltersProps) {
  return (
    <DynamicFilters filterConfig={fplFilterConfig} onFilter={onFilter} />
  );
}
