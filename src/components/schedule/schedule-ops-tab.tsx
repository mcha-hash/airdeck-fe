"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { toast } from "sonner";
import { useDeleteOfp } from "@/services/ofp";
import { usePermissions } from "@/hooks/use-permissions";
import { Clock, Fuel, X, AlertTriangle, Navigation, Gauge, Link2 } from "lucide-react";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { ScheduleOpsDurationGantt } from "./schedule-ops-duration-gantt";
import {
  ScheduleTimeHistoryPopover,
  type TimeField,
} from "./schedule-time-history-popover";
import { timeToMinutes, minutesToTimeStr } from "@/components/common/timeline-primitives";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { FormGrid } from "@/components/common/form-grid";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import type { Heliport } from "@/services/heliport";


// 섹션별 입력 이력 팝오버가 보여줄 필드. 모듈 상수로 둬야 매 렌더 새 배열이 되지 않는다.
const ACTUAL_TIME_FIELDS: readonly TimeField[] = ["atd", "ata"];
const ENGINE_TIME_FIELDS: readonly TimeField[] = ["engineOn", "engineOff"];

interface ScheduleOpsTabProps {
  isCreating: boolean;
  /** 입력 이력 조회용. 신규 작성 중이면 undefined. */
  scheduleId?: string;
  atd: string;
  ata: string;
  onAtdChange: (v: string) => void;
  onAtaChange: (v: string) => void;
  currentNormalizedStatus: string;
  /** 실제 시간상 ETD(+유예)를 지났는데 ATD 미기록 — ATD 입력 옆에 경고 노출 */
  departureOverdue: boolean;
  /** 실제 시간상 ETA(+유예)를 지났는데 ATA 미기록 — ATA 입력 옆에 경고 노출 */
  arrivalOverdue: boolean;
  /** BE 에 저장된 원본 ATD (dirty 추적용) */
  savedAtd: string;
  /** BE 에 저장된 원본 ATA (dirty 추적용) */
  savedAta: string;
  /** BE 에 저장된 ETD (ATD 입력 시 참조용, read-only) */
  scheduledEtd: string;
  /** BE 에 저장된 ETA (ATA 입력 시 참조용, read-only) */
  scheduledEta: string;
  onRecordTimes: () => void;
  /** ATD 단독 clear — BE 에 null 명시 전송. savedAtd 존재 시에만 호출. */
  onClearAtd: () => void;
  /** ATA 단독 clear — BE 에 null 명시 전송. savedAta 존재 시에만 호출. */
  onClearAta: () => void;
  isTimesPending: boolean;
  /** 지연 사유 — BE 가 delayYn=true 로 판정한 운항에만 노출. 인라인 "사유 저장" 버튼으로 즉시 PUT (다른 dirty 필드는 미커밋). */
  delayReason: string;
  onDelayReasonChange: (v: string) => void;
  /** 노출 여부 — schedule.delayYn === true 또는 기존 delayReason 값 존재 시 true */
  showDelayReason: boolean;
  /** 입력값이 BE 저장값과 다른가 — 저장 버튼 dirty 가드 */
  delayReasonChanged: boolean;
  onSaveDelayReason: () => Promise<void>;
  isDelayReasonSaving: boolean;
  /** 취소 사유 — CANCELED 상태에서만 read-only 표시. 입력은 상태 전이 다이얼로그가 담당. */
  cancelReason: string;
  /** 연료 (kg) — BE: departureFuel / arrivalFuel / fuelConsumed. departureFuel 은 W&B 계산기에 default 로 전파. */
  departureFuel: number;
  arrivalFuel: number;
  fuelConsumed: number;
  onDepartureFuelChange: (v: number) => void;
  onArrivalFuelChange: (v: number) => void;
  onFuelConsumedChange: (v: number) => void;
  /** 연료 입력값이 BE 저장값과 다른가 — 인라인 "연료 저장" 버튼 dirty 가드 */
  fuelChanged: boolean;
  /** PATCH /schedules/{id}/fuel 전용 endpoint 호출 — IN_FLIGHT/FINISHED/CANCELED 에서도 동작 */
  onSaveFuel: () => Promise<void>;
  isFuelSaving: boolean;
  /** 회항 처리 — arrivalHeliportId + divertReason. PATCH /schedules/{id}/divert. 상태 제한 없음. */
  divertArrivalHeliportId: string;
  onDivertArrivalHeliportIdChange: (v: string) => void;
  divertReason: string;
  onDivertReasonChange: (v: string) => void;
  /** 회항 저장 버튼 dirty 가드 — 현재 폼 값이 BE 저장값과 다를 때 true */
  divertChanged: boolean;
  onSaveDivert: () => Promise<void>;
  isDivertSaving: boolean;
  /** 헬리포트 마스터 목록 (SearchableCombobox 용) */
  heliports: (Heliport & { heliportCode: string })[];
  isHeliportsPending: boolean;
  engineOn: string;
  engineOff: string;
  onEngineOnChange: (v: string) => void;
  onEngineOffChange: (v: string) => void;
  savedEngineOn: string;
  savedEngineOff: string;
  dutyReportTime: string;
  briefingTime: string;
  onDutyReportTimeChange: (v: string) => void;
  onBriefingTimeChange: (v: string) => void;
  onRecordEngineTime: () => void;
  isEnginePending: boolean;
  engineChanged: boolean;
  /** 연결편(trip) 소속 정보 — 값 있을 때만 표시. tripId 없으면(단독 스케줄) 렌더 안 함. */
  tripId?: string;
  /** trip 내 leg 순번 (1..N) */
  legSequence?: number;
  /** trip 내 마지막 leg 여부 */
  isTerminalLeg?: boolean;
  /** BE 산출 4종 시간(분) + 간트 차트용 마일스톤 시각 ("HH:mm") — 표시용. 없으면 undefined */
  durations?: {
    flightDurationMin?: number;
    crewFlightDurationMin?: number;
    flightDutyDurationMin?: number;
    dutyDurationMin?: number;
    // 간트 차트용 마일스톤 시각. FlightDurationResponse 출처.
    dutyReportTime?: string;
    engineOn?: string;
    atd?: string;
    ata?: string;
    engineOff?: string;
    briefingTime?: string;
  };
}

export function ScheduleOpsTab({
  isCreating,
  scheduleId,
  atd,
  ata,
  onAtdChange,
  onAtaChange,
  currentNormalizedStatus,
  departureOverdue,
  arrivalOverdue,
  savedAtd,
  savedAta,
  scheduledEtd,
  scheduledEta,
  onRecordTimes,
  onClearAtd,
  onClearAta,
  isTimesPending,
  delayReason,
  onDelayReasonChange,
  showDelayReason,
  delayReasonChanged,
  onSaveDelayReason,
  isDelayReasonSaving,
  cancelReason,
  departureFuel,
  arrivalFuel,
  fuelConsumed,
  onDepartureFuelChange,
  onArrivalFuelChange,
  onFuelConsumedChange,
  fuelChanged,
  onSaveFuel,
  isFuelSaving,
  divertArrivalHeliportId,
  onDivertArrivalHeliportIdChange,
  divertReason,
  onDivertReasonChange,
  divertChanged,
  onSaveDivert,
  isDivertSaving,
  heliports,
  isHeliportsPending,
  engineOn,
  engineOff,
  onEngineOnChange,
  onEngineOffChange,
  savedEngineOn,
  savedEngineOff,
  dutyReportTime,
  briefingTime,
  onDutyReportTimeChange,
  onBriefingTimeChange,
  onRecordEngineTime,
  isEnginePending,
  engineChanged,
  tripId,
  legSequence,
  isTerminalLeg,
  durations,
}: ScheduleOpsTabProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  // 연결편 해제 — DELETE /ofps/{tripId}(tripId=ofpId) 로 OFP 삭제 → 멤버 전체 trip 소속 소거.
  const deleteOfpMutation = useDeleteOfp();
  const [releaseOpen, setReleaseOpen] = React.useState(false);
  const confirmReleaseTrip = async () => {
    if (!tripId) return;
    try {
      await deleteOfpMutation.mutateAsync(tripId);
      toast.success(
        t({ ko: "연결편을 해제했습니다.", en: "Trip released." }),
      );
    } catch {
      // 실패 사유 토스트는 apiClient 가 표시.
    }
  };

  // 시각 입력 기본값(baseValue) — 비어있을 때 표시·편집 기준. 엔진시동=ATD, 엔진정지=ATA,
  // 출두=(엔진시동‖ATD)−1h, 브리핑=(엔진정지‖ATA)+30m. 포커스 시 그 값이 실제로 커밋됨.
  const dutyReportBase = (() => {
    const src = engineOn || atd;
    return src ? minutesToTimeStr(timeToMinutes(src) - 60) : "";
  })();
  const briefingBase = (() => {
    const src = engineOff || ata;
    return src ? minutesToTimeStr(timeToMinutes(src) + 30) : "";
  })();

  // fuelConsumed 자동 계산 힌트 — departure - arrival. 사용자가 명시적으로 다른 값 입력 시 hint 와 차이 표시.
  const fuelConsumedAuto =
    departureFuel > 0 && arrivalFuel >= 0
      ? Math.max(0, departureFuel - arrivalFuel)
      : null;
  const fuelMismatch =
    fuelConsumedAuto !== null && fuelConsumed > 0 && fuelConsumed !== fuelConsumedAuto;

  // 상태 기반 ATD/ATA 활성화 가드 — 사후 보정 흐름까지 포괄.
  // - ATD: CONFIRMED/IN_FLIGHT/FINISHED 상태에서 입력 가능. 그 외에도 이미 값이 있으면 수정 허용.
  // - ATA: IN_FLIGHT/FINISHED 상태에서 입력 가능. 그 외에도 이미 값이 있으면 수정 허용.
  // - PENDING/PLANNED/CANCELED 에서는 신규 입력 차단 (운항 의미 없음).
  const ATD_ALLOWED_STATES = ["CONFIRMED", "IN_FLIGHT", "FINISHED"];
  const ATA_ALLOWED_STATES = ["IN_FLIGHT", "FINISHED"];
  const isAtdDisabled =
    !ATD_ALLOWED_STATES.includes(currentNormalizedStatus) && !savedAtd;
  const isAtaDisabled =
    !ATA_ALLOWED_STATES.includes(currentNormalizedStatus) && !savedAta;

  const atdDisabledTitle = isAtdDisabled
    ? t({
        ko: "ATD는 확정·운항 중·완료 상태에서만 기록할 수 있습니다.",
        en: "ATD can be recorded only in CONFIRMED, IN_FLIGHT, or FINISHED status.",
      })
    : undefined;
  const ataDisabledTitle = isAtaDisabled
    ? t({
        ko: "ATA는 운항 중·완료 상태에서만 기록할 수 있습니다.",
        en: "ATA can be recorded only in IN_FLIGHT or FINISHED status.",
      })
    : undefined;

  // 작업 2 (옵션 B): dirty 추적 — 변경된 필드가 있어야 Record Times 버튼 활성
  const atdDirty = atd !== savedAtd;
  const ataDirty = ata !== savedAta;
  const hasTimesChange = atdDirty || ataDirty;

  // 엔진 시각 — ATA 와 동일하게 IN_FLIGHT/FINISHED 에서만 신규 입력 허용.
  // 이미 저장된 값이 있으면(수정 케이스) 허용.
  const ENGINE_ALLOWED_STATES = ["IN_FLIGHT", "FINISHED"];
  const isEngineDisabled =
    !ENGINE_ALLOWED_STATES.includes(currentNormalizedStatus) &&
    !savedEngineOn &&
    !savedEngineOff;
  const engineDisabledTitle = isEngineDisabled
    ? t({
        ko: "엔진 시각은 운항 중·완료 상태에서만 기록할 수 있습니다.",
        en: "Engine times can be recorded only in IN_FLIGHT or FINISHED status.",
      })
    : undefined;

  // 연결편 leg 위치 배지 — 첫/최종이 동시(1레그 단독 트립)면 "단독 leg" 로 통합, 아니면 각각 표시
  const isFirstLeg = legSequence === 1;
  const isFinalLeg = isTerminalLeg === true;
  const legEdgeLabel =
    isFirstLeg && isFinalLeg
      ? { ko: "단독 leg", en: "SINGLE LEG" }
      : isFinalLeg
        ? { ko: "최종 leg", en: "FINAL LEG" }
        : isFirstLeg
          ? { ko: "첫 leg", en: "FIRST LEG" }
          : null;

  return (
    <TabsContent value="ops" className="space-y-4 mt-0">
      {isCreating ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
          data-testid="schedule-ops-pending-create"
        >
          {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
        </div>
      ) : (
        <>
          {/* 연결편(trip) 소속 정보 — tripId 있을 때만 표시. N(총 leg 수)은 이 탭에서 알 수 없어 생략. */}
          {tripId && (
            <div
              className={cn(
                "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                "border-info/20 bg-info/10 text-info"
              )}
              data-testid="schedule-trip-leg-info"
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {typeof legSequence === "number"
                  ? t({ ko: `연결편 ${legSequence}편째`, en: `Leg ${legSequence}` })
                  : t({ ko: "연결편", en: "Connected trip" })}
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-help font-mono text-info/70">
                    · #{tripId.slice(0, 8)}
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  hideArrow
                  className="bg-popover text-popover-foreground border border-border shadow-md"
                >
                  <span className="font-mono text-xs">{tripId}</span>
                </TooltipContent>
              </Tooltip>
              {legEdgeLabel && (
                <Badge
                  variant="outline"
                  className="h-5 rounded-full border-info/30 bg-info px-1.5 py-0 text-xs font-semibold text-info-foreground"
                >
                  {t(legEdgeLabel)}
                </Badge>
              )}
              {canWrite("schedule") && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="ml-0.5 rounded-full p-0.5 text-info/60 transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      aria-label={t({ ko: "연결편 해제", en: "Release trip" })}
                      data-testid="schedule-trip-release-button"
                      disabled={deleteOfpMutation.isPending}
                      onClick={() => setReleaseOpen(true)}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    hideArrow
                    className="bg-popover text-popover-foreground border border-border shadow-md"
                  >
                    {t({
                      ko: "연결편 해제 — 묶인 모든 레그의 연결이 풀립니다.",
                      en: "Release trip — unlinks all legs.",
                    })}
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          )}
          {/* 연결편 해제 확인 — 전 레그에 영향 + OFP 문서 삭제라 danger 컨펌 필수 */}
          <ConfirmationModal
            open={releaseOpen}
            onOpenChange={setReleaseOpen}
            type="danger"
            title={t({ ko: "연결편 해제", en: "Release trip" })}
            description={t({
              ko: "이 연결편에 묶인 모든 레그의 연결(trip)이 해제되고 OFP 문서도 함께 삭제됩니다. 되돌리려면 다시 OFP 를 생성해야 합니다.",
              en: "All legs in this trip will be unlinked and the OFP document will be deleted. To undo, create the OFP again.",
            })}
            confirmText={t({ ko: "해제", en: "Release" })}
            cancelText={t({ ko: "취소", en: "Cancel" })}
            confirmKey="r"
            onConfirm={confirmReleaseTrip}
          />
          {durations && <ScheduleOpsDurationGantt durations={durations} />}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                {t({
                  ko: "실제 운항 시간 (ATD/ATA)",
                  en: "Actual Times (ATD/ATA)",
                })}
              </h3>
              <ScheduleTimeHistoryPopover
                scheduleId={scheduleId}
                fields={ACTUAL_TIME_FIELDS}
                testId="actual-times-history-button"
              />
            </div>
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  ETD
                  <span className="ml-0.5 rounded-sm bg-muted px-1 py-0 text-xs text-muted-foreground leading-4">
                    {t({ ko: "계획", en: "Planned" })}
                  </span>
                </span>
                <div className="flex h-9 items-center rounded-md border border-border bg-muted/50 px-3">
                  <span className="font-mono text-sm text-muted-foreground">
                    {scheduledEtd || "—"}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  ETA
                  <span className="ml-0.5 rounded-sm bg-muted px-1 py-0 text-xs text-muted-foreground leading-4">
                    {t({ ko: "계획", en: "Planned" })}
                  </span>
                </span>
                <div className="flex h-9 items-center rounded-md border border-border bg-muted/50 px-3">
                  <span className="font-mono text-sm text-muted-foreground">
                    {scheduledEta || "—"}
                  </span>
                </div>
              </div>
            </FormGrid>
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">ATD</Label>
                  {savedAtd && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={onClearAtd}
                      disabled={isTimesPending}
                      data-testid="clear-atd-button"
                      title={t({ ko: "ATD 삭제", en: "Clear ATD" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <div title={atdDisabledTitle}>
                  <TimePickerHybrid
                    value={atd}
                    onChange={onAtdChange}
                    baseValue={scheduledEtd}
                    className="h-9 text-sm"
                    disabled={isAtdDisabled}
                  />
                </div>
                {departureOverdue && !atd && (
                  <p
                    className="text-xs text-destructive flex items-center gap-1"
                    data-testid="atd-overdue-warning"
                  >
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {t({
                      ko: "ETD가 지났습니다. ATD를 기록해 주세요.",
                      en: "ETD has passed. Please record ATD.",
                    })}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">ATA</Label>
                  {savedAta && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={onClearAta}
                      disabled={isTimesPending}
                      data-testid="clear-ata-button"
                      title={t({ ko: "ATA 삭제", en: "Clear ATA" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <div title={ataDisabledTitle}>
                  <TimePickerHybrid
                    value={ata}
                    onChange={onAtaChange}
                    baseValue={scheduledEta}
                    className="h-9 text-sm"
                    disabled={isAtaDisabled}
                  />
                </div>
                {arrivalOverdue && !ata && (
                  <p
                    className="text-xs text-destructive flex items-center gap-1"
                    data-testid="ata-overdue-warning"
                  >
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {currentNormalizedStatus === "IN_FLIGHT"
                      ? t({
                          ko: "ETA가 지났습니다. ATA를 기록해 주세요.",
                          en: "ETA has passed. Please record ATA.",
                        })
                      : t({
                          ko: "ETA가 지났습니다. 먼저 ATD를 기록하세요.",
                          en: "ETA has passed. Record ATD first.",
                        })}
                  </p>
                )}
              </div>
            </FormGrid>
            <Button
              type="button"
              size="sm"
              onClick={onRecordTimes}
              disabled={isTimesPending || !hasTimesChange}
              data-testid="record-times-button"
              title={
                !hasTimesChange
                  ? t({
                      ko: "변경된 시간이 없습니다.",
                      en: "No time changes to record.",
                    })
                  : undefined
              }
            >
              {t({ ko: "시간 기록", en: "Record Times" })}
            </Button>
            {/* 지연 사유 — BE 가 delayYn=true 로 판정한 운항에만 노출. 인라인 저장 버튼으로 즉시 PUT. */}
            {showDelayReason && (
              <div className="space-y-1.5" data-testid="delay-reason-field">
                <Label className="text-sm">
                  {t({ ko: "지연 사유", en: "Delay Reason" })}
                </Label>
                <div className="flex items-end gap-2">
                  <Input
                    value={delayReason}
                    onChange={(e) => onDelayReasonChange(e.target.value)}
                    className="h-9 text-sm flex-1"
                    placeholder={t({
                      ko: "예: 풍속 초과, 기체 점검 지연",
                      en: "e.g., Wind exceeded, aircraft inspection delay",
                    })}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={onSaveDelayReason}
                    disabled={isDelayReasonSaving || !delayReasonChanged}
                    data-testid="save-delay-reason-button"
                    title={
                      !delayReasonChanged
                        ? t({
                            ko: "변경된 사유가 없습니다.",
                            en: "No reason changes to save.",
                          })
                        : undefined
                    }
                  >
                    {t({ ko: "사유 저장", en: "Save Reason" })}
                  </Button>
                </div>
              </div>
            )}
            {/* 취소 사유 — 상태 전이 다이얼로그에서만 입력. 전용 endpoint 가 없어 read-only. */}
            {currentNormalizedStatus === "CANCELED" && cancelReason ? (
              <div className="space-y-1.5" data-testid="cancel-reason-field">
                <Label className="text-sm">
                  {t({ ko: "취소 사유", en: "Cancel Reason" })}
                </Label>
                <p className="text-sm text-destructive rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2">
                  {cancelReason}
                </p>
              </div>
            ) : null}
          </div>
          {/* 엔진 시각 — PATCH /schedules/{id}/engineTime. BE 가 4종 시간 산출·저장. */}
          <div
            className="rounded-lg border p-3 space-y-3 bg-card"
            data-testid="schedule-engine-time-section"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Gauge className="h-4 w-4 text-primary" />
                {t({ ko: "엔진 시각", en: "Engine Times" })}
              </h3>
              <ScheduleTimeHistoryPopover
                scheduleId={scheduleId}
                fields={ENGINE_TIME_FIELDS}
                testId="engine-times-history-button"
              />
            </div>
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">
                    {t({ ko: "엔진 시동 (Engine On)", en: "Engine On" })}
                  </Label>
                  {engineOn && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => onEngineOnChange("")}
                      disabled={isEnginePending || isEngineDisabled}
                      data-testid="clear-engine-on-button"
                      title={t({ ko: "엔진 시동 삭제", en: "Clear Engine On" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <div title={engineDisabledTitle}>
                  <TimePickerHybrid
                    value={engineOn}
                    onChange={onEngineOnChange}
                    baseValue={atd}
                    className="h-9 text-sm"
                    disabled={isEngineDisabled}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">
                    {t({ ko: "엔진 정지 (Engine Off)", en: "Engine Off" })}
                  </Label>
                  {engineOff && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => onEngineOffChange("")}
                      disabled={isEnginePending || isEngineDisabled}
                      data-testid="clear-engine-off-button"
                      title={t({ ko: "엔진 정지 삭제", en: "Clear Engine Off" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <div title={engineDisabledTitle}>
                  <TimePickerHybrid
                    value={engineOff}
                    onChange={onEngineOffChange}
                    baseValue={ata}
                    className="h-9 text-sm"
                    disabled={isEngineDisabled}
                  />
                </div>
              </div>
            </FormGrid>
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">
                    {t({ ko: "출두 (Report)", en: "Duty Report" })}
                  </Label>
                  {dutyReportTime && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => onDutyReportTimeChange("")}
                      disabled={isEnginePending || isEngineDisabled}
                      data-testid="clear-duty-report-button"
                      title={t({ ko: "출두 삭제", en: "Clear Duty Report" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t({ ko: "기본: 엔진시동 −1h", en: "Default: Engine On −1h" })}
                </p>
                <div title={engineDisabledTitle}>
                  <TimePickerHybrid
                    value={dutyReportTime}
                    onChange={onDutyReportTimeChange}
                    baseValue={dutyReportBase}
                    className="h-9 text-sm"
                    disabled={isEngineDisabled}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between min-h-5">
                  <Label className="text-sm">
                    {t({ ko: "브리핑 (Briefing)", en: "Briefing" })}
                  </Label>
                  {briefingTime && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => onBriefingTimeChange("")}
                      disabled={isEnginePending || isEngineDisabled}
                      data-testid="clear-briefing-button"
                      title={t({ ko: "브리핑 삭제", en: "Clear Briefing" })}
                    >
                      <X className="h-3 w-3 mr-0.5" />
                      {t({ ko: "지우기", en: "Clear" })}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t({ ko: "기본: 엔진정지 +30m", en: "Default: Engine Off +30m" })}
                </p>
                <div title={engineDisabledTitle}>
                  <TimePickerHybrid
                    value={briefingTime}
                    onChange={onBriefingTimeChange}
                    baseValue={briefingBase}
                    className="h-9 text-sm"
                    disabled={isEngineDisabled}
                  />
                </div>
              </div>
            </FormGrid>
            <Button
              type="button"
              size="sm"
              onClick={onRecordEngineTime}
              disabled={isEnginePending || !engineChanged}
              data-testid="record-engine-time-button"
              title={
                !engineChanged
                  ? t({
                      ko: "변경된 엔진 시각이 없습니다.",
                      en: "No engine time changes to record.",
                    })
                  : undefined
              }
            >
              {t({ ko: "엔진시각 기록", en: "Record Engine Times" })}
            </Button>
          </div>
          {/* 연료량 — W&B 계산기의 fuel weight default 로 departureFuel 이 전파됨 (selectedWb 미존재 시).
              저장은 PATCH /schedules/{id}/fuel 전용 endpoint 사용 (IN_FLIGHT/FINISHED/CANCELED 에서도 동작) — 메인 Save 버튼은 fuel 미커밋. */}
          <div
            className="rounded-lg border p-3 space-y-3 bg-card"
            data-testid="schedule-fuel-section"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Fuel className="h-4 w-4 text-primary" />
                {t({ ko: "연료량 (kg)", en: "Fuel (kg)" })}
              </h3>
              <Button
                type="button"
                size="sm"
                onClick={onSaveFuel}
                disabled={isFuelSaving || !fuelChanged}
                data-testid="save-fuel-button"
                title={
                  !fuelChanged
                    ? t({
                        ko: "변경된 연료 값이 없습니다.",
                        en: "No fuel changes to save.",
                      })
                    : undefined
                }
              >
                {t({ ko: "연료 저장", en: "Save Fuel" })}
              </Button>
            </div>
            <FormGrid cols={3} gap="sm">
              <div className="space-y-1.5">
                <Label className="text-sm" htmlFor="schedule-departure-fuel">
                  {t({ ko: "출발 연료", en: "Departure" })}
                </Label>
                <Input
                  id="schedule-departure-fuel"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  value={departureFuel || ""}
                  onChange={(e) =>
                    onDepartureFuelChange(Math.max(0, Number(e.target.value) || 0))
                  }
                  placeholder="850"
                  className="h-9 text-sm font-mono"
                  data-testid="schedule-departure-fuel-input"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm" htmlFor="schedule-arrival-fuel">
                  {t({ ko: "도착 연료", en: "Arrival" })}
                </Label>
                <Input
                  id="schedule-arrival-fuel"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  value={arrivalFuel || ""}
                  onChange={(e) =>
                    onArrivalFuelChange(Math.max(0, Number(e.target.value) || 0))
                  }
                  placeholder="300"
                  className="h-9 text-sm font-mono"
                  data-testid="schedule-arrival-fuel-input"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm" htmlFor="schedule-fuel-consumed">
                  {t({ ko: "소비 연료", en: "Consumed" })}
                </Label>
                <Input
                  id="schedule-fuel-consumed"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  value={fuelConsumed || ""}
                  onChange={(e) =>
                    onFuelConsumedChange(Math.max(0, Number(e.target.value) || 0))
                  }
                  placeholder={
                    fuelConsumedAuto !== null ? String(fuelConsumedAuto) : "550"
                  }
                  className="h-9 text-sm font-mono"
                  data-testid="schedule-fuel-consumed-input"
                />
              </div>
            </FormGrid>
            {fuelConsumedAuto !== null && (
              <p
                className={cn(
                  "text-xs",
                  fuelMismatch
                    ? "text-warning"           // 연료 불일치 경고 → warning
                    : "text-muted-foreground",
                )}
              >
                {fuelMismatch
                  ? t({
                      ko: `자동 계산: 출발 - 도착 = ${fuelConsumedAuto}kg (현재 입력과 다름)`,
                      en: `Auto: dep - arr = ${fuelConsumedAuto}kg (differs from input)`,
                    })
                  : t({
                      ko: `자동 계산: 출발 - 도착 = ${fuelConsumedAuto}kg`,
                      en: `Auto: dep - arr = ${fuelConsumedAuto}kg`,
                    })}
              </p>
            )}
          </div>
          {/* 회항 처리 — PATCH /schedules/{id}/divert. 상태 제한 없음. arrivalHeliportId + divertReason 필수. */}
          <div
            className="rounded-lg border p-3 space-y-3 bg-card"
            data-testid="schedule-divert-section"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Navigation className="h-4 w-4 text-primary" />
                {t({ ko: "회항 처리", en: "Divert" })}
              </h3>
              <Button
                type="button"
                size="sm"
                onClick={onSaveDivert}
                disabled={isDivertSaving || !divertChanged}
                data-testid="save-divert-button"
                title={
                  !divertChanged
                    ? t({
                        ko: "변경된 회항 정보가 없습니다.",
                        en: "No divert changes to save.",
                      })
                    : undefined
                }
              >
                {t({ ko: "회항 저장", en: "Save Divert" })}
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm" htmlFor="schedule-divert-heliport">
                {t({ ko: "변경 도착 헬리포트 *", en: "Alternate Arrival Heliport *" })}
              </Label>
              <SearchableCombobox
                items={heliports}
                value={divertArrivalHeliportId}
                onChange={onDivertArrivalHeliportIdChange}
                getKey={(h) => h.heliportCode}
                getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
                renderItem={(h) => (
                  <>
                    <span className="font-mono">{h.heliportCode}</span>
                    {h.heliportName && (
                      <span className="ml-1.5 text-muted-foreground">{h.heliportName}</span>
                    )}
                  </>
                )}
                placeholder={
                  isHeliportsPending
                    ? t({ ko: "로딩 중…", en: "Loading…" })
                    : t({ ko: "헬기장 선택", en: "Select heliport" })
                }
                disabled={isHeliportsPending}
                data-testid="schedule-divert-heliport-combobox"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm" htmlFor="schedule-divert-reason">
                {t({ ko: "회항 사유 *", en: "Divert Reason *" })}
              </Label>
              <Input
                id="schedule-divert-reason"
                value={divertReason}
                onChange={(e) => onDivertReasonChange(e.target.value)}
                className="h-9 text-sm"
                placeholder={t({
                  ko: "예: 도착지 기상 악화 (시정 미달)",
                  en: "e.g., Weather deterioration at destination",
                })}
                data-testid="schedule-divert-reason-input"
              />
            </div>
          </div>
        </>
      )}
    </TabsContent>
  );
}
