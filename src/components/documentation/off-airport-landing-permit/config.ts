"use client";

import { MapPinCheck } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 장외 이착륙장 허가 — 헬리포트(heliportCode) 단위. sync-api 2026-07-30 신규.
// 문서 5종 중 유일하게 heliportCode 를 PK 로 쓰는 타입 (getDocumentKeyField 신규 축).
export const offAirportLandingPermitConfig: DocumentPanelConfig = {
  docType: "off-airport-landing-permit",
  keyField: "heliportCode",
  icon: MapPinCheck,
  title: { key: "documentation.off-airport-landing-permit.config.title" },
  badgeLabel: { key: "documentation.off-airport-landing-permit.config.badgeLabel" },
  emptyMessage: { key: "documentation.off-airport-landing-permit.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.off-airport-landing-permit.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.off-airport-landing-permit.config.deleteTitle" },
  deleteDescription: { key: "documentation.off-airport-landing-permit.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.off-airport-landing-permit.config.masterFilterLabel" },
  masterFilterPlaceholder: "RK...",
  filenamePlaceholder: "HP-...",
  codeColumnLabel: { key: "documentation.off-airport-landing-permit.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.off-airport-landing-permit.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.off-airport-landing-permit.config.secondaryColumnLabel" },
};
