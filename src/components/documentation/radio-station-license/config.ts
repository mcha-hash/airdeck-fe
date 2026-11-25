"use client";

import { RadioTower } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 무선국 허가증 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const radioStationLicenseConfig: DocumentPanelConfig = {
  docType: "radio-station-license",
  keyField: "registrationNo",
  icon: RadioTower,
  title: { key: "documentation.radio-station-license.config.title" },
  badgeLabel: { key: "documentation.radio-station-license.config.badgeLabel" },
  emptyMessage: { key: "documentation.radio-station-license.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.radio-station-license.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.radio-station-license.config.deleteTitle" },
  deleteDescription: { key: "documentation.radio-station-license.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.radio-station-license.config.masterFilterLabel" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "RS-...",
  codeColumnLabel: { key: "documentation.radio-station-license.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.radio-station-license.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.radio-station-license.config.secondaryColumnLabel" },
};
