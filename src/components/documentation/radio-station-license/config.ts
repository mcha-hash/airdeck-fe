"use client";

import { RadioTower } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 무선국 허가증 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const radioStationLicenseConfig: DocumentPanelConfig = {
  docType: "radio-station-license",
  keyField: "registrationNo",
  icon: RadioTower,
  title: { ko: "무선국 허가증", en: "Radio Station License" },
  badgeLabel: { ko: "무선국 허가증", en: "Radio License" },
  emptyMessage: {
    ko: "무선국 허가증 없음",
    en: "No radio station licenses found",
  },
  noSelectionMessage: {
    ko: "선택된 무선국 허가증 없음",
    en: "No radio station license selected",
  },
  deleteTitle: { ko: "무선국 허가증 삭제", en: "Delete Radio Station License" },
  deleteDescription: {
    ko: "다음 무선국 허가증을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    en: "Delete the following radio station license? This action cannot be undone.",
  },
  masterFilterLabel: { ko: "등록번호 / 모델", en: "Reg No / Model" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "RS-...",
  codeColumnLabel: { ko: "등록번호", en: "Reg No" },
  primaryColumnLabel: { ko: "모델", en: "Model" },
  secondaryColumnLabel: { ko: "제조사", en: "Manufacturer" },
};
