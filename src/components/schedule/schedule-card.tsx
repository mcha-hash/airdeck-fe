"use client";

import type { Msg } from "@/lib/i18n";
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
  Navigation,
  Link2,
} from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import {
  computeDelay,
  isConfirmationOverdue,
  ON_TIME_THRESHOLD_MIN,
} from "@/lib/schedule-delay";
import { useNow } from "@/hooks/use-now";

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
  /**
   * 브리핑 보유 여부 판정용 id. 브리핑은 연결편이면 1편째 스케줄에만 저장되므로
   * 호출부가 앵커 레그의 briefingSheetId 를 넘긴다. 미지정 시 자기 것을 쓴다.
   */
  briefingId?: string | null;
  isSelected: boolean;
  onSelect: (schedule: Schedule) => void;
}

export function ScheduleCard({
  schedule,
  briefingId,
  isSelected,
  onSelect,
}: ScheduleCardProps) {
  const { t } = useLanguage();
  const now = useNow(60_000);
  const status = schedule.status ?? "";
  const etd = formatLocalTime(schedule.etd);
  const eta = formatLocalTime(schedule.eta);
  const atd = formatLocalTime(schedule.atd);
  const ata = formatLocalTime(schedule.ata);

  const scheduledDuration = computeDurationHHMM(etd, eta);
  const actualDuration = computeDurationHHMM(atd, ata);

  // 출발/도착 지연 — BE delayMinutes 자정 wrap 버그 우회 위해 FE 직접 계산
  const depDelay = computeDelay(schedule.etd, schedule.atd);
  const arrDelay = computeDelay(schedule.eta, schedule.ata);
  // 정시 허용 범위(±ON_TIME_THRESHOLD_MIN) 초과한 지연만 Delayed 배지로 표시.
  const hasAnyDelay =
    (depDelay !== null && depDelay > ON_TIME_THRESHOLD_MIN) ||
    (arrDelay !== null && arrDelay > ON_TIME_THRESHOLD_MIN);
  // PLANNED 인데 출발이 48h 이내로 임박 = 확정 누락 위험
  const unconfirmedSoon = isConfirmationOverdue(schedule, now);

  const depId = schedule.departureHeliportId ?? "-";
  const arrId = schedule.arrivalHeliportId ?? "-";

  // 연결편(trip) 소속 정보 — tripId 있을 때만 컴팩트 칩 + 상세 툴팁 (schedule-list-panel 칩과 동일 컨벤션)
  const tripId = schedule.tripId;
  const legSequence = schedule.legSequence;
  const isFirstLeg = legSequence === 1;
  const isFinalLeg = schedule.isTerminalLeg === true;
  const legEdgeLabel: Msg | null =
    isFirstLeg && isFinalLeg
      ? { key: "schedule.schedule-card.singleLeg" }
      : isFinalLeg
        ? { key: "schedule.schedule-card.finalLeg" }
        : isFirstLeg
          ? { key: "schedule.schedule-card.firstLeg" }
          : null;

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
        <div className="flex items-start justify-between px-3 py-2 space-y-0">
          {/* 좌측: callsign + scheduleNo + 여정 chip + routeDescription */}
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-base text-foreground">
                {schedule.callsign ?? schedule.scheduleNo ?? "-"}
              </span>
              {/* callsign 이 있고 scheduleNo 도 있을 때만 보조 식별자 표시 */}
              {schedule.callsign && schedule.scheduleNo ? (
                <span className="text-xs font-mono text-muted-foreground">
                  {schedule.scheduleNo}
                </span>
              ) : null}
              {tripId && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      data-testid="schedule-row-trip-chip"
                      className="h-5 gap-0.5 px-1 text-xs cursor-default border-info/20 bg-info/10 text-info"
                    >
                      <Link2 className="h-3 w-3 shrink-0" />
                      {typeof legSequence === "number" ? `L${legSequence}` : null}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    hideArrow
                    className="bg-popover text-popover-foreground border border-border shadow-md"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">
                        {typeof legSequence === "number"
                          ? t("schedule.schedule-card.legLegsequence", { legSequence })
                          : t("schedule.schedule-card.connectedTrip")}
                      </p>
                      <p className="font-mono text-xs opacity-80">
                        · #{tripId.slice(0, 8)}
                      </p>
                      {legEdgeLabel && (
                        <p className="text-xs opacity-70">{t(legEdgeLabel)}</p>
                      )}
                    </div>
                  </TooltipContent>
                </Tooltip>
              )}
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
              briefingId={briefingId ?? schedule.briefingSheetId}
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
            {hasAnyDelay && (
              <Badge
                variant="outline"
                className="bg-warning/10 text-warning border-warning/20"
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                {t("schedule.schedule-card.delayed")}
              </Badge>
            )}
            {unconfirmedSoon && (
              <Badge
                variant="outline"
                className="bg-destructive/10 text-destructive border-destructive/20"
                title={t("schedule.schedule-card.departureIsApproachingBut")}
              >
                <AlertTriangle className="h-3 w-3 mr-1" />
                {t("schedule.schedule-card.unconfirmed")}
              </Badge>
            )}
            {schedule.divertedYn === true && (
              <Badge
                variant="outline"
                className="bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30"
                title={
                  schedule.divertReason
                    ? t("schedule.schedule-card.divertReasonDivertreason", { divertReason: schedule.divertReason })
                    : t("schedule.schedule-card.diverted")
                }
              >
                <Navigation className="h-3 w-3 mr-1" />
                {t("schedule.schedule-card.diverted_2")}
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

      <CardContent className="px-3 py-2 text-xs">
        {/* 좌측 col: Aircraft + Date 두 줄 / 우측 col: 예정·실제 시각 두 줄 */}
        <div className="grid grid-cols-2 gap-x-4">
          {/* col 1: Aircraft / Date */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2" aria-label={t("schedule.schedule-card.aircraft")}>
              <Plane className="h-3.5 w-3.5 text-muted-foreground flex-none" />
              <span className="font-mono font-semibold text-foreground">
                {schedule.aircraftId ?? "-"}
              </span>
            </div>
            <div className="flex items-center gap-2" aria-label={t("schedule.schedule-card.date")}>
              <Calendar className="h-3.5 w-3.5 text-muted-foreground flex-none" />
              <span className="font-medium text-foreground">
                {schedule.flightDate ?? "-"}
              </span>
            </div>
          </div>

          {/* col 2: ETD-ETA / ATD-ATA */}
          <div className="flex flex-col gap-1">
            <div
              className="flex items-center gap-2"
              title={t("schedule.schedule-card.scheduledTime")}
            >
              <Clock className="h-3.5 w-3.5 text-muted-foreground flex-none" />
              <div className="flex items-center gap-1 flex-wrap">
                <span className="font-semibold text-foreground">
                  {etd || "-"}
                </span>
                <span className="text-muted-foreground">(ETD)</span>
                <span className="mx-1 text-muted-foreground">-</span>
                <span className="font-semibold text-foreground">
                  {eta || "-"}
                </span>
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
            <div
              className="flex items-center gap-2"
              title={t("schedule.schedule-card.actualTime")}
            >
              <Clock className="h-3.5 w-3.5 text-success flex-none" />
              <div className="flex items-center gap-1 flex-wrap">
                <span
                  className={cn(
                    "font-semibold",
                    atd ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {atd || "N/A"}
                </span>
                {/* 출발 지연 — 양수=warning, 음수=success (조기). 0/N/A 일 땐 표시 안 함 */}
                {depDelay !== null && depDelay !== 0 && (
                  <span
                    className={cn(
                      "font-mono",
                      depDelay > 0 ? "text-warning" : "text-success" // 지연→warning, 조기→success
                    )}
                  >
                    {depDelay > 0 ? `+${depDelay}m` : `${depDelay}m`}
                  </span>
                )}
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
                {/* 도착 지연 — 양수=warning, 음수=success (조기). 0/N/A 일 땐 표시 안 함 */}
                {arrDelay !== null && arrDelay !== 0 && (
                  <span
                    className={cn(
                      "font-mono",
                      arrDelay > 0 ? "text-warning" : "text-success" // 지연→warning, 조기→success
                    )}
                  >
                    {arrDelay > 0 ? `+${arrDelay}m` : `${arrDelay}m`}
                  </span>
                )}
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
        </div>

        {/* Delay alert block 제거 — 출발/도착 지연을 ATD/ATA 시각 옆에 인라인 표시.
            헤더의 "지연" 배지로 한눈에 인식, 인라인 분으로 정확한 값 확인. */}

        {/* Cancel alert block */}
        {status.toUpperCase() === "CANCELED" && schedule.cancelReason && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-destructive/5 p-2 border border-destructive/10">
            <AlertTriangle className="h-3.5 w-3.5 text-destructive mt-0.5" />
            <div className="text-destructive">
              <span className="font-semibold">{t("schedule.schedule-card.cancellation")}</span>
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
  const { t } = useLanguage();
  if (!fplId && !wbId && !briefingId) return null;
  return (
    <div className="flex items-center gap-1">
      {fplId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30 font-mono"
          aria-label={t("schedule.schedule-card.flightPlan")}
        >
          FPL
        </Badge>
      )}
      {wbId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30 font-mono"
          aria-label={t("schedule.schedule-card.weightBalance")}
        >
          W&B
        </Badge>
      )}
      {briefingId && (
        <Badge
          variant="outline"
          className="text-xs h-5 px-1.5 bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30 font-mono"
          aria-label={t("schedule.schedule-card.briefing")}
        >
          BRIEF
        </Badge>
      )}
    </div>
  );
}
