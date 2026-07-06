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
import { FileText, AlertTriangle, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useScheduleDetail,
  useScheduleList,
  type Schedule,
} from "@/services/schedule";
import { useUploadDocument } from "@/services/documents";
import { useCreateOfp } from "@/services/ofp";
import {
  buildOfpDraft,
  draftToCalcInput,
  type OfpDraft,
  type OfpLegDraft,
} from "@/lib/ofp-draft";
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
  const tripId = legs.find((s) => s.tripId)?.tripId;
  const uploadOfpDoc = useUploadDocument("ofp");
  const createOfpMutation = useCreateOfp();

  const [pdfOpen, setPdfOpen] = React.useState(false);

  const pdfFilename = safePdfFilename({
    prefix: "OFP",
    scheduleNo: draft?.regMark,
    flightDate: draft?.legs[0]?.flightDate ?? null,
  });

  const isEmptyState = legs.length === 0;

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
          {tripId ? (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 border-info/20 bg-info/10 px-2.5 text-info"
            >
              <Check className="h-3.5 w-3.5" />
              {t({ ko: "연결편 확정됨", en: "Trip confirmed" })}
              <span className="font-mono text-info/70">
                #{tripId.slice(0, 8)}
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
            const pdfDisabled = !!calcError || mixedAircraft || isEmptyState;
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
        onOpenChange={setPdfOpen}
        title={t({ ko: "운항계획서 (OFP)", en: "Operational Flight Plan" })}
        generateBlob={async () => {
          const { generateOfpPdfBlob } = await import("@/lib/ofp-pdf");
          return generateOfpPdfBlob({
            draft: draft!,
            result: calculateOfp(draftToCalcInput(draft!)),
          });
        }}
        filename={pdfFilename}
        // 확정된 연결편(tripId=ofpId)이 없으면 이 스케줄로 즉시 확정 후 업로드.
        onUpload={async (file) => {
          try {
            let ofpId = tripId;
            if (!ofpId) {
              const created = await createOfpMutation.mutateAsync({
                scheduleIds: [scheduleId],
              });
              ofpId = created.id;
            }
            if (!ofpId) throw new Error("OFP id 확보 실패");
            await uploadOfpDoc.mutateAsync({ key: ofpId, file });
            toast.success(
              t({ ko: `${file.name} 업로드 완료`, en: `Uploaded ${file.name}` }),
            );
            setPdfOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }),
            );
            console.error(err);
          }
        }}
        uploadPending={uploadOfpDoc.isPending || createOfpMutation.isPending}
        testIdPrefix="ofp-pdf"
      />
    </div>
  );
}
