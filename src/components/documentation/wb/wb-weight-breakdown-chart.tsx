"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { useLanguage } from "@/components/layout/language-provider";
import type { WbResult } from "@/lib/wb-calculator";

interface Props {
  result: WbResult;
}

interface Segment {
  key: string;
  name: string;
  value: number;
  color: string;
  pct: number;
}

export function WbWeightBreakdownChart({ result }: Props) {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = React.useState<number | undefined>(undefined);

  const rows = result.rows;
  const basicKg = rows.find((r) => r.key === "basic")?.weightKg ?? 0;
  const cockpitKg = rows.find((r) => r.key === "cockpit")?.weightKg ?? 0;
  const paxFwdKg = rows.find((r) => r.key === "paxFwd")?.weightKg ?? 0;
  const paxMidKg = rows.find((r) => r.key === "paxMid")?.weightKg ?? 0;
  const paxAftKg = rows.find((r) => r.key === "paxAft")?.weightKg ?? 0;
  const baggageKg = rows.find((r) => r.key === "baggage")?.weightKg ?? 0;
  const fuelKg = rows.find((r) => r.key === "fuel")?.weightKg ?? 0;

  const paxTotal = paxFwdKg + paxMidKg + paxAftKg;
  const total = result.takeoffWeightKg;

  const segments: Segment[] = (
    [
      {
        key: "basic",
        name: t({ ko: "기본 중량", en: "Basic Wt" }),
        value: basicKg,
        color: "var(--chart-1)",
      },
      {
        key: "cockpit",
        name: t({ ko: "조종석", en: "Cockpit" }),
        value: cockpitKg,
        color: "var(--chart-2)",
      },
      {
        key: "pax",
        name: t({ ko: "승객", en: "PAX" }),
        value: paxTotal,
        color: "var(--chart-3)",
      },
      {
        key: "baggage",
        name: t({ ko: "수하물", en: "Baggage" }),
        value: baggageKg,
        color: "var(--chart-4)",
      },
      {
        key: "fuel",
        name: t({ ko: "연료", en: "Fuel" }),
        value: fuelKg,
        color: "var(--chart-5)",
      },
    ] satisfies Omit<Segment, "pct">[]
  )
    .filter((s) => s.value > 0)
    .map((s) => ({
      ...s,
      pct: total > 0 ? s.value / total : 0,
    }));

  // 가장 큰 segment
  const largestSeg =
    segments.length > 0
      ? segments.reduce((a, b) => (a.value > b.value ? a : b))
      : null;

  return (
    <div className="flex flex-col gap-3">
      {/* 도넛 — ResponsiveContainer 로 카드 폭에 적응, 최소 240px 확보 */}
      <div className="relative w-full" style={{ height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={segments}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="56%"
              outerRadius="88%"
              paddingAngle={2}
              startAngle={90}
              endAngle={-270}
              stroke="var(--background)"
              strokeWidth={2}
              isAnimationActive
              animationDuration={400}
            >
              {segments.map((seg, index) => (
                <Cell
                  key={seg.key}
                  fill={seg.color}
                  opacity={
                    activeIndex === undefined || activeIndex === index
                      ? 1
                      : 0.45
                  }
                  style={{ transition: "opacity 150ms ease", cursor: "pointer" }}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(undefined)}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        {/* 중앙 TOW 라벨 */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular-nums text-lg font-bold text-foreground leading-none">
            {total > 0 ? total.toFixed(0) : "—"}
          </span>
          <span className="mt-1 text-xs tracking-wider text-muted-foreground">
            kg · TOW
          </span>
        </div>
      </div>

      {/* 범례 — 2열 그리드 */}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {segments.map((seg, index) => (
          <li
            key={seg.key}
            className="flex items-center gap-2 text-xs"
            data-testid={`wb-breakdown-legend-${seg.key}`}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(undefined)}
            style={{
              opacity:
                activeIndex === undefined || activeIndex === index ? 1 : 0.45,
              transition: "opacity 150ms ease",
            }}
          >
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm flex-none"
              style={{ backgroundColor: seg.color }}
              aria-hidden
            />
            <span className="text-muted-foreground truncate">{seg.name}</span>
            <span className="ml-auto tabular-nums whitespace-nowrap text-foreground">
              {(seg.pct * 100).toFixed(1)}%
            </span>
          </li>
        ))}
      </ul>

      {/* 보조 메트릭 — 하단 공백 활용 */}
      {total > 0 && (
        <div className="grid grid-cols-2 gap-2 border-t pt-2.5">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t({ ko: "탑재 하중 (승객+수하물)", en: "Payload (PAX+Bag)" })}
            </span>
            <span className="tabular-nums text-sm font-semibold text-foreground">
              {(paxTotal + baggageKg).toFixed(0)}{" "}
              <span className="text-xs font-normal text-muted-foreground">kg</span>
            </span>
          </div>
          {largestSeg && (
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">
                {t({ ko: "최대 구성 비중", en: "Largest Segment" })}
              </span>
              <span className="tabular-nums text-sm font-semibold text-foreground">
                {largestSeg.name}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {(largestSeg.pct * 100).toFixed(1)}%
                </span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
