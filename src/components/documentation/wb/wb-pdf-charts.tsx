"use client";

import * as React from "react";
import {
  Svg,
  Path,
  Line,
  Circle,
  Text as SvgText,
  G,
  View,
  Text,
  StyleSheet,
} from "@react-pdf/renderer";
import type { AircraftVariant, CgEnvelopePoint } from "@/lib/wb-aircraft-data";
import { kgToLb, type WbResult } from "@/lib/wb-calculator";

// PDF 전용 차트 색상 팔레트 — Tailwind CSS 변수 사용 불가하므로 정적 hex 로 고정.
// 화면용 chart-1..chart-5 와 의미적으로 동등한 톤.
const PDF_CHART_COLORS = {
  basic: "#2563eb", // blue-600
  cockpit: "#0891b2", // cyan-600
  pax: "#16a34a", // green-600
  baggage: "#ea580c", // orange-600
  fuel: "#9333ea", // purple-600
  border: "#444444",
  borderSoft: "#999999",
  muted: "#666666",
  destructive: "#dc2626",
  envelopeFill: "#cccccc",
  envelopeStroke: "#666666",
  bewPoint: "#666666",
  zfwPoint: "#2563eb",
  towOk: "#16a34a",
  towBad: "#dc2626",
} as const;

// ───── 공통 ─────
const styles = StyleSheet.create({
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 4,
    fontSize: 7,
  },
  legendItem: { flexDirection: "row", alignItems: "center", marginRight: 8 },
  legendSwatch: { width: 8, height: 8, marginRight: 3 },
  centerLabel: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});

// ─── CG Envelope ─────────────────────────────────────────────────────────────

const CG_SVG_W = 460;
const CG_SVG_H = 360;
const CG_PAD = { top: 24, right: 24, bottom: 44, left: 60 };

function niceStep(range: number, targetTicks: number): number {
  const raw = range / targetTicks;
  const exp = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exp);
  const norm = raw / base;
  const niceNorm = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return niceNorm * base;
}

export interface CgEnvelopePdfChartProps {
  variant: AircraftVariant;
  result: WbResult;
}

export function CgEnvelopePdfChart({ variant, result }: CgEnvelopePdfChartProps) {
  const maxWeightLb = kgToLb(variant.maxGrossWeightKg);

  const envelope: CgEnvelopePoint[] =
    variant.cgEnvelope ?? [
      { cgIn: variant.cgLimitForwardIn, weightLb: 0 },
      { cgIn: variant.cgLimitForwardIn, weightLb: maxWeightLb },
      { cgIn: variant.cgLimitAftIn, weightLb: maxWeightLb },
      { cgIn: variant.cgLimitAftIn, weightLb: 0 },
    ];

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

  const xMin = Math.floor((Math.min(...xs) - 2) / 5) * 5;
  const xMax = Math.ceil((Math.max(...xs) + 2) / 5) * 5;
  const yMin = Math.floor((Math.min(...ys) - 500) / 1000) * 1000;
  const yMax = Math.ceil((Math.max(...ys) + 500) / 1000) * 1000;

  const chartW = CG_SVG_W - CG_PAD.left - CG_PAD.right;
  const chartH = CG_SVG_H - CG_PAD.top - CG_PAD.bottom;
  const toX = (cgIn: number) =>
    CG_PAD.left + ((cgIn - xMin) / (xMax - xMin)) * chartW;
  const toY = (lb: number) =>
    CG_PAD.top + chartH - ((lb - yMin) / (yMax - yMin)) * chartH;

  const xStep = niceStep(xMax - xMin, 6);
  const yStep = niceStep(yMax - yMin, 6);
  const xTicks: number[] = [];
  for (let v = xMin; v <= xMax + 1e-6; v += xStep) xTicks.push(Math.round(v));
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-6; v += yStep) yTicks.push(Math.round(v));

  const envelopePath =
    envelope
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${toX(p.cgIn).toFixed(2)},${toY(p.weightLb).toFixed(2)}`,
      )
      .join(" ") + " Z";

  const points = [
    {
      key: "BEW",
      label: "BEW",
      cgIn: result.basicEmptyArmIn,
      weightLb: result.basicEmptyWeightLb,
      color: PDF_CHART_COLORS.bewPoint,
    },
    {
      key: "ZFW",
      label: "ZFW",
      cgIn: result.zeroFuelArmIn,
      weightLb: result.zeroFuelWeightLb,
      color: PDF_CHART_COLORS.zfwPoint,
    },
    {
      key: "TOW",
      label: "TOW",
      cgIn: result.cgIn,
      weightLb: result.takeoffWeightLb,
      color: result.withinLimits
        ? PDF_CHART_COLORS.towOk
        : PDF_CHART_COLORS.towBad,
    },
  ].filter((p) => Number.isFinite(p.cgIn) && p.weightLb > 0);

  const mtowLabel = Math.round(maxWeightLb).toLocaleString();

  return (
    <View>
      <Svg viewBox={`0 0 ${CG_SVG_W} ${CG_SVG_H}`} width="100%" height={145}>
        {/* 가로 grid */}
        {yTicks.map((lb) => (
          <Line
            key={`gy-${lb}`}
            x1={CG_PAD.left}
            y1={toY(lb)}
            x2={CG_PAD.left + chartW}
            y2={toY(lb)}
            stroke="#cccccc"
            strokeWidth={0.5}
          />
        ))}
        {/* 세로 grid */}
        {xTicks.map((v) => (
          <Line
            key={`gx-${v}`}
            x1={toX(v)}
            y1={CG_PAD.top}
            x2={toX(v)}
            y2={CG_PAD.top + chartH}
            stroke="#cccccc"
            strokeWidth={0.5}
          />
        ))}

        {/* Envelope */}
        <Path
          d={envelopePath}
          fill={PDF_CHART_COLORS.envelopeFill}
          fillOpacity={0.25}
          stroke={PDF_CHART_COLORS.envelopeStroke}
          strokeWidth={1.5}
        />

        {/* MTOW 한계선 */}
        <Line
          x1={CG_PAD.left}
          y1={toY(maxWeightLb)}
          x2={CG_PAD.left + chartW}
          y2={toY(maxWeightLb)}
          stroke={PDF_CHART_COLORS.destructive}
          strokeWidth={1}
          strokeDasharray="6 3"
        />
        <SvgText
          x={CG_PAD.left + chartW - 4}
          y={toY(maxWeightLb) - 6}
          textAnchor="end"
          style={{
            fontSize: 11,
            fontWeight: 600,
            fill: PDF_CHART_COLORS.destructive,
          }}
        >
          {`MTOW ${mtowLabel} LB`}
        </SvgText>

        {/* X axis */}
        <Line
          x1={CG_PAD.left}
          y1={CG_PAD.top + chartH}
          x2={CG_PAD.left + chartW}
          y2={CG_PAD.top + chartH}
          stroke="#888888"
          strokeWidth={1}
        />
        {xTicks.map((v) => (
          <G key={`xt-${v}`}>
            <Line
              x1={toX(v)}
              y1={CG_PAD.top + chartH}
              x2={toX(v)}
              y2={CG_PAD.top + chartH + 4}
              stroke="#888888"
              strokeWidth={1}
            />
            <SvgText
              x={toX(v)}
              y={CG_PAD.top + chartH + 16}
              textAnchor="middle"
              style={{ fontSize: 11, fill: PDF_CHART_COLORS.muted }}
            >
              {String(v)}
            </SvgText>
          </G>
        ))}

        {/* Y axis */}
        <Line
          x1={CG_PAD.left}
          y1={CG_PAD.top}
          x2={CG_PAD.left}
          y2={CG_PAD.top + chartH}
          stroke="#888888"
          strokeWidth={1}
        />
        {yTicks.map((lb) => (
          <G key={`yt-${lb}`}>
            <Line
              x1={CG_PAD.left - 4}
              y1={toY(lb)}
              x2={CG_PAD.left}
              y2={toY(lb)}
              stroke="#888888"
              strokeWidth={1}
            />
            <SvgText
              x={CG_PAD.left - 8}
              y={toY(lb) + 4}
              textAnchor="end"
              style={{ fontSize: 11, fill: PDF_CHART_COLORS.muted }}
            >
              {`${(lb / 1000).toFixed(0)}k`}
            </SvgText>
          </G>
        ))}

        {/* 데이터 포인트 */}
        {points.map((p) => (
          <G key={p.key}>
            <Circle
              cx={toX(p.cgIn)}
              cy={toY(p.weightLb)}
              r={5}
              fill={p.color}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
            <SvgText
              x={toX(p.cgIn) + 8}
              y={toY(p.weightLb) - 6}
              style={{ fontSize: 11, fontWeight: 600, fill: p.color }}
            >
              {p.label}
            </SvgText>
          </G>
        ))}

        {/* 축 레이블 */}
        <SvgText
          x={CG_PAD.left + chartW / 2}
          y={CG_SVG_H - 4}
          textAnchor="middle"
          style={{
            fontSize: 11,
            fontWeight: 600,
            fill: PDF_CHART_COLORS.muted,
          }}
        >
          CG STA (IN)
        </SvgText>
        <SvgText
          x={14}
          y={CG_PAD.top + chartH / 2}
          textAnchor="middle"
          transform={`rotate(-90, 14, ${CG_PAD.top + chartH / 2})`}
          style={{
            fontSize: 11,
            fontWeight: 600,
            fill: PDF_CHART_COLORS.muted,
          }}
        >
          GW (LB)
        </SvgText>
      </Svg>

      {/* 범례 */}
      <View style={styles.legendRow}>
        <LegendItem color={PDF_CHART_COLORS.envelopeStroke} label="허용 범위" />
        <LegendItem color={PDF_CHART_COLORS.bewPoint} label="BEW" round />
        <LegendItem color={PDF_CHART_COLORS.zfwPoint} label="ZFW" round />
        <LegendItem
          color={
            result.withinLimits
              ? PDF_CHART_COLORS.towOk
              : PDF_CHART_COLORS.towBad
          }
          label="TOW (GW)"
          round
        />
      </View>
    </View>
  );
}

// ─── Weight Breakdown (도넛) ─────────────────────────────────────────────────

const DONUT_W = 240;
const DONUT_H = 200;
const DONUT_CX = DONUT_W / 2;
const DONUT_CY = DONUT_H / 2;
const DONUT_R_OUTER = 78;
const DONUT_R_INNER = 50;

interface DonutSegment {
  key: string;
  name: string;
  value: number;
  color: string;
  pct: number;
}

function polar(angleDeg: number, r: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180; // 0deg = top
  return {
    x: DONUT_CX + r * Math.cos(rad),
    y: DONUT_CY + r * Math.sin(rad),
  };
}

function donutArcPath(startAngle: number, endAngle: number): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  const o1 = polar(startAngle, DONUT_R_OUTER);
  const o2 = polar(endAngle, DONUT_R_OUTER);
  const i2 = polar(endAngle, DONUT_R_INNER);
  const i1 = polar(startAngle, DONUT_R_INNER);
  return [
    `M ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
    `A ${DONUT_R_OUTER} ${DONUT_R_OUTER} 0 ${largeArc} 1 ${o2.x.toFixed(2)} ${o2.y.toFixed(2)}`,
    `L ${i2.x.toFixed(2)} ${i2.y.toFixed(2)}`,
    `A ${DONUT_R_INNER} ${DONUT_R_INNER} 0 ${largeArc} 0 ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export interface WeightBreakdownPdfChartProps {
  result: WbResult;
}

export function WeightBreakdownPdfChart({ result }: WeightBreakdownPdfChartProps) {
  const rows = result.rows;
  const get = (key: string) =>
    rows.find((r) => r.key === key)?.weightKg ?? 0;

  const basicKg = get("basic");
  const cockpitKg = get("cockpit");
  const paxKg = get("paxFwd") + get("paxMid") + get("paxAft");
  const baggageKg = get("baggage");
  const fuelKg = get("fuel");
  const total = result.takeoffWeightKg;

  const segments: DonutSegment[] = (
    [
      { key: "basic", name: "기본", value: basicKg, color: PDF_CHART_COLORS.basic },
      { key: "cockpit", name: "조종석", value: cockpitKg, color: PDF_CHART_COLORS.cockpit },
      { key: "pax", name: "승객", value: paxKg, color: PDF_CHART_COLORS.pax },
      { key: "baggage", name: "수하물", value: baggageKg, color: PDF_CHART_COLORS.baggage },
      { key: "fuel", name: "연료", value: fuelKg, color: PDF_CHART_COLORS.fuel },
    ] as Omit<DonutSegment, "pct">[]
  )
    .filter((s) => s.value > 0)
    .map((s) => ({ ...s, pct: total > 0 ? s.value / total : 0 }));

  // 호 그리기 — 90° 부터 시계방향
  let angle = 0;
  const arcs = segments.map((seg) => {
    const sweep = seg.pct * 360;
    const path = donutArcPath(angle, angle + sweep);
    angle += sweep;
    return { ...seg, path };
  });

  return (
    <View>
      <View style={{ position: "relative", alignItems: "center" }}>
        <Svg viewBox={`0 0 ${DONUT_W} ${DONUT_H}`} width="100%" height={105}>
          {arcs.map((a) => (
            <Path
              key={a.key}
              d={a.path}
              fill={a.color}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          ))}
          <SvgText
            x={DONUT_CX}
            y={DONUT_CY - 2}
            textAnchor="middle"
            style={{ fontSize: 14, fontWeight: 700, fill: "#000000" }}
          >
            {total > 0 ? total.toFixed(0) : "—"}
          </SvgText>
          <SvgText
            x={DONUT_CX}
            y={DONUT_CY + 12}
            textAnchor="middle"
            style={{ fontSize: 8, fill: PDF_CHART_COLORS.muted }}
          >
            kg · TOW
          </SvgText>
        </Svg>
      </View>

      {/* 범례 — 색 + 이름 + % */}
      <View style={{ marginTop: 4 }}>
        {segments.map((seg) => (
          <View
            key={seg.key}
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 1,
              fontSize: 7,
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                backgroundColor: seg.color,
                marginRight: 4,
              }}
            />
            <Text style={{ flex: 1, fontSize: 7, color: PDF_CHART_COLORS.muted }}>
              {seg.name}
            </Text>
            <Text style={{ fontSize: 7 }}>
              {(seg.pct * 100).toFixed(1)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── 공통 범례 아이템 ─────────────────────────────────────────────────────────

function LegendItem({
  color,
  label,
  round,
}: {
  color: string;
  label: string;
  round?: boolean;
}) {
  return (
    <View style={styles.legendItem}>
      <View
        style={
          round
            ? [
                styles.legendSwatch,
                { backgroundColor: color, borderRadius: 4 },
              ]
            : [styles.legendSwatch, { backgroundColor: color }]
        }
      />
      <Text style={{ fontSize: 7, color: PDF_CHART_COLORS.muted }}>{label}</Text>
    </View>
  );
}
