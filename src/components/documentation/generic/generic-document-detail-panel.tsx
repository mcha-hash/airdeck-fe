"use client";

import dynamic from "@/lib/dynamic";
import { Calendar, Download, Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { usePdfDocumentBlob } from "@/hooks/use-pdf-document-blob";
import { getDocumentFileUrl } from "@/services/documents";
import {
  getDocCode,
  useDocumentSelection,
  useMasterIndex,
  type DocumentPanelConfig,
} from "./document-panel-config";
import { L } from "@/lib/i18n/common";

// PDF 뷰어는 client-only. 감항증명서/로그북 detail 패널과 동일하게 FplPdfViewer 를 재사용.
const FplPdfViewer = dynamic(
  () =>
    import("@/components/documentation/fpl/fpl-pdf-viewer").then(
      (m) => m.FplPdfViewer,
    ),
  {
    loading: () => (
      <div className="flex items-center justify-center h-full p-8 gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">PDF…</p>
      </div>
    ),
  },
);

interface GenericDocumentDetailPanelProps {
  config: DocumentPanelConfig;
}

export function GenericDocumentDetailPanel({
  config,
}: GenericDocumentDetailPanelProps) {
  const { t } = useLanguage();
  const { selectedDoc } = useDocumentSelection(config.docType);
  const masterIndex = useMasterIndex(config.keyField);

  const Icon = config.icon;
  const code = selectedDoc ? getDocCode(selectedDoc, config.keyField) : undefined;
  const master = code ? masterIndex.get(code) : undefined;

  const pdfUrl = code
    ? getDocumentFileUrl(config.docType, code, selectedDoc?.version)
    : undefined;

  const { blobUrl, loading, errorMsg, onViewerError } = usePdfDocumentBlob(pdfUrl);

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <Icon className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">{t(config.noSelectionMessage)}</p>
          <p className="text-xs">
            {t("documentation.generic.generic-document-detail-panel.selectADocumentFrom")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <div className="flex-none border-b border-border p-4 bg-background">
        <div className="flex flex-wrap items-center justify-between mb-2 gap-2">
          <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
            <Icon className="h-4 w-4 text-primary flex-none" />
            <span className="truncate font-mono">{code ?? "-"}</span>
            {master?.primary && (
              <span className="text-sm text-muted-foreground font-normal truncate">
                {master.primary}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {selectedDoc.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{selectedDoc.version} {t("documentation.generic.generic-document-detail-panel.viewing")}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t(config.badgeLabel)}
            </Badge>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t(L.download)}
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-1.5">
            <Icon className="h-3 w-3" />
            <span className="font-mono">{code ?? "-"}</span>
            {master?.secondary && (
              <>
                <span>·</span>
                <span>{master.secondary}</span>
              </>
            )}
            {master?.tertiary && (
              <>
                <span>·</span>
                <span className="font-mono truncate">{master.tertiary}</span>
              </>
            )}
          </div>
          {selectedDoc.createdAt && (
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3 w-3" />
              <span>{selectedDoc.createdAt.slice(0, 10)}</span>
              {selectedDoc.createdBy && (
                <>
                  <span>·</span>
                  <span>{selectedDoc.createdBy}</span>
                </>
              )}
            </div>
          )}
          {selectedDoc.originalFilename && (
            <p className="font-mono text-xs text-muted-foreground/80 truncate">
              {selectedDoc.originalFilename}
            </p>
          )}
        </div>
      </div>

      {/* PDF 뷰어 영역 */}
      <div className="flex-1 min-h-0 flex flex-col bg-muted/20 overflow-hidden">
        {!pdfUrl ? (
          <div className="flex items-center justify-center h-full p-8">
            <p className="text-sm text-muted-foreground">
              {t("documentation.generic.generic-document-detail-panel.noPdfAvailable")}
            </p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full p-8 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t(L.loadingPdf)}
            </p>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center h-full p-8 gap-2">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <p className="text-sm text-destructive">
              {t("documentation.generic.generic-document-detail-panel.failedToLoadPdf")}
            </p>
            <p className="text-xs text-muted-foreground font-mono">{errorMsg}</p>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t("documentation.generic.generic-document-detail-panel.tryDownload")}
                </a>
              </Button>
            )}
          </div>
        ) : blobUrl ? (
          <FplPdfViewer blobUrl={blobUrl} onLoadError={onViewerError} />
        ) : null}
      </div>
    </div>
  );
}
