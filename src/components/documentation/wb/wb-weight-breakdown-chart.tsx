"use client";

import * as React from "react";
import { Cell, Pie, PieChart } from "recharts";
import { useLanguage } from "@/components/layout/language-provider";
import type { WbResult } from "@/lib/wb-calculator";

interface Props {
  result: WbResult;
  /** 인쇄/PDF 컨텍스트에서 사용 — ResponsiveContainer 대신 PieChart 에 고정 px 를 전달.
   *  ResponsiveContainer 는 ResizeObserver 비동기 측정에 의존하기 때문에 window.print()
   *  타이밍과 race 가 발생, width(-1) 로 렌더되어 도넛이 누락됨. */
  fixedSize?: { width: number; height: number };
}

interface Segment {
  key: string;
  name: string;
  value: number;
  color: string;
  pct: number;
}

export function WbWeightBreakdownChart({ result, fixedSize }: Props) {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = React.useState<number | undefined>(undefined);

  // 화면 모드 — 컨테이너 폭을 직접 측정해서 PieChart 에 명시 px 를 전달.
  // Recharts ResponsiveContainer 는 ResizeObserver 첫 콜백 전에 width=-1 로 PieChart 를
  // 한 번 렌더하면서 콘솔 경고를 남긴다. 폭이 잡힌 뒤에만 차트를 mount 해서 경고 자체를 차단.
  const chartContainerRef = React.useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    if (fixedSize) return; // 인쇄 모드는 측정 불필요
    const el = chartContainerRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0 && Math.abs(w - measuredWidth) > 0.5) setMeasuredWidth(w);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixedSize, measuredWidth]);

  const renderWidth = fixedSize?.width ?? measuredWidth;
  const renderHeight = fixedSize?.height ?? 240;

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
        name: t("documentation.wb.wb-weight-breakdown-chart.basicWt"),
        value: basicKg,
        color: "var(--chart-1)",
      },
      {
        key: "cockpit",
        name: t("documentation.wb.wb-weight-breakdown-chart.cockpit"),
        value: cockpitKg,
        color: "var(--chart-2)",
      },
      {
        key: "pax",
        name: t("documentation.wb.wb-weight-breakdown-chart.pax"),
        value: paxTotal,
        color: "var(--chart-3)",
      },
      {
        key: "baggage",
        name: t("documentation.wb.wb-weight-breakdown-chart.baggage"),
        value: baggageKg,
        color: "var(--chart-4)",
      },
      {
        key: "fuel",
        name: t("documentation.wb.wb-weight-breakdown-chart.fuel"),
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

  // Pie 본체 — ResponsiveContainer 모드와 고정 PieChart 모드에서 공유.
  // isAnimationActive 는 인쇄 모드에선 끄기 — 첫 프레임에 완성된 SVG 가 필요함.
  const pieElement = (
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
      isAnimationActive={!fixedSize}
      animationDuration={400}
    >
      {segments.map((seg, index) => (
        <Cell
          key={seg.key}
          fill={seg.color}
          opacity={
            activeIndex === undefined || activeIndex === index ? 1 : 0.45
          }
          style={{ transition: "opacity 150ms ease", cursor: "pointer" }}
          onMouseEnter={() => setActiveIndex(index)}
          onMouseLeave={() => setActiveIndex(undefined)}
        />
      ))}
    </Pie>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* 도넛 — 화면: 자가 측정 후 PieChart 명시 px / 인쇄: fixedSize */}
      <div
        ref={chartContainerRef}
        className="relative w-full mx-auto"
        style={{
          height: renderHeight,
          ...(fixedSize ? { width: fixedSize.width } : {}),
        }}
      >
        {renderWidth > 0 && (
          <PieChart width={renderWidth} height={renderHeight}>
            {pieElement}
          </PieChart>
        )}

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
              {t("documentation.wb.wb-weight-breakdown-chart.payloadPaxBag")}
            </span>
            <span className="tabular-nums text-sm font-semibold text-foreground">
              {(paxTotal + baggageKg).toFixed(0)}{" "}
              <span className="text-xs font-normal text-muted-foreground">kg</span>
            </span>
          </div>
          {largestSeg && (
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">
                {t("documentation.wb.wb-weight-breakdown-chart.largestSegment")}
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
