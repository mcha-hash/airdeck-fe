"use client";

import { FileBadge } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 항공기 등록증명서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const registrationCertificateConfig: DocumentPanelConfig = {
  docType: "registration-certificate",
  keyField: "registrationNo",
  icon: FileBadge,
  title: { key: "documentation.registration-certificate.config.title" },
  badgeLabel: { key: "documentation.registration-certificate.config.badgeLabel" },
  emptyMessage: { key: "documentation.registration-certificate.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.registration-certificate.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.registration-certificate.config.deleteTitle" },
  deleteDescription: { key: "documentation.registration-certificate.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.registration-certificate.config.masterFilterLabel" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "RC-...",
  codeColumnLabel: { key: "documentation.registration-certificate.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.registration-certificate.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.registration-certificate.config.secondaryColumnLabel" },
};
