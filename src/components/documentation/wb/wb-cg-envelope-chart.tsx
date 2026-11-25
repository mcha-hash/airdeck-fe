"use client";

import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import type { AircraftVariant, CgEnvelopePoint } from "@/lib/wb-aircraft-data";
import type { WbResult } from "@/lib/wb-calculator";
import { kgToLb } from "@/lib/wb-calculator";

interface Props {
  variant: AircraftVariant;
  result: WbResult;
}

const SVG_W = 460;
const SVG_H = 360;
const PAD = { top: 24, right: 24, bottom: 44, left: 60 };

/** 한계값에 따라 nice grid step 산출. 항상 양수. */
function niceStep(range: number, targetTicks: number): number {
  const raw = range / targetTicks;
  const exp = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exp);
  const norm = raw / base;
  const niceNorm = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return niceNorm * base;
}

export function WbCgEnvelopeChart({ variant, result }: Props) {
  const { t } = useLanguage();

  const maxWeightLb = kgToLb(variant.maxGrossWeightKg);

  // 폴리곤 (또는 fallback 박스)
  const envelope: CgEnvelopePoint[] =
    variant.cgEnvelope ?? [
      { cgIn: variant.cgLimitForwardIn, weightLb: 0 },
      { cgIn: variant.cgLimitForwardIn, weightLb: maxWeightLb },
      { cgIn: variant.cgLimitAftIn, weightLb: maxWeightLb },
      { cgIn: variant.cgLimitAftIn, weightLb: 0 },
    ];

  // 축 범위 — envelope + 데이터 포인트를 모두 포괄. 여유 10%
  const xsRaw = envelope.map((p) => p.cgIn);
  const ysRaw = envelope.map((p) => p.weightLb);
  const xs = [
    ...xsRaw,
    result.basicEmptyArmIn,
    result.zeroFuelArmIn,
    result.cgIn,
  ].filter((v) => Number.isFinite(v));
  const ys = [
    ...ysRaw,
    result.basicEmptyWeightLb,
    result.zeroFuelWeightLb,
    result.takeoffWeightLb,
    maxWeightLb,
  ].filter((v) => Number.isFinite(v));

  // 보기 좋은 정수 경계로 스냅
  const xMin = Math.floor((Math.min(...xs) - 2) / 5) * 5;
  const xMax = Math.ceil((Math.max(...xs) + 2) / 5) * 5;
  const yMin = Math.floor((Math.min(...ys) - 500) / 1000) * 1000;
  const yMax = Math.ceil((Math.max(...ys) + 500) / 1000) * 1000;

  const chartW = SVG_W - PAD.left - PAD.right;
  const chartH = SVG_H - PAD.top - PAD.bottom;

  function toX(cgIn: number) {
    return PAD.left + ((cgIn - xMin) / (xMax - xMin)) * chartW;
  }
  function toY(lb: number) {
    return PAD.top + chartH - ((lb - yMin) / (yMax - yMin)) * chartH;
  }

  // ticks
  const xStep = niceStep(xMax - xMin, 6); // 약 5~7개
  const yStep = niceStep(yMax - yMin, 6); // 약 5~7개
  const xTicks: number[] = [];
  for (let v = xMin; v <= xMax + 1e-6; v += xStep) xTicks.push(Math.round(v));
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-6; v += yStep) yTicks.push(Math.round(v));

  // envelope path
  const envelopePath =
    envelope
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${toX(p.cgIn).toFixed(2)},${toY(p.weightLb).toFixed(2)}`
      )
      .join(" ") + " Z";

  // 데이터 포인트
  const points = [
    {
      key: "BEW",
      label: "BEW",
      cgIn: result.basicEmptyArmIn,
      weightLb: result.basicEmptyWeightLb,
      color: "var(--muted-foreground)",
    },
    {
      key: "ZFW",
      label: "ZFW",
      cgIn: result.zeroFuelArmIn,
      weightLb: result.zeroFuelWeightLb,
      color: "var(--chart-1)",
    },
    {
      key: "TOW",
      label: "TOW",
      cgIn: result.cgIn,
      weightLb: result.takeoffWeightLb,
      color: result.withinLimits ? "var(--chart-5)" : "var(--destructive)",
    },
  ].filter((p) => Number.isFinite(p.cgIn) && p.weightLb > 0);

  const mtowLabel = Math.round(maxWeightLb).toLocaleString();

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        width="100%"
        role="img"
        aria-label={t("documentation.wb.wb-cg-envelope-chart.cgEnvelopeChart")}
      >
        {/* ── 배경 그리드 (가로) ── */}
        {yTicks.map((lb) => (
          <line
            key={`gy-${lb}`}
            x1={PAD.left}
            y1={toY(lb)}
            x2={PAD.left + chartW}
            y2={toY(lb)}
            stroke="var(--border)"
            strokeWidth={0.5}
            strokeOpacity={0.6}
          />
        ))}
        {/* ── 배경 그리드 (세로) ── */}
        {xTicks.map((v) => (
          <line
            key={`gx-${v}`}
            x1={toX(v)}
            y1={PAD.top}
            x2={toX(v)}
            y2={PAD.top + chartH}
            stroke="var(--border)"
            strokeWidth={0.5}
            strokeOpacity={0.6}
          />
        ))}

        {/* ── Envelope 폴리곤 ── */}
        <path
          d={envelopePath}
          fill="var(--muted-foreground)"
          fillOpacity={0.15}
          stroke="var(--muted-foreground)"
          strokeOpacity={0.7}
          strokeWidth={1.5}
        />

        {/* ── MTOW 한계선 ── */}
        <line
          x1={PAD.left}
          y1={toY(maxWeightLb)}
          x2={PAD.left + chartW}
          y2={toY(maxWeightLb)}
          stroke="var(--destructive)"
          strokeWidth={1}
          strokeDasharray="6 3"
        />
        <text
          x={PAD.left + chartW - 4}
          y={toY(maxWeightLb) - 6}
          textAnchor="end"
          fontSize={12}
          fontWeight={600}
          fill="var(--destructive)"
        >
          MTOW {mtowLabel} LB
        </text>

        {/* ── x축 ── */}
        <line
          x1={PAD.left}
          y1={PAD.top + chartH}
          x2={PAD.left + chartW}
          y2={PAD.top + chartH}
          stroke="var(--border)"
          strokeWidth={1}
        />
        {xTicks.map((v) => (
          <g key={`xt-${v}`}>
            <line
              x1={toX(v)}
              y1={PAD.top + chartH}
              x2={toX(v)}
              y2={PAD.top + chartH + 4}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={toX(v)}
              y={PAD.top + chartH + 16}
              textAnchor="middle"
              fontSize={12}
              fill="var(--muted-foreground)"
            >
              {v}
            </text>
          </g>
        ))}

        {/* ── y축 ── */}
        <line
          x1={PAD.left}
          y1={PAD.top}
          x2={PAD.left}
          y2={PAD.top + chartH}
          stroke="var(--border)"
          strokeWidth={1}
        />
        {yTicks.map((lb) => (
          <g key={`yt-${lb}`}>
            <line
              x1={PAD.left - 4}
              y1={toY(lb)}
              x2={PAD.left}
              y2={toY(lb)}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={PAD.left - 8}
              y={toY(lb) + 4}
              textAnchor="end"
              fontSize={12}
              fill="var(--muted-foreground)"
            >
              {(lb / 1000).toFixed(0)}k
            </text>
          </g>
        ))}

        {/* ── 데이터 포인트 (BEW / ZFW / TOW) ── */}
        {points.map((p) => (
          <g key={p.key}>
            <circle
              cx={toX(p.cgIn)}
              cy={toY(p.weightLb)}
              r={5}
              fill={p.color}
              stroke="var(--background)"
              strokeWidth={1.5}
            />
            <text
              x={toX(p.cgIn) + 8}
              y={toY(p.weightLb) - 6}
              fontSize={12}
              fontWeight={600}
              fill={p.color}
            >
              {p.label}
            </text>
          </g>
        ))}

        {/* ── 축 레이블 ── */}
        <text
          x={PAD.left + chartW / 2}
          y={SVG_H - 4}
          textAnchor="middle"
          fontSize={12}
          fontWeight={600}
          fill="var(--muted-foreground)"
        >
          CG STA (IN)
        </text>
        <text
          x={14}
          y={PAD.top + chartH / 2}
          textAnchor="middle"
          fontSize={12}
          fontWeight={600}
          fill="var(--muted-foreground)"
          transform={`rotate(-90, 14, ${PAD.top + chartH / 2})`}
        >
          GW (LB)
        </text>
      </svg>

      {/* ── 범례 ── */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2 text-xs text-muted-foreground">
        <LegendItem
          swatch={
            <span className="inline-block w-3 h-3 rounded-sm border border-[color:var(--muted-foreground)] bg-[color:var(--muted-foreground)]/15" />
          }
          label={t("documentation.wb.wb-cg-envelope-chart.envelope")}
        />
        <LegendItem
          swatch={
            <span className="inline-block w-3 h-3 rounded-full bg-[color:var(--muted-foreground)]" />
          }
          label="BEW"
        />
        <LegendItem
          swatch={
            <span className="inline-block w-3 h-3 rounded-full bg-[color:var(--chart-1)]" />
          }
          label="ZFW"
        />
        <LegendItem
          swatch={
            <span
              className={
                "inline-block w-3 h-3 rounded-full " +
                (result.withinLimits
                  ? "bg-[color:var(--chart-5)]"
                  : "bg-destructive")
              }
            />
          }
          label="TOW (GW)"
        />
        <LegendItem
          swatch={
            <span className="inline-block w-4 h-px border-t border-dashed border-[color:var(--destructive)] align-middle" />
          }
          label={`MTOW ${mtowLabel} LB`}
        />
      </div>
    </div>
  );
}

function LegendItem({
  swatch,
  label,
}: {
  swatch: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {swatch}
      <span>{label}</span>
    </div>
  );
}
