"use client";

import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import type { WbResult } from "@/lib/wb-calculator";

interface Props {
  result: WbResult;
}

interface Segment {
  labelKo: string;
  labelEn: string;
  value: number; // kg
  color: string;
}

export function WbWeightBreakdownChart({ result }: Props) {
  const { t } = useLanguage();

  const rows = result.rows;
  const basicKg = rows.find((r) => r.key === "basic")?.weightKg ?? 0;
  const cockpitKg = rows.find((r) => r.key === "cockpit")?.weightKg ?? 0;
  const paxFwdKg = rows.find((r) => r.key === "paxFwd")?.weightKg ?? 0;
  const paxMidKg = rows.find((r) => r.key === "paxMid")?.weightKg ?? 0;
  const paxAftKg = rows.find((r) => r.key === "paxAft")?.weightKg ?? 0;
  const baggageKg = rows.find((r) => r.key === "baggage")?.weightKg ?? 0;
  const fuelKg = rows.find((r) => r.key === "fuel")?.weightKg ?? 0;

  const paxTotal = paxFwdKg + paxMidKg + paxAftKg;

  const segments: Segment[] = [
    {
      labelKo: "기본 중량",
      labelEn: "Basic Wt",
      value: basicKg,
      color: "var(--chart-1)",
    },
    {
      labelKo: "조종석",
      labelEn: "Cockpit",
      value: cockpitKg,
      color: "var(--chart-2)",
    },
    {
      labelKo: "승객",
      labelEn: "PAX",
      value: paxTotal,
      color: "var(--chart-3)",
    },
    {
      labelKo: "수하물",
      labelEn: "Baggage",
      value: baggageKg,
      color: "var(--chart-4)",
    },
    {
      labelKo: "연료",
      labelEn: "Fuel",
      value: fuelKg,
      color: "var(--chart-5)",
    },
  ].filter((s) => s.value > 0);

  const total = result.takeoffWeightKg;

  return (
    <div className="space-y-2">
      {/* 누적 막대 */}
      <div className="flex h-8 w-full rounded overflow-hidden border border-border">
        {segments.map((seg) => {
          const pct = total > 0 ? (seg.value / total) * 100 : 0;
          return (
            <div
              key={seg.labelEn}
              title={`${t({ ko: seg.labelKo, en: seg.labelEn })}: ${seg.value.toFixed(0)} kg (${pct.toFixed(1)}%)`}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
            />
          );
        })}
      </div>

      {/* 범례 */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((seg) => (
          <div key={seg.labelEn} className="flex items-center gap-1.5 text-xs">
            <span
              className="inline-block w-3 h-3 rounded-sm flex-none"
              style={{ backgroundColor: seg.color }}
            />
            <span className="text-muted-foreground">
              {t({ ko: seg.labelKo, en: seg.labelEn })}
            </span>
            <span className="font-mono tabular-nums">
              {seg.value.toFixed(0)} kg
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
