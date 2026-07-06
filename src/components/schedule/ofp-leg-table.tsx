"use client";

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
  { desc: { ko: string; en: string }; formula?: string }
> = {
  RULE: {
    desc: { ko: "비행 규칙 — VFR(시계)/IFR(계기). IFR이면 ALTERNATE·FINAL RES 연료 반영.", en: "Flight rule — VFR/IFR. IFR adds alternate & final reserve fuel." },
  },
  REFUEL: {
    desc: { ko: "이 구간 보급 연료(kg). 보통 첫 구간만 입력, 이후는 잔여(FOD) 이월.", en: "Fuel uplifted at this leg (kg). Usually first leg only; later legs carry over FOD." },
  },
  ALT: {
    desc: { ko: "순항 고도(ft). 표준감율(−2℃/1000ft)로 순항온도 산출.", en: "Cruise altitude (ft). Cruise temp via −2℃/1000ft lapse rate." },
  },
  GTEMP: {
    desc: { ko: "출발지 지상 기온(℃). 순항온도 산출 기준.", en: "Ground temperature (℃). Basis for cruise temp." },
  },
  GS: {
    desc: { ko: "대지속도 Ground Speed(kt). 표시용 참고값.", en: "Ground speed (kt). Reference only." },
  },
  DIST: {
    desc: { ko: "구간 거리(NM). TRIP 연료·시간 산출 기준.", en: "Leg distance (NM). Basis for trip fuel/time." },
  },
  PAX: {
    desc: { ko: "탑승 승객 수(명). 예약에서 자동 반영.", en: "Passengers. Auto-filled from reservations." },
  },
  CARGO: {
    desc: { ko: "화물 중량(kg). 예약에서 자동 반영.", en: "Cargo weight (kg). Auto-filled from reservations." },
  },
  PLD: {
    desc: { ko: "Payload 탑재중량.", en: "Payload." },
    formula: "PLD = PAX × 표준체중 + 화물",
  },
  ZFW: {
    desc: { ko: "Zero Fuel Weight 영연료중량.", en: "Zero Fuel Weight." },
    formula: "ZFW = SOW + PLD",
  },
  TOF: {
    desc: { ko: "Take-Off Fuel 이륙연료.", en: "Take-Off Fuel." },
    formula: "TOF = PLN TAKEOFF",
  },
  TOW: {
    desc: { ko: "Take-Off Weight 이륙중량. MTOW 초과 시 빨강.", en: "Take-Off Weight. Red if over MTOW." },
    formula: "TOW = ZFW + TOF",
  },
  TRIP: {
    desc: { ko: "Trip 구간 소요 연료/시간.", en: "Trip fuel/time." },
    formula: "TRIP = (거리 / TAS) × FF × (1 + FCR)",
  },
  LDW: {
    desc: { ko: "Landing Weight 착륙중량. MLDW 초과 시 빨강.", en: "Landing Weight. Red if over MLDW." },
    formula: "LDW = TOW − TRIP",
  },
  FFTAS: {
    desc: { ko: "Fuel Flow 연료유량(kg/hr) / True Air Speed 진대기속도(kt). 기종 성능 기준값.", en: "Fuel Flow (kg/hr) / True Air Speed (kt). Aircraft performance baseline." },
  },
  CONT: {
    desc: { ko: "Contingency 비상연료.", en: "Contingency fuel." },
    formula: "CONT = ⌈TRIP × 10%⌉",
  },
  VFR: {
    desc: { ko: "VFR 최종예비연료.", en: "VFR final reserve." },
    formula: "VFR = 20분",
  },
  ALTERNATE: {
    desc: { ko: "교체공항까지 필요한 연료(IFR 전용).", en: "Fuel to alternate aerodrome (IFR only)." },
  },
  FINAL_RES: {
    desc: { ko: "Final Reserve 최종예비연료(IFR 전용, 기본 30분).", en: "Final reserve fuel (IFR only, default 30 min)." },
  },
  RESERVE: {
    desc: { ko: "예비연료 합계.", en: "Reserve total." },
    formula: "RESERVE = CONT + VFR + ALTERNATE + FINAL RES",
  },
  REQD: {
    desc: { ko: "Required 필요연료.", en: "Required fuel." },
    formula: "REQD = TRIP + RESERVE",
  },
  DISC: {
    desc: { ko: "Discretionary 재량(여유)연료. 음수면 연료 부족.", en: "Discretionary fuel. Negative means shortfall." },
    formula: "DISC = PLN TAKEOFF − REQD",
  },
  PLN_TAKEOFF: {
    desc: { ko: "계획 이륙연료.", en: "Planned takeoff fuel." },
    formula: "PLN TAKEOFF = RAMP OUT − TAXI",
  },
  TAXI: {
    desc: { ko: "지상 활주 연료. 첫 출발 구간만 기본 적용, 이후 0(수정 가능).", en: "Taxi fuel. Default on first leg only; 0 afterward (editable)." },
  },
  RAMP_OUT: {
    desc: { ko: "출발(램프) 연료.", en: "Ramp-out fuel." },
    formula: "RAMP OUT = 직전 FOD + 급유",
  },
  FOD: {
    desc: { ko: "Fuel On Destination 도착 잔여연료. 다음 구간 RAMP OUT 이월.", en: "Fuel on destination. Carries to next leg as RAMP OUT." },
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
                {g.formula}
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
    label: { ko: string; en: string },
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
            {t({ ko: "운항 구간이 없습니다", en: "No flight legs" })}
          </p>
          <p className="mt-1 text-xs text-muted-foreground/60">
            {t({
              ko: "스케줄을 선택하여 OFP를 작성하세요",
              en: "Select schedules to create an OFP",
            })}
          </p>
        </div>
      ) : calcError ? (
        /* 계산 오류 */
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {t({
            ko: `계산 오류: ${calcError}`,
            en: `Calculation error: ${calcError}`,
          })}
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
                  {t({ ko: "운항구간", en: "Leg" })}
                </th>
                {legs.map((l, i) => (
                  <th key={i} className={dHead}>
                    <div>{l.label}</div>
                    {/* leg_sequence 1..N (배열 순서 = BE 채번) + 최종 leg 표시 */}
                    <div className="text-[10px] font-normal text-muted-foreground">
                      {i === legs.length - 1
                        ? t({ ko: `Leg ${i + 1} · 최종`, en: `Leg ${i + 1} · Final` })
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
                    text={t({ ko: "운항종류", en: "Rule" })}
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
                    text={t({ ko: "급유", en: "Refuel" })}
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
                    text={t({ ko: "운항고도", en: "Altitude" })}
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
                    text={t({ ko: "지상온도", en: "Ground Temp" })}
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
                  <RowLabel text="Ground Speed" glossKey="GS" />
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
                    text={t({ ko: "거리", en: "Distance" })}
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
                    text={t({ ko: "승객", en: "PAX" })}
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
                    text={t({ ko: "화물", en: "Cargo" })}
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

              {calcRow({ ko: "PLD", en: "PLD" }, "PLD", (leg) => (
                <CalcCell>{leg.summary.pld}</CalcCell>
              ))}
              {calcRow({ ko: "ZFW", en: "ZFW" }, "ZFW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mzfw}>
                  {leg.summary.zfw}
                </CalcCell>
              ))}
              {calcRow({ ko: "TOF", en: "TOF" }, "TOF", (leg) => (
                <CalcCell>{leg.summary.tof}</CalcCell>
              ))}
              {calcRow({ ko: "TOW", en: "TOW" }, "TOW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mtow}>
                  {leg.summary.tow}
                </CalcCell>
              ))}
              {calcRow({ ko: "TRIP", en: "TRIP" }, "TRIP", (leg) => (
                <CalcCell>{leg.summary.tripKg}</CalcCell>
              ))}
              {calcRow({ ko: "LDW", en: "LDW" }, "LDW", (leg) => (
                <CalcCell warn={leg.summary.exceedances.mldw}>
                  {leg.summary.ldw}
                </CalcCell>
              ))}
              {calcRow(
                { ko: "FF / TAS", en: "FF / TAS" },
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
                  {t({
                    ko: "PLAN DETAIL (연료 · 분)",
                    en: "PLAN DETAIL (fuel · min)",
                  })}
                </td>
                {legs.map((_, i) => (
                  <td
                    key={i}
                    className={cn(dSection, "border-t-2 border-border")}
                  />
                ))}
              </tr>

              {calcRow({ ko: "TRIP", en: "TRIP" }, "TRIP", (leg) => (
                <FuelTimeCell f={leg.detail.trip} />
              ))}
              {calcRow(
                { ko: "CONT (10%)", en: "CONT (10%)" },
                "CONT",
                (leg) => <FuelTimeCell f={leg.detail.cont} />,
              )}
              {calcRow({ ko: "VFR", en: "VFR" }, "VFR", (leg) => (
                <FuelTimeCell f={leg.detail.vfr} />
              ))}
              {calcRow(
                { ko: "ALTERNATE", en: "ALTERNATE" },
                "ALTERNATE",
                (leg) => <FuelTimeCell f={leg.detail.alternate} />,
              )}
              {calcRow(
                { ko: "FINAL RES", en: "FINAL RES" },
                "FINAL_RES",
                (leg) => <FuelTimeCell f={leg.detail.finalRes} />,
              )}
              {calcRow(
                { ko: "RESERVE", en: "RESERVE" },
                "RESERVE",
                (leg) => <FuelTimeCell f={leg.detail.reserve} />,
              )}
              {calcRow({ ko: "REQD", en: "REQD" }, "REQD", (leg) => (
                <FuelTimeCell f={leg.detail.reqd} />
              ))}
              {calcRow({ ko: "DISC", en: "DISC" }, "DISC", (leg) => (
                <FuelTimeCell
                  f={leg.detail.disc}
                  warn={leg.detail.disc.fuel < 0}
                />
              ))}
              {calcRow(
                { ko: "PLN TAKEOFF", en: "PLN TAKEOFF" },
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
                { ko: "RAMP OUT", en: "RAMP OUT" },
                "RAMP_OUT",
                (leg) => <FuelTimeCell f={leg.detail.rampOut} />,
              )}
              {calcRow({ ko: "FOD", en: "FOD" }, "FOD", (leg) => (
                <FuelTimeCell f={leg.detail.fod} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        {t({
          ko: "※ FF/TAS는 현재 기종 기준값 고정(실측 성능표 연동 예정). 연결편 확정은 스케줄 리스트에서.",
          en: "Note: FF/TAS uses the aircraft baseline (perf table pending). Confirm the trip from the schedule list.",
        })}
      </p>
    </>
  );
}
