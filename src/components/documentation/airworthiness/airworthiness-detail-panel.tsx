"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  ShieldCheck,
  Calendar,
  Plane,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { apiClient } from "@/lib/api/client";
import { useAirworthinessStore } from "@/store/use-airworthiness-store";
import { useAircraftList } from "@/services/aircraft";
import { getDocumentFileUrl } from "@/services/documents";

// PDF 뷰어는 client-only. logbook detail 패널과 동일하게 FplPdfViewer 를 재사용.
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

// 감항증명서의 PK 는 registrationNo (기단) — logbook 과 동일 패턴.
export function AirworthinessDetailPanel() {
  const { t } = useLanguage();
  const { selectedDoc } = useAirworthinessStore();
  const { data: aircrafts = [] } = useAircraftList({});

  const registrationNo = selectedDoc?.registrationNo ?? undefined;
  const aircraft = registrationNo
    ? aircrafts.find((a) => a.registrationNo === registrationNo)
    : undefined;

  // 감항증명서 PDF 다운로드 URL — logbook 와 동일 패턴, type "airworthiness-certificate" + key=registrationNo.
  const pdfUrl = registrationNo
    ? getDocumentFileUrl(
        "airworthiness-certificate",
        registrationNo,
        selectedDoc?.version,
      )
    : undefined;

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

    const controller = new AbortController();
    let createdUrl: string | undefined;

    setLoading(true);
    setErrorMsg(null);

    const relativePath = pdfUrl.replace(
      process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "",
      "",
    );

    apiClient
      .getBlob(relativePath, { signal: controller.signal, skipErrorToast: true })
      .then((blob) => {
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
        setBlobUrl(undefined);
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [pdfUrl]);

  const handleViewerError = React.useCallback((message: string) => {
    setErrorMsg(message);
    setBlobUrl(undefined);
  }, []);

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <ShieldCheck className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t({ ko: "선택된 감항증명서 없음", en: "No certificate selected" })}
          </p>
          <p className="text-xs">
            {t({
              ko: "목록에서 감항증명서를 선택하세요",
              en: "Select a certificate from the list",
            })}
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
            <ShieldCheck className="h-4 w-4 text-primary flex-none" />
            <span className="truncate font-mono">
              {registrationNo ?? "-"}
            </span>
            {aircraft?.aircraftModel && (
              <span className="text-sm text-muted-foreground font-normal truncate">
                {aircraft.aircraftModel}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {selectedDoc.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{selectedDoc.version} {t({ ko: "표시 중", en: "viewing" })}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t({ ko: "감항증명서", en: "Airworthiness Cert." })}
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
            <Plane className="h-3 w-3" />
            <span className="font-mono">{registrationNo ?? "-"}</span>
            {aircraft?.manufacturer && (
              <>
                <span>·</span>
                <span>{aircraft.manufacturer}</span>
              </>
            )}
            {aircraft?.serialNo && (
              <>
                <span>·</span>
                <span className="font-mono">S/N {aircraft.serialNo}</span>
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
          <FplPdfViewer blobUrl={blobUrl} onLoadError={handleViewerError} />
        ) : null}
      </div>
    </div>
  );
}
