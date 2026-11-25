"use client";

import { Gauge } from "lucide-react";
import type { DocumentPanelConfig } from "@/components/documentation/generic/document-panel-config";

// 운용한계지정서 — 기단(registrationNo) 단위. sync-api 2026-07-30 신규.
export const operatingLimitationsConfig: DocumentPanelConfig = {
  docType: "operating-limitations",
  keyField: "registrationNo",
  icon: Gauge,
  title: { key: "documentation.operating-limitations.config.title" },
  badgeLabel: { key: "documentation.operating-limitations.config.badgeLabel" },
  emptyMessage: { key: "documentation.operating-limitations.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.operating-limitations.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.operating-limitations.config.deleteTitle" },
  deleteDescription: { key: "documentation.operating-limitations.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.operating-limitations.config.masterFilterLabel" },
  masterFilterPlaceholder: "HL...",
  filenamePlaceholder: "OL-...",
  codeColumnLabel: { key: "documentation.operating-limitations.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.operating-limitations.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.operating-limitations.config.secondaryColumnLabel" },
};
