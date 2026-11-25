"use client";

// 이 컴포넌트는 문서 세부페이지 12곳 + PdfPreviewDialog 가 공유하는 PDF 뷰어다.
// 파일명은 "fpl" 이지만 FPL 전용이 아니다 — 최초 FPL 화면에서 추출되어 그대로 재사용되고 있다.
//
// react-pdf 의 pdfjs-dist 가 module-top-level 에서 DOMMatrix (브라우저 globals) 를 참조함.
// 'use client' 만으로는 import 평가 boundary 가 아니므로 server prerender 가 import 를
// 평가하면서 ReferenceError 발생. fpl-detail-panel 에서 next/dynamic({ ssr: false }) 로
// 이 컴포넌트를 분리 import 해 server-side 평가 자체를 차단한다.

import * as React from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import {
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";
import { isKnownPdfjsLoadWarning } from "@/lib/pdfjs-warning-filter";

// PDF.js worker 설정 — module 최상단 1회. dynamic import 시 client 에서만 평가됨.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// react-pdf 가 로드 실패 시 onLoadError 콜백보다 먼저 찍는 vendor console.error 를 걸러낸다.
// (자세한 배경은 lib/pdfjs-warning-filter.ts 참고). 모듈 1회 평가(client-only) — idempotent guard.
if (typeof console !== "undefined" && !(console.error as { __pdfjsFiltered?: boolean }).__pdfjsFiltered) {
  const originalConsoleError = console.error;
  const filteredConsoleError = (...args: Parameters<typeof console.error>) => {
    if (isKnownPdfjsLoadWarning(args[0])) return;
    originalConsoleError(...args);
  };
  filteredConsoleError.__pdfjsFiltered = true;
  console.error = filteredConsoleError;
}

interface Props {
  blobUrl: string;
  onLoadError?: (message: string) => void;
}

// 확대/축소 — 사용자 인지 가능한 단계로 25% 씩, 50%~300% clamp.
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

export function FplPdfViewer({ blobUrl, onLoadError }: Props) {
  const { t } = useLanguage();

  const [numPages, setNumPages] = React.useState<number | null>(null);
  const [currentPage, setCurrentPage] = React.useState(1);
  // scale = 1 (= fit-to-width). 사용자가 확대 시 컨테이너 폭 * scale 로 Page 렌더 → 가로 스크롤 발생.
  const [scale, setScale] = React.useState(1);

  // 컨테이너 width/height 측정 — orientation-aware fit 에 모두 사용.
  // ResizeObserver 로 패널 리사이즈 시 자동 재계산.
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(0);
  const [containerHeight, setContainerHeight] = React.useState<number>(0);

  // 페이지 원본 치수 (pt). orientation 판정에 사용.
  // onLoadSuccess 에서 캡처, blobUrl 변경 시 초기화.
  const [pageNaturalSize, setPageNaturalSize] = React.useState<{
    w: number;
    h: number;
  } | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      // 정수 반올림 + 동일값 skip: 세로 스크롤바 토글로 인한 sub-pixel 진동이
      // pageWidth → Page 재렌더 → 스크롤바 재토글 피드백 루프를 타지 않게 한다.
      // (컨테이너에 scrollbar-gutter:stable 을 줘 거터를 항상 예약하는 것이 1차 차단.)
      // height 도 동일 안전장치로 추적 (landscape height-fit 에 사용).
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      setContainerWidth((prev) => (prev === w ? prev : w));
      setContainerHeight((prev) => (prev === h ? prev : h));
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // blobUrl 변경 시 (다른 doc 으로 전환) 페이지 상태 + zoom + orientation 리셋.
  React.useEffect(() => {
    setNumPages(null);
    setCurrentPage(1);
    setScale(1);
    setPageNaturalSize(null);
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

  // orientation-aware fit:
  //   portrait  → width-fit  (기존 동작 유지, 회귀 0)
  //   landscape → contain-fit (폭·높이 둘 다 수납 → 가로 페이지가 한눈에, scale=1 시 스크롤 0)
  // pageNaturalSize 가 null 이면(로드 전) portrait 기본값으로 동작.
  const PAD = 24; // p-3 패딩 합 (12px × 2)
  const isLandscape =
    pageNaturalSize !== null && pageNaturalSize.w > pageNaturalSize.h;
  let basePageWidth: number | undefined;
  if (containerWidth > 0) {
    if (isLandscape && pageNaturalSize && containerHeight > 0) {
      // 높이에 의해 제약될 때의 폭과 컨테이너 폭 중 작은 값 → 페이지 전체가 박스 안에 수납.
      const aspect = pageNaturalSize.w / pageNaturalSize.h; // landscape > 1
      const widthBoundByHeight = (containerHeight - PAD) * aspect;
      basePageWidth = Math.min(containerWidth - PAD, widthBoundByHeight);
    } else {
      basePageWidth = containerWidth - PAD;
    }
  }
  const pageWidth =
    basePageWidth !== undefined ? basePageWidth * scale : undefined;

  const canZoomIn = scale < ZOOM_MAX - 1e-6;
  const canZoomOut = scale > ZOOM_MIN + 1e-6;
  const canResetZoom = Math.abs(scale - 1) > 1e-6;
  const zoomIn = () =>
    setScale((s) => Math.min(ZOOM_MAX, Math.round((s + ZOOM_STEP) * 100) / 100));
  const zoomOut = () =>
    setScale((s) => Math.max(ZOOM_MIN, Math.round((s - ZOOM_STEP) * 100) / 100));
  const resetZoom = () => setScale(1);

  return (
    <>
      {/* 측정 전용 외부 래퍼: overflow-hidden 으로 자식(Page) 크기가 이 폭에 전혀 영향을 못 줌.
          flex-1 min-h-0 로 부모 flex-col 에서 너비/높이를 레이아웃이 결정 → containerWidth 안정.
          스크롤은 내부 div 에서 처리해 측정 기준폭과 완전 분리. */}
      <div ref={containerRef} className="flex-1 min-h-0 overflow-hidden">
        <div className="h-full overflow-auto p-3 [scrollbar-gutter:stable]">
          {/* mx-auto w-fit: 페이지가 컨테이너보다 작으면 중앙 정렬,
              확대로 페이지가 더 크면 자연스럽게 좌측부터 시작 + 양방향 가로 스크롤 가능.
              flex justify-center 는 큰 child 의 왼쪽 영역이 스크롤로 접근 불가능해지는 알려진 버그가 있어 사용 금지. */}
          <div className="mx-auto w-fit">
            <Document
              file={blobUrl}
              onLoadSuccess={handleDocumentLoadSuccess}
              onLoadError={handleDocumentLoadError}
              loading={
                <div className="flex items-center gap-2 py-8 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-xs">
                    {t("documentation.fpl.fpl-pdf-viewer.parsingPdf")}
                  </span>
                </div>
              }
              error={
                <div className="flex flex-col items-center gap-2 py-8">
                  <AlertCircle className="h-5 w-5 text-destructive" />
                  <span className="text-xs text-destructive">
                    {t("documentation.fpl.fpl-pdf-viewer.pdfRenderFailed")}
                  </span>
                </div>
              }
            >
              {/* 한 번에 1페이지만 렌더 — 이전 페이지 unmount 로 canvas 메모리 회수. */}
              <Page
                key={`page_${currentPage}_${scale}`}
                pageNumber={currentPage}
                width={pageWidth}
                onLoadSuccess={(page) =>
                  setPageNaturalSize({
                    w: page.originalWidth,
                    h: page.originalHeight,
                  })
                }
                renderTextLayer
                renderAnnotationLayer
              />
            </Document>
          </div>
        </div>
      </div>

      {/* 컨트롤 바 — 확대/축소(항상) + 페이지 이동(다중 페이지만) */}
      <div className="flex-none flex items-center justify-center gap-2 border-t border-border bg-background px-4 py-2">
        {/* 확대/축소 */}
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={zoomOut}
          disabled={!canZoomOut}
          aria-label={t("documentation.fpl.fpl-pdf-viewer.zoomOut")}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-xs text-muted-foreground min-w-[3rem] text-center tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={zoomIn}
          disabled={!canZoomIn}
          aria-label={t("documentation.fpl.fpl-pdf-viewer.zoomIn")}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={resetZoom}
          disabled={!canResetZoom}
          aria-label={t("documentation.fpl.fpl-pdf-viewer.resetZoom")}
          title={t("documentation.fpl.fpl-pdf-viewer.resetTo100")}
        >
          <Maximize2 className="h-4 w-4" />
        </Button>

        {/* 페이지 이동 (다중 페이지 PDF 만) */}
        {showPageControls && (
          <>
            <span
              aria-hidden
              className="mx-1 h-5 border-l border-border"
            />
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={!canGoPrev}
              aria-label={t("documentation.fpl.fpl-pdf-viewer.previousPage")}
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
                  numPages !== null ? Math.min(numPages, p + 1) : p,
                )
              }
              disabled={!canGoNext}
              aria-label={t("documentation.fpl.fpl-pdf-viewer.nextPage")}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>
    </>
  );
}
