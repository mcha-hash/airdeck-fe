"use client";

import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import type { AircraftVariant } from "@/lib/wb-aircraft-data";
import type { WbResult } from "@/lib/wb-calculator";
import { WbCgEnvelopeChart } from "./wb-cg-envelope-chart";

interface Props {
  variant: AircraftVariant;
  result: WbResult;
  flightDate: string;
  scheduleNo?: string;
}

export function WbManifestPrintView({
  variant,
  result,
  flightDate,
  scheduleNo,
}: Props) {
  const { t } = useLanguage();

  return (
    <div className="p-8 bg-white text-black text-sm font-sans print:p-4">
      {/* 헤더 */}
      <div className="border-b-2 border-black pb-3 mb-4">
        <h1 className="text-xl font-bold text-center">
          AW-139 Weight &amp; Balance Manifest
        </h1>
        <div className="flex justify-between mt-2 text-xs">
          <span>
            {t({ ko: "기체", en: "Aircraft" })}: {variant.regMark} (
            {t(variant.variantLabel)})
          </span>
          {scheduleNo && (
            <span>
              {t({ ko: "스케줄", en: "Schedule" })}: {scheduleNo}
            </span>
          )}
          <span>
            {t({ ko: "비행일", en: "Flight Date" })}: {flightDate}
          </span>
          <span>
            {t({ ko: "계절", en: "Season" })}:{" "}
            {result.isSummer
              ? t({ ko: "하계", en: "Summer" })
              : t({ ko: "동계", en: "Winter" })}{" "}
            ({result.paxKgPerPerson} kg/
            {t({ ko: "인", en: "pax" })})
          </span>
        </div>
      </div>

      {/* W&B 테이블 */}
      <table className="w-full border-collapse text-xs mb-6">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-gray-400 px-2 py-1 text-left">
              {t({ ko: "항목", en: "Items" })}
            </th>
            <th className="border border-gray-400 px-2 py-1 text-right">
              {t({ ko: "수", en: "Count" })}
            </th>
            <th className="border border-gray-400 px-2 py-1 text-right">
              {t({ ko: "중량 (KG)", en: "Weight (KG)" })}
            </th>
            <th className="border border-gray-400 px-2 py-1 text-right">
              {t({ ko: "중량 (LB)", en: "Weight (LB)" })}
            </th>
            <th className="border border-gray-400 px-2 py-1 text-right">
              {t({ ko: "모멘트암 (IN)", en: "Arm (IN)" })}
            </th>
            <th className="border border-gray-400 px-2 py-1 text-right">
              {t({ ko: "모멘트/100", en: "Moment/100" })}
            </th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row) => (
            <tr
              key={row.key}
              className={
                row.isGrandTotal
                  ? "font-bold bg-gray-200"
                  : row.isSubtotal
                    ? "font-semibold bg-gray-50"
                    : ""
              }
            >
              <td className="border border-gray-300 px-2 py-1">
                {t(row.label)}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                {row.count != null ? row.count : "—"}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                {row.weightKg.toFixed(1)}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                {row.weightLb.toFixed(1)}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                {row.armIn != null ? row.armIn.toFixed(1) : "—"}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                {row.momentDiv100 != null
                  ? row.momentDiv100.toFixed(1)
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* CG 요약 */}
      <div className="flex gap-8 mb-6 text-xs">
        <div>
          <span className="font-semibold">
            {t({ ko: "CG 위치", en: "CG Position" })}:{" "}
          </span>
          <span className="font-mono">{result.cgIn.toFixed(2)} IN</span>
        </div>
        <div>
          <span className="font-semibold">
            {t({ ko: "이륙 중량", en: "TOW" })}:{" "}
          </span>
          <span className="font-mono">
            {result.takeoffWeightKg.toFixed(1)} kg /{" "}
            {result.takeoffWeightLb.toFixed(1)} lb
          </span>
        </div>
        <div>
          <span className="font-semibold">
            {t({ ko: "한계 준수", en: "Within Limits" })}:{" "}
          </span>
          <span
            className={
              result.withinLimits ? "text-green-700" : "text-red-700"
            }
          >
            {result.withinLimits
              ? t({ ko: "정상", en: "YES" })
              : t({ ko: "초과", en: "NO" })}
          </span>
        </div>
      </div>

      {/* CG 엔벨로프 차트 */}
      <div className="max-w-xs">
        <p className="text-xs font-semibold mb-1">
          {t({ ko: "CG 엔벨로프", en: "CG Envelope" })}
        </p>
        <WbCgEnvelopeChart variant={variant} result={result} />
      </div>

      {/* 서명란 */}
      <div className="mt-8 pt-4 border-t border-gray-400 flex gap-16 text-xs">
        <div>
          <div className="mb-6">
            {t({ ko: "조종사 서명", en: "Pilot Signature" })}
          </div>
          <div className="border-b border-black w-40" />
        </div>
        <div>
          <div className="mb-6">
            {t({ ko: "운항관리사 확인", en: "Dispatcher Check" })}
          </div>
          <div className="border-b border-black w-40" />
        </div>
        <div className="ml-auto text-right text-xs text-gray-500">
          <div>
            {t({ ko: "출력일", en: "Printed" })}: {new Date().toISOString().slice(0, 10)}
          </div>
          <div>AirDeck v1</div>
        </div>
      </div>
    </div>
  );
}
