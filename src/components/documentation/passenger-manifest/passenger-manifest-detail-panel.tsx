"use client";

import Link from "@/components/common/link";
import dynamic from "@/lib/dynamic";
import {
  UsersRound,
  Calendar,
  Plane,
  Download,
  Loader2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { usePdfDocumentBlob } from "@/hooks/use-pdf-document-blob";
import { usePassengerManifestStore } from "@/store/use-passenger-manifest-store";
import { useScheduleList } from "@/services/schedule";
import { getDocumentFileUrl } from "@/services/documents";
import { L } from "@/lib/i18n/common";

// PDF 뷰어는 client-only.
// react-pdf 의 pdfjs-dist 가 module-top-level 에서 DOMMatrix (브라우저 globals) 참조 →
// server prerender 시 ReferenceError. next/dynamic({ ssr: false }) 로 SSR 평가 차단.
// FplPdfViewer 를 그대로 재사용 (PM 전용 뷰어 별도 생성은 오버엔지니어링).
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

// documentation/passenger-manifest 페이지는 발간된 PDF 가 있어야 list 에 노출되므로 doc.scheduleId/version 은 항상 존재.
// 본문은 client-only react-pdf 뷰어 (FplPdfViewer 재사용). BE 가 Content-Disposition: attachment 로
// 응답해 브라우저가 inline 렌더 거부하는 케이스 우회 위해 apiClient.getBlob → blob URL 로 뷰어에 전달.
// blob URL 은 effect cleanup 에서 항상 revoke — 메모리 누수 방지.
export function PassengerManifestDetailPanel() {
  const { t } = useLanguage();
  const { selectedDoc } = usePassengerManifestStore();
  const { data: schedules = [] } = useScheduleList({});

  const schedule = selectedDoc?.scheduleId
    ? schedules.find((s) => s.id === selectedDoc.scheduleId)
    : undefined;

  const scheduleId = selectedDoc?.scheduleId;

  // Passenger Manifest PDF 다운로드 URL — WB 와 동일 패턴, type 만 "passenger-manifest" 로 변경
  const pdfUrl = selectedDoc?.scheduleId
    ? getDocumentFileUrl(
        "passenger-manifest",
        selectedDoc.scheduleId,
        selectedDoc.version,
      )
    : undefined;

  const { blobUrl, loading, errorMsg, onViewerError } = usePdfDocumentBlob(pdfUrl);

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <UsersRound className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t("documentation.passenger-manifest.passenger-manifest-detail-panel.noManifestSelected")}
          </p>
          <p className="text-xs">
            {t("documentation.passenger-manifest.passenger-manifest-detail-panel.selectAPassengerManifest")}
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
            {/* PM 식별용 UsersRound 아이콘 유지 */}
            <UsersRound className="h-4 w-4 text-primary flex-none" />
            {scheduleId ? (
              <Link
                href={`/schedule?id=${scheduleId}${
                  schedule?.flightDate ? `&date=${schedule.flightDate}` : ""
                }`}
                className="truncate inline-flex items-center gap-1 hover:text-primary hover:underline transition-colors min-w-0"
                title={t("documentation.passenger-manifest.passenger-manifest-detail-panel.openInSchedule")}
                data-testid="pax-manifest-detail-schedule-link"
              >
                <span className="truncate">
                  {schedule?.scheduleNo ?? scheduleId.slice(0, 8)}
                </span>
                <ExternalLink className="h-3.5 w-3.5 flex-none opacity-60" />
              </Link>
            ) : (
              <span className="truncate">-</span>
            )}
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {selectedDoc?.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{selectedDoc.version} {t("documentation.passenger-manifest.passenger-manifest-detail-panel.viewing")}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t("documentation.passenger-manifest.passenger-manifest-detail-panel.paxManifest")}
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
            <Calendar className="h-3 w-3" />
            <span>{schedule?.flightDate ?? selectedDoc?.docDate ?? "-"}</span>
            {typeof schedule?.passengerCount === "number" && (
              <>
                <span>·</span>
                <UsersRound className="h-3 w-3" />
                <span className="font-mono">{schedule.passengerCount}</span>
                <span>PAX</span>
              </>
            )}
          </div>
          {schedule && (
            <div className="flex items-center gap-1.5">
              <Plane className="h-3 w-3" />
              <span className="font-mono">{schedule.aircraftId ?? "-"}</span>
              <span>·</span>
              <span>
                {schedule.departureHeliportId ?? "?"} →{" "}
                {schedule.arrivalHeliportId ?? "?"}
              </span>
            </div>
          )}
          {selectedDoc?.originalFilename && (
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
              {t("documentation.passenger-manifest.passenger-manifest-detail-panel.noPdfAvailable")}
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
              {t("documentation.passenger-manifest.passenger-manifest-detail-panel.failedToLoadPdf")}
            </p>
            <p className="text-xs text-muted-foreground font-mono">{errorMsg}</p>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t("documentation.passenger-manifest.passenger-manifest-detail-panel.tryDownload")}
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
