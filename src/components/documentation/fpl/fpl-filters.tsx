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
    label: { ko: "운항 기간", en: "Date Period" },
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
    placeholder: "FPL_...",
    minWidth: "160px",
  },
];

export function FplFilters({ onFilter }: FplFiltersProps) {
  return (
    <DynamicFilters filterConfig={fplFilterConfig} onFilter={onFilter} />
  );
}
