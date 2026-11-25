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
import type { DutyLimit } from "@/services/crew";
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
}

export function CrewDutyLimitsSection({
  data,
  loading,
}: CrewDutyLimitsSectionProps) {
  const { t } = useLanguage();
  const items = data?.items ?? [];

  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <div className="flex items-center gap-1.5">
        <h3 className="text-sm font-semibold">
          {t("resource.crew.crew-duty-limits-section.dutyFlightLimits")}
        </h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground/70 hover:text-muted-foreground"
              aria-label={t("resource.crew.crew-duty-limits-section.dutyLimitsInfo")}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
            <p className="text-xs leading-relaxed">
              {t("resource.crew.crew-duty-limits-section.fom281")}
            </p>
          </TooltipContent>
        </Tooltip>

        {data?.anyExceeded && (
          <Badge
            variant="outline"
            className="ml-auto h-5 gap-1 text-xs bg-destructive/10 text-destructive border-destructive/20" // 한도 초과 — destructive 토큰
          >
            <AlertTriangle className="h-3 w-3" />
            {t("resource.crew.crew-duty-limits-section.exceeded")}
          </Badge>
        )}
      </div>

      {data?.referenceDate && (
        <p className="text-xs text-muted-foreground -mt-1">
          {t("resource.crew.crew-duty-limits-section.asOf")}{" "}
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
                          ? "text-destructive font-semibold" // 초과 잔여 텍스트 — destructive 토큰
                          : "text-muted-foreground",
                      )}
                    >
                      ({t("resource.crew.crew-duty-limits-section.rem")} {fmtHours(remaining)})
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
    </div>
  );
}
