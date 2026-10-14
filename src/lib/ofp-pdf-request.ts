// OFP PDF 요청 매퍼: draft + 계산결과(OfpCalcResult) → BE `POST /ofps/{ofpId}/pdf` body.
// ─────────────────────────────────────────────────────────────────────────────
// 서버는 재계산 없이 렌더만 하므로 header(기체제원)·legs(INPUT)·results(계산완료본)를
// FE 가 전부 채워 보낸다. 계산 정본은 클라이언트 ofp-calc (운항 서류.xlsx 공식).

import type { OfpDraft, OfpLegDraft } from "./ofp-draft";
import type { OfpCalcResult, FuelTime } from "./ofp-calc";
import type { components } from "@/types/api";

type OfpPdfRequest = components["schemas"]["OfpPdfRequest"];
type OfpLegApi = components["schemas"]["OfpLeg"];
type LegResultApi = components["schemas"]["LegResult"];
type FuelMin = components["schemas"]["FuelMin"];

/** 상단 메타(선택) — OFP 엔티티에서 오는 표기값. 미제공 필드는 BE 가 플레이스홀더 처리. */
export interface OfpPdfMeta {
  ofpNo?: string;
  revision?: string;
  mel?: string;
  remarks?: string;
}

const fm = (ft: FuelTime): FuelMin => ({ fuel: ft.fuel, min: ft.time });

/** "2026-06-16" → "260616" (YYMMDD). 이미 다른 형식이면 그대로 (ofp-pdf-document 와 동일 규칙). */
function fmtDate(d?: string): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return parts[0].slice(2) + parts[1] + parts[2];
  }
  return d;
}

/** leg 별 SKD 표기 — 첫 레그만 날짜 접두. ofp-pdf-document 의 skd() 와 동일 규칙. */
function ofpSkd(leg: OfpLegDraft, index: number): string {
  const time = leg.etd && leg.eta ? `${leg.etd} - ${leg.eta}` : leg.etd || leg.eta || "";
  if (index === 0) {
    const date = fmtDate(leg.flightDate);
    return [date, time].filter(Boolean).join(" / ") || "-";
  }
  return time || "-";
}

/** draft 레그 → BE OfpLeg(INPUT). PDF 요청과 OFP 입력값 저장(PUT /ofps/{id} legs) 공용. */
export function draftToOfpLegs(draft: OfpDraft): OfpLegApi[] {
  return draft.legs.map((l) => ({
    scheduleId: l.scheduleId,
    sector: l.label,
    rule: l.flightRule,
    refuelKg: l.refuelKg,
    altitudeFt: l.cruiseAltitudeFt,
    groundTempC: l.groundTempC,
    groundSpeedKt: l.groundSpeedKt,
    distanceNm: l.distanceNm,
    pax: l.pax,
    cargoKg: l.cargoKg,
    taxiFuelKg: l.taxiFuelKg,
  }));
}

/** draft + 계산결과 → OfpPdfRequest (header + legs[INPUT] + results[SUMMARY+DETAIL]). */
export function buildOfpPdfRequest(
  draft: OfpDraft,
  calc: OfpCalcResult,
  meta: OfpPdfMeta = {},
): OfpPdfRequest {
  const legs = draftToOfpLegs(draft);

  const results: LegResultApi[] = calc.legs.map((r) => ({
    sector: r.summary.label,
    summary: {
      pld: r.summary.pld,
      zfw: r.summary.zfw,
      tof: r.summary.tof,
      tow: r.summary.tow,
      trip: r.summary.tripKg,
      ldw: r.summary.ldw,
      ff: r.summary.ffKgHr,
      tas: r.summary.tasKt,
    },
    detail: {
      trip: fm(r.detail.trip),
      cont10: fm(r.detail.cont),
      vfr: fm(r.detail.vfr),
      alternate: fm(r.detail.alternate),
      finalRes: fm(r.detail.finalRes),
      reserve: fm(r.detail.reserve),
      reqd: fm(r.detail.reqd),
      disc: fm(r.detail.disc),
      plnTakeoff: fm(r.detail.plnTakeoff),
      // BE Detail.taxi 는 fuel 만 (시간은 서버가 FF 로 파생).
      taxi: r.detail.taxi.fuel,
      rampOut: fm(r.detail.rampOut),
      fod: fm(r.detail.fod),
    },
  }));

  return {
    ofpNo: meta.ofpNo,
    revision: meta.revision,
    mel: meta.mel,
    remarks: meta.remarks,
    skds: draft.legs.map(ofpSkd),
    aircraftRegNo: draft.regMark,
    header: {
      reg: draft.regMark,
      type: draft.aircraftType,
      dew: draft.dewKg,
      sow: draft.sowKg,
      mtow: draft.mtowKg,
      mzfw: calc.perf.mzfwKg,
      mldw: calc.perf.mldwKg,
      fcr: calc.perf.fcr,
      units: "Kg, NM, MIN, ft",
    },
    legs,
    results,
  };
}
