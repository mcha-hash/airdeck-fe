"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  FileText,
  Download,
  Upload,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { checkPdfBlob, downloadBlob, pdfBlobIssueMessage } from "@/lib/pdf-utils";
import { L } from "@/lib/i18n/common";

// PDF 뷰어 — client-only (pdfjs-dist 가 브라우저 globals 의존).
const FplPdfViewer = dynamic(
  () =>
    import("@/components/documentation/fpl/fpl-pdf-viewer").then(
      (m) => m.FplPdfViewer,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full p-8 gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">PDF…</p>
      </div>
    ),
  },
);

export interface PdfPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 다이얼로그 헤더 제목 — 좌측 FileText 아이콘과 함께 표시 */
  title: React.ReactNode;
  /** 다이얼로그 헤더 설명 — 미제공 시 기본 안내문 */
  description?: React.ReactNode;
  /** PDF Blob 생성기 — 다이얼로그 open 시 1회 호출. 호출부가 props 를 캡쳐해서 전달. */
  generateBlob: () => Promise<Blob>;
  /** 다운로드/업로드 시 사용할 파일명 (확장자 포함). safePdfFilename 결과 권장. */
  filename: string;
  /** 업로드 핸들러 — 미제공 시 [업로드] 버튼 숨김. PAX 처럼 추가 메타 필요한 경우는 호출부가 클로저로 캡쳐. */
  onUpload?: (file: File) => Promise<void>;
  /** 업로드 진행 중 — 모든 액션 비활성 + 업로드 버튼 spinner */
  uploadPending?: boolean;
  /** 업로드 추가 가드 (PAX 의 passenger 미선택 등). false 면 [업로드] 비활성. 기본 true. */
  canUpload?: boolean;
  /** 업로드 disabled 일 때 표시할 hover tooltip 텍스트 */
  uploadDisabledTitle?: string;
  /** 우측 컨트롤 슬롯 — PAX 처럼 추가 메타(passengerId, manifestType) 선택이 필요할 때 사용 */
  rightPanel?: React.ReactNode;
  /** 다이얼로그 + 액션 버튼들의 data-testid prefix */
  testIdPrefix?: string;
  /** PDF 방향 — "landscape" 면 다이얼로그를 넓고 낮게 + rightPanel 슬림화(가로 페이지 최적). 기본 portrait. */
  pdfOrientation?: "portrait" | "landscape";
  /** 값이 바뀌면 다이얼로그를 열어둔 채로 PDF 를 재생성한다 (양식 전환·데이터 도착 등). 미지정 시 open 시점에만 생성. */
  regenerateKey?: string | number;
}

/** PAX / FPL / W&B 등 양식 PDF 의 미리보기·다운로드·업로드 통합 다이얼로그.
 *
 *  공통 로직:
 *  - open 시 generateBlob() 1회 호출 → blob URL 생성 → react-pdf 뷰어 렌더
 *  - close 시 cancel + URL.revokeObjectURL + state reset
 *  - [닫기] / [다운로드] / [업로드(선택)] footer
 *  - 좌측 PDF 뷰어 + (rightPanel 있을 시) 우측 컨트롤 패널 레이아웃
 *
 *  generateBlob 은 ref 로 추적 — 호출부가 매 render 새 함수를 보내도 effect 재실행되지 않음.
 *  다이얼로그 open/close 만 trigger. */
export function PdfPreviewDialog({
  open,
  onOpenChange,
  title,
  description,
  generateBlob,
  filename,
  onUpload,
  uploadPending = false,
  canUpload = true,
  uploadDisabledTitle,
  rightPanel,
  testIdPrefix,
  pdfOrientation = "portrait",
  regenerateKey,
}: PdfPreviewDialogProps) {
  const { t } = useLanguage();
  const isLandscapePdf = pdfOrientation === "landscape";

  const [blob, setBlob] = React.useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // generateBlob 은 매 render 새 함수일 수 있어 effect dep 으로 두면 무한 재실행.
  // ref 로 최신값 추적, effect 는 open 만 watch.
  const generateRef = React.useRef(generateBlob);
  React.useEffect(() => {
    generateRef.current = generateBlob;
  });

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let createdUrl: string | undefined;
    setLoading(true);
    setError(null);
    generateRef
      .current()
      .then(async (b) => {
        if (cancelled) return;
        // generateBlob 이 BE fetch 를 거치는 호출부(OFP 등)는 에러 JSON/HTML 을 200 으로
        // 받을 수 있다 — react-pdf 뷰어까지 넘기지 않고 여기서 형식 오류로 먼저 잡는다.
        const issue = await checkPdfBlob(b);
        if (cancelled) return;
        if (issue) {
          // blob 은 유지 — 미리보기는 불가해도 다운로드로 원본을 받아 진단할 수 있어야 한다.
          setBlob(b);
          setError(pdfBlobIssueMessage(issue));
          setLoading(false);
          return;
        }
        createdUrl = URL.createObjectURL(b);
        setBlob(b);
        setBlobUrl(createdUrl);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
        console.error(err);
      });
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      setBlob(null);
      setBlobUrl(null);
      setError(null);
      setLoading(false);
    };
    // 의도적으로 open + regenerateKey 만 dep — 호출부가 regenerateKey 를 주지 않으면
    // 기존과 동일하게 다이얼로그 open 시점에만 생성된다.
    // generateRef 는 stable ref — dep 불필요.
  }, [open, regenerateKey]);

  const handleDownload = () => {
    if (!blob) return;
    downloadBlob(blob, filename);
  };

  const handleUpload = async () => {
    if (!blob || !onUpload) return;
    const file = new File([blob], filename, { type: "application/pdf" });
    await onUpload(file);
  };

  // rightPanel 유무로 레이아웃 분기: 있으면 좌우 분할(md:row), 없으면 단일 컬럼
  const hasRightPanel = !!rightPanel;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`w-screen h-[100dvh] max-h-none max-w-none rounded-none border-0 overflow-hidden sm:rounded-lg sm:border flex flex-col ${
          isLandscapePdf
            ? "sm:w-[95vw] sm:max-w-[80rem] sm:h-[78vh]"
            : "sm:w-[90vw] sm:max-w-[64rem] sm:h-[90vh]"
        }`}
        data-testid={testIdPrefix ? `${testIdPrefix}-dialog` : undefined}
      >
        <DialogHeader className="flex-none">
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            {title}
          </DialogTitle>
          {description !== undefined ? (
            <DialogDescription>{description}</DialogDescription>
          ) : (
            <DialogDescription>
              {t({
                ko: "현재 데이터로 자동 생성된 PDF 입니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
                en: "Auto-generated from current data. Preview, then download or upload directly to BE.",
              })}
            </DialogDescription>
          )}
        </DialogHeader>

        <div
          className={
            hasRightPanel
              ? "flex-1 min-h-0 flex flex-col md:flex-row gap-3 overflow-hidden"
              : "flex-1 min-h-0 flex flex-col overflow-hidden"
          }
        >
          {/* 좌측: PDF 뷰어 */}
          <div
            className={
              hasRightPanel
                ? "flex-1 min-h-[400px] md:min-h-0 min-w-0 flex flex-col rounded-lg border border-border bg-muted/20 overflow-hidden"
                : "flex-1 min-h-0 min-w-0 flex flex-col rounded-lg border border-border bg-muted/20 overflow-hidden"
            }
          >
            {loading ? (
              <div className="flex items-center justify-center h-full p-8 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {t({ ko: "PDF 생성 중...", en: "Generating PDF..." })}
                </p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-full p-8 gap-2">
                <AlertCircle className="h-6 w-6 text-destructive" />
                <p className="text-sm text-destructive">
                  {t({ ko: "PDF 생성 실패", en: "Failed to generate PDF" })}
                </p>
                <p className="text-xs text-muted-foreground font-mono">
                  {error}
                </p>
              </div>
            ) : blobUrl ? (
              <FplPdfViewer
                blobUrl={blobUrl}
                onLoadError={(message) => {
                  setError(message);
                  setBlobUrl(null);
                }}
              />
            ) : null}
          </div>

          {/* 우측: 호출부가 전달한 컨트롤 (선택) */}
          {hasRightPanel ? (
            <div className={`${isLandscapePdf ? "md:w-52" : "md:w-72"} flex-none flex flex-col gap-3 overflow-auto p-1`}>
              {rightPanel}
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex-none flex-col sm:flex-row gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={uploadPending}
            className="sm:mr-auto"
          >
            {t({ ko: "닫기", en: "Close" })}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleDownload}
            disabled={!blob || uploadPending}
            data-testid={
              testIdPrefix ? `${testIdPrefix}-download-button` : undefined
            }
          >
            <Download className="mr-1.5 h-4 w-4" />
            {t(L.download)}
          </Button>
          {onUpload ? (
            <Button
              type="button"
              onClick={handleUpload}
              disabled={!blob || !canUpload || uploadPending}
              data-testid={
                testIdPrefix ? `${testIdPrefix}-upload-button` : undefined
              }
              title={!canUpload ? uploadDisabledTitle : undefined}
            >
              {uploadPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              {t({
                ko: uploadPending ? "업로드 중..." : "업로드",
                en: uploadPending ? "Uploading..." : "Upload",
              })}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
