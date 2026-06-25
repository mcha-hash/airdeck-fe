"use client";

import { Info, AlertTriangle } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CrewDutyTime, DutyLimit } from "@/services/crew";
import { dutyItemTone, DUTY_TONE_BAR } from "@/lib/crew-duty-limit";

// 운항/운항관리 근무·승무 시간 법정 누적 한도 (FOM 2.8.1).
// 순수 표시 컴포넌트: BE duty-limits 응답(items[])을 그대로 렌더.
// 한도값·누적·초과 판정 모두 BE 권위 — FE 하드코딩 없음.

/** 시간 표기 — 정수면 "92h", 소수면 "92.5h". */
function fmtHours(h: number | undefined): string {
  const v = h ?? 0;
  return Number.isInteger(v) ? `${v}h` : `${v.toFixed(1)}h`;
}

interface CrewDutyLimitsSectionProps {
  /** BE /crew-members/{employeeNo}/duty-limits 응답. 미조회면 undefined. */
  data?: DutyLimit;
  loading?: boolean;
  /** BE /crew-members/{employeeNo}/duty-time 응답 — 실적 집계(전체 누적). */
  dutyTime?: CrewDutyTime;
}

export function CrewDutyLimitsSection({
  data,
  loading,
  dutyTime,
}: CrewDutyLimitsSectionProps) {
  const { t } = useLanguage();
  const items = data?.items ?? [];

  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <div className="flex items-center gap-1.5">
        <h3 className="text-sm font-semibold">
          {t({ ko: "법정 누적 한도", en: "Duty/Flight Limits" })}
        </h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground/70 hover:text-muted-foreground"
              aria-label={t({ ko: "근무 한도 안내", en: "Duty limits info" })}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
            <p className="text-xs leading-relaxed">
              {t({
                ko: "FOM 2.8.1 근무·승무 시간 법정 누적 한도. 기준일 직전 롤링 시간창으로 서버가 산출합니다.",
                en: "FOM 2.8.1 cumulative duty/flight limits, computed server-side over rolling windows.",
              })}
            </p>
          </TooltipContent>
        </Tooltip>

        {data?.anyExceeded && (
          <Badge
            variant="outline"
            className="ml-auto h-5 gap-1 text-xs bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
          >
            <AlertTriangle className="h-3 w-3" />
            {t({ ko: "한도 초과", en: "Exceeded" })}
          </Badge>
        )}
      </div>

      {data?.referenceDate && (
        <p className="text-[11px] text-muted-foreground -mt-1">
          {t({ ko: "기준일", en: "As of" })}{" "}
          <span className="font-mono">{data.referenceDate}</span>
        </p>
      )}

      {items.length > 0 ? (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const used = item.usedHours ?? 0;
            const limit = item.limitHours ?? 0;
            const remaining = item.remainingHours ?? Math.max(limit - used, 0);
            const tone = dutyItemTone(used, limit, item.exceeded === true);
            const width = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
            return (
              <div
                key={`${item.category ?? ""}-${item.window ?? ""}-${idx}`}
                className="space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    {item.category}
                    <span className="ml-1 font-mono text-muted-foreground/70">
                      ({item.window})
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-foreground">
                      {fmtHours(used)} / {fmtHours(limit)}
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        tone === "exceeded"
                          ? "text-red-600 dark:text-red-400 font-semibold"
                          : "text-muted-foreground",
                      )}
                    >
                      ({t({ ko: "잔여", en: "rem." })} {fmtHours(remaining)})
                    </span>
                  </div>
                </div>
                <div className="flex h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className={DUTY_TONE_BAR[tone]}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm font-semibold font-mono text-muted-foreground">
          {loading ? "…" : "—"}
        </p>
      )}

      {/* 실적 집계 — duty-time 엔드포인트(전체 누적). 한도 표와 구분선으로 분리. */}
      {dutyTime && (
        <>
          <div className="border-t border-border/60 pt-3">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              {t({ ko: "실적 집계 (전체 누적)", en: "Actual (All-time)" })}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  labelKo: "승무",
                  labelEn: "Crew",
                  value: dutyTime.crewFlightHours,
                },
                {
                  labelKo: "비행근무",
                  labelEn: "Flight Duty",
                  value: dutyTime.flightDutyHours,
                },
                {
                  labelKo: "근무",
                  labelEn: "Duty",
                  value: dutyTime.dutyHours,
                },
              ].map(({ labelKo, labelEn, value }) => (
                <div
                  key={labelKo}
                  className="rounded-md border border-border/60 bg-muted/40 p-2 text-center"
                >
                  <p className="text-xs text-muted-foreground">
                    {t({ ko: labelKo, en: labelEn })}
                  </p>
                  <p className="text-sm font-semibold font-mono text-foreground">
                    {value != null ? `${value.toFixed(1)}h` : "-"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
