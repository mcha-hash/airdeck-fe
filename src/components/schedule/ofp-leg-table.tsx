"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FileText, Info } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { type OfpDraft, type OfpLegDraft } from "@/lib/ofp-draft";
import { type OfpLegResult } from "@/lib/ofp-calc";
import { cn } from "@/lib/utils";

export const tip = {
  side: "top" as const,
  hideArrow: true,
  className:
    "bg-popover text-popover-foreground border border-border shadow-md",
};

/** 편집용 숫자 입력 셀 */
export function NumCell({
  value,
  onChange,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <Input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-7 w-20 text-right font-mono text-xs px-1.5"
      />
      {suffix && (
        <span className="text-xs text-muted-foreground">{suffix}</span>
      )}
    </div>
  );
}

/** 계산값(읽기전용) 단일 숫자 셀 */
export function CalcCell({
  children,
  warn,
}: {
  children: React.ReactNode;
  warn?: boolean;
}) {
  return (
    <span
      className={cn(
        "block text-right font-mono text-xs tabular-nums",
        warn ? "text-destructive font-semibold" : "text-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** PLAN DETAIL 연료(kg) · 시간(min) 쌍 셀 — 두 값을 시각적으로 구분 */
export function FuelTimeCell({
  f,
  warn,
}: {
  f: { fuel: number; time: number };
  warn?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex items-center justify-end gap-1 font-mono text-xs tabular-nums",
        warn ? "text-destructive" : "text-foreground",
      )}
    >
      <span className="font-medium">{f.fuel}</span>
      <span className="select-none text-muted-foreground/40">·</span>
      <span className={cn("text-muted-foreground", warn && "text-destructive")}>
        {f.time}m
      </span>
    </span>
  );
}

// 행 라벨 약어 설명 (i 툴팁용). 키는 행마다 고정 문자열.
export const OFP_GLOSSARY: Record<
  string,
  // formula: 약어만으로 된 식은 문자열 그대로, 언어별 단어가 섞인 식은 { key } 로 번역.
  { desc: Msg; formula?: string | Exclude<Msg, string> }
> = {
  RULE: {
    desc: { key: "schedule.ofp-leg-table.desc" },
  },
  REFUEL: {
    desc: { key: "schedule.ofp-leg-table.desc_2" },
  },
  ALT: {
    desc: { key: "schedule.ofp-leg-table.desc_3" },
  },
  GTEMP: {
    desc: { key: "schedule.ofp-leg-table.desc_4" },
  },
  GS: {
    desc: { key: "schedule.ofp-leg-table.desc_5" },
  },
  DIST: {
    desc: { key: "schedule.ofp-leg-table.desc_6" },
  },
  PAX: {
    desc: { key: "schedule.ofp-leg-table.desc_7" },
  },
  CARGO: {
    desc: { key: "schedule.ofp-leg-table.desc_8" },
  },
  PLD: {
    desc: { key: "schedule.ofp-leg-table.desc_9" },
    formula: { key: "schedule.ofp-leg-table.formulaPld" },
  },
  ZFW: {
    desc: { key: "schedule.ofp-leg-table.desc_10" },
    formula: "ZFW = SOW + PLD",
  },
  TOF: {
    desc: { key: "schedule.ofp-leg-table.desc_11" },
    formula: "TOF = PLN TAKEOFF",
  },
  TOW: {
    desc: { key: "schedule.ofp-leg-table.desc_12" },
    formula: "TOW = ZFW + TOF",
  },
  TRIP: {
    desc: { key: "schedule.ofp-leg-table.desc_13" },
    formula: { key: "schedule.ofp-leg-table.formulaTrip" },
  },
  LDW: {
    desc: { key: "schedule.ofp-leg-table.desc_14" },
    formula: "LDW = TOW − TRIP",
  },
  FFTAS: {
    desc: { key: "schedule.ofp-leg-table.desc_15" },
  },
  CONT: {
    desc: { key: "schedule.ofp-leg-table.desc_16" },
    formula: "CONT = ⌈TRIP × 10%⌉",
  },
  VFR: {
    desc: { key: "schedule.ofp-leg-table.desc_17" },
    formula: { key: "schedule.ofp-leg-table.formulaVfr" },
  },
  ALTERNATE: {
    desc: { key: "schedule.ofp-leg-table.desc_18" },
  },
  FINAL_RES: {
    desc: { key: "schedule.ofp-leg-table.desc_19" },
  },
  RESERVE: {
    desc: { key: "schedule.ofp-leg-table.desc_20" },
    formula: "RESERVE = CONT + VFR + ALTERNATE + FINAL RES",
  },
  REQD: {
    desc: { key: "schedule.ofp-leg-table.desc_21" },
    formula: "REQD = TRIP + RESERVE",
  },
  DISC: {
    desc: { key: "schedule.ofp-leg-table.desc_22" },
    formula: "DISC = PLN TAKEOFF − REQD",
  },
  PLN_TAKEOFF: {
    desc: { key: "schedule.ofp-leg-table.desc_23" },
    formula: "PLN TAKEOFF = RAMP OUT − TAXI",
  },
  TAXI: {
    desc: { key: "schedule.ofp-leg-table.desc_24" },
  },
  RAMP_OUT: {
    desc: { key: "schedule.ofp-leg-table.desc_25" },
    formula: { key: "schedule.ofp-leg-table.formulaRampOut" },
  },
  FOD: {
    desc: { key: "schedule.ofp-leg-table.desc_26" },
    formula: "FOD = RAMP OUT − TAXI − TRIP",
  },
};

/** 행 라벨 + 우측 (i) 약어 툴팁 */
export function RowLabel({ text, glossKey }: { text: string; glossKey?: string }) {
  const { t } = useLanguage();
  const g = glossKey ? OFP_GLOSSARY[glossKey] : undefined;
  return (
    <span className="flex items-center justify-between gap-1.5">
      <span>{text}</span>
      {g && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex shrink-0 cursor-help text-muted-foreground/40 hover:text-primary transition-colors">
              <Info className="h-3 w-3" />
            </span>
          </TooltipTrigger>
          <TooltipContent
            {...tip}
            className={cn(tip.className, "max-w-[300px]")}
          >
            <p className="whitespace-normal">{t(g.desc)}</p>
            {g.formula && (
              <p className="mt-1 whitespace-nowrap font-mono text-xs text-muted-foreground">
                {typeof g.formula === "string" ? g.formula : t(g.formula)}
              </p>
            )}
          </TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

// ─── 테이블 셀 스타일 상수 ────────────────────────────────────────────────────
// l* = 첫 컬럼(라벨, sticky left-0), d* = 데이터 셀(레그별)
// group-hover: tr 에 className="group" 이 있어야 동작
export const lBase =
  "sticky left-0 z-10 px-3 text-left text-xs whitespace-nowrap border-r border-border transition-colors";
// thead 코너 셀: sticky top(thead) + sticky left → z-30 으로 다른 th 위
export const lHead = cn(lBase, "z-30 py-2.5 bg-card font-semibold text-sm text-foreground");
// 구획 헤더 행 (INPUT / PLAN SUMMARY / PLAN DETAIL)
export const lSection = cn(lBase, "py-2 bg-muted/50 font-semibold text-xs tracking-widest uppercase text-muted-foreground");
// 편집 가능 입력 행
export const lInput = cn(lBase, "py-1.5 bg-card font-medium text-muted-foreground group-hover:bg-muted/20");
// 계산값(읽기전용) 행
export const lCalc = cn(lBase, "py-1.5 bg-muted/20 font-medium text-muted-foreground group-hover:bg-muted/30");

export const dBase = "px-3 min-w-[8.5rem] border-l border-border/50 transition-colors";
export const dHead = cn(dBase, "py-2.5 bg-card text-center font-mono font-semibold text-sm");
export const dSection = cn(dBase, "py-2 bg-muted/50");
export const dInput = cn(dBase, "py-1.5 bg-card group-hover:bg-muted/20");
export const dCalc = cn(dBase, "py-1.5 bg-muted/20 group-hover:bg-muted/30");

interface OfpLegTableProps {
  draft: OfpDraft;
  result: { legs: OfpLegResult[] } | null;
  calcError: string | null;
  onUpdateLeg: (i: number, patch: Partial<OfpLegDraft>) => void;
}

/** OFP 레그 표 편집기 — 오버레이/FPL 탭 OFP 모드에서 공용으로 렌더. */
export function OfpLegTable({
  draft,
  result,
  calcError,
  onUpdateLeg: updateLeg,
}: OfpLegTableProps) {
  const { t } = useLanguage();
  const legs = draft.legs;

  // 계산값(읽기전용) 행 헬퍼 — group + calc 배경 + hover
  const calcRow = (
    label: Msg,
    glossKey: string,
    render: (leg: OfpLegResult) => React.ReactNode,
  ) => (
    <tr className="group border-t border-border/40">
      <td className={lCalc}>
        <RowLabel text={t(label)} glossKey={glossKey} />
      </td>
      {(result?.legs ?? []).map((leg, i) => (
        <td key={i} className={dCalc}>
          {render(leg)}
        </td>
      ))}
    </tr>
  );

  return (
    <>
      {legs.length === 0 ? (
        /* 빈 상태 */
        <div className="rounded-lg border border-dashed border-border p-12 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground/20" />
          <p className="text-sm font-medium text-muted-foreground">
            {t("schedule.ofp-leg-table.noFlightLegs")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground/60">
            {t("schedule.ofp-leg-table.selectSchedulesToCreate")}
          </p>
        </div>
      ) : calcError ? (
        /* 계산 오류 */
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {t("schedule.ofp-leg-table.calculationErrorCalcerror", { calcError })}
        </div>
      ) : (
        /* isolate: stacking context 명시 → sticky thead 가 tbody tr 위에 올바르게 페인트 */
        <div className="isolate overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            {/* sticky top-0 z-20: 세로 스크롤 시 헤더 고정 */}
            <thead className="sticky top-0 z-20">
              <tr className="bg-card shadow-[0_1px_0_0_var(--color-border)]">
                {/* 코너 셀: sticky left-0(lHead, z-30) + thead sticky top → 양방향 고정 */}
                <th className={lHead}>
                  {t("schedule.ofp-leg-table.leg")}
                </th>
                {legs.map((l, i) => (
                  <th key={i} className={dHead}>
                    <div>{l.label}</div>
                    {/* leg_sequence 1..N (배열 순서 = BE 채번) + 최종 leg 표시 */}
                    <div className="text-xs font-normal text-muted-foreground">
                      {i === legs.length - 1
                        ? t("schedule.ofp-leg-table.legPFinal", { p: i + 1 })
                        : `Leg ${i + 1}`}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {/* ── INPUT 구획 ─────────────────────────────────────── */}
              <tr>
                <td className={lSection}>INPUT</td>
                {legs.map((_, i) => (
                  <td key={i} className={dSection} />
                ))}
              </tr>

              {/* 운항종류 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.rule")}
                    glossKey="RULE"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    {/* 읽기전용 미러 — 정본은 스케줄(basic 탭 flightRule), buildOfpDraft 에서 V/I 매핑 */}
                    <div className="flex h-7 items-center justify-center text-xs font-medium text-foreground">
                      {l.flightRule === "V" ? "VFR" : "IFR"}
                    </div>
                  </td>
                ))}
              </tr>

              {/* 급유 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.refuel")}
                    glossKey="REFUEL"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.refuelKg}
                      onChange={(v) => updateLeg(i, { refuelKg: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* 운항고도 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.altitude")}
                    glossKey="ALT"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.cruiseAltitudeFt}
                      onChange={(v) => updateLeg(i, { cruiseAltitudeFt: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* 지상온도 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.groundTemp")}
                    glossKey="GTEMP"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.groundTempC}
                      onChange={(v) => updateLeg(i, { groundTempC: v })}
                      suffix="℃"
                    />
                  </td>
                ))}
              </tr>

              {/* Ground Speed */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel text={t("schedule.ofp-leg-table.groundSpeed")} glossKey="GS" />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.groundSpeedKt}
                      onChange={(v) => updateLeg(i, { groundSpeedKt: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* 거리 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.distance")}
                    glossKey="DIST"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.distanceNm}
                      onChange={(v) => updateLeg(i, { distanceNm: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* 승객 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.pax")}
                    glossKey="PAX"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.pax}
                      onChange={(v) => updateLeg(i, { pax: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* 화물 */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel
                    text={t("schedule.ofp-leg-table.cargo")}
                    glossKey="CARGO"
                  />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.cargoKg}
                      onChange={(v) => updateLeg(i, { cargoKg: v })}
                    />
                  </td>
                ))}
              </tr>

              {/* ── PLAN SUMMARY 구획 ──────────────────────────────── */}
              <tr>
                <td className={cn(lSection, "border-t-2 border-border")}>
                  PLAN SUMMARY
                </td>
                {legs.map((_, i) => (
                  <td
                    key={i}
                    className={cn(dSection, "border-t-2 border-border")}
                  />
                ))}
              </tr>

              {calcRow({ key: "schedule.ofp-leg-table.pld" }, "PLD", (leg) => (
                <CalcCell>{leg.summary.pld}</CalcCell>
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.zfw" }, "ZFW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mzfw}>
                  {leg.summary.zfw}
                </CalcCell>
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.tof" }, "TOF", (leg) => (
                <CalcCell>{leg.summary.tof}</CalcCell>
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.tow" }, "TOW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mtow}>
                  {leg.summary.tow}
                </CalcCell>
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.trip" }, "TRIP", (leg) => (
                <CalcCell>{leg.summary.tripKg}</CalcCell>
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.ldw" }, "LDW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mldw}>
                  {leg.summary.ldw}
                </CalcCell>
              ))}
              {calcRow(
                { key: "schedule.ofp-leg-table.ffTas" },
                "FFTAS",
                (leg) => (
                  <CalcCell>
                    {leg.summary.ffKgHr.toFixed(1)}
                    {" · "}
                    {leg.summary.tasKt}
                  </CalcCell>
                ),
              )}

              {/* ── PLAN DETAIL (연료 · 분) 구획 ───────────────────── */}
              <tr>
                <td className={cn(lSection, "border-t-2 border-border")}>
                  {t("schedule.ofp-leg-table.planDetailFuelMin")}
                </td>
                {legs.map((_, i) => (
                  <td
                    key={i}
                    className={cn(dSection, "border-t-2 border-border")}
                  />
                ))}
              </tr>

              {calcRow({ key: "schedule.ofp-leg-table.trip" }, "TRIP", (leg) => (
                <FuelTimeCell f={leg.detail.trip} />
              ))}
              {calcRow(
                { key: "schedule.ofp-leg-table.cont10" },
                "CONT",
                (leg) => <FuelTimeCell f={leg.detail.cont} />,
              )}
              {calcRow({ key: "schedule.ofp-leg-table.vfr" }, "VFR", (leg) => (
                <FuelTimeCell f={leg.detail.vfr} />
              ))}
              {calcRow(
                { key: "schedule.ofp-leg-table.alternate" },
                "ALTERNATE",
                (leg) => <FuelTimeCell f={leg.detail.alternate} />,
              )}
              {calcRow(
                { key: "schedule.ofp-leg-table.finalRes" },
                "FINAL_RES",
                (leg) => <FuelTimeCell f={leg.detail.finalRes} />,
              )}
              {calcRow(
                { key: "schedule.ofp-leg-table.reserve" },
                "RESERVE",
                (leg) => <FuelTimeCell f={leg.detail.reserve} />,
              )}
              {calcRow({ key: "schedule.ofp-leg-table.reqd" }, "REQD", (leg) => (
                <FuelTimeCell f={leg.detail.reqd} />
              ))}
              {calcRow({ key: "schedule.ofp-leg-table.disc" }, "DISC", (leg) => (
                <FuelTimeCell
                  f={leg.detail.disc}
                  warn={leg.detail.disc.fuel < 0}
                />
              ))}
              {calcRow(
                { key: "schedule.ofp-leg-table.plnTakeoff" },
                "PLN_TAKEOFF",
                (leg) => <FuelTimeCell f={leg.detail.plnTakeoff} />,
              )}

              {/* TAXI — PLAN DETAIL 내 편집 가능 행 (배경을 입력 톤으로 구분) */}
              <tr className="group border-t border-border/40">
                <td className={lInput}>
                  <RowLabel text="TAXI" glossKey="TAXI" />
                </td>
                {legs.map((l, i) => (
                  <td key={i} className={dInput}>
                    <NumCell
                      value={l.taxiFuelKg}
                      onChange={(v) => updateLeg(i, { taxiFuelKg: v })}
                    />
                  </td>
                ))}
              </tr>

              {calcRow(
                { key: "schedule.ofp-leg-table.rampOut" },
                "RAMP_OUT",
                (leg) => <FuelTimeCell f={leg.detail.rampOut} />,
              )}
              {calcRow({ key: "schedule.ofp-leg-table.fod" }, "FOD", (leg) => (
                <FuelTimeCell f={leg.detail.fod} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        {t("schedule.ofp-leg-table.noteFfTasUses")}
      </p>
    </>
  );
}
