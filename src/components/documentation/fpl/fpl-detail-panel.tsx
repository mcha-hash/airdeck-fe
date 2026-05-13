"use client";

import * as React from "react";
import Link from "next/link";
import {
  SquareChartGantt,
  Calendar,
  Plane,
  Download,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { apiClient } from "@/lib/api/client";
import type { Schedule } from "@/services/schedule";
import { getDocumentFileUrl, type Document as DocType } from "@/services/documents";

// PDF.js worker 설정 — module 최상단에서 1회만 실행됨.
// import.meta.url 방식: Next.js 16 webpack/Turbopack 양쪽 호환.
// CDN 의존 없이 로컬 node_modules 에서 worker 로드.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// documentation/fpl 페이지는 발간된 PDF 가 있어야 list 에 노출되므로 doc.scheduleId/version 은 항상 존재.
// 본문은 react-pdf Document/Page 뷰어. BE 가 Content-Disposition: attachment 로 응답해 브라우저가 inline
// 렌더 거부하는 케이스를 우회하기 위해 apiClient.getBlob → blob (application/pdf MIME 강제) → object URL.
// apiClient.getBlob 은 401 자동 refresh + redirectToLogin 을 포함하므로 직접 fetch 대비 인증 안전.
// blob URL 은 effect cleanup 에서 항상 revoke — 메모리 누수 방지.
// react-pdf 사용으로 브라우저 PDF 플러그인 비활성 여부와 무관하게 동일 렌더링 보장.
export function FplDetailPanel({
  doc,
  schedule,
  scheduleId: scheduleIdProp,
}: {
  doc?: DocType;
  schedule?: Schedule;
  scheduleId?: string;
}) {
  const { t } = useLanguage();

  const scheduleId = scheduleIdProp ?? doc?.scheduleId;

  const pdfUrl =
    doc?.scheduleId
      ? getDocumentFileUrl("fpl", doc.scheduleId, doc.version)
      : undefined;

  const [blobUrl, setBlobUrl] = React.useState<string | undefined>(undefined);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // PDF 페이지 상태
  const [numPages, setNumPages] = React.useState<number | null>(null);
  const [currentPage, setCurrentPage] = React.useState(1);

  // 컨테이너 width 측정 — <Page width={...} /> 에 픽셀 단위 width 전달.
  // ResizeObserver 로 패널 리사이즈 시 자동 재계산됨.
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(0);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        // contentRect.width 로 패딩 제외 실제 렌더 영역 width 획득.
        setContainerWidth(entry.contentRect.width);
      }
    });

    observer.observe(el);

    // cleanup: ResizeObserver disconnect — 메모리/이벤트 리스너 누수 방지.
    return () => {
      observer.disconnect();
    };
  }, []);

  React.useEffect(() => {
    if (!pdfUrl) {
      setBlobUrl(undefined);
      setLoading(false);
      setErrorMsg(null);
      setNumPages(null);
      setCurrentPage(1);
      return;
    }

    // AbortController: cleanup 시 abort() 호출로 진행 중인 네트워크 요청 즉시 취소.
    // 빠른 doc 전환 시 다중 동시 요청 + 메모리 낭비를 방지.
    const controller = new AbortController();
    // createdUrl: 이 effect 에서 생성한 blob URL. cleanup 에서 revoke 하기 위한 closure 변수.
    let createdUrl: string | undefined;

    setLoading(true);
    setErrorMsg(null);
    setNumPages(null);
    setCurrentPage(1);

    // apiClient.getBlob: 401 자동 refresh + redirectToLogin 포함. 직접 fetch 대비 인증 안전.
    // pdfUrl 은 절대 URL 이므로 buildUrl 내부에서 그대로 사용됨 (query 없음).
    const relativePath = pdfUrl.replace(
      process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "",
      ""
    );

    apiClient
      .getBlob(relativePath, { signal: controller.signal, skipErrorToast: true })
      .then((blob) => {
        // BE 가 application/pdf MIME 안 보낼 가능성 대비해 blob type 을 강제 지정.
        const pdfBlob =
          blob.type === "application/pdf"
            ? blob
            : new Blob([blob], { type: "application/pdf" });
        // blob URL — effect cleanup 에서 revoke. 생성 즉시 createdUrl 에 저장.
        createdUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(createdUrl);
        setLoading(false);
      })
      .catch((err: unknown) => {
        // AbortError 는 사용자 전환 의도이므로 에러 표시 안 함 (무시).
        if (err instanceof DOMException && err.name === "AbortError") return;
        // 에러 시 stale PDF 가 뷰어에 남지 않도록 blobUrl 도 초기화.
        setBlobUrl(undefined);
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      // cleanup: 네트워크 요청 취소 + blob URL revoke (메모리 해제).
      // pdfUrl 변경(다른 doc 전환) 및 컴포넌트 unmount 양 경우 모두 실행됨.
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [pdfUrl]);

  // react-pdf onLoadSuccess 콜백: PDF 파싱 성공 시 총 페이지 수 저장.
  function handleDocumentLoadSuccess({ numPages: n }: { numPages: number }) {
    setNumPages(n);
    setCurrentPage(1);
  }

  // react-pdf onLoadError 콜백: PDF 파싱 실패 (CORS, 손상 파일 등).
  function handleDocumentLoadError(error: Error) {
    setErrorMsg(error.message);
    setBlobUrl(undefined);
  }

  const canGoPrev = currentPage > 1;
  const canGoNext = numPages !== null && currentPage < numPages;
  const showPageControls = numPages !== null && numPages > 1;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* 헤더 — 변경 금지 영역 */}
      <div className="flex-none border-b border-border p-4 bg-background">
        <div className="flex items-center justify-between mb-2 gap-2">
          <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
            <SquareChartGantt className="h-4 w-4 text-primary flex-none" />
            {scheduleId ? (
              <Link
                href={`/schedule?id=${scheduleId}${
                  schedule?.flightDate ? `&date=${schedule.flightDate}` : ""
                }`}
                className="truncate inline-flex items-center gap-1 hover:text-primary hover:underline transition-colors min-w-0"
                title={t({
                  ko: "운항 스케줄로 이동",
                  en: "Open in Schedule",
                })}
                data-testid="fpl-detail-schedule-link"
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
          <div className="flex items-center gap-2 flex-none">
            {doc?.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{doc.version} {t({ ko: "표시 중", en: "viewing" })}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t({ ko: "FPL", en: "FPL" })}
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
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            <span>{schedule?.flightDate ?? doc?.docDate ?? "-"}</span>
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
          {doc?.originalFilename && (
            <p className="font-mono text-xs text-muted-foreground/80 truncate">
              {doc.originalFilename}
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
          <>
            {/* react-pdf 뷰어 — 스크롤 가능 영역 */}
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
        ) : null}
      </div>
    </div>
  );
}
