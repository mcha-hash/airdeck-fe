"use client";

import dynamic from "next/dynamic";
import {
  CalendarDays,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { usePdfDocumentBlob } from "@/hooks/use-pdf-document-blob";
import { getDocumentFileUrl, type Document as DocType } from "@/services/documents";

// PDF 뷰어는 client-only.
// react-pdf 의 pdfjs-dist 가 module-top-level 에서 DOMMatrix (브라우저 globals) 참조 →
// server prerender 시 ReferenceError. next/dynamic({ ssr: false }) 로 SSR 평가 차단.
const FplPdfViewer = dynamic(
  () =>
    import("@/components/documentation/fpl/fpl-pdf-viewer").then(
      (m) => m.FplPdfViewer
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full p-8 gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">PDF…</p>
      </div>
    ),
  }
);

// documentation/daily-flight-log 페이지는 발간된 PDF 가 있어야 list 에 노출.
// doc.docDate/version 을 key 로 BE 에서 blob 수신 → FplPdfViewer 로 렌더.
// blob URL 은 effect cleanup 에서 항상 revoke — 메모리 누수 방지.
export function DailyFlightLogDetailPanel({ doc }: { doc?: DocType }) {
  const { t } = useLanguage();

  const pdfUrl =
    doc?.docDate
      ? getDocumentFileUrl("daily-flight-log", doc.docDate, doc.version)
      : undefined;

  const { blobUrl, loading, errorMsg, onViewerError } = usePdfDocumentBlob(pdfUrl);

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* data-demo-region: 시연 흐름 바(Shift+D)가 "PDF 확인·다운로드" 배지로
          이 헤더(버전 배지·다운로드 버튼 포함)만 좁게 지목한다. */}
      <div
        className="flex-none border-b border-border p-4 bg-background"
        data-demo-region="dfl-pdf"
      >
        <div className="flex flex-wrap items-center justify-between mb-2 gap-2">
          <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
            <CalendarDays className="h-4 w-4 text-primary flex-none" />
            <span className="truncate tabular-nums">
              {doc?.docDate ?? "-"}
            </span>
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {doc?.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{doc.version} {t({ ko: "표시 중", en: "viewing" })}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              DFL
            </Badge>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t({ ko: "다운로드", en: "Download" })}
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          {doc?.originalFilename && (
            <p className="font-mono text-xs text-muted-foreground/80 truncate">
              {doc.originalFilename}
            </p>
          )}
          {doc?.createdBy && (
            <p className="text-xs text-muted-foreground">
              {t({ ko: "등록자", en: "Created by" })}: {doc.createdBy}
            </p>
          )}
        </div>
      </div>

      {/* PDF 뷰어 영역 */}
      <div className="flex-1 min-h-0 flex flex-col bg-muted/20 overflow-hidden">
        {!pdfUrl ? (
          <div className="flex items-center justify-center h-full p-8">
            <p className="text-sm text-muted-foreground">
              {t({ ko: "PDF 정보가 없습니다.", en: "No PDF available." })}
            </p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full p-8 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t({ ko: "PDF 불러오는 중...", en: "Loading PDF..." })}
            </p>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center h-full p-8 gap-2">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <p className="text-sm text-destructive">
              {t({ ko: "PDF 불러오기 실패", en: "Failed to load PDF" })}
            </p>
            <p className="text-xs text-muted-foreground font-mono">
              {errorMsg}
            </p>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t({ ko: "다운로드 시도", en: "Try download" })}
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
