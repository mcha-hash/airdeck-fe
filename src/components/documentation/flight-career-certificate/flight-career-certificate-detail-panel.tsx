"use client";

import dynamic from "@/lib/dynamic";
import {
  ScrollText,
  Calendar,
  User,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { usePdfDocumentBlob } from "@/hooks/use-pdf-document-blob";
import { useFlightCareerCertificateStore } from "@/store/use-flight-career-certificate-store";
import { useCrewList } from "@/services/crew";
import { getDocumentFileUrl } from "@/services/documents";
import { L } from "@/lib/i18n/common";

// PDF 뷰어는 client-only. logbook/WB detail 패널과 동일하게 FplPdfViewer 를 재사용.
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

// 비행 경력 증명의 PK 는 employeeNo. doc.employeeNo 로 crew master 와 join.
export function FlightCareerCertificateDetailPanel() {
  const { t } = useLanguage();
  const { selectedDoc } = useFlightCareerCertificateStore();
  const { data: crews = [] } = useCrewList({});

  const employeeNo = selectedDoc?.employeeNo ?? undefined;
  const crew = employeeNo
    ? crews.find((c) => c.employeeNo === employeeNo)
    : undefined;

  const pdfUrl = employeeNo
    ? getDocumentFileUrl(
        "flight-career-certificate",
        employeeNo,
        selectedDoc?.version,
      )
    : undefined;

  const { blobUrl, loading, errorMsg, onViewerError } = usePdfDocumentBlob(pdfUrl);

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <ScrollText className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.noCertificateSelected")}
          </p>
          <p className="text-xs">
            {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.selectAFlightCareer")}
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
            <ScrollText className="h-4 w-4 text-primary flex-none" />
            <span className="truncate">
              {crew?.crewName ?? employeeNo ?? "-"}
            </span>
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {selectedDoc.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{selectedDoc.version} {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.viewing")}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.careerCert")}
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
            <User className="h-3 w-3" />
            <span className="font-mono">{employeeNo ?? "-"}</span>
            {crew?.crewRole && (
              <>
                <span>·</span>
                <span>{crew.crewRole}</span>
              </>
            )}
            {crew?.nameEn && (
              <>
                <span>·</span>
                <span>{crew.nameEn}</span>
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
              {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.noPdfAvailable")}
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
              {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.failedToLoadPdf")}
            </p>
            <p className="text-xs text-muted-foreground font-mono">{errorMsg}</p>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t("documentation.flight-career-certificate.flight-career-certificate-detail-panel.tryDownload")}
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
