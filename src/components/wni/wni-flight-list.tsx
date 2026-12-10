"use client";

// 편 선택 — 날짜와 그 날짜의 운항 목록(/dashboard). 편마다 구간·시각·순항 최대 정풍/측풍 요약.
import { ArrowRight, Check } from "lucide-react";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import { alongTrack, EMPTY, fmt } from "@/lib/wni-format";
import type { WniDashboardFlight } from "@/services/wni";
import { WniEmpty, WniLoading, WniQueryError } from "@/components/wni/wni-common";

interface WniFlightListProps {
  date: string;
  onDateChange: (date: string) => void;
  flights: WniDashboardFlight[] | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  selectedId: string | null;
  onSelect: (scheduleId: string) => void;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

export function WniFlightList({
  date,
  onDateChange,
  flights,
  isPending,
  isError,
  onRetry,
  selectedId,
  onSelect,
}: WniFlightListProps) {
  const { t } = useLanguage();

  const alongText = (kt: number | null) => {
    const a = alongTrack(kt);
    if (!a) return EMPTY;
    if (a.kind === "none") return "0 kt";
    return t(a.kind === "head" ? "wni.wind.headwindValue" : "wni.wind.tailwindValue", {
      value: `${fmt(a.magnitude, 1)} kt`,
    });
  };

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <header className="border-b border-border px-4 py-3.5">
        <h3 className="text-base font-semibold leading-tight">{t("wni.flights.title")}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t("wni.flights.description")}</p>
        <div className="mt-3">
          <DatePickerHybrid
            value={date}
            onChange={(v) => {
              // 입력칸을 비우면 "" 가 온다 — 날짜 없는 조회는 하지 않으므로 무시한다.
              if (v) onDateChange(v);
            }}
            className="h-9 w-full"
          />
        </div>
      </header>

      <div className="space-y-2 p-3">
        {isError ? (
          <WniQueryError onRetry={onRetry} />
        ) : isPending ? (
          <WniLoading className="min-h-[104px]" />
        ) : !flights?.length ? (
          <WniEmpty>{t("wni.flights.empty")}</WniEmpty>
        ) : (
          flights.map((f) => {
            const selected = f.scheduleId === selectedId;
            return (
              <button
                key={f.scheduleId}
                type="button"
                data-testid={`wni-flight-row-${f.scheduleId}`}
                aria-pressed={selected}
                onClick={() => onSelect(f.scheduleId)}
                className={cn(
                  "block w-full rounded-lg border px-3.5 py-3 text-left transition-all",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/5 shadow-md dark:bg-primary/15"
                    : "border-border hover:border-primary/50 hover:shadow-md",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-muted-foreground">
                    {f.scheduleNo ?? EMPTY}
                    {f.aircraftRegistrationNo && (
                      <span className="ml-2 font-mono">{f.aircraftRegistrationNo}</span>
                    )}
                  </span>
                  {selected && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-foreground">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      {t("wni.flights.selected")}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-base font-semibold">
                  <span>{f.departureCode ?? EMPTY}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                  <span>{f.arrivalCode ?? EMPTY}</span>
                  <span className="ml-auto text-sm font-medium tabular-nums text-muted-foreground">
                    {f.etd ?? EMPTY} – {f.eta ?? EMPTY}
                  </span>
                </div>
                {f.lowLevelStatus === "OK" ? (
                  <dl className="mt-2.5 grid grid-cols-2 gap-3 border-t border-border pt-2.5">
                    <Metric
                      label={t("wni.flights.cruiseAlongMax")}
                      value={alongText(f.cruiseMaxHeadwindKt)}
                    />
                    <Metric
                      label={t("wni.flights.cruiseCrossMax")}
                      value={
                        f.cruiseMaxCrosswindKt == null
                          ? EMPTY
                          : `${fmt(Math.abs(f.cruiseMaxCrosswindKt), 1)} kt`
                      }
                    />
                  </dl>
                ) : (
                  <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                    {f.lowLevelReason || t("wni.flights.noLowLevel")}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
