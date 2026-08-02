"use client";

import { MapPinCheck } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 장외 이착륙장 허가 — 헬리포트(heliportCode) 단위. sync-api 2026-07-30 신규.
// 문서 5종 중 유일하게 heliportCode 를 PK 로 쓰는 타입 (getDocumentKeyField 신규 축).
export const offAirportLandingPermitConfig: DocumentPanelConfig = {
  docType: "off-airport-landing-permit",
  keyField: "heliportCode",
  icon: MapPinCheck,
  title: { ko: "장외 이착륙장 허가", en: "Off-Airport Landing Permit" },
  badgeLabel: { ko: "장외 허가", en: "Off-Airport Permit" },
  emptyMessage: {
    ko: "장외 이착륙장 허가 없음",
    en: "No heliport landing permits found",
  },
  noSelectionMessage: {
    ko: "선택된 장외 이착륙장 허가 없음",
    en: "No heliport landing permit selected",
  },
  deleteTitle: {
    ko: "장외 이착륙장 허가 삭제",
    en: "Delete Heliport Landing Permit",
  },
  deleteDescription: {
    ko: "다음 장외 이착륙장 허가를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    en: "Delete the following heliport landing permit? This action cannot be undone.",
  },
  masterFilterLabel: { ko: "코드 / 명칭", en: "Code / Name" },
  masterFilterPlaceholder: "RK...",
  filenamePlaceholder: "HP-...",
  codeColumnLabel: { ko: "헬리포트 코드", en: "Heliport Code" },
  primaryColumnLabel: { ko: "명칭", en: "Name" },
  secondaryColumnLabel: { ko: "지역", en: "Region" },
};
