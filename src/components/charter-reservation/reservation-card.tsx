"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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

// Status 별 진한 색상 — Tailwind JIT 정적 스캔을 위해 명시적으로 선언.
// (reservation-card.tsx 의 좌측 컬러 바 / progress fill 에서 사용)
const STATUS_BAR_COLOR: Record<string, string> = {
  DRAFT: "bg-gray-500",
  CONFIRMED: "bg-green-500",
  EXECUTING: "bg-blue-500",
  COMPLETED: "bg-purple-500",
  CANCELED: "bg-red-500",
};
const DEFAULT_BAR_COLOR = "bg-gray-400";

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
): { pct: number; label: string } | null {
  const start = parseYmd(startDate);
  const end = parseYmd(endDate);
  if (!start || !end) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const total = daysBetween(start, end);
  if (total < 0) return null;
  if (today < start) {
    const toStart = daysBetween(today, start);
    return { pct: 0, label: `Starts in ${toStart}d` };
  }
  if (today > end) {
    return { pct: 100, label: "Period ended" };
  }
  const elapsed = daysBetween(start, today);
  const pct = total === 0 ? 100 : Math.round((elapsed / total) * 100);
  const remaining = daysBetween(today, end);
  return {
    pct: Math.min(100, Math.max(0, pct)),
    label: remaining === 0 ? "Ends today" : `${remaining}d remaining`,
  };
}

function computeNextFlightLabel(nextFlightDate: string | undefined): string | null {
  const d = parseYmd(nextFlightDate);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = daysBetween(today, d);
  if (diff < 0) return `${nextFlightDate}`;
  if (diff === 0) return `${nextFlightDate} · today`;
  if (diff === 1) return `${nextFlightDate} · tomorrow`;
  return `${nextFlightDate} · in ${diff}d`;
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
  const status = reservation.status ?? "";
  const purpose = reservation.purpose ?? "";

  const isRecurring =
    reservation.internalExternal?.toLowerCase() === "internal" ||
    scheduleCount >= 3;
  const flightType = isRecurring ? "REGULAR" : "ONE-OFF";
  const flightTypeStyle = isRecurring
    ? "bg-primary/10 text-primary border-primary/20"
    : "bg-muted text-muted-foreground border-border";

  const statusColorClass =
    STATUS_BAR_COLOR[status.toUpperCase()] ?? DEFAULT_BAR_COLOR;

  const progress = computePeriodProgress(
    reservation.startDate,
    reservation.endDate
  );
  const nextFlightLabel = computeNextFlightLabel(nextFlightDate);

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
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground font-mono">
                {reservation.contractNo || "-"}
              </span>
              {status && (
                <StatusBadge config={RESERVATION_STATUS} value={status} />
              )}
              {/* ① 정기편 / 단발 배지 */}
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] px-1.5 py-0 h-5 gap-1",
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
            <h3 className="font-semibold text-sm text-foreground flex items-center gap-2 truncate">
              <span className="truncate">
                {companyName || reservation.companyId || "-"}
              </span>
              {purpose && (
                <StatusBadge config={RESERVATION_PURPOSE} value={purpose} />
              )}
            </h3>
          </div>
          <div className="text-[10px] text-muted-foreground flex items-center gap-1 flex-none">
            <Calendar className="h-3 w-3" />
            <span className="font-mono">
              {reservation.createdAt
                ? reservation.createdAt.slice(0, 10)
                : "-"}
            </span>
          </div>
        </div>

        {/* Region + ④ Contact + Period chip + Pax/Segs (한 줄) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            <span>{reservation.region || "No region"}</span>
          </div>
          {reservation.contactPerson ? (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>{reservation.contactPerson}</span>
            </div>
          ) : null}
          {reservation.contactPhone ? (
            <div className="flex items-center gap-1">
              <Phone className="h-3 w-3" />
              <span className="font-mono">{reservation.contactPhone}</span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 bg-secondary px-2 py-0.5 rounded-md border border-border/80">
            <Clock className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground">
              {reservation.startDate || "-"}
            </span>
            <ArrowRight className="h-3 w-3 opacity-50" />
            <span className="font-medium text-foreground">
              {reservation.endDate || "-"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" title="Passengers">
              <Users className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {reservation.passengerCount ?? 0}
              </span>
              <span className="hidden sm:inline">Pax</span>
            </div>
            <Separator orientation="vertical" className="h-3" />
            <div
              className="flex items-center gap-1"
              title="Schedules"
              data-testid={`reservation-segs-${reservation.id ?? ""}`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">
                {scheduleCount}
              </span>
              <span className="hidden sm:inline">Segs</span>
            </div>
          </div>
        </div>

        {/* ③ 기간 progress bar — 예약 기간(start~end) 내 오늘 위치 */}
        {progress ? (
          <div className="space-y-0.5">
            <div className="flex justify-between items-center text-[10px] text-muted-foreground">
              <span className="font-medium uppercase tracking-wide">
                Period Progress
              </span>
              <span>
                <span className="font-mono font-medium text-foreground">
                  {progress.pct}%
                </span>
                <span className="ml-1">· {progress.label}</span>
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

        {/* ② 다음 운항일 + ⑥ 기체 요약 */}
        {(nextFlightLabel || displayedAircrafts.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground pt-1.5 border-t border-border/60">
            {nextFlightLabel ? (
              <div
                className="flex items-center gap-1"
                title="Next flight"
                data-testid={`reservation-next-flight-${reservation.id ?? ""}`}
              >
                <Calendar className="h-3 w-3 text-primary" />
                <span className="text-foreground font-medium">Next</span>
                <span className="font-mono">{nextFlightLabel}</span>
              </div>
            ) : null}
            {displayedAircrafts.length > 0 ? (
              <div
                className="flex items-center gap-1 min-w-0"
                title="Aircraft"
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
