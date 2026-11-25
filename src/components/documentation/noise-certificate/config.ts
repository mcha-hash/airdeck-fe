"use client";

import { Volume2 } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 소음증명서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const noiseCertificateConfig: DocumentPanelConfig = {
  docType: "noise-certificate",
  keyField: "registrationNo",
  icon: Volume2,
  title: { key: "documentation.noise-certificate.config.title" },
  badgeLabel: { key: "documentation.noise-certificate.config.badgeLabel" },
  emptyMessage: { key: "documentation.noise-certificate.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.noise-certificate.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.noise-certificate.config.deleteTitle" },
  deleteDescription: { key: "documentation.noise-certificate.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.noise-certificate.config.masterFilterLabel" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "NC-...",
  codeColumnLabel: { key: "documentation.noise-certificate.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.noise-certificate.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.noise-certificate.config.secondaryColumnLabel" },
};
