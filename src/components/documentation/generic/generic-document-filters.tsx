"use client";

import {
  DynamicFilters,
  type FilterFieldConfig,
  type FilterRecord,
} from "@/components/common/dynamic-filters";
import type { DocumentPanelConfig } from "./document-panel-config";

interface GenericDocumentFiltersProps {
  config: DocumentPanelConfig;
  onFilter: (filters: FilterRecord) => void;
}

// 기단/헬리포트 단위 문서 공용 필터 — 감항증명서·로그북과 동일한 3필드 구조.
export function GenericDocumentFilters({
  config,
  onFilter,
}: GenericDocumentFiltersProps) {
  const filterConfig: FilterFieldConfig[] = [
    {
      type: "date-range",
      name: "dateRange",
      label: { key: "documentation.generic.generic-document-filters.label" },
      placeholder: { key: "documentation.generic.generic-document-filters.placeholder" },
      minWidth: "220px",
    },
    {
      type: "text",
      name: "master",
      label: config.masterFilterLabel,
      placeholder: config.masterFilterPlaceholder,
      minWidth: "180px",
    },
    {
      type: "text",
      name: "filename",
      label: { key: "documentation.generic.generic-document-filters.label_2" },
      placeholder: config.filenamePlaceholder,
      minWidth: "160px",
    },
  ];

  return <DynamicFilters filterConfig={filterConfig} onFilter={onFilter} />;
}
