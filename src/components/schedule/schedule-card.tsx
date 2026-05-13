"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/custom/card-customized";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Calendar,
  ArrowRight,
  Plane,
  Clock,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

// 두 "HH:mm" 문자열 사이의 경과 시간을 "(hh:mm)" 으로 반환. 익일 처리 포함.
function computeDurationHHMM(startStr: string, endStr: string): string {
  if (!startStr || !endStr) return "";
  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  if (
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return "";
  }
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60; // 종료 < 시작 → 익일
  if (diff <= 0) return "";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `(${pad(h)}:${pad(m)})`;
}

interface ScheduleCardProps {
  schedule: Schedule;
  isSelected: boolean;
  onSelect: (schedule: Schedule) => void;
}

export function ScheduleCard({
  schedule,
  isSelected,
  onSelect,
}: ScheduleCardProps) {
  const { t } = useLanguage();
  const status = schedule.status ?? "";
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const atd = formatLocalTime(schedule.atd);
  const ata = formatLocalTime(schedule.ata);

  const scheduledDuration = computeDurationHHMM(etd, eta);
  const actualDuration = computeDurationHHMM(atd, ata);

  const primaryLabel = schedule.callsign ?? schedule.scheduleNo ?? "-";
  const depId = schedule.departureHeliportId ?? "-";
  const arrId = schedule.arrivalHeliportId ?? "-";

  return (
    <Card
      data-testid={`schedule-card-${schedule.id ?? ""}`}
      className={cn(
        "cursor-pointer transition-all hover:shadow-md group",
        isSelected && "border-primary bg-primary/5 shadow-md"
      )}
      onClick={() => onSelect(schedule)}
    >
      <CardHeader className="p-0">
        <div className="flex items-start justify-between p-3 space-y-0">
          {/* 좌측: callsign + 여정 chip + routeDescription */}
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-base text-foreground">
                {primaryLabel}
              </span>
              <span className="flex items-center gap-1 text-sm text-foreground bg-secondary/60 border border-border/80 rounded-md px-2 py-0.5">
                <span className="font-mono">{depId}</span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                <span className="font-mono">{arrId}</span>
              </span>
            </div>
            {schedule.routeDescription ? (
              <p className="text-xs text-muted-foreground truncate">
                {schedule.routeDescription}
              </p>
            ) : null}
          </div>

          {/* 우측: 운항 문서 보유 chip + Contract + Delayed + StatusBadge */}
          <div className="flex items-center gap-2 shrink-0 ml-2">
            <DocsChips
              fplId={schedule.fplId}
              wbId={schedule.wbId}
              briefingId={schedule.briefingSheetId}
            />
            {schedule.reservationContractId ? (
              <Badge
                variant="outline"
                className="text-xs h-5 px-1.5 bg-muted/40 font-mono"
              >
                <FileText className="h-3 w-3 mr-1" />
                {schedule.reservationContractId}
              </Badge>
            ) : null}
            {schedule.delayYn && (
              <Badge
                variant="outline"
                className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                {t({ ko: "지연", en: "Delayed" })}
              </Badge>
            )}
            {status && (
              <StatusBadge config={SCHEDULE_STATUS} value={status} />
            )}
          </div>
        </div>
      </CardHeader>

      <div className="px-3">
        <Separator />
      </div>

      <CardContent className="p-3 text-xs">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          {/* Row 1 col 1: Aircraft */}
          <div className="flex items-center gap-2" aria-label="Aircraft">
            <Plane className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono font-semibold text-foreground">
              {schedule.aircraftId ?? "-"}
            </span>
          </div>

          {/* Row 1 col 2: Flight Date */}
          <div className="flex items-center gap-2" aria-label="Date">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {schedule.flightDate ?? "-"}
            </span>
          </div>

          {/* Row 2 col 1: ETD - ETA + duration */}
          <div className="flex items-center gap-2" title={t({ ko: "예정 시각", en: "Scheduled Time" })}>
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-semibold text-foreground">{etd || "-"}</span>
              <span className="text-muted-foreground">(ETD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span className="font-semibold text-foreground">{eta || "-"}</span>
              <span className="text-muted-foreground">(ETA)</span>
              {scheduledDuration ? (
                <Badge
                  variant="outline"
                  className="ml-1 text-xs h-5 px-1.5 bg-muted/60 font-mono"
                >
                  {scheduledDuration}
                </Badge>
              ) : null}
            </div>
          </div>

          {/* Row 2 col 2: ATD - ATA + duration */}
          <div className="flex items-center gap-2" title={t({ ko: "실제 시각", en: "Actual Time" })}>
            <Clock className="h-3.5 w-3.5 text-success" />
            <div className="flex items-center gap-1 flex-wrap">
              <span
                className={cn(
                  "font-semibold",
                  atd ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {atd || "N/A"}
              </span>
              <span className="text-muted-foreground">(ATD)</span>
              <span className="mx-1 text-muted-foreground">-</span>
              <span
                className={cn(
                  "font-semibold",
                  ata ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {ata || "N/A"}
              </span>
              <span className="text-muted-foreground">(ATA)</span>
              {actualDuration ? (
                <Badge
                  variant="outline"
                  className="ml-1 text-xs h-5 px-1.5 bg-muted/60 font-mono"
                >
                  {actualDuration}
                </Badge>
              ) : null}
            </div>
          </div>
        </div>

        {/* Delay alert block */}
        {schedule.delayYn && schedule.delayMinutes ? (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-yellow-500/5 p-2 border border-yellow-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-yellow-600 mt-0.5" />
            <div className="text-yellow-700">
              <span className="font-semibold">{t({ ko: "지연: ", en: "Delay: " })}</span>
              {schedule.delayMinutes} min
            </div>
          </div>
        ) : null}

        {/* Cancel alert block */}
        {status === "canceled" && schedule.cancelReason && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-red-500/5 p-2 border border-red-500/10">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 mt-0.5" />
            <div className="text-red-700">
              <span className="font-semibold">{t({ ko: "취소 사유: ", en: "Cancellation: " })}</span>
              {schedule.cancelReason}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * 운항 문서 보유 chip — fplId/wbId/briefingId 존재 여부로 FPL/W&B/BRIEF 표시.
 * 셋 다 없으면 렌더하지 않음. 디스패처가 운항 문서 준비도를 한눈에 인지.
 */
function DocsChips({
  fplId,
  wbId,
  briefingId,
}: {
  fplId?: string;
  wbId?: string;
  briefingId?: string;
}) {
  if (!fplId && !wbId && !briefingId) return null;
  return (
    <div className="flex items-center gap-1">
      {fplId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-blue-500/10 text-blue-600 border-blue-500/20 font-mono"
          aria-label="Flight Plan"
        >
          FPL
        </Badge>
      )}
      {wbId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-purple-500/10 text-purple-600 border-purple-500/20 font-mono"
          aria-label="Weight & Balance"
        >
          W&B
        </Badge>
      )}
      {briefingId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-green-500/10 text-green-600 border-green-500/20 font-mono"
          aria-label="Briefing"
        >
          BRIEF
        </Badge>
      )}
    </div>
  );
}
