"use client";

import { FileBadge } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 항공기 등록증명서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const registrationCertificateConfig: DocumentPanelConfig = {
  docType: "registration-certificate",
  keyField: "registrationNo",
  icon: FileBadge,
  title: { ko: "등록증명서", en: "Registration Certificate" },
  badgeLabel: { ko: "등록증명서", en: "Registration Cert." },
  emptyMessage: {
    ko: "항공기 등록증명서 없음",
    en: "No registration certificates found",
  },
  noSelectionMessage: {
    ko: "선택된 등록증명서 없음",
    en: "No registration certificate selected",
  },
  deleteTitle: {
    ko: "항공기 등록증명서 삭제",
    en: "Delete Registration Certificate",
  },
  deleteDescription: {
    ko: "다음 항공기 등록증명서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    en: "Delete the following registration certificate? This action cannot be undone.",
  },
  masterFilterLabel: { ko: "등록번호 / 모델", en: "Reg No / Model" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "RC-...",
  codeColumnLabel: { ko: "등록번호", en: "Reg No" },
  primaryColumnLabel: { ko: "모델", en: "Model" },
  secondaryColumnLabel: { ko: "제조사", en: "Manufacturer" },
};
