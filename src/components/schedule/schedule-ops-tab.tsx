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
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Clock, Plane } from "lucide-react";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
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
  isTerminalStatus: boolean;
  isCancelReasonEditable: boolean;
  cancelReasonChanged: boolean;
  currentNormalizedStatus: string;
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
  isTerminalStatus,
  isCancelReasonEditable,
  cancelReasonChanged,
  currentNormalizedStatus,
  onRecordTimes,
  onChangeStatus,
  isStatusPending,
  isTimesPending,
}: ScheduleOpsTabProps) {
  const { t } = useLanguage();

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
                <Label className="text-sm">ATD</Label>
                <TimePickerHybrid
                  value={atd}
                  onChange={onAtdChange}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">ATA</Label>
                <TimePickerHybrid
                  value={ata}
                  onChange={onAtaChange}
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={onRecordTimes}
              disabled={isTimesPending}
              data-testid="record-times-button"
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
                <Label className="text-sm">{t({ ko: "상태", en: "Status" })}</Label>
                <Select
                  value={displayedSelectValue}
                  onValueChange={onNextStatusChange}
                  disabled={isTerminalStatus}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isTerminalStatus ? (
                      <SelectItem value={currentNormalizedStatus} disabled>
                        {currentNormalizedStatus}
                      </SelectItem>
                    ) : (
                      allowedNextStatuses.map((s) =>
                        s ? (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ) : null
                      )
                    )}
                  </SelectContent>
                </Select>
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
              disabled={
                isStatusPending || (isTerminalStatus && !cancelReasonChanged)
              }
              data-testid="change-status-button"
              title={
                isTerminalStatus && !cancelReasonChanged
                  ? t({
                      ko: `${currentNormalizedStatus} 는 종료 상태입니다. 추가 전이가 불가능합니다.`,
                      en: `${currentNormalizedStatus} is a terminal state. No further transitions.`,
                    })
                  : isStatusPending
                    ? t({ ko: "처리 중…", en: "Processing…" })
                    : undefined
              }
            >
              {isCancelReasonEditable && cancelReasonChanged
                ? t({ ko: "사유 업데이트", en: "Update Reason" })
                : t({ ko: "상태 적용", en: "Apply Status" })}
            </Button>
            {isTerminalStatus && !isCancelReasonEditable ? (
              <p className="text-xs text-muted-foreground">
                {t({
                  ko: `${currentNormalizedStatus} 는 종료 상태입니다. 추가 상태 전이는 불가능합니다.`,
                  en: `${currentNormalizedStatus} is a terminal state. No further transitions.`,
                })}
              </p>
            ) : null}
          </div>
        </>
      )}
    </TabsContent>
  );
}
