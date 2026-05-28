"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Clock, Plane, ArrowRight, Fuel, X } from "lucide-react";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

interface ScheduleOpsTabProps {
  isCreating: boolean;
  atd: string;
  ata: string;
  onAtdChange: (v: string) => void;
  onAtaChange: (v: string) => void;
  displayedSelectValue: string;
  onNextStatusChange: (v: string) => void;
  cancelReason: string;
  onCancelReasonChange: (v: string) => void;
  allowedNextStatuses: string[];
  isCancelReasonEditable: boolean;
  cancelReasonChanged: boolean;
  currentNormalizedStatus: string;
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
  onChangeStatus: () => void;
  isStatusPending: boolean;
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
}

export function ScheduleOpsTab({
  isCreating,
  atd,
  ata,
  onAtdChange,
  onAtaChange,
  displayedSelectValue,
  onNextStatusChange,
  cancelReason,
  onCancelReasonChange,
  allowedNextStatuses,
  isCancelReasonEditable,
  cancelReasonChanged,
  currentNormalizedStatus,
  savedAtd,
  savedAta,
  scheduledEtd,
  scheduledEta,
  onRecordTimes,
  onClearAtd,
  onClearAta,
  onChangeStatus,
  isStatusPending,
  isTimesPending,
  delayReason,
  onDelayReasonChange,
  showDelayReason,
  delayReasonChanged,
  onSaveDelayReason,
  isDelayReasonSaving,
  departureFuel,
  arrivalFuel,
  fuelConsumed,
  onDepartureFuelChange,
  onArrivalFuelChange,
  onFuelConsumedChange,
  fuelChanged,
  onSaveFuel,
  isFuelSaving,
}: ScheduleOpsTabProps) {
  const { t } = useLanguage();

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
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              {t({ ko: "실제 운항 시간 (ATD/ATA)", en: "Actual Times (ATD/ATA)" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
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
            </div>
            <div className="grid gap-3 grid-cols-2">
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
                    className="h-9 text-sm"
                    disabled={isAtdDisabled}
                  />
                </div>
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
                    className="h-9 text-sm"
                    disabled={isAtaDisabled}
                  />
                </div>
              </div>
            </div>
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
            <div className="grid gap-3 grid-cols-3">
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
            </div>
            {fuelConsumedAuto !== null && (
              <p
                className={cn(
                  "text-xs",
                  fuelMismatch
                    ? "text-yellow-600 dark:text-yellow-400"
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
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Plane className="h-4 w-4 text-primary" />
              {t({ ko: "상태 변경", en: "Change Status" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "상태", en: "Status" })}
                </Label>
                <div className="flex items-center gap-2 min-w-0">
                  {/* 현재 상태 — 시각적 컨텍스트 */}
                  <StatusBadge
                    config={SCHEDULE_STATUS}
                    value={currentNormalizedStatus}
                  />
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-none" />
                  {/* 변경할 상태 — Select */}
                  <Select
                    value={displayedSelectValue}
                    onValueChange={onNextStatusChange}
                  >
                    <SelectTrigger className="h-9 text-sm flex-1 min-w-0">
                      <StatusBadge
                        config={SCHEDULE_STATUS}
                        value={displayedSelectValue}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedNextStatuses.map((s) => (
                        <SelectItem key={s} value={s}>
                          <StatusBadge config={SCHEDULE_STATUS} value={s} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {displayedSelectValue === "CANCELED" && (
                <div className="space-y-1.5">
                  <Label className="text-sm">{t({ ko: "취소 사유", en: "Cancel Reason" })}</Label>
                  <Input
                    value={cancelReason}
                    onChange={(e) => onCancelReasonChange(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={onChangeStatus}
              disabled={isStatusPending}
              data-testid="change-status-button"
              title={
                isStatusPending
                  ? t({ ko: "처리 중…", en: "Processing…" })
                  : undefined
              }
            >
              {isCancelReasonEditable && cancelReasonChanged
                ? t({ ko: "사유 업데이트", en: "Update Reason" })
                : t({ ko: "상태 적용", en: "Apply Status" })}
            </Button>
          </div>
        </>
      )}
    </TabsContent>
  );
}
