"use client";

import dynamic from "next/dynamic";
import { AlertCircle, Download, Info, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { usePdfDocumentBlob } from "@/hooks/use-pdf-document-blob";
import { useManagementStore } from "@/store/use-management-store";

// PDF 뷰어는 client-only (pdfjs-dist 가 브라우저 globals 참조 → SSR 차단 필요).
// briefing-detail-panel 과 동일한 FplPdfViewer 재사용.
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

export function ManagementDetailPanel() {
  const { t } = useLanguage();
  const { selected } = useManagementStore();

  // fileLink: DocumentResponse.fileLink (BE 다운로드 경로, e.g. /api/v1/documents/fpl/{id}/download?version=3)
  const fileLink = selected?.doc.fileLink;

  // 다운로드 절대 URL: 이미 절대 URL이면 그대로, 상대경로면 API base 붙임
  const downloadUrl = fileLink
    ? fileLink.startsWith("http")
      ? fileLink
      : `${process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? ""}${fileLink}`
    : undefined;

  // downloadUrl(절대 URL) 을 훅에 전달 — pdfUrl 로 부르는 다른 detail-panel 과 동일 인터페이스.
  const { blobUrl, loading, errorMsg, onViewerError } = usePdfDocumentBlob(downloadUrl);

  // 선택 없음 — 안내 화면 (early return 은 훅 호출 이후)
  if (!selected) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <Info className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t({ ko: "선택된 항목 없음", en: "No item selected" })}
          </p>
          <p className="text-xs">
            {t({
              ko: "목록에서 항목을 선택하세요",
              en: "Select an item from the list",
            })}
          </p>
        </div>
      </div>
    );
  }

  const { doc, source } = selected;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* 헤더 */}
      <div className="flex-none border-b border-border p-4 bg-background">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold truncate min-w-0">
            {doc.originalFilename ?? doc.id?.slice(0, 8) ?? "-"}
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {doc.type && (
              <Badge variant="outline" className="font-mono text-xs">
                {doc.type}
              </Badge>
            )}
            <Badge
              variant={source === "trash" ? "destructive" : "secondary"}
              className="text-xs"
            >
              {source === "trash"
                ? t({ ko: "휴지통", en: "Trash" })
                : t({ ko: "아카이브", en: "Archive" })}
            </Badge>
            {downloadUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t({ ko: "다운로드", en: "Download" })}
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* PDF 뷰어 영역 */}
      <div className="flex-1 min-h-0 flex flex-col bg-muted/20 overflow-hidden">
        {!fileLink ? (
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
            <p className="text-xs text-muted-foreground font-mono">{errorMsg}</p>
            {downloadUrl && (
              <Button variant="outline" size="sm" asChild className="mt-2">
                <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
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
