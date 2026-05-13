"use client";

// react-pdf 의 pdfjs-dist 가 module-top-level 에서 DOMMatrix (브라우저 globals) 를 참조함.
// 'use client' 만으로는 import 평가 boundary 가 아니므로 server prerender 가 import 를
// 평가하면서 ReferenceError 발생. fpl-detail-panel 에서 next/dynamic({ ssr: false }) 로
// 이 컴포넌트를 분리 import 해 server-side 평가 자체를 차단한다.

import * as React from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";

// PDF.js worker 설정 — module 최상단 1회. dynamic import 시 client 에서만 평가됨.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

interface Props {
  blobUrl: string;
  onLoadError?: (message: string) => void;
}

export function FplPdfViewer({ blobUrl, onLoadError }: Props) {
  const { t } = useLanguage();

  const [numPages, setNumPages] = React.useState<number | null>(null);
  const [currentPage, setCurrentPage] = React.useState(1);

  // 컨테이너 width 측정 — <Page width={...} /> 에 픽셀 단위 width 전달.
  // ResizeObserver 로 패널 리사이즈 시 자동 재계산.
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(0);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerWidth(entry.contentRect.width);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // blobUrl 변경 시 (다른 doc 으로 전환) 페이지 상태 리셋.
  React.useEffect(() => {
    setNumPages(null);
    setCurrentPage(1);
  }, [blobUrl]);

  function handleDocumentLoadSuccess({ numPages: n }: { numPages: number }) {
    setNumPages(n);
    setCurrentPage(1);
  }

  function handleDocumentLoadError(error: Error) {
    onLoadError?.(error.message);
  }

  const canGoPrev = currentPage > 1;
  const canGoNext = numPages !== null && currentPage < numPages;
  const showPageControls = numPages !== null && numPages > 1;

  return (
    <>
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-auto flex justify-center p-3"
      >
        <Document
          file={blobUrl}
          onLoadSuccess={handleDocumentLoadSuccess}
          onLoadError={handleDocumentLoadError}
          loading={
            <div className="flex items-center gap-2 py-8 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-xs">
                {t({ ko: "PDF 파싱 중...", en: "Parsing PDF..." })}
              </span>
            </div>
          }
          error={
            <div className="flex flex-col items-center gap-2 py-8">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <span className="text-xs text-destructive">
                {t({ ko: "PDF 렌더 실패", en: "PDF render failed" })}
              </span>
            </div>
          }
        >
          {/* 한 번에 1페이지만 렌더 — 이전 페이지 unmount 로 canvas 메모리 회수. */}
          <Page
            key={`page_${currentPage}`}
            pageNumber={currentPage}
            width={containerWidth > 0 ? containerWidth - 24 : undefined}
            renderTextLayer
            renderAnnotationLayer
          />
        </Document>
      </div>

      {/* 페이지 컨트롤 — 1페이지 PDF 는 숨김, 다중 페이지만 표시 */}
      {showPageControls && (
        <div className="flex-none flex items-center justify-center gap-2 border-t border-border bg-background px-4 py-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={!canGoPrev}
            aria-label={t({ ko: "이전 페이지", en: "Previous page" })}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs text-muted-foreground min-w-[3.5rem] text-center tabular-nums">
            {currentPage} / {numPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() =>
              setCurrentPage((p) =>
                numPages !== null ? Math.min(numPages, p + 1) : p
              )
            }
            disabled={!canGoNext}
            aria-label={t({ ko: "다음 페이지", en: "Next page" })}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </>
  );
}
