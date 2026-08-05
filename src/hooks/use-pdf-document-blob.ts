"use client";

import * as React from "react";
import { apiClient } from "@/lib/api/client";
import { checkPdfBlob, pdfBlobIssueMessage } from "@/lib/pdf-utils";

export interface UsePdfDocumentBlobResult {
  blobUrl: string | undefined;
  loading: boolean;
  errorMsg: string | null;
  /** FplPdfViewer 의 onLoadError 에 그대로 연결 — react-pdf 파싱 실패 시 폴백 상태로 전환. */
  onViewerError: (message: string) => void;
}

/**
 * 문서 세부페이지 공용 PDF blob 로딩 훅.
 * fpl/airworthiness/briefing/daily-flight-log/... 12개 detail-panel 이 거의 동일하게
 * 복제하던 blob fetch + 상태 관리 로직을 통합한다.
 *
 * - apiClient.getBlob 으로 인증 포함 fetch (401 자동 refresh 등 client.ts 로직 공유)
 * - 응답이 PDF 매직바이트(%PDF-)로 시작하는지 확인 — BE 가 에러 JSON/HTML 을 200 OK 로
 *   반환해도 react-pdf 뷰어까지 넘기지 않고 여기서 형식 오류로 먼저 잡는다
 *   (react-pdf 가 InvalidPDFException 을 내부 console.error 로도 로그해 dev 오버레이가 뜨는 것을 예방)
 * - blob URL 생성/해제(cleanup 시 revoke), loading/error 상태 관리
 *
 * pdfUrl 은 getDocumentFileUrl() 등이 반환하는 절대 URL. 내부에서 NEXT_PUBLIC_API_BASE_URL
 * prefix 를 제거해 apiClient 가 인식하는 상대 경로로 변환한다.
 */
export function usePdfDocumentBlob(
  pdfUrl: string | undefined,
): UsePdfDocumentBlobResult {
  const [blobUrl, setBlobUrl] = React.useState<string | undefined>(undefined);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!pdfUrl) {
      setBlobUrl(undefined);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    // AbortController: cleanup 시 abort() 호출로 진행 중인 네트워크 요청 즉시 취소.
    const controller = new AbortController();
    let createdUrl: string | undefined;
    let cancelled = false;

    setLoading(true);
    setErrorMsg(null);

    const relativePath = pdfUrl.replace(
      process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "",
      "",
    );

    apiClient
      .getBlob(relativePath, { signal: controller.signal, skipErrorToast: true })
      .then(async (blob) => {
        const issue = await checkPdfBlob(blob);
        if (cancelled) return;
        if (issue) {
          setErrorMsg(pdfBlobIssueMessage(issue));
          setLoading(false);
          return;
        }
        // BE 가 application/pdf MIME 안 보낼 가능성 대비해 blob type 을 강제 지정.
        const pdfBlob =
          blob.type === "application/pdf"
            ? blob
            : new Blob([blob], { type: "application/pdf" });
        createdUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(createdUrl);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (cancelled) return;
        setBlobUrl(undefined);
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [pdfUrl]);

  function onViewerError(message: string) {
    setErrorMsg(message);
    setBlobUrl(undefined);
  }

  return { blobUrl, loading, errorMsg, onViewerError };
}
