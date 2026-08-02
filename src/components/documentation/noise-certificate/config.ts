"use client";

import { Volume2 } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 소음증명서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const noiseCertificateConfig: DocumentPanelConfig = {
  docType: "noise-certificate",
  keyField: "registrationNo",
  icon: Volume2,
  title: { ko: "소음증명서", en: "Noise Certificate" },
  badgeLabel: { ko: "소음증명서", en: "Noise Cert." },
  emptyMessage: { ko: "소음증명서 없음", en: "No noise certificates found" },
  noSelectionMessage: {
    ko: "선택된 소음증명서 없음",
    en: "No noise certificate selected",
  },
  deleteTitle: { ko: "소음증명서 삭제", en: "Delete Noise Certificate" },
  deleteDescription: {
    ko: "다음 소음증명서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    en: "Delete the following noise certificate? This action cannot be undone.",
  },
  masterFilterLabel: { ko: "등록번호 / 모델", en: "Reg No / Model" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "NC-...",
  codeColumnLabel: { ko: "등록번호", en: "Reg No" },
  primaryColumnLabel: { ko: "모델", en: "Model" },
  secondaryColumnLabel: { ko: "제조사", en: "Manufacturer" },
};
