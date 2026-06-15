"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Users,
  BarChart3,
  CloudSun,
  AlertTriangle,
  StickyNote,
  ClipboardList,
  ExternalLink,
  FileText,
  Save,
  Loader2,
  ChevronDown,
  Download,
} from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import {
  type DailyFlightLog,
  type DailyFlightLogRequest,
  useUpdateDailyFlightLog,
  serializeStandbyCrew,
  parseStandbyCrew,
} from "@/services/daily-flight-log";
import { toast } from "sonner";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import {
  generateDailyFlightLogPdfBlob,
  safePdfFilename,
} from "@/lib/daily-flight-log-pdf";
import {
  useUploadDocument,
  useDocumentList,
  getDocumentFileUrl,
} from "@/services/documents";

interface DailyFlightLogViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  log: DailyFlightLog | null;
  /** 전체 상세 페이지(편집/인쇄/PDF)로 이동 */
  onOpenFullPage?: (log: DailyFlightLog) => void;
}

function toRequest(log: DailyFlightLog): DailyFlightLogRequest {
  return {
    logDate: log.logDate ?? "",
    scheduleId: log.scheduleId,
    totalFlights: log.totalFlights,
    completedFlights: log.completedFlights,
    cancelledFlights: log.cancelledFlights,
    delayedFlights: log.delayedFlights,
    totalFlightTime: log.totalFlightTime,
    totalPassengers: log.totalPassengers,
    totalFuelConsumed: log.totalFuelConsumed,
    weatherSummary: log.weatherSummary,
    issues: log.issues,
    remarks: log.remarks,
    dutyDispatcher: log.dutyDispatcher,
    dutyManager: log.dutyManager,
    // JSONB 직렬화 문자열 → 편집용 평문으로 역직렬화 (저장 시 다시 직렬화).
    standbyCrew: parseStandbyCrew(log.standbyCrew),
    notamInfo: log.notamInfo,
    handoverNotes: log.handoverNotes,
  };
}

export function DailyFlightLogViewDialog({
  open,
  onOpenChange,
  log,
  onOpenFullPage,
}: DailyFlightLogViewDialogProps) {
  const { t } = useLanguage();
  const [pdfOpen, setPdfOpen] = React.useState(false);
  const [editData, setEditData] = React.useState<DailyFlightLogRequest | null>(
    null
  );

  const logId = log?.id ?? "";
  const logDate = log?.logDate ?? null;

  const updateMutation = useUpdateDailyFlightLog(logId);
  const uploadMutation = useUploadDocument("daily-flight-log");
  const historyQuery = useDocumentList("daily-flight-log", logDate);

  // log 변경 또는 다이얼로그 open 시 편집 state hydrate
  React.useEffect(() => {
    if (log && open) {
      setEditData(toRequest(log));
    }
  }, [log, open]);

  if (!log || !editData) return null;

  const documents = historyQuery.data ?? [];

  const set = <K extends keyof DailyFlightLogRequest>(
    key: K,
    value: DailyFlightLogRequest[K]
  ) => {
    setEditData((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async () => {
    try {
      // standbyCrew 는 편집 평문 → JSONB 직렬화 문자열로 변환해 전송.
      await updateMutation.mutateAsync({
        ...editData,
        standbyCrew: serializeStandbyCrew(editData.standbyCrew),
      });
      toast.success(
        t({ ko: "운항일지가 저장되었습니다.", en: "Daily flight log saved." })
      );
    } catch {
      // apiClient 가 toast 처리
    }
  };

  const num = (v?: number) => (v != null ? v : "-");

  // 집계 미리보기 셀 — 읽기전용
  const stat = (label: string, value: React.ReactNode) => (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold font-mono text-foreground mt-0.5">
        {value}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col w-[210mm] max-w-[95vw] sm:max-w-[95vw] h-[90vh] bg-popover text-popover-foreground border dark:border-white/15 shadow-lg dark:shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
        <DialogHeader className="flex-none">
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            {t({ ko: "운항일지", en: "Daily Flight Log" })}
            <span className="font-mono text-sm font-normal text-muted-foreground">
              {log.logDate ?? "-"}
            </span>
          </DialogTitle>
          <DialogDescription>
            {t({
              ko: "해당 날짜의 운항일지를 편집하고 저장합니다.",
              en: "Edit and save the daily flight log for this date.",
            })}
          </DialogDescription>
        </DialogHeader>

        {/* 상단 액션바 — briefing 탭 액션바와 동일 톤(gap-2, h-8, text-sm) */}
        <div className="flex-none border-b pb-3 flex items-center justify-between gap-2 flex-wrap">
          {/* 좌측: Save */}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-sm"
              onClick={handleSave}
              disabled={updateMutation.isPending}
              data-testid="daily-flight-log-view-save-button"
            >
              {updateMutation.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1 h-4 w-4" />
              )}
              {t({ ko: "저장", en: "Save" })}
            </Button>
          </div>

          {/* 우측: PDF 다운로드 Popover + Preview PDF */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* PDF 첨부 파일 목록 Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-sm gap-1.5"
                  disabled={documents.length === 0 && !historyQuery.isPending}
                  data-testid="daily-flight-log-view-pdf-popover-trigger"
                >
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>
                    {historyQuery.isPending
                      ? t({ ko: "PDF 불러오는 중...", en: "Loading PDFs..." })
                      : `PDF (${documents.length})`}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-80 p-2 space-y-1"
                align="end"
                data-testid="daily-flight-log-view-pdf-popover-content"
              >
                {historyQuery.isPending ? (
                  <p className="text-xs text-muted-foreground px-2 py-1">
                    {t({ ko: "불러오는 중...", en: "Loading..." })}
                  </p>
                ) : historyQuery.isError ? (
                  <p className="text-xs text-destructive px-2 py-1">
                    {t({
                      ko: "이력을 불러오지 못했습니다.",
                      en: "Failed to load history.",
                    })}
                  </p>
                ) : documents.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-2 py-1">
                    {t({
                      ko: "첨부된 PDF가 없습니다.",
                      en: "No attached PDFs.",
                    })}
                  </p>
                ) : (
                  documents.map((doc) => (
                    <div
                      key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                      className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                      data-testid={`daily-flight-log-file-row-${doc.version ?? doc.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            rev {doc.version ?? "-"}
                          </Badge>
                          <span className="font-medium truncate">
                            {doc.originalFilename ?? "-"}
                          </span>
                        </div>
                        <p className="text-muted-foreground font-mono text-xs mt-0.5">
                          {doc.createdBy ?? "-"}
                          {doc.createdAt ? ` · ${doc.createdAt}` : ""}
                        </p>
                      </div>
                      <a
                        href={getDocumentFileUrl(
                          "daily-flight-log",
                          log.logDate ?? "",
                          doc.version
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                        title={t({ ko: "다운로드", en: "Download" })}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))
                )}
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              size="sm"
              className="h-8 text-sm"
              onClick={() => setPdfOpen(true)}
              data-testid="daily-flight-log-view-preview-pdf-button"
            >
              <FileText className="mr-1 h-4 w-4" />
              {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-4 py-1">
            {/* 1. 근무자 */}
            <section className="rounded-lg border bg-card p-4 space-y-3">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t({ ko: "근무자", en: "Duty Personnel" })}
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "당직 디스패처", en: "Duty Dispatcher" })}
                  </Label>
                  <Input
                    value={editData.dutyDispatcher ?? ""}
                    onChange={(e) => set("dutyDispatcher", e.target.value)}
                    className="h-9 text-sm"
                    data-testid="daily-flight-log-view-duty-dispatcher"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "당직 매니저", en: "Duty Manager" })}
                  </Label>
                  <Input
                    value={editData.dutyManager ?? ""}
                    onChange={(e) => set("dutyManager", e.target.value)}
                    className="h-9 text-sm"
                    data-testid="daily-flight-log-view-duty-manager"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "대기 승무원", en: "Standby Crew" })}
                </Label>
                <Textarea
                  value={editData.standbyCrew ?? ""}
                  onChange={(e) => set("standbyCrew", e.target.value)}
                  className="text-sm resize-none"
                  rows={2}
                  data-testid="daily-flight-log-view-standby-crew"
                />
              </div>
            </section>

            {/* 2. 운항 실적 */}
            <section className="rounded-lg border bg-card p-4 space-y-3">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                {t({ ko: "운항 실적", en: "Flight Statistics" })}
              </h4>
              {/* 집계 숫자 — 읽기전용 미리보기 카드 */}
              <div className="grid grid-cols-4 gap-2">
                {stat(t({ ko: "총 편수", en: "Total" }), num(log.totalFlights))}
                {stat(
                  t({ ko: "완료", en: "Completed" }),
                  num(log.completedFlights)
                )}
                {stat(
                  t({ ko: "취소", en: "Cancelled" }),
                  num(log.cancelledFlights)
                )}
                {stat(
                  t({ ko: "지연", en: "Delayed" }),
                  num(log.delayedFlights)
                )}
                {stat(
                  t({ ko: "비행시간", en: "Flight Time" }),
                  <span>
                    {num(log.totalFlightTime)}
                    {log.totalFlightTime != null && (
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">
                        m
                      </span>
                    )}
                  </span>
                )}
                {stat(t({ ko: "승객", en: "Pax" }), num(log.totalPassengers))}
                {stat(
                  t({ ko: "연료", en: "Fuel" }),
                  <span>
                    {num(log.totalFuelConsumed)}
                    {log.totalFuelConsumed != null && (
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">
                        kg
                      </span>
                    )}
                  </span>
                )}
              </div>
              {/* 특이사항 — 편집 가능 */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "특이사항", en: "Issues" })}
                </Label>
                <Textarea
                  value={editData.issues ?? ""}
                  onChange={(e) => set("issues", e.target.value)}
                  className="text-sm resize-none"
                  rows={3}
                  data-testid="daily-flight-log-view-issues"
                />
              </div>
            </section>

            {/* 3. 기상 */}
            <section className="rounded-lg border bg-card p-4 space-y-3">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <CloudSun className="h-4 w-4 text-primary" />
                {t({ ko: "기상", en: "Weather" })}
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "기상 요약", en: "Weather Summary" })}
                </Label>
                <Textarea
                  value={editData.weatherSummary ?? ""}
                  onChange={(e) => set("weatherSummary", e.target.value)}
                  className="text-sm resize-none"
                  rows={4}
                  data-testid="daily-flight-log-view-weather-summary"
                />
              </div>
            </section>

            {/* 4. NOTAM */}
            <section className="rounded-lg border p-4 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-primary" />
                NOTAM
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "NOTAM 정보", en: "NOTAM Info" })}
                </Label>
                <Textarea
                  value={editData.notamInfo ?? ""}
                  onChange={(e) => set("notamInfo", e.target.value)}
                  className="text-sm resize-none"
                  rows={4}
                  data-testid="daily-flight-log-view-notam-info"
                />
              </div>
            </section>

            {/* 5. 비고 / 인수인계 */}
            <section className="rounded-lg border bg-card p-4 space-y-3">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-primary" />
                {t({ ko: "비고 / 인수인계", en: "Remarks / Handover" })}
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "비고", en: "Remarks" })}
                </Label>
                <Textarea
                  value={editData.remarks ?? ""}
                  onChange={(e) => set("remarks", e.target.value)}
                  className="text-sm resize-none"
                  rows={3}
                  data-testid="daily-flight-log-view-remarks"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "인수인계 메모", en: "Handover Notes" })}
                </Label>
                <Textarea
                  value={editData.handoverNotes ?? ""}
                  onChange={(e) => set("handoverNotes", e.target.value)}
                  className="text-sm resize-none"
                  rows={3}
                  data-testid="daily-flight-log-view-handover-notes"
                />
              </div>
            </section>
          </div>
        </ScrollArea>

        <DialogFooter className="flex-none">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="sm:mr-auto"
          >
            {t({ ko: "닫기", en: "Close" })}
          </Button>
          {onOpenFullPage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenFullPage(log)}
              data-testid="open-daily-flight-log-full-page"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              {t({ ko: "Documentation 으로 이동", en: "Open in Documentation" })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      <PdfPreviewDialog
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={t({ ko: "일일 운항 일지 PDF", en: "Daily Flight Log PDF" })}
        generateBlob={() =>
          generateDailyFlightLogPdfBlob({
            log: { ...log, ...editData },
            version: documents.length + 1,
          })
        }
        filename={safePdfFilename({
          prefix: "DFL",
          flightDate: log.logDate,
          // 기존 PDF 수 + 1 → _1, _2 … 순번 (브리핑/FPL 컨벤션 동일)
          suffix: documents.length + 1,
        })}
        onUpload={async (file) => {
          await uploadMutation.mutateAsync({ key: log.logDate ?? "", file });
          toast.success(
            t({ ko: "PDF 업로드 완료", en: "PDF uploaded successfully" })
          );
        }}
        uploadPending={uploadMutation.isPending}
        testIdPrefix="daily-flight-log-view-pdf"
      />
    </Dialog>
  );
}
