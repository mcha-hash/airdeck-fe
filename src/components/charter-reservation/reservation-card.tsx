"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Calendar,
  ArrowRight,
  Clock,
  MapPin,
  Repeat2,
  CircleDot,
  Plane,
  User,
  Phone,
} from "lucide-react";
import type { Reservation } from "@/services/reservation";
import { StatusBadge } from "@/components/common/status-badge";
import {
  RESERVATION_STATUS,
  RESERVATION_PURPOSE,
} from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 기간 progress bar fill — §3 시맨틱 토큰 기반. 배지 /10·/20 패턴 아닌 fill이므로 /30 사용.
const STATUS_BAR_COLOR: Record<string, string> = {
  DRAFT: "bg-muted-foreground/30",
  CONFIRMED: "bg-success/60",
  EXECUTING: "bg-primary/60",
  COMPLETED: "bg-success/80",
  CANCELED: "bg-destructive/40",
};
const DEFAULT_BAR_COLOR = "bg-muted-foreground/20";

interface ReservationCardProps {
  reservation: Reservation;
  isSelected: boolean;
  onSelect: (reservation: Reservation) => void;
  scheduleCount?: number;
  nextFlightDate?: string;
  aircrafts?: string[];
  companyName?: string;
}

function parseYmd(value: string | undefined): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

function computePeriodProgress(
  startDate: string | undefined,
  endDate: string | undefined
): { pct: number; daysToStart?: number; ended?: boolean; remaining?: number } | null {
  const start = parseYmd(startDate);
  const end = parseYmd(endDate);
  if (!start || !end) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const total = daysBetween(start, end);
  if (total < 0) return null;
  if (today < start) {
    const toStart = daysBetween(today, start);
    return { pct: 0, daysToStart: toStart };
  }
  if (today > end) {
    return { pct: 100, ended: true };
  }
  const elapsed = daysBetween(start, today);
  const pct = total === 0 ? 100 : Math.round((elapsed / total) * 100);
  const remaining = daysBetween(today, end);
  return {
    pct: Math.min(100, Math.max(0, pct)),
    remaining,
  };
}

function computeNextFlightDiff(nextFlightDate: string | undefined): { date: string; diff: number } | null {
  const d = parseYmd(nextFlightDate);
  if (!d || !nextFlightDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = daysBetween(today, d);
  return { date: nextFlightDate, diff };
}

export function ReservationCard({
  reservation,
  isSelected,
  onSelect,
  scheduleCount = 0,
  nextFlightDate,
  aircrafts = [],
  companyName,
}: ReservationCardProps) {
  const { t } = useLanguage();
  const status = reservation.status ?? "";
  const purpose = reservation.purpose ?? "";

  const isRecurring =
    reservation.internalExternal?.toLowerCase() === "internal" ||
    scheduleCount >= 3;
  const flightType = isRecurring
    ? t("charter-reservation.reservation-card.regular")
    : t("charter-reservation.reservation-card.oneOff");
  const flightTypeStyle = isRecurring
    ? "bg-primary/10 text-primary border-primary/20"
    : "bg-muted text-muted-foreground border-border";

  const statusColorClass =
    STATUS_BAR_COLOR[status.toUpperCase()] ?? DEFAULT_BAR_COLOR;

  const progress = computePeriodProgress(
    reservation.startDate,
    reservation.endDate
  );
  const nextFlightInfo = computeNextFlightDiff(nextFlightDate);

  // 다음 운항일 레이블 — 언어에 따라 다르게 표시
  const nextFlightLabel = nextFlightInfo
    ? nextFlightInfo.diff < 0
      ? nextFlightInfo.date
      : nextFlightInfo.diff === 0
        ? `${nextFlightInfo.date} · ${t("charter-reservation.reservation-card.today")}`
        : nextFlightInfo.diff === 1
          ? `${nextFlightInfo.date} · ${t("charter-reservation.reservation-card.tomorrow")}`
          : `${nextFlightInfo.date} · ${t("charter-reservation.reservation-card.inDiffD", { diff: nextFlightInfo.diff })}`
    : null;

  // 기간 진행 라벨
  const progressLabel = progress
    ? progress.ended
      ? t("charter-reservation.reservation-card.periodEnded")
      : progress.daysToStart !== undefined
        ? t("charter-reservation.reservation-card.startsInDaystostartD", { daysToStart: progress.daysToStart })
        : progress.remaining === 0
          ? t("charter-reservation.reservation-card.endsToday")
          : t("charter-reservation.reservation-card.remainingDRemaining", { remaining: progress.remaining })
    : "";

  const displayedAircrafts = aircrafts.slice(0, 3);
  const remainingAircrafts = aircrafts.length - displayedAircrafts.length;

  return (
    <Card
      data-testid={`reservation-card-${reservation.id ?? ""}`}
      className={cn(
        "py-0 cursor-pointer transition-all hover:shadow-md group",
        isSelected
          ? "border-primary bg-primary/10 shadow-md ring-1 ring-primary/40"
          : "hover:border-primary/50"
      )}
      onClick={() => onSelect(reservation)}
    >
      <CardContent className="p-3 space-y-1.5">
        {/* 헤더: 카드 폭이 넓으면(@480px+) 한 줄(companyName flex-1 + 우측 배지 그룹),
            좁으면 companyName 전체 폭 확보를 위해 배지 그룹을 다음 줄로 내린다.
            부모 reservation-list-panel.tsx 의 @container 를 기준으로 카드 자신의 폭이 아닌
            패널 폭을 측정하지만, 카드가 패널 폭에 거의 맞춰 렌더링되므로 실질적으로 동일하다. */}
        <div className="flex flex-col @[480px]:flex-row @[480px]:items-center gap-1 @[480px]:gap-2 min-w-0">
          <span className="text-sm font-semibold truncate min-w-0 @[480px]:flex-1">
            {companyName || reservation.companyId || "-"}
          </span>
          <div className="flex items-center gap-1 flex-wrap @[480px]:flex-nowrap @[480px]:shrink-0">
            <span className="text-xs font-mono text-muted-foreground">
              {reservation.contractNo || "-"}
            </span>
            {status && (
              <StatusBadge config={RESERVATION_STATUS} value={status} />
            )}
            {purpose && (
              <StatusBadge config={RESERVATION_PURPOSE} value={purpose} />
            )}
            <Badge
              variant="outline"
              className={cn(
                "text-xs px-1.5 py-0 h-5 gap-1",
                flightTypeStyle
              )}
              data-testid={`reservation-flight-type-${reservation.id ?? ""}`}
            >
              {isRecurring ? (
                <Repeat2 className="h-2.5 w-2.5" />
              ) : (
                <CircleDot className="h-2.5 w-2.5" />
              )}
              {flightType}
            </Badge>
          </div>
        </div>

        {/* 통합 메타 행: Period chip + Region + Contact + Pax + Segs + createdAt */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {/* Period chip */}
          <div className="flex items-center gap-1 bg-secondary px-1.5 py-0.5 rounded-md border border-border/80 h-5">
            <Clock className="h-3 w-3" />
            <span className="font-medium text-foreground">
              {reservation.startDate || "-"}
            </span>
            <ArrowRight className="h-3 w-3 opacity-50" />
            <span className="font-medium text-foreground">
              {reservation.endDate || "-"}
            </span>
          </div>
          {/* Region */}
          <div className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            <span>{reservation.region || t("charter-reservation.reservation-card.noRegion")}</span>
          </div>
          {/* Contact person */}
          {reservation.contactPerson ? (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>{reservation.contactPerson}</span>
            </div>
          ) : null}
          {/* Contact phone */}
          {reservation.contactPhone ? (
            <div className="flex items-center gap-1">
              <Phone className="h-3 w-3" />
              <span className="font-mono">{reservation.contactPhone}</span>
            </div>
          ) : null}
          {/* Pax */}
          <div className="flex items-center gap-1" aria-label={t("charter-reservation.reservation-card.passengers")}>
            <Users className="h-3 w-3" />
            <span className="font-medium text-foreground">
              {reservation.passengerCount ?? 0}
            </span>
            <span className="hidden @[480px]:inline">{t("charter-reservation.reservation-card.pax")}</span>
          </div>
          {/* Segs */}
          <div
            className="flex items-center gap-1"
            aria-label={t("charter-reservation.reservation-card.schedules")}
            data-testid={`reservation-segs-${reservation.id ?? ""}`}
          >
            <Calendar className="h-3 w-3" />
            <span className="font-medium text-foreground">
              {scheduleCount}
            </span>
            <span className="hidden @[480px]:inline">{t("charter-reservation.reservation-card.segs")}</span>
          </div>
          {/* createdAt */}
          {reservation.createdAt ? (
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              <span className="font-mono">
                {reservation.createdAt.slice(0, 10)}
              </span>
            </div>
          ) : null}
        </div>

        {/* 기간 progress bar — 예약 기간(start~end) 내 오늘 위치 */}
        {progress ? (
          <div className="space-y-0.5">
            <div className="flex justify-between items-center text-xs text-muted-foreground">
              <span className="font-medium uppercase tracking-wide">
                {t("charter-reservation.reservation-card.periodProgress")}
              </span>
              <span>
                <span className="font-mono font-medium text-foreground">
                  {progress.pct}%
                </span>
                <span className="ml-1">· {progressLabel}</span>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted border border-border/60 overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all rounded-full",
                  statusColorClass
                )}
                style={{ width: `${progress.pct}%` }}
                aria-hidden
              />
            </div>
          </div>
        ) : null}

        {/* 다음 운항일 + 기체 요약 — border-t 제거, 메타 톤으로 통합 */}
        {(nextFlightLabel || displayedAircrafts.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {nextFlightLabel ? (
              <div
                className="flex items-center gap-1"
                aria-label={t("charter-reservation.reservation-card.nextFlight")}
                data-testid={`reservation-next-flight-${reservation.id ?? ""}`}
              >
                <Calendar className="h-3 w-3 text-primary" />
                <span className="text-foreground font-medium">{t("charter-reservation.reservation-card.next")}</span>
                <span className="font-mono">{nextFlightLabel}</span>
              </div>
            ) : null}
            {displayedAircrafts.length > 0 ? (
              <div
                className="flex items-center gap-1 min-w-0"
                aria-label={t("charter-reservation.reservation-card.aircraft")}
                data-testid={`reservation-aircrafts-${reservation.id ?? ""}`}
              >
                <Plane className="h-3 w-3" />
                <span className="font-mono truncate">
                  {displayedAircrafts.join(" · ")}
                </span>
                {remainingAircrafts > 0 ? (
                  <span className="text-muted-foreground">
                    +{remainingAircrafts}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
