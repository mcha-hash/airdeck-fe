"use client";

import { Gauge } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 운용한계지정서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const operatingLimitationsConfig: DocumentPanelConfig = {
  docType: "operating-limitations",
  keyField: "registrationNo",
  icon: Gauge,
  title: { ko: "운용한계지정서", en: "Operating Limitations" },
  badgeLabel: { ko: "운용한계", en: "Op. Limitations" },
  emptyMessage: {
    ko: "운용한계지정서 없음",
    en: "No operating limitations found",
  },
  noSelectionMessage: {
    ko: "선택된 운용한계지정서 없음",
    en: "No operating limitations selected",
  },
  deleteTitle: {
    ko: "운용한계지정서 삭제",
    en: "Delete Operating Limitations",
  },
  deleteDescription: {
    ko: "다음 운용한계지정서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    en: "Delete the following operating limitations? This action cannot be undone.",
  },
  masterFilterLabel: { ko: "등록번호 / 모델", en: "Reg No / Model" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "OL-...",
  codeColumnLabel: { ko: "등록번호", en: "Reg No" },
  primaryColumnLabel: { ko: "모델", en: "Model" },
  secondaryColumnLabel: { ko: "제조사", en: "Manufacturer" },
};
