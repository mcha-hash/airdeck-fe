"use client";

import type { MessageKey } from "@/lib/i18n";
import * as React from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { timeToMinutes, minutesToTimeStr } from "@/components/common/timeline-primitives";

// ─── 타입 ───────────────────────────────────────────────────────────────────

interface Durations {
  flightDurationMin?: number;
  crewFlightDurationMin?: number;
  flightDutyDurationMin?: number;
  dutyDurationMin?: number;
  dutyReportTime?: string;
  engineOn?: string;
  atd?: string;
  ata?: string;
  engineOff?: string;
  briefingTime?: string;
}

interface Props {
  durations: Durations;
}

// ─── 자정 wrap 보정 (단조 증가) ──────────────────────────────────────────────

/**
 * 논리적 시간 순서로 정렬된 마일스톤 배열을 순회하며
 * 직전 유효 시각보다 작아지면 +1440(익일) 누적 적용.
 * 야간 운항에서 자정 넘김 처리.
 */
function buildMonotonicMinutes(
  order: Array<{ key: string; value: string | undefined }>,
): Record<string, number> {
  const result: Record<string, number> = {};
  let offset = 0;
  let prevMin: number | null = null;

  for (const { key, value } of order) {
    if (!value) continue;
    let min = timeToMinutes(value) + offset;
    if (prevMin !== null && min < prevMin) {
      offset += 1440;
      min += 1440;
    }
    result[key] = min;
    prevMin = min;
  }

  return result;
}

// ─── 막대 설정 ───────────────────────────────────────────────────────────────

interface BarConfig {
  label: MessageKey;
  formula: MessageKey;
  colorClass: string;
  textClass: string;
}

// 포함관계 안쪽 → 바깥쪽 순(공중비행 ⊂ 승무 ⊂ 비행근무 ⊂ 근무)으로 위에서 아래로 렌더.
const BARS: BarConfig[] = [
  {
    label: "schedule.schedule-ops-duration-gantt.barFlight",
    formula: "schedule.schedule-ops-duration-gantt.formulaFlight",
    colorClass:
      "bg-violet-500/15 dark:bg-violet-500/25 border border-violet-500/30",
    textClass: "text-violet-700 dark:text-violet-200",
  },
  {
    label: "schedule.schedule-ops-duration-gantt.barCrew",
    formula: "schedule.schedule-ops-duration-gantt.formulaCrew",
    colorClass:
      "bg-emerald-500/15 dark:bg-emerald-500/25 border border-emerald-500/30",
    textClass: "text-emerald-700 dark:text-emerald-200",
  },
  {
    label: "schedule.schedule-ops-duration-gantt.barFlightDuty",
    formula: "schedule.schedule-ops-duration-gantt.formulaFlightDuty",
    colorClass: "bg-sky-500/15 dark:bg-sky-500/25 border border-sky-500/30",
    textClass: "text-sky-700 dark:text-sky-200",
  },
  {
    label: "schedule.schedule-ops-duration-gantt.barDuty",
    formula: "schedule.schedule-ops-duration-gantt.formulaDuty",
    colorClass:
      "bg-amber-500/15 dark:bg-amber-500/25 border border-amber-500/30",
    textClass: "text-amber-700 dark:text-amber-200",
  },
];

// ─── 컴포넌트 ────────────────────────────────────────────────────────────────

export function ScheduleOpsDurationGantt({ durations }: Props) {
  const { t } = useLanguage();

  // 마일스톤 단조 보정 분 계산
  const mono = buildMonotonicMinutes([
    { key: "dutyReportTime", value: durations.dutyReportTime },
    { key: "engineOn", value: durations.engineOn },
    { key: "atd", value: durations.atd },
    { key: "ata", value: durations.ata },
    { key: "engineOff", value: durations.engineOff },
    { key: "briefingTime", value: durations.briefingTime },
  ]);

  // 도메인 경계
  const validMins = Object.values(mono);
  const domainStart = validMins.length ? Math.min(...validMins) : 0;
  const domainEnd = validMins.length ? Math.max(...validMins) : 0;
  const span = domainEnd - domainStart;

  // ATD / ATA 결측 또는 span 이 없으면 안내 메시지만 표시
  const hasAtd = mono.atd !== undefined;
  const hasAta = mono.ata !== undefined;
  if (!hasAtd || !hasAta || span <= 0) {
    return (
      <div
        className="rounded-lg border p-3 space-y-3 bg-card"
        data-testid="schedule-duration-gantt"
      >
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" />
          {t("schedule.schedule-ops-duration-gantt.flightDutyTimes")}
        </h3>
        <p className="text-xs text-muted-foreground py-4 text-center">
          {t("schedule.schedule-ops-duration-gantt.recordAtdAndAta")}
        </p>
      </div>
    );
  }

  // 위치 헬퍼 (%)
  const pos = (min: number) => ((min - domainStart) / span) * 100;

  // 막대 4종의 start/end 분 (fallback 포함)
  const atd = mono.atd!;
  const ata = mono.ata!;
  // BARS 와 동일 순서(공중비행 → 승무 → 비행근무 → 근무).
  const barRanges: Array<{ start: number; end: number; durationMin?: number }> =
    [
      // 공중비행 (flight)
      {
        start: atd,
        end: ata,
        durationMin: durations.flightDurationMin,
      },
      // 승무 (crew)
      {
        start: mono.engineOn ?? atd,
        end: mono.engineOff ?? ata,
        durationMin: durations.crewFlightDurationMin,
      },
      // 비행근무 (flightDuty)
      {
        start: mono.dutyReportTime ?? mono.engineOn ?? atd,
        end: mono.engineOff ?? ata,
        durationMin: durations.flightDutyDurationMin,
      },
      // 근무 (duty)
      {
        start: mono.dutyReportTime ?? mono.engineOn ?? atd,
        end: mono.briefingTime ?? mono.engineOff ?? ata,
        durationMin: durations.dutyDurationMin,
      },
    ];

  // 마일스톤 세로선 설정
  interface Milestone {
    key: string;
    min: number;
    isPrimary: boolean;
  }

  const milestones: Milestone[] = [
    {
      key: "dutyReportTime",
      min: mono.dutyReportTime!,
      isPrimary: false,
    },
    {
      key: "engineOn",
      min: mono.engineOn!,
      isPrimary: false,
    },
    {
      key: "atd",
      min: atd,
      isPrimary: true,
    },
    {
      key: "ata",
      min: ata,
      isPrimary: true,
    },
    {
      key: "engineOff",
      min: mono.engineOff!,
      isPrimary: false,
    },
    {
      key: "briefingTime",
      min: mono.briefingTime!,
      isPrimary: false,
    },
  ].filter((m) => mono[m.key] !== undefined) as Milestone[];

  return (
    <div
      className="rounded-lg border p-3 space-y-3 bg-card"
      data-testid="schedule-duration-gantt"
    >
      {/* 헤더 */}
      <div>
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" />
          {t("schedule.schedule-ops-duration-gantt.flightDutyTimes")}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {t("schedule.schedule-ops-duration-gantt.nestedFlightCrewFlight")}
        </p>
      </div>

      {/* 차트 영역 — 마일스톤 시각은 각 막대 양 끝에 표시(상단 라벨 겹침 회피). */}
      <div className="relative w-full px-1">
        {/* 막대 + 세로선 컨테이너 */}
        <div className="relative">
          {/* 세로선: 막대 행 전체 관통 */}
          {milestones.map((m) => {
            const leftPct = pos(m.min);
            return (
              <div
                key={m.key}
                className={cn(
                  "absolute top-0 bottom-0 w-px pointer-events-none z-10",
                  m.isPrimary
                    ? "bg-primary/60"
                    : "border-l border-dashed border-muted-foreground/30",
                )}
                style={{ left: `${leftPct}%` }}
                aria-hidden
              />
            );
          })}

          {/* 막대 4종 — 세로선(z-10) 위로 올려 막대가 그리드를 덮도록 */}
          <div className="relative z-20 space-y-1.5 py-1">
            {BARS.map((bar, idx) => {
              const range = barRanges[idx];
              const startPct = pos(range.start);
              const endPct = pos(range.end);
              const widthPct = Math.max(0, endPct - startPct);

              return (
                <div key={bar.label} className="relative h-7 w-full">
                  <div
                    className={cn(
                      "absolute top-0 h-full rounded-sm flex items-center overflow-hidden px-2 gap-1.5",
                      bar.colorClass,
                    )}
                    style={{
                      left: `${startPct}%`,
                      width: `${widthPct}%`,
                      minWidth: widthPct > 0 ? "3rem" : 0,
                    }}
                  >
                    {/* 시작 시각 (막대 왼쪽 끝 = 구간 시작 마일스톤) */}
                    <span
                      className={cn(
                        "text-xs font-mono tabular-nums shrink-0 opacity-70",
                        bar.textClass,
                      )}
                    >
                      {minutesToTimeStr(range.start)}
                    </span>
                    {/* 가운데 그룹 — 구간명 = 소요시간 (수식). 시작/끝 시각 사이를 채워 중앙 정렬. */}
                    <span className="flex-1 min-w-0 flex items-center justify-center gap-1.5 overflow-hidden">
                      <span
                        className={cn(
                          "text-xs font-medium shrink-0",
                          bar.textClass,
                        )}
                      >
                        {t(bar.label)}
                      </span>
                      {range.durationMin !== undefined && (
                        <span
                          className={cn(
                            "text-xs font-mono tabular-nums font-semibold shrink-0",
                            bar.textClass,
                          )}
                        >
                          = {minutesToTimeStr(range.durationMin)}
                        </span>
                      )}
                      <span
                        className={cn(
                          "text-xs truncate min-w-0 opacity-60",
                          bar.textClass,
                        )}
                      >
                        ({t(bar.formula)})
                      </span>
                    </span>
                    {/* 끝 시각 (막대 오른쪽 끝 = 구간 종료 마일스톤) */}
                    <span
                      className={cn(
                        "text-xs font-mono tabular-nums shrink-0 opacity-70",
                        bar.textClass,
                      )}
                    >
                      {minutesToTimeStr(range.end)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 하단 캡션 */}
      <p className="text-xs text-muted-foreground">
        {t("schedule.schedule-ops-duration-gantt.ifEngineReportOr")}
      </p>
    </div>
  );
}
