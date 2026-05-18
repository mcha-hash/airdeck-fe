"use client";

import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import type { AircraftVariant } from "@/lib/wb-aircraft-data";
import type { WbResult } from "@/lib/wb-calculator";
import { WbCgEnvelopeChart } from "./wb-cg-envelope-chart";
import { WbWeightBreakdownChart } from "./wb-weight-breakdown-chart";

interface Props {
  variant: AircraftVariant;
  result: WbResult;
  flightDate: string;
  scheduleNo?: string;
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

export function WbManifestPrintView({
  variant,
  result,
  flightDate,
  scheduleNo,
}: Props) {
  const { t } = useLanguage();
  const printedAt = nowKst();

  const hasExceedances =
    result.exceedances.maxGrossWeight ||
    result.exceedances.baggage ||
    result.exceedances.cgForward ||
    result.exceedances.cgAft;

  return (
    <div
      className="p-[15mm] bg-white text-black font-sans text-sm"
      style={{ width: "210mm", boxSizing: "border-box" }}
    >
      {/* ── 헤더 ──────────────────────────────────────────────────────────── */}
      <div className="w-full flex flex-col items-center justify-center space-y-3 mb-8 border-b-2 border-black pb-6">
        <h1 className="text-3xl font-black tracking-tighter w-full text-center">
          K-AVIATION
        </h1>
        <h2 className="text-xl font-bold border-y-2 border-black/20 py-2 px-8 text-center">
          WEIGHT &amp; BALANCE MANIFEST
        </h2>
        <div className="text-xs text-center space-y-0.5 font-mono">
          {scheduleNo && <p>Schedule No: {scheduleNo}</p>}
          <p>Date of Flight (DOF): {flightDate}</p>
          <p>Printed: {printedAt}</p>
        </div>
      </div>

      {/* ── §1 기체 정보 박스 ──────────────────────────────────────────────── */}
      <section
        className="border border-black p-3 mb-4 text-xs"
        style={{ breakInside: "avoid" }}
      >
        <h2 className="text-xs font-bold uppercase tracking-wide border-b border-black/40 pb-1 mb-2">
          {t({ ko: "기체 정보", en: "Aircraft Information" })}
        </h2>
        <div className="grid grid-cols-4 gap-2">
          <InfoField
            label={t({ ko: "등록기호", en: "Reg. Mark" })}
            value={variant.regMark}
            mono
          />
          <InfoField
            label={t({ ko: "구성", en: "Variant" })}
            value={t(variant.variantLabel)}
          />
          <InfoField
            label={t({ ko: "비행일", en: "Flight Date" })}
            value={flightDate}
            mono
          />
          <InfoField
            label={t({ ko: "계절 (인당 중량)", en: "Season (Pax Wt)" })}
            value={`${result.isSummer ? t({ ko: "하계", en: "Summer" }) : t({ ko: "동계", en: "Winter" })} / ${result.paxKgPerPerson} kg`}
            mono
          />
          <InfoField
            label={t({ ko: "기본 공허 중량", en: "BEW" })}
            value={`${variant.basicEmptyWeightKg.toLocaleString()} kg`}
            mono
          />
          <InfoField
            label={t({ ko: "최대 이륙 중량", en: "Max Gross Wt" })}
            value={`${variant.maxGrossWeightKg.toLocaleString()} kg`}
            mono
          />
          <InfoField
            label={t({ ko: "CG 전방 한계", en: "CG Fwd Limit" })}
            value={`${variant.cgLimitForwardIn} IN`}
            mono
          />
          <InfoField
            label={t({ ko: "CG 후방 한계", en: "CG Aft Limit" })}
            value={`${variant.cgLimitAftIn} IN`}
            mono
          />
          <InfoField
            label={t({ ko: "수하물 한계", en: "Max Baggage" })}
            value={`${variant.maxBaggageKg} kg`}
            mono
          />
        </div>
      </section>

      {/* ── §2 W&B 결과표 ─────────────────────────────────────────────────── */}
      <section className="mb-4" style={{ breakInside: "avoid" }}>
        <h2 className="text-xs font-bold uppercase tracking-wide border-b-2 border-black pb-1 mb-2">
          {t({ ko: "중량 및 평형 계산표", en: "Weight & Balance Calculation" })}
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}>
              <th className="border border-black px-2 py-1.5 text-left font-bold">
                {t({ ko: "항목", en: "Item" })}
              </th>
              <th className="border border-black px-2 py-1.5 text-right font-bold">
                {t({ ko: "수", en: "Qty" })}
              </th>
              <th className="border border-black px-2 py-1.5 text-right font-bold">
                {t({ ko: "중량 (KG)", en: "Weight (KG)" })}
              </th>
              <th className="border border-black px-2 py-1.5 text-right font-bold">
                {t({ ko: "중량 (LB)", en: "Weight (LB)" })}
              </th>
              <th className="border border-black px-2 py-1.5 text-right font-bold">
                {t({ ko: "모멘트암 (IN)", en: "Arm (IN)" })}
              </th>
              <th className="border border-black px-2 py-1.5 text-right font-bold">
                {t({ ko: "모멘트/100", en: "Moment/100" })}
              </th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => {
              const bgStyle = row.isGrandTotal
                ? { backgroundColor: "#d1d5db" } // gray-300
                : row.isSubtotal
                  ? { backgroundColor: "#f3f4f6" } // gray-100
                  : {};
              return (
                <tr key={row.key} style={bgStyle}>
                  <td
                    className="border border-gray-400 px-2 py-1"
                    style={{
                      fontWeight: row.isGrandTotal
                        ? 700
                        : row.isSubtotal
                          ? 600
                          : 400,
                    }}
                  >
                    {t(row.label)}
                  </td>
                  <td className="border border-gray-400 px-2 py-1 text-right font-mono tabular-nums">
                    {row.count != null ? row.count : "—"}
                  </td>
                  <td
                    className="border border-gray-400 px-2 py-1 text-right font-mono tabular-nums"
                    style={{
                      fontWeight: row.isGrandTotal ? 700 : 400,
                    }}
                  >
                    {row.weightKg.toFixed(1)}
                  </td>
                  <td className="border border-gray-400 px-2 py-1 text-right font-mono tabular-nums text-gray-600">
                    {row.weightLb.toFixed(1)}
                  </td>
                  <td className="border border-gray-400 px-2 py-1 text-right font-mono tabular-nums">
                    {row.armIn != null ? row.armIn.toFixed(1) : "—"}
                  </td>
                  <td
                    className="border border-gray-400 px-2 py-1 text-right font-mono tabular-nums"
                    style={{
                      fontWeight: row.isGrandTotal ? 700 : 400,
                    }}
                  >
                    {row.momentDiv100 != null
                      ? row.momentDiv100.toFixed(1)
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* ── §3 CG 요약 메트릭 ─────────────────────────────────────────────── */}
      <section
        className="border border-black p-3 mb-4"
        style={{ breakInside: "avoid" }}
      >
        <h2 className="text-xs font-bold uppercase tracking-wide border-b border-black/40 pb-1 mb-3">
          {t({ ko: "CG 요약", en: "CG Summary" })}
        </h2>
        <div className="grid grid-cols-4 gap-3">
          <MetricBox
            label={t({ ko: "CG 위치", en: "CG Position" })}
            value={`${result.cgIn.toFixed(2)} IN`}
          />
          <MetricBox
            label={t({ ko: "이륙 중량 (TOW)", en: "Takeoff Weight (TOW)" })}
            value={`${result.takeoffWeightKg.toFixed(1)} kg`}
            sub={`${result.takeoffWeightLb.toFixed(1)} lb`}
          />
          <MetricBox
            label={t({ ko: "영연료 중량 (ZFW)", en: "Zero Fuel Weight (ZFW)" })}
            value={`${result.zeroFuelWeightKg.toFixed(1)} kg`}
            sub={`${result.zeroFuelWeightLb.toFixed(1)} lb`}
          />
          <MetricBox
            label={t({ ko: "한계 준수", en: "Within Limits" })}
            value={
              result.withinLimits
                ? t({ ko: "정상", en: "YES" })
                : t({ ko: "초과", en: "NO" })
            }
            highlight={result.withinLimits ? "ok" : "danger"}
          />
        </div>
      </section>

      {/* ── §4 시각화 (도넛 + CG 엔벨로프) ──────────────────────────────── */}
      <section className="mb-4" style={{ breakInside: "avoid" }}>
        <h2 className="text-xs font-bold uppercase tracking-wide border-b-2 border-black pb-1 mb-3">
          {t({ ko: "시각화", en: "Visualization" })}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          {/* 중량 분포 도넛 — 인쇄에선 fixedSize 사용 (ResponsiveContainer 의 ResizeObserver
              비동기 측정이 window.print() 타이밍과 race 가 나서 width=-1 로 빈 차트가 렌더됨) */}
          <div className="border border-gray-300 p-2">
            <p className="text-xs font-semibold mb-2 text-center">
              {t({ ko: "중량 분포", en: "Weight Breakdown" })}
            </p>
            <WbWeightBreakdownChart
              result={result}
              fixedSize={{ width: 280, height: 220 }}
            />
          </div>
          {/* CG 엔벨로프 */}
          <div className="border border-gray-300 p-2">
            <p className="text-xs font-semibold mb-2 text-center">
              {t({ ko: "CG 엔벨로프", en: "CG Envelope" })}
            </p>
            <WbCgEnvelopeChart variant={variant} result={result} />
          </div>
        </div>
      </section>

      {/* ── §5 초과/경고 (있을 때만) ──────────────────────────────────────── */}
      {hasExceedances && (
        <section
          className="border-2 border-black p-3 mb-4 bg-gray-50"
          style={{ breakInside: "avoid" }}
        >
          <h2 className="text-xs font-bold uppercase tracking-wide mb-2">
            {t({ ko: "한계 초과 항목", en: "Limit Exceedances" })}
          </h2>
          <ul className="text-xs space-y-1">
            {result.exceedances.maxGrossWeight && (
              <li className="font-semibold">
                {t({
                  ko: `이륙 중량 초과: ${result.takeoffWeightKg.toFixed(0)} kg > ${variant.maxGrossWeightKg.toLocaleString()} kg`,
                  en: `TOW exceeded: ${result.takeoffWeightKg.toFixed(0)} kg > ${variant.maxGrossWeightKg.toLocaleString()} kg`,
                })}
              </li>
            )}
            {result.exceedances.baggage && (
              <li className="font-semibold">
                {t({
                  ko: `수하물 한계 초과`,
                  en: `Baggage limit exceeded`,
                })}
              </li>
            )}
            {result.exceedances.cgForward && (
              <li className="font-semibold">
                {t({
                  ko: `CG 전방 초과: ${result.cgIn.toFixed(2)} IN < ${variant.cgLimitForwardIn} IN`,
                  en: `CG forward limit: ${result.cgIn.toFixed(2)} IN < ${variant.cgLimitForwardIn} IN`,
                })}
              </li>
            )}
            {result.exceedances.cgAft && (
              <li className="font-semibold">
                {t({
                  ko: `CG 후방 초과: ${result.cgIn.toFixed(2)} IN > ${variant.cgLimitAftIn} IN`,
                  en: `CG aft limit: ${result.cgIn.toFixed(2)} IN > ${variant.cgLimitAftIn} IN`,
                })}
              </li>
            )}
          </ul>
        </section>
      )}

      {/* ── 서명란 + 푸터 ─────────────────────────────────────────────────── */}
      <div
        className="mt-6 pt-4 border-t-2 border-black"
        style={{ breakInside: "avoid" }}
      >
        <div className="grid grid-cols-3 gap-8">
          <div className="text-center">
            <div className="h-10 border-b border-black mb-1" />
            <p className="text-xs font-bold">
              {t({ ko: "조종사 서명 (PIC)", en: "Pilot Signature (PIC)" })}
            </p>
          </div>
          <div className="text-center">
            <div className="h-10 border-b border-black mb-1" />
            <p className="text-xs font-bold">
              {t({ ko: "운항관리사 확인", en: "Dispatcher Check" })}
            </p>
          </div>
          <div className="text-right text-xs text-gray-500 flex flex-col justify-end">
            <p>AirDeck v1</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── 헬퍼 컴포넌트 ──────────────────────────────────────────────────────────

function InfoField({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-bold uppercase tracking-wide leading-tight text-gray-600">
        {label}
      </p>
      <p
        className={`text-xs leading-tight ${mono ? "font-mono tabular-nums" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}

function MetricBox({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: "ok" | "danger";
}) {
  const valueColor =
    highlight === "ok"
      ? "#166534" // green-800
      : highlight === "danger"
        ? "#991b1b" // red-800
        : "inherit";

  return (
    <div className="border border-gray-300 p-2 text-center">
      <p className="text-xs text-gray-500 mb-1 leading-tight">{label}</p>
      <p
        className="text-base font-bold tabular-nums leading-tight"
        style={{ color: valueColor }}
      >
        {value}
      </p>
      {sub && (
        <p className="text-xs text-gray-500 tabular-nums mt-0.5">{sub}</p>
      )}
    </div>
  );
}
