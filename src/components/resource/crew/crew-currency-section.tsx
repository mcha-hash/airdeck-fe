"use client";

import { Info } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { StatusBadge } from "@/components/common/status-badge";
import { CURRENCY_STATUS } from "@/lib/status";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  deriveCurrencyStatus,
  type CrewCurrencyResponse,
  type CurrencyStatus,
} from "@/lib/crew-currency";

// 운항승무원 자격유지(Currency) — 법적 3요건 신호등 + 충족 카운트 + D-N.
// 순수 표시 컴포넌트: data 가 있으면 렌더, 없으면 로딩/빈 상태.
// 데이터 소스: GET /crew-members/{id}/currency (useCrewCurrency → fromApiCrewCurrency 매핑).
// BE 는 만료일(currentUntil)을 주지 않아 현재 VALID/EXPIRED 2단계 — WARNING/D-N 은 만료일 확보 시 자동 활성.

type LangMap = { ko: string; en: string };

interface CrewCurrencySectionProps {
  /** GET /crew-members/{id}/currency 응답을 표시 계약으로 매핑한 값. 미조회면 undefined. */
  data?: CrewCurrencyResponse;
  loading?: boolean;
}

/** 자정 기준 D-N. currentUntil 없거나 파싱 불가면 null. */
function daysLeft(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((d.getTime() - today.getTime()) / 86_400_000);
}

/** 계기 시간 표기 — 정수면 "6h", 소수면 "6.5h". */
function fmtHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

interface RequirementView {
  key: "recentFlight" | "nightFlight" | "instrument";
  label: LangMap;
  /** 규정 설명 (툴팁) */
  rule: LangMap;
  /** 충족 카운트 표기 (data 있을 때) */
  count: (d: CrewCurrencyResponse) => string;
  status: (d: CrewCurrencyResponse, today: Date) => CurrencyStatus;
  until: (d: CrewCurrencyResponse) => string | null;
}

const REQUIREMENTS: RequirementView[] = [
  {
    key: "recentFlight",
    label: { ko: "최근비행경험", en: "Recent Flight" },
    rule: { ko: "90일 내 이착륙 3회 이상", en: "≥3 takeoffs/landings in 90 days" },
    count: (d) => `${d.recentFlight.count} / ${d.recentFlight.required}`,
    status: (d, today) => deriveCurrencyStatus(d.recentFlight, today),
    until: (d) => d.recentFlight.currentUntil,
  },
  {
    key: "nightFlight",
    label: { ko: "야간비행", en: "Night Flight" },
    rule: { ko: "90일 내 야간 이착륙 1회 이상", en: "≥1 night takeoff/landing in 90 days" },
    count: (d) => `${d.nightFlight.count} / ${d.nightFlight.required}`,
    status: (d, today) => deriveCurrencyStatus(d.nightFlight, today),
    until: (d) => d.nightFlight.currentUntil,
  },
  {
    key: "instrument",
    label: { ko: "계기비행", en: "Instrument" },
    rule: {
      ko: "180일 내 계기 6시간 + 계기접근 6회 이상",
      en: "≥6h instrument + ≥6 approaches in 180 days",
    },
    count: (d) =>
      `${fmtHours(d.instrument.hours)} · ${d.instrument.approaches}/${d.instrument.requiredApproaches}`,
    status: (d, today) => deriveCurrencyStatus(d.instrument, today),
    until: (d) => d.instrument.currentUntil,
  },
];

export function CrewCurrencySection({ data, loading }: CrewCurrencySectionProps) {
  const { t } = useLanguage();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <div className="flex items-center gap-1.5">
        <h3 className="text-sm font-semibold">
          {t({ ko: "자격유지", en: "Currency" })}
        </h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground/70 hover:text-muted-foreground"
              aria-label={t({ ko: "자격유지 안내", en: "Currency info" })}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
            <p className="text-xs leading-relaxed">
              {t({
                ko: "법정 최근비행경험·야간·계기 자격유지 현황. 야간·계기는 일출/일몰·계기실적이 필요해 서버가 산출합니다.",
                en: "Legal recency for recent-flight, night, and instrument currency. Night/instrument are computed server-side.",
              })}
            </p>
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {REQUIREMENTS.map((r) => {
          const status = data ? r.status(data, today) : undefined;
          const left = data ? daysLeft(r.until(data)) : null;
          return (
            <div
              key={r.key}
              className="rounded-md border p-2 space-y-1.5 bg-muted/30"
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <p className="text-xs font-medium text-muted-foreground cursor-help underline decoration-dotted decoration-muted-foreground/40 underline-offset-2">
                    {t(r.label)}
                  </p>
                </TooltipTrigger>
                <TooltipContent side="bottom" hideArrow className="bg-popover text-popover-foreground border border-border shadow-md">
                  <p className="text-xs">{t(r.rule)}</p>
                </TooltipContent>
              </Tooltip>

              {data ? (
                <>
                  <p className="text-sm font-semibold font-mono">
                    {r.count(data)}
                  </p>
                  <div className="flex items-center justify-between gap-1">
                    {status && (
                      <StatusBadge
                        config={CURRENCY_STATUS}
                        value={status}
                        className="px-1.5 py-0"
                      />
                    )}
                    {status !== "EXPIRED" && left != null && left >= 0 && (
                      <span className="text-[11px] text-muted-foreground font-mono">
                        D-{left}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm font-semibold font-mono text-muted-foreground">
                  {loading ? "…" : "—"}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!data && !loading && (
        <p className="text-[11px] text-muted-foreground">
          {t({
            ko: "BE 연동 대기 — 자격유지 산출 엔드포인트 반영 후 표시됩니다.",
            en: "Awaiting backend — shown once the currency endpoint is available.",
          })}
        </p>
      )}
    </div>
  );
}
