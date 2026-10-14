"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  FileText,
  AlertTriangle,
  Check,
  Loader2,
  XCircle,
  Eye,
  ChevronDown,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { apiClient } from "@/lib/api/client";
import {
  useScheduleDetail,
  useScheduleList,
  type Schedule,
} from "@/services/schedule";
import { useDocumentList, getDocumentFileUrl } from "@/services/documents";
import { useAircraftDetail } from "@/services/aircraft";
import {
  useOfp,
  useCreateOfp,
  useUpdateOfp,
  ofpKeys,
  type Ofp,
  useConfirmOfpPdf,
  useRejectOfp,
  createOfpPdfPreview,
  fetchOfpPdfPreviewBlob,
} from "@/services/ofp";
import {
  buildOfpDraft,
  draftToCalcInput,
  restoreSavedLegs,
  copyRouteInputs,
  type OfpDraft,
  type OfpLegDraft,
} from "@/lib/ofp-draft";
import { buildOfpPdfRequest, draftToOfpLegs } from "@/lib/ofp-pdf-request";
import { calculateOfp, type OfpLegResult } from "@/lib/ofp-calc";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { safePdfFilename } from "@/lib/ofp-pdf";
import { OfpLegTable, tip } from "@/components/schedule/ofp-leg-table";
import { PreviousOfpPicker } from "@/components/schedule/previous-ofp-picker";
import { L } from "@/lib/i18n/common";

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

  // 기체 제원(DEW/MTOW) 보충 원천 — W&B 마스터에 없는 등록기호는 BE 기체 마스터에서 가져온다.
  const aircraftQuery = useAircraftDetail(sched?.aircraftId);
  const aircraft = aircraftQuery.data;

  // 확정된 연결편의 tripId = ofpId. 다편(trip)은 리스트의 "연결편 확정"으로만 묶는다.
  const tripOfpId = legs.find((s) => s.tripId)?.tripId;
  // 단독 운항: 확정 없이 'PDF 작성' 시 즉석 생성한 OFP id (스케줄 trip refetch 전까지의 브릿지).
  // no-ofpId 케이스는 탭 구조상 항상 단독편(legs=[sched]) 이므로 1-leg 자동 생성이 안전하다.
  const [createdOfpId, setCreatedOfpId] = React.useState<string | null>(null);
  React.useEffect(() => {
    setCreatedOfpId(null);
  }, [scheduleId]);
  const ofpId = tripOfpId ?? createdOfpId ?? undefined;
  const queryClient = useQueryClient();
  const createOfp = useCreateOfp();
  const updateOfp = useUpdateOfp();
  const ofpQuery = useOfp(ofpId);
  const ofp = ofpQuery.data;
  const confirmOfp = useConfirmOfpPdf();
  const rejectOfp = useRejectOfp();

  const [draft, setDraft] = React.useState<OfpDraft | null>(null);

  // effect 에서 최신 legs 를 dep 없이 참조하기 위한 ref — legs 는 매 렌더 새 배열이라
  // dep 에 넣으면 재빌드 effect 가 편집 중에도 매번 실행됨.
  const legsRef = React.useRef(legs);
  // 이 OFP 에 저장해 둔 레그 입력값 — 드래프트 빌드 시 복원 원천 (같은 이유로 ref).
  const savedLegsRef = React.useRef(ofp?.legs);
  React.useEffect(() => {
    legsRef.current = legs;
    savedLegsRef.current = ofp?.legs;
  });

  // 레그 집합(식별자 목록)이 바뀔 때만 드래프트 재빌드 — 사용자 편집 보존.
  // 기체 제원·저장된 OFP 조회 중에는 빌드를 미룬다. 먼저 만들면 응답 도착 시 재빌드되어
  // 그 사이 편집분이 날아간다.
  const legIdsKey = legs.map((s) => s.id).join(",");
  React.useEffect(() => {
    if (legsRef.current.length === 0) return;
    if (aircraftQuery.isLoading || ofpQuery.isLoading) return;
    setDraft(
      restoreSavedLegs(
        buildOfpDraft(legsRef.current, aircraft),
        savedLegsRef.current,
      ),
    );
  }, [scheduleId, legIdsKey, aircraft, aircraftQuery.isLoading, ofpQuery.isLoading]);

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

  // 기체 제원 미등록 — W&B 마스터·BE 기체 마스터 어디에도 DEW/MTOW 가 없다.
  // draftToCalcInput 이 이 경우 throw 하므로 calcError 도 함께 세팅된다.
  const specMissing =
    !!draft && (draft.dewKg === undefined || draft.mtowKg === undefined);

  // 확정·저장된 문서의 전 버전 이력 (revision DESC). "저장본 (N)" 이력 Popover 원천.
  const savedListQuery = useDocumentList("ofp", ofpId);
  const savedDocs = savedListQuery.data ?? [];

  const [pdfOpen, setPdfOpen] = React.useState(false);
  // 미리보기(POST /pdf)가 성공해 temp 가 만들어졌는지 — 확정/반려 활성 가드.
  const [previewReady, setPreviewReady] = React.useState(false);
  // /pdf 응답의 previewUrl — 확정(confirm) body 로 전달. 미리보기 성공 시 세팅.
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [savedOpen, setSavedOpen] = React.useState(false);
  // 이력에서 선택해 인앱 뷰어로 여는 저장본 버전 (미지정=최신).
  const [savedVersion, setSavedVersion] = React.useState<number | undefined>(
    undefined,
  );

  const pdfBusy = confirmOfp.isPending || rejectOfp.isPending;

  const pdfFilename = safePdfFilename({
    prefix: "OFP",
    scheduleNo: draft?.regMark,
    flightDate: draft?.legs[0]?.flightDate ?? null,
  });

  const isEmptyState = legs.length === 0;

  // 이전 OFP 불러오기 — 노선 운항(장기전세)은 거리·급유가 매번 같다. 목록에서 고른 OFP 의
  // 노선 고정값을 복사한다 (목록은 구간 순서가 같은 것만 보여 준다).
  const handleLoadPrevious = (prev: Ofp) => {
    const copied = draft ? copyRouteInputs(draft, prev.legs) : null;
    if (!copied) return;
    setDraft(copied);
    toast.success(
      t({
        ko: `이전 OFP(${prev.members?.[0]?.flightDate ?? ""})의 거리·급유·고도·GS·TAXI를 불러왔습니다.`,
        en: `Loaded distance, fuel, altitude, GS and taxi from a previous OFP (${prev.members?.[0]?.flightDate ?? ""}).`,
      }),
    );
  };

  // 확정 — 미리보기(POST /pdf)로 만들어진 최신 temp 를 previewUrl 로 지정해 document_file 에 저장.
  const handleConfirmPdf = async () => {
    if (!ofpId || !previewUrl) return;
    try {
      await confirmOfp.mutateAsync({ ofpId, previewUrl });
      toast.success(
        t({ ko: "OFP 확정 저장 완료", en: "OFP confirmed and saved" }),
      );
      setRejectReason("");
      setPreviewReady(false);
      setPreviewUrl(null);
      setPdfOpen(false);
    } catch (err) {
      // 에러 메시지는 apiClient 가 toast 로 노출 (previewUrl 불일치·temp 소실 등).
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
      setPreviewUrl(null);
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
              {legs.length > 1
                ? t({ ko: "연결편 확정됨", en: "Trip confirmed" })
                : t({ ko: "OFP 생성됨", en: "OFP created" })}
              <span className="font-mono text-info/70">
                #{ofpId.slice(0, 8)}
              </span>
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t({
                ko: "단독 운항 — 'PDF 작성' 시 OFP가 생성됩니다",
                en: "Single flight — an OFP is created when you author the PDF",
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
          {specMissing && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className="gap-1 bg-destructive/10 text-destructive border-destructive/30"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t({ ko: "기체 제원 미등록", en: "Aircraft spec missing" })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent {...tip}>
                {t({
                  ko: `${draft?.regMark || "등록기호 없음"}의 제원(자체중량·최대이륙중량)이 기체 관리에 등록되어 있지 않습니다. 기체 정보를 입력한 뒤 다시 시도하세요.`,
                  en: `Specs (empty weight / max takeoff weight) for ${draft?.regMark || "unregistered"} are not registered in fleet management. Enter the aircraft details and try again.`,
                })}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {!readOnly && !isEmptyState && (
          <div className="flex items-center gap-2">
            {draft && (
              <PreviousOfpPicker
                draft={draft}
                ofpId={ofpId}
                onPick={handleLoadPrevious}
              />
            )}
            {(() => {
              const pdfDisabled =
                !!calcError ||
                mixedAircraft ||
                specMissing ||
                isEmptyState ||
                !draft;
              const reason = mixedAircraft
                ? t({
                    ko: "기체가 서로 다른 스케줄이 섞여 있습니다. OFP는 단일 기체만 지원합니다.",
                    en: "Selected schedules use different aircraft. An OFP covers a single aircraft.",
                  })
                : specMissing
                  ? t({
                      ko: "기체 제원이 미등록되어 생성할 수 없습니다.",
                      en: "Cannot generate: aircraft spec is not registered.",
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
                  {t({ ko: "PDF 작성", en: "Create PDF" })}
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
            {(savedDocs.length > 0 || savedListQuery.isPending) && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5"
                    disabled={
                      savedDocs.length === 0 && !savedListQuery.isPending
                    }
                    data-testid="ofp-saved-pdf-button"
                  >
                    <Eye className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {savedListQuery.isPending
                        ? t({ ko: "저장본…", en: "Saved…" })
                        : t({
                            ko: `저장본 (${savedDocs.length})`,
                            en: `Saved (${savedDocs.length})`,
                          })}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-80 p-2 space-y-1"
                  align="end"
                  data-testid="ofp-saved-pdf-popover"
                >
                  {savedListQuery.isPending ? (
                    <p className="text-xs text-muted-foreground px-2 py-1">
                      {t(L.loading)}
                    </p>
                  ) : savedListQuery.isError ? (
                    <p className="text-xs text-destructive px-2 py-1">
                      {t({
                        ko: "이력을 불러오지 못했습니다.",
                        en: "Failed to load history.",
                      })}
                    </p>
                  ) : savedDocs.length === 0 ? (
                    <p className="text-xs text-muted-foreground px-2 py-1">
                      {t({ ko: "저장된 PDF가 없습니다.", en: "No saved PDFs." })}
                    </p>
                  ) : (
                    savedDocs.map((doc) => (
                      <div
                        key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                        className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                        data-testid={`ofp-saved-row-${doc.version ?? doc.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className="font-mono text-xs"
                            >
                              rev {doc.version ?? "-"}
                            </Badge>
                            <span className="font-medium truncate">
                              {doc.originalFilename ?? "-"}
                            </span>
                          </div>
                          <p className="text-muted-foreground font-mono text-xs mt-0.5 truncate">
                            {doc.createdBy ?? "-"}
                            {doc.createdAt ? ` · ${doc.createdAt}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2"
                            onClick={() => {
                              setSavedVersion(doc.version);
                              setSavedOpen(true);
                            }}
                            aria-label={t({ ko: "보기", en: "View" })}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {ofpId && (
                            <a
                              href={getDocumentFileUrl(
                                "ofp",
                                ofpId,
                                doc.version,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                              aria-label={t(L.download)}
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </PopoverContent>
              </Popover>
            )}
          </div>
        )}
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
                <span
                  className={cn(
                    "text-xs font-mono font-medium",
                    value === undefined && "text-destructive",
                  )}
                >
                  {value ?? "—"}
                </span>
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
            setPreviewUrl(null);
            setRejectReason("");
          }
        }}
        title={t({ ko: "운항계획서 (OFP)", en: "Operational Flight Plan" })}
        description={t({
          ko: "서버가 렌더한 미리보기입니다. 확정하면 문서로 저장되고, 반려하면 폐기됩니다.",
          en: "Server-rendered preview. Confirm to save as a document, or reject to discard.",
        })}
        // 서버 렌더: POST /pdf 로 header+legs+results 전송 → { previewUrl } 수신(temp 보관) →
        // previewUrl 을 blob 으로 받아 뷰어에 표시. previewUrl 은 확정 body 에 재사용.
        // 단독 운항으로 아직 OFP 가 없으면 확정 없이 1-leg OFP 를 즉석 생성해 ofpId 를 확보한다.
        generateBlob={async () => {
          setPreviewReady(false);
          setPreviewUrl(null);
          let id = ofpId;
          if (!id) {
            const created = await createOfp.mutateAsync({
              scheduleIds: [scheduleId],
            });
            id = created.id ?? undefined;
            if (!id) {
              throw new Error(
                t({ ko: "OFP 생성에 실패했습니다.", en: "Failed to create OFP." }),
              );
            }
            // 방금 만든 OFP 를 현재 입력값과 함께 캐시에 넣어 둔다. 비워 두면 조회가 끝날 때
            // 드래프트가 저장값(없음)으로 재빌드되어 입력 중이던 값이 날아간다.
            queryClient.setQueryData<Ofp>(ofpKeys.detail(id), {
              ...created,
              legs: draftToOfpLegs(draft!),
            });
            setCreatedOfpId(id);
          }
          // 입력값 저장 — 다음에 이 탭을 열거나 '이전 OFP 불러오기' 할 때의 원천.
          // 저장 실패가 PDF 작성을 막지는 않는다.
          try {
            await updateOfp.mutateAsync({ id, body: { legs: draftToOfpLegs(draft!) } });
          } catch (err) {
            console.error(err);
            toast.warning(
              t({
                ko: "OFP 입력값을 저장하지 못했습니다. PDF 작성은 계속합니다.",
                en: "Could not save OFP inputs. Continuing with the PDF.",
              }),
            );
          }
          const calc = calculateOfp(draftToCalcInput(draft!));
          const body = buildOfpPdfRequest(draft!, calc, {
            ofpNo: ofp?.ofpNo,
            revision: ofp?.revision,
            mel: ofp?.mel,
            remarks: ofp?.remarks,
          });
          const preview = await createOfpPdfPreview(id, body);
          if (!preview.previewUrl) {
            throw new Error(
              t({
                ko: "미리보기 링크를 받지 못했습니다.",
                en: "No preview link returned.",
              }),
            );
          }
          const blob = await fetchOfpPdfPreviewBlob(preview.previewUrl);
          setPreviewUrl(preview.previewUrl);
          setPreviewReady(true);
          return blob;
        }}
        filename={pdfFilename}
        uploadPending={pdfBusy}
        testIdPrefix="ofp-pdf"
        rightPanel={
          <div className="flex flex-col gap-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-foreground">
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
              <p className="text-sm font-semibold text-foreground">
                {t({ ko: "반려", en: "Reject" })}
              </p>
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                placeholder={t({
                  ko: "반려 사유를 입력하세요",
                  en: "Enter a reason for rejection",
                })}
                disabled={pdfBusy}
                data-testid="ofp-pdf-reject-reason"
              />
              <Button
                type="button"
                variant="destructive"
                className="w-full"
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

      <PdfPreviewDialog
        open={savedOpen}
        onOpenChange={(o) => {
          setSavedOpen(o);
          if (!o) setSavedVersion(undefined);
        }}
        title={
          savedVersion != null
            ? t({
                ko: `OFP 저장본 (rev ${savedVersion})`,
                en: `Saved OFP (rev ${savedVersion})`,
              })
            : t({ ko: "OFP 저장본", en: "Saved OFP" })
        }
        description={t({
          ko: "확정·저장된 PDF 저장본입니다.",
          en: "A confirmed and saved PDF.",
        })}
        // 이력에서 고른 버전(savedVersion) 을 열람. 미지정이면 최신본.
        generateBlob={async () =>
          apiClient.getBlob(`/api/v1/documents/ofp/${ofpId}/file`, {
            query: savedVersion != null ? { version: savedVersion } : undefined,
          })
        }
        filename={pdfFilename}
        testIdPrefix="ofp-saved-pdf"
      />
    </div>
  );
}
