"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";
import { FileText, AlertTriangle, Check, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useScheduleDetail,
  useScheduleList,
  type Schedule,
} from "@/services/schedule";
import {
  useOfp,
  useConfirmOfpPdf,
  useRejectOfp,
  previewOfpPdf,
} from "@/services/ofp";
import {
  buildOfpDraft,
  draftToCalcInput,
  type OfpDraft,
  type OfpLegDraft,
} from "@/lib/ofp-draft";
import { buildOfpPdfRequest } from "@/lib/ofp-pdf-request";
import { calculateOfp, type OfpLegResult } from "@/lib/ofp-calc";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { safePdfFilename } from "@/lib/ofp-pdf";
import { OfpLegTable, tip } from "@/components/schedule/ofp-leg-table";

interface Props {
  scheduleId: string;
  readOnly?: boolean;
}

export function ScheduleOfpTab({ scheduleId, readOnly = false }: Props) {
  const { t } = useLanguage();

  // 자동 채우기 source — schedule. tripId 있으면 그 날 같은 트립 스케줄 전체 조회.
  const scheduleQuery = useScheduleDetail(scheduleId);
  const sched = scheduleQuery.data;
  const dayLegsQuery = useScheduleList(
    sched?.tripId && sched?.flightDate
      ? {
          startDate: sched.flightDate,
          endDate: sched.flightDate,
          aircraftId: sched.aircraftId,
        }
      : {},
  );
  // 레그 집합 — tripId 있으면 같은 트립의 스케줄 전체(legSequence 순), 없으면 단일 스케줄.
  const legs: Schedule[] = sched?.tripId
    ? (dayLegsQuery.data ?? [])
        .filter((s) => s.tripId === sched.tripId)
        .sort((a, b) => (a.legSequence ?? 0) - (b.legSequence ?? 0))
    : sched
      ? [sched]
      : [];

  const [draft, setDraft] = React.useState<OfpDraft | null>(null);

  // effect 에서 최신 legs 를 dep 없이 참조하기 위한 ref — legs 는 매 렌더 새 배열이라
  // dep 에 넣으면 재빌드 effect 가 편집 중에도 매번 실행됨.
  const legsRef = React.useRef(legs);
  React.useEffect(() => {
    legsRef.current = legs;
  });

  // 레그 집합(식별자 목록)이 바뀔 때만 드래프트 재빌드 — 사용자 편집 보존.
  const legIdsKey = legs.map((s) => s.id).join(",");
  React.useEffect(() => {
    if (legsRef.current.length === 0) return;
    setDraft(buildOfpDraft(legsRef.current));
  }, [scheduleId, legIdsKey]);

  const updateLeg = (i: number, patch: Partial<OfpLegDraft>) => {
    if (readOnly) return;
    setDraft((d) =>
      d
        ? {
            ...d,
            legs: d.legs.map((l, idx) => (idx === i ? { ...l, ...patch } : l)),
          }
        : d,
    );
  };

  let result: { legs: OfpLegResult[] } | null = null;
  let calcError: string | null = null;
  try {
    result = draft ? calculateOfp(draftToCalcInput(draft)) : null;
  } catch (e) {
    calcError = e instanceof Error ? e.message : String(e);
  }

  // 혼합 기체 경고 — OFP 1건은 단일 기체.
  const distinctAircraft = new Set(
    legs.map((s) => s.aircraftId).filter(Boolean),
  );
  const mixedAircraft = distinctAircraft.size > 1;

  // 연결편(trip) 확정은 스케줄 리스트의 "연결편 확정" 버튼(POST /ofps)으로 수행.
  // 확정된 tripId = ofpId. PDF 미리보기/확정/반려는 모두 이 ofpId 를 요구한다 (서버 렌더).
  const ofpId = legs.find((s) => s.tripId)?.tripId;
  const ofpQuery = useOfp(ofpId);
  const ofp = ofpQuery.data;
  const confirmOfp = useConfirmOfpPdf();
  const rejectOfp = useRejectOfp();

  const [pdfOpen, setPdfOpen] = React.useState(false);
  // 미리보기(POST /pdf)가 성공해 temp 가 만들어졌는지 — 확정/반려 활성 가드.
  const [previewReady, setPreviewReady] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState("");

  const pdfBusy = confirmOfp.isPending || rejectOfp.isPending;

  const pdfFilename = safePdfFilename({
    prefix: "OFP",
    scheduleNo: draft?.regMark,
    flightDate: draft?.legs[0]?.flightDate ?? null,
  });

  const isEmptyState = legs.length === 0;

  // 확정 — 미리보기(POST /pdf)로 만들어진 최신 temp 를 document_file 에 저장.
  const handleConfirmPdf = async () => {
    if (!ofpId) return;
    try {
      await confirmOfp.mutateAsync(ofpId);
      toast.success(
        t({ ko: "OFP 확정 저장 완료", en: "OFP confirmed and saved" }),
      );
      setRejectReason("");
      setPreviewReady(false);
      setPdfOpen(false);
    } catch (err) {
      // 에러 메시지는 apiClient 가 toast 로 노출 (temp 미생성 400 등).
      console.error(err);
    }
  };

  // 반려 — 최신 temp 폐기 + 사유 기록 (confirm 대칭).
  const handleRejectPdf = async () => {
    if (!ofpId || !rejectReason.trim()) return;
    try {
      await rejectOfp.mutateAsync({ ofpId, reason: rejectReason.trim() });
      toast.success(t({ ko: "OFP 반려 처리 완료", en: "OFP rejected" }));
      setRejectReason("");
      setPreviewReady(false);
      setPdfOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div data-testid="schedule-ofp-tab">
      {/* 상단 sticky 액션 헤더 */}
      <div
        className={cn(
          "sticky top-0 z-20 flex items-center justify-between gap-2 flex-wrap",
          "py-3 px-1 border-b border-border",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        )}
        data-testid="ofp-action-bar"
      >
        <div className="flex items-center gap-2 flex-wrap">
          {ofpId ? (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 border-info/20 bg-info/10 px-2.5 text-info"
            >
              <Check className="h-3.5 w-3.5" />
              {t({ ko: "연결편 확정됨", en: "Trip confirmed" })}
              <span className="font-mono text-info/70">
                #{ofpId.slice(0, 8)}
              </span>
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t({
                ko: "미확정 — 리스트의 '연결편 확정'으로 확정",
                en: "Not confirmed — use 'Confirm trip' in the list",
              })}
            </span>
          )}
          {ofp?.rejectedAt && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className="gap-1 bg-destructive/10 text-destructive border-destructive/30"
                >
                  <XCircle className="h-3 w-3" />
                  {t({ ko: "반려됨", en: "Rejected" })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent {...tip}>
                {ofp.rejectReason ||
                  t({ ko: "반려 사유 없음", en: "No reason provided" })}
              </TooltipContent>
            </Tooltip>
          )}
          {mixedAircraft && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className="gap-1 bg-destructive/10 text-destructive border-destructive/30"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t({ ko: "혼합 기체", en: "Mixed aircraft" })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent {...tip}>
                {t({
                  ko: "선택한 스케줄의 기체가 서로 다릅니다. OFP는 단일 기체만 지원합니다.",
                  en: "Selected schedules use different aircraft. An OFP covers a single aircraft.",
                })}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {!readOnly &&
          (() => {
            // 서버 렌더 미리보기는 확정된 OFP(ofpId) 필수 — 미확정이면 비활성.
            const pdfDisabled =
              !!calcError || mixedAircraft || isEmptyState || !ofpId;
            const reason = mixedAircraft
              ? t({
                  ko: "기체가 서로 다른 스케줄이 섞여 있습니다. OFP는 단일 기체만 지원합니다.",
                  en: "Selected schedules use different aircraft. An OFP covers a single aircraft.",
                })
              : calcError
                ? t({
                    ko: "계산 오류로 생성할 수 없습니다.",
                    en: "Cannot generate due to a calculation error.",
                  })
                : !ofpId
                  ? t({
                      ko: "먼저 리스트의 '연결편 확정'으로 OFP를 확정하세요.",
                      en: "Confirm the trip first via 'Confirm trip' in the list.",
                    })
                  : null;
            const btn = (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => setPdfOpen(true)}
                disabled={pdfDisabled}
                data-testid="ofp-pdf-button"
              >
                <FileText className="mr-1.5 h-4 w-4" />
                {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
              </Button>
            );
            // disabled 버튼은 hover 이벤트가 없어 span 으로 감싸 사유 툴팁 노출.
            return pdfDisabled && reason ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">{btn}</span>
                </TooltipTrigger>
                <TooltipContent {...tip}>{reason}</TooltipContent>
              </Tooltip>
            ) : (
              btn
            );
          })()}
      </div>

      {/* sticky 헤더 아래 스크롤 본문 */}
      <div className="space-y-4 pt-4">
        {/* 기체 제원 칩 행 */}
        {draft && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-2 py-0.5">
              <span className="text-xs text-muted-foreground">REG</span>
              <span className="text-xs font-mono font-semibold">
                {draft.regMark || "—"}
              </span>
            </div>
            {draft.aircraftType && (
              <span className="text-xs text-muted-foreground">
                {draft.aircraftType}
              </span>
            )}
            {[
              { label: "DEW", value: draft.dewKg },
              { label: "SOW", value: draft.sowKg },
              { label: "MTOW", value: draft.mtowKg },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="flex items-center gap-1 rounded-md border border-border bg-muted/30 px-2 py-0.5"
              >
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-xs font-mono font-medium">{value}</span>
              </div>
            ))}
            <span className="text-xs text-muted-foreground/60">
              {t({ ko: "kg · NM · min · ft", en: "kg · NM · min · ft" })}
            </span>
          </div>
        )}

        {draft ? (
          <OfpLegTable
            draft={draft}
            result={result}
            calcError={calcError}
            onUpdateLeg={updateLeg}
          />
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </div>

      <PdfPreviewDialog
        open={pdfOpen}
        onOpenChange={(o) => {
          setPdfOpen(o);
          if (!o) {
            setPreviewReady(false);
            setRejectReason("");
          }
        }}
        title={t({ ko: "운항계획서 (OFP)", en: "Operational Flight Plan" })}
        description={t({
          ko: "서버가 렌더한 미리보기입니다. 확정하면 문서로 저장되고, 반려하면 폐기됩니다.",
          en: "Server-rendered preview. Confirm to save as a document, or reject to discard.",
        })}
        // 서버 렌더: header+legs+results 를 POST /pdf 로 보내 PDF bytes 수신 + temp 보관.
        generateBlob={async () => {
          setPreviewReady(false);
          const calc = calculateOfp(draftToCalcInput(draft!));
          const body = buildOfpPdfRequest(draft!, calc, {
            ofpNo: ofp?.ofpNo,
            revision: ofp?.revision,
            mel: ofp?.mel,
            remarks: ofp?.remarks,
          });
          const blob = await previewOfpPdf(ofpId!, body);
          setPreviewReady(true);
          return blob;
        }}
        filename={pdfFilename}
        uploadPending={pdfBusy}
        testIdPrefix="ofp-pdf"
        rightPanel={
          <div className="flex flex-col gap-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {t({ ko: "확정", en: "Confirm" })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t({
                  ko: "미리보기된 PDF를 문서로 저장합니다 (버전 추가).",
                  en: "Save the previewed PDF as a document (new version).",
                })}
              </p>
              <Button
                type="button"
                className="w-full"
                onClick={handleConfirmPdf}
                disabled={!previewReady || pdfBusy}
                data-testid="ofp-pdf-confirm-button"
              >
                {confirmOfp.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-1.5 h-4 w-4" />
                )}
                {t({ ko: "확정 저장", en: "Confirm & save" })}
              </Button>
            </div>
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-sm font-medium">
                {t({ ko: "반려", en: "Reject" })}
              </p>
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder={t({
                  ko: "반려 사유를 입력하세요",
                  en: "Enter a reason for rejection",
                })}
                disabled={pdfBusy}
                data-testid="ofp-pdf-reject-reason"
              />
              <Button
                type="button"
                variant="outline"
                className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleRejectPdf}
                disabled={!previewReady || pdfBusy || !rejectReason.trim()}
                data-testid="ofp-pdf-reject-button"
              >
                {rejectOfp.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="mr-1.5 h-4 w-4" />
                )}
                {t({ ko: "반려", en: "Reject" })}
              </Button>
            </div>
          </div>
        }
      />
    </div>
  );
}
