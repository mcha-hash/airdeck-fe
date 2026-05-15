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
import { Clock, Plane, ArrowRight } from "lucide-react";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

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
  onChangeStatus: () => void;
  isStatusPending: boolean;
  isTimesPending: boolean;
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
  onChangeStatus,
  isStatusPending,
  isTimesPending,
}: ScheduleOpsTabProps) {
  const { t } = useLanguage();

  // 작업 1: 상태 기반 ATD/ATA 활성화 가드
  // - ATD: CONFIRMED 상태이거나 이미 값이 기록된 경우(수정 허용) 활성
  // - ATA: IN_FLIGHT 상태이거나 이미 값이 기록된 경우(수정 허용) 활성
  // - FINISHED: 둘 다 이미 값이 있으므로 수정 가능
  const isAtdDisabled =
    currentNormalizedStatus !== "CONFIRMED" && !savedAtd;
  const isAtaDisabled =
    currentNormalizedStatus !== "IN_FLIGHT" && !savedAta;

  const atdDisabledTitle = isAtdDisabled
    ? t({
        ko: "ATD는 확정(CONFIRMED) 상태일 때만 기록할 수 있습니다.",
        en: "ATD can only be recorded when the schedule is CONFIRMED.",
      })
    : undefined;
  const ataDisabledTitle = isAtaDisabled
    ? t({
        ko: "ATA는 운항 중(IN_FLIGHT) 상태일 때만 기록할 수 있습니다.",
        en: "ATA can only be recorded when the schedule is IN_FLIGHT.",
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
                <Label className="text-sm">ATD</Label>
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
                <Label className="text-sm">ATA</Label>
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
