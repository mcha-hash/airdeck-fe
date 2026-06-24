"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, FileText, Navigation, Pencil, User, UserPlus, Users } from "lucide-react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import {
  Popover,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/common/status-badge";
import {
  CREW_ROLE,
  MISSION_TYPE,
  SCHEDULE_STATUS,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import { computeDelay } from "@/lib/schedule-delay";
import {
  normalizeWrappedDiff,
  timeToMinutes,
} from "@/components/common/timeline-primitives";

interface FlightPopoverProps {
  schedule: Schedule;
  children: React.ReactNode;
  /** popover 의 [배정/편집] 버튼 클릭 시 호출. 부모가 schedule 식별 후 Dialog 등으로 분기. */
  onAssignCrew?: () => void;
  /** Controlled open state — 외부 진입 시 자동 오픈 등 부모가 open 제어 필요할 때. 미지정 시 uncontrolled. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Radix flip/collision 기준 박스. Portal 비활성 상태에서는 ScrollArea viewport(overflow:hidden) 와
   * timeline wrapper(overflow-clip) 두 군데서 popover 가 잘릴 수 있다.
   * wrapper 만 넘기면 wrapper 가 grid 와 같은 사이즈라 flip 이 안 됨 — viewport 도 함께 넘겨야
   * 마지막 행의 bar 에서 popover 가 자동으로 align=end 로 flip 된다.
   */
  collisionBoundary?: Element | Element[] | null;
}

/**
 * 타임라인 바 클릭 시 띄우는 운항 정보 popover.
 * - 헤더: 기체ID/노선/콜사인 + 상태 배지 + 지연 분
 * - 시간: 계획(ETD/ETA) vs 실제(ATD/ATA) + 분 차이 괄호 표기 (자정 wrap 보정)
 * - 승무원: PIC > SIC > 기타 정렬, 사번 + 이름 표시. onAssignCrew 콜백 있으면 [배정/편집] 버튼
 * - 운항 문서: FPL/W&B/Briefing 준비 배지
 * - 취소 사유 / 계약 링크 conditional
 */
export function FlightPopover({
  schedule,
  children,
  onAssignCrew,
  open,
  onOpenChange,
  collisionBoundary,
}: FlightPopoverProps) {
  const { t } = useLanguage();
  const status = (schedule.status ?? "PLANNED").toUpperCase();

  // 사번 → 크루 마스터 lookup (이름 표시용)
  const { data: crewMaster = [] } = useCrewList({});
  const crewByEmployeeNo = new Map<string, { crewName?: string }>();
  for (const c of crewMaster) {
    if (c.employeeNo)
      crewByEmployeeNo.set(c.employeeNo, { crewName: c.crewName });
  }

  // 승무원 목록 — role 우선순위: C(기장) > F(부기장) > 나머지
  const crewList = schedule.crew ?? [];
  const picCrew = crewList.filter(
    (c) => (c.role ?? "").toUpperCase() === "C",
  );
  const sicCrew = crewList.filter(
    (c) => (c.role ?? "").toUpperCase() === "F",
  );
  const otherCrew = crewList.filter(
    (c) => !["C", "F"].includes((c.role ?? "").toUpperCase()),
  );
  const orderedCrew = [...picCrew, ...sicCrew, ...otherCrew];

  // ATD/ATA 의 ETD/ETA 대비 차이 분 — popover 시간 옆 괄호 표기용
  const atdEtdStr = formatLocalTime(schedule.etd);
  const ataEtaStr = formatLocalTime(schedule.eta);
  const atdActStr = formatLocalTime(schedule.atd);
  const ataActStr = formatLocalTime(schedule.ata);
  const atdDiffMin =
    atdActStr && atdEtdStr
      ? normalizeWrappedDiff(
          timeToMinutes(atdActStr) - timeToMinutes(atdEtdStr),
        )
      : null;
  const ataDiffMin =
    ataActStr && ataEtaStr
      ? normalizeWrappedDiff(
          timeToMinutes(ataActStr) - timeToMinutes(ataEtaStr),
        )
      : null;

  // 지연 분
  const delayMin = computeDelay(
    formatLocalTime(schedule.etd),
    formatLocalTime(schedule.atd),
  );
  const isDelayed =
    schedule.delayYn === true && delayMin !== null && delayMin > 0;

  // 운항 문서 준비 상태
  const docs = [
    { label: "FPL", done: !!schedule.fplId },
    { label: "W&B", done: !!schedule.wbId },
    { label: "Briefing", done: !!schedule.briefingSheetId },
  ] as const;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      {/*
       * Portal 로 body 에 mount — timeline 의 ScrollArea viewport(overflow:hidden) 와
       * wrapper(overflow-clip) 가 popover 를 잘라먹는 문제를 회피한다. (collisionBoundary 는
       * 위치만 옮길 뿐 overflow 클리핑은 못 막으므로 Portal 이 유일한 해결책.)
       * trade-off: timeline thead(sticky z-30) 위에 뜨지만, popover 가 통째로 안 보이는 것보다 낫다.
       *
       * frosted-glass: Tailwind bg-popover 와 specificity 충돌을 피해 inline style 로 직접 지정.
       */}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="popover-content"
          className="z-50 w-96 p-0 text-sm shadow-xl ring-1 ring-black/10 dark:ring-white/10 border border-border rounded-md bg-popover text-popover-foreground outline-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=right]:slide-in-from-left-2"
          style={{
            backgroundColor:
              "color-mix(in oklch, var(--popover) 10%, transparent)",
            backdropFilter: "blur(15px) saturate(150%)",
            WebkitBackdropFilter: "blur(15px) saturate(150%)",
          }}
          side="right"
          align="start"
          sideOffset={5}
          // collisionBoundary 로 가능한 한 timeline 가시 영역 안에 머물게 하고(마지막 행 flip 등),
          // Portal 덕에 경계를 넘더라도 클리핑되지 않고 온전히 보인다.
          avoidCollisions
          collisionPadding={8}
          collisionBoundary={collisionBoundary ?? undefined}
        >
        <div className="p-4 space-y-3">
          {/* 헤더: 기체 + 노선 / 상태 배지 */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1 min-w-0">
              {schedule.id ? (
                <Link
                  href={`/schedule?id=${encodeURIComponent(schedule.id)}`}
                  className="font-semibold text-base leading-none tracking-tight text-foreground truncate hover:text-primary hover:underline underline-offset-2 transition-colors"
                  title={t({
                    ko: "스케줄 상세로 이동",
                    en: "Open schedule detail",
                  })}
                >
                  {schedule.aircraftId ?? schedule.scheduleNo ?? "-"}
                </Link>
              ) : (
                <p className="font-semibold text-base leading-none tracking-tight text-foreground truncate">
                  {schedule.aircraftId ?? schedule.scheduleNo ?? "-"}
                </p>
              )}
              <p className="text-xs text-muted-foreground font-medium">
                {schedule.departureHeliportId ?? "-"} →{" "}
                {schedule.arrivalHeliportId ?? "-"}
              </p>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                {schedule.callsign && (
                  <span className="text-xs font-mono text-foreground font-semibold">
                    {schedule.callsign}
                  </span>
                )}
                {schedule.scheduleNo && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {schedule.scheduleNo}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <StatusBadge config={SCHEDULE_STATUS} value={schedule.status} />
              {isDelayed && (
                <span className="text-xs font-semibold tabular-nums text-yellow-600 dark:text-yellow-400">
                  +{delayMin}m
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-border" />

          {/* 시간: 계획(ETD/ETA) vs 실제(ATD/ATA) */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {t({ ko: "시간", en: "Time" })}
            </span>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs tabular-nums">
              <div className="text-muted-foreground">
                {t({ ko: "계획 출발 (ETD)", en: "ETD (Planned)" })}
              </div>
              <div className="text-muted-foreground">
                {t({ ko: "계획 도착 (ETA)", en: "ETA (Planned)" })}
              </div>
              <div className="font-semibold text-foreground">
                {formatLocalTime(schedule.etd) ?? "—"}
              </div>
              <div className="font-semibold text-foreground">
                {formatLocalTime(schedule.eta) ?? "—"}
              </div>
              <div className="text-muted-foreground mt-1">
                {t({ ko: "실제 출발 (ATD)", en: "ATD (Actual)" })}
              </div>
              <div className="text-muted-foreground mt-1">
                {t({ ko: "실제 도착 (ATA)", en: "ATA (Actual)" })}
              </div>
              <div
                className={cn(
                  "font-semibold inline-flex items-baseline gap-1.5",
                  schedule.atd ? "text-foreground" : "text-muted-foreground/50",
                )}
              >
                <span>{formatLocalTime(schedule.atd) ?? "—"}</span>
                {atdDiffMin !== null && atdDiffMin !== 0 && (
                  <span
                    className={cn(
                      "text-xs font-normal tabular-nums",
                      atdDiffMin > 0
                        ? "text-yellow-600 dark:text-yellow-400"
                        : "text-green-600 dark:text-green-400",
                    )}
                  >
                    ({atdDiffMin > 0 ? `+${atdDiffMin}` : atdDiffMin}m)
                  </span>
                )}
              </div>
              <div
                className={cn(
                  "font-semibold inline-flex items-baseline gap-1.5",
                  schedule.ata ? "text-foreground" : "text-muted-foreground/50",
                )}
              >
                <span>{formatLocalTime(schedule.ata) ?? "—"}</span>
                {ataDiffMin !== null && ataDiffMin !== 0 && (
                  <span
                    className={cn(
                      "text-xs font-normal tabular-nums",
                      ataDiffMin > 0
                        ? "text-yellow-600 dark:text-yellow-400"
                        : "text-green-600 dark:text-green-400",
                    )}
                  >
                    ({ataDiffMin > 0 ? `+${ataDiffMin}` : ataDiffMin}m)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* 승무원 목록 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                {t({ ko: "승무원", en: "Crew" })}
              </span>
              {onAssignCrew && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAssignCrew();
                  }}
                >
                  {orderedCrew.length === 0 ? (
                    <>
                      <UserPlus className="h-3.5 w-3.5" />
                      {t({ ko: "배정", en: "Assign" })}
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3.5 w-3.5" />
                      {t({ ko: "편집", en: "Edit" })}
                    </>
                  )}
                </Button>
              )}
            </div>
            {orderedCrew.length === 0 ? (
              <p className="text-xs text-muted-foreground/60">
                {t({ ko: "배정 없음", en: "Not assigned" })}
              </p>
            ) : (
              <div className="flex flex-col gap-1">
                {orderedCrew.map((c, idx) => {
                  const role = (c.role ?? "").toUpperCase();
                  const roleConfig = CREW_ROLE[role];
                  const master = c.crewId
                    ? crewByEmployeeNo.get(c.crewId)
                    : undefined;
                  const missionConfig = c.mission
                    ? getStatusConfig(MISSION_TYPE, c.mission)
                    : null;
                  return (
                    <div
                      key={c.crewId ?? idx}
                      className="flex items-center gap-2"
                    >
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge
                            variant="outline"
                            className={cn(
                              "px-1.5 py-0 h-5 text-xs font-semibold uppercase tracking-wide shrink-0",
                              roleConfig?.color ??
                                "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
                            )}
                          >
                            {role || "—"}
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          hideArrow
                          className="bg-popover text-popover-foreground border border-border shadow-md"
                        >
                          {t({ ko: "역할", en: "Role" })}:{" "}
                          {roleConfig
                            ? statusLabel(t, roleConfig.label)
                            : role || "—"}
                        </TooltipContent>
                      </Tooltip>
                      {c.mission && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-1.5 py-0 h-5 font-mono text-xs shrink-0",
                                missionConfig?.color,
                              )}
                            >
                              {c.mission}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            hideArrow
                            className="bg-popover text-popover-foreground border border-border shadow-md"
                          >
                            {t({ ko: "임무", en: "Mission" })}:{" "}
                            {missionConfig
                              ? statusLabel(t, missionConfig.label)
                              : c.mission}
                          </TooltipContent>
                        </Tooltip>
                      )}
                      <span className="text-xs text-foreground font-medium truncate">
                        {master?.crewName ?? (
                          <span className="font-mono text-muted-foreground">
                            {c.crewId ?? "—"}
                          </span>
                        )}
                      </span>
                      {c.crewId && master?.crewName && (
                        <span className="text-xs text-muted-foreground font-mono ml-auto shrink-0">
                          {c.crewId}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-border" />

          {/* 운항 문서 + 승객 수 */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {docs.map((d) => (
                <Badge
                  key={d.label}
                  variant="outline"
                  className={cn(
                    "text-xs h-5",
                    d.done
                      ? "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
                      : "bg-muted text-muted-foreground border-border",
                  )}
                  title={
                    d.done
                      ? t({
                          ko: `${d.label} 준비 완료`,
                          en: `${d.label} ready`,
                        })
                      : t({
                          ko: `${d.label} 미준비`,
                          en: `${d.label} not ready`,
                        })
                  }
                >
                  {d.label}
                </Badge>
              ))}
            </div>
            {schedule.passengerCount != null && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5 shrink-0" />
                <span className="font-semibold text-foreground tabular-nums">
                  {schedule.passengerCount}
                </span>
                <span>{t({ ko: "승객", en: "PAX" })}</span>
              </div>
            )}
          </div>

          {/* 회항 사유 */}
          {schedule.divertedYn === true && (
            <>
              <div className="border-t border-border" />
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <Navigation className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                  {t({ ko: "회항", en: "Diverted" })}
                </span>
                <p className="text-xs text-foreground leading-relaxed">
                  {schedule.divertReason ||
                    t({ ko: "회항 처리됨", en: "Diverted" })}
                </p>
              </div>
            </>
          )}

          {/* 지연 사유 */}
          {schedule.delayYn === true && schedule.delayReason && (
            <>
              <div className="border-t border-border" />
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-yellow-600 dark:text-yellow-400" />
                  {t({ ko: "지연 사유", en: "Delay Reason" })}
                </span>
                <p className="text-xs text-foreground leading-relaxed">
                  {schedule.delayReason}
                </p>
              </div>
            </>
          )}

          {/* 취소 사유 */}
          {status === "CANCELED" && schedule.cancelReason && (
            <>
              <div className="border-t border-border" />
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t({ ko: "취소 사유", en: "Cancel Reason" })}
                </span>
                <p className="text-xs text-foreground leading-relaxed">
                  {schedule.cancelReason}
                </p>
              </div>
            </>
          )}

          {/* 계약 링크 */}
          {schedule.reservationContractId && (
            <>
              <div className="border-t border-border" />
              <Link
                href={`/charter-reservation?id=${encodeURIComponent(schedule.reservationContractId)}`}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                title={t({
                  ko: "계약 상세로 이동",
                  en: "Open contract details",
                })}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono">
                  {schedule.reservationContractId}
                </span>
              </Link>
            </>
          )}
        </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </Popover>
  );
}
