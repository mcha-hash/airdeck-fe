"use client";

import * as React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import type { OfpDraft } from "@/lib/ofp-draft";
import type { OfpCalcResult, OfpLegDetail } from "@/lib/ofp-calc";

// 한글 폰트 등록 — PAX/FPL/W&B 와 동일 Pretendard ttf 재사용.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});
// CJK(한글) 만 글자 단위 split → 좁은 컬럼에서 한글 wrap 회피.
// 영문/숫자/하이픈 단어("SCH-2026-001" 등) 는 단어 통째로 유지 → 작은 폭에서 글자별 wrap 방지.
Font.registerHyphenationCallback((word) => {
  if (/[ㄱ-힝぀-ヿ一-鿿]/.test(word)) return Array.from(word);
  return [word];
});

// ─── 헤더 메타데이터 ──────────────────────────────────────────────────────────
export interface OfpHeader {
  ofpNo?: string;
  revision?: string;
  releasedAt?: string;
  dispatcher?: string;
  confirmedAt?: string;
  pic?: string;
  mel?: string;
  remarks?: string;
}

export interface OfpPdfDocumentProps {
  draft: OfpDraft;
  result: OfpCalcResult;
  printedAt?: string;
  /** 양식 상단 메타 정보. 모두 optional — 미전달 시 빈칸/플레이스홀더 표시. */
  header?: OfpHeader;
}

// ─── 색상 ─────────────────────────────────────────────────────────────────────
const C = {
  blue: "#2563eb",
  black: "#000000",
  border: "#444444",
  borderSoft: "#bbbbbb",
  muted: "#777777",
  headerBg: "#f3f4f6",
  sectionBg: "#e5e7eb",
  bad: "#991b1b",
} as const;

// ─── 레이아웃 상수 ────────────────────────────────────────────────────────────
const PAD_H = 28;
/** portrait A4(595pt) 에서 좌우 패딩을 뺀 콘텐츠 폭 */
const PAGE_W = 595 - PAD_H * 2; // 539
/** PLAN 표 좌측 라벨 열 고정 폭 */
const LABEL_W = 82;

// ─── 유틸 ─────────────────────────────────────────────────────────────────────
function nowKst(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())} KST`;
}

/** "2026-06-16" → "260616" (YYMMDD). 이미 다른 형식이면 그대로. */
function fmtDate(d?: string): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return parts[0].slice(2) + parts[1] + parts[2];
  }
  return d;
}

/** 천 단위 콤마: 3000 → "3,000" */
function n3(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// ─── 정적 스타일 (StyleSheet.create) ─────────────────────────────────────────
const s = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 7,
    paddingVertical: 26,
    paddingHorizontal: PAD_H,
    color: C.black,
  },
  // Block 1: Header row
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 5,
  },
  headerTable: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
  },
  hRow: { flexDirection: "row" },
  hCell: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    paddingVertical: 3,
    paddingHorizontal: 5,
    minWidth: 60,
  },
  hMeta: { fontSize: 6, color: C.muted, marginBottom: 1 },
  hVal: { fontSize: 8, fontWeight: "bold" },
  brandArea: {
    flex: 1,
    paddingLeft: 12,
    paddingTop: 2,
    alignItems: "flex-end",
  },
  brandName: { fontSize: 14, fontWeight: "bold" },
  brandSub: { fontSize: 7, color: C.muted, marginTop: 2 },
  // Block 2: MEL / REMARKS
  melTable: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: 5,
  },
  melRow: { flexDirection: "row" },
  melLabel: {
    width: 52,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    backgroundColor: C.headerBg,
    paddingVertical: 3,
    paddingHorizontal: 4,
    fontSize: 7,
    fontWeight: "bold",
    textAlign: "center",
  },
  melValue: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    paddingVertical: 3,
    paddingHorizontal: 5,
    fontSize: 7,
    color: C.muted,
    minHeight: 14,
  },
  // Block 3: 기체 제원 표
  specTable: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: 6,
  },
  specRow: { flexDirection: "row" },
  specHead: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    backgroundColor: C.headerBg,
    paddingVertical: 2.5,
    paddingHorizontal: 2,
    fontSize: 6.5,
    fontWeight: "bold",
    textAlign: "center",
  },
  specData: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    paddingVertical: 2.5,
    paddingHorizontal: 2,
    fontSize: 7,
    textAlign: "center",
  },
  specUnitHead: {
    flex: 2,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    backgroundColor: C.headerBg,
    paddingVertical: 2.5,
    paddingHorizontal: 4,
    fontSize: 6.5,
    fontWeight: "bold",
    textAlign: "left",
  },
  specUnit: {
    flex: 2,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid",
    paddingVertical: 2.5,
    paddingHorizontal: 4,
    fontSize: 7,
    textAlign: "left",
  },
  // 섹션 타이틀 (파란색 굵게)
  sectionTitle: {
    fontSize: 8,
    fontWeight: "bold",
    color: C.blue,
    marginTop: 5,
    marginBottom: 2,
  },
  // PLAN 표 공통 외곽
  planTable: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
  },
  planRow: { flexDirection: "row" },
  // 푸터
  footer: {
    marginTop: 8,
    fontSize: 6.5,
    color: C.muted,
    textAlign: "center",
  },
});

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────
export function OfpPdfDocument({
  draft,
  result,
  printedAt,
  header = {},
}: OfpPdfDocumentProps) {
  const legs = result.legs;
  const n = legs.length > 0 ? legs.length : 1;

  // 레그 열 너비 (가변, 레그 수에 따라 자동 분배)
  const legW = (PAGE_W - LABEL_W) / n;
  // PLAN DETAIL 연료/시간 서브열 너비
  const subW = legW / 2;

  const {
    ofpNo = "",
    revision = "0",
    releasedAt = "",
    dispatcher = "",
    confirmedAt = "",
    pic = "",
    mel = "",
    remarks = "",
  } = header;

  // ── 동적 셀 스타일 ─────────────────────────────────────────────────────────
  /** 라벨 열 (고정 폭, 연회색 배경, 굵은 중앙 정렬) */
  const labelCell = {
    width: LABEL_W,
    backgroundColor: C.headerBg,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid" as const,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid" as const,
    paddingVertical: 2.5,
    paddingHorizontal: 4,
    fontSize: 7,
    fontWeight: "bold" as const,
    textAlign: "center" as const,
  };

  /** 섹션 라벨 (labelCell + 약간 더 진한 회색) */
  const sectionLabelCell = { ...labelCell, backgroundColor: C.sectionBg };

  /** 레그 헤더 셀 (PLAN SUMMARY 운항구간 행, PLAN DETAIL 구간 헤더) */
  const legHeadCell = {
    width: legW,
    backgroundColor: C.sectionBg,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid" as const,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid" as const,
    paddingVertical: 2.5,
    paddingHorizontal: 2,
    fontSize: 7,
    fontWeight: "bold" as const,
    textAlign: "center" as const,
  };

  /** PLAN SUMMARY 데이터 셀 (점선 하단 구분선) */
  const legDataCell = {
    width: legW,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid" as const,
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderSoft,
    borderBottomStyle: "dotted" as const,
    paddingVertical: 2.5,
    paddingHorizontal: 4,
    fontSize: 7,
    textAlign: "center" as const,
  };

  /** PLAN SUMMARY 초과 경고 셀 */
  const legDataCellBad = {
    ...legDataCell,
    color: C.bad,
    fontWeight: "bold" as const,
  };

  /** PLAN DETAIL 서브열 헤더 (FUEL / TIME) */
  const subHeadCell = {
    width: subW,
    backgroundColor: C.sectionBg,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid" as const,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderBottomStyle: "solid" as const,
    paddingVertical: 2.5,
    paddingHorizontal: 2,
    fontSize: 6.5,
    fontWeight: "bold" as const,
    textAlign: "center" as const,
  };

  /** PLAN DETAIL 데이터 서브셀 */
  const subDataCell = {
    width: subW,
    borderRightWidth: 1,
    borderRightColor: C.border,
    borderRightStyle: "solid" as const,
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderSoft,
    borderBottomStyle: "dotted" as const,
    paddingVertical: 2.5,
    paddingHorizontal: 2,
    fontSize: 7,
    textAlign: "center" as const,
  };

  /** PLAN DETAIL 경고 서브셀 (DISC < 0) */
  const subDataCellBad = {
    ...subDataCell,
    color: C.bad,
    fontWeight: "bold" as const,
  };

  // ── PLAN SUMMARY 행 렌더 헬퍼 ─────────────────────────────────────────────
  const sumRow = (
    label: string,
    render: (i: number) => string,
    warn?: (i: number) => boolean,
  ) => (
    <View key={label} style={s.planRow} wrap={false}>
      <Text style={labelCell}>{label}</Text>
      {legs.map((_, i) => (
        <Text key={i} style={warn?.(i) ? legDataCellBad : legDataCell}>
          {render(i)}
        </Text>
      ))}
    </View>
  );

  // ── SKD 셀 값 ─────────────────────────────────────────────────────────────
  const skd = (i: number): string => {
    const l = draft.legs[i];
    // etd/eta 둘 다 있으면 "10:00 - 11:20", 하나만 있으면 그 값, 없으면 빈칸.
    const time =
      l.etd && l.eta ? `${l.etd} - ${l.eta}` : l.etd || l.eta || "";
    // 첫 레그만 날짜 표기. 시각이 없으면 날짜만(또는 "-").
    if (i === 0) {
      const date = fmtDate(l.flightDate);
      return [date, time].filter(Boolean).join(" / ") || "-";
    }
    return time || "-";
  };

  // ── PLAN DETAIL 행 정의 ──────────────────────────────────────────────────
  type DetailRowDef = {
    label: string;
    key: keyof OfpLegDetail;
    warn?: (i: number) => boolean;
  };

  const detailRows: DetailRowDef[] = [
    { label: "TRIP", key: "trip" },
    { label: "CONT (10%)", key: "cont" },
    { label: "VFR", key: "vfr" },
    { label: "ALTERNATE", key: "alternate" },
    { label: "FINAL RES", key: "finalRes" },
    { label: "RESERVE", key: "reserve" },
    { label: "REQD", key: "reqd" },
    {
      label: "DISC",
      key: "disc",
      warn: (i) => legs[i].detail.disc.fuel < 0,
    },
    { label: "PLN TAKEOFF", key: "plnTakeoff" },
    { label: "TAXI", key: "taxi" },
    { label: "RAMP OUT", key: "rampOut" },
    { label: "FOD", key: "fod" },
  ];

  return (
    <Document>
      <Page size="A4" orientation="portrait" style={s.page}>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* Block 1: 헤더 블록 (좌측 ~55%) + K-Aviation 브랜딩 (우측)         */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <View style={s.topRow}>
          {/* 2행 3열 테이블 */}
          <View style={[s.headerTable, { width: Math.round(PAGE_W * 0.56) }]}>
            {/* 행 1: OFP NO / RELEASED / BY dispatcher */}
            <View style={s.hRow}>
              <View style={s.hCell}>
                <Text style={s.hMeta}>OFP NO. (REVISION)</Text>
                <Text style={s.hVal}>{ofpNo || "—"}</Text>
              </View>
              <View style={s.hCell}>
                <Text style={s.hMeta}>RELEASED</Text>
                <Text style={s.hVal}>{releasedAt || "—"}</Text>
              </View>
              <View style={s.hCell}>
                <Text style={s.hMeta}>BY</Text>
                <Text style={s.hVal}>{dispatcher || "DISPATCHER NAME"}</Text>
              </View>
            </View>
            {/* 행 2: REVISION / CONFIRMED / BY pic */}
            <View style={s.hRow}>
              <View style={s.hCell}>
                <Text style={s.hMeta}>REVISION</Text>
                <Text style={s.hVal}>{revision}</Text>
              </View>
              <View style={s.hCell}>
                <Text style={s.hMeta}>CONFIRMED</Text>
                <Text style={s.hVal}>{confirmedAt || "—"}</Text>
              </View>
              <View style={s.hCell}>
                <Text style={s.hMeta}>BY</Text>
                <Text style={s.hVal}>{pic || "PIC NAME"}</Text>
              </View>
            </View>
          </View>

          {/* 우측: 브랜드 */}
          <View style={s.brandArea}>
            <Text style={s.brandName}>K-Aviation</Text>
            <Text style={s.brandSub}>Operational Flight Plan</Text>
          </View>
        </View>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* Block 2: MEL/REMARKS (전체 폭)                                    */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <View style={s.melTable}>
          <View style={s.melRow}>
            <Text style={s.melLabel}>MEL/CDL</Text>
            <Text style={s.melValue}>{mel || " "}</Text>
          </View>
          <View style={s.melRow}>
            <Text style={s.melLabel}>REMARKS</Text>
            <Text style={s.melValue}>{remarks || " "}</Text>
          </View>
        </View>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* Block 3: 기체 제원 (전체 폭, 9열)                                 */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <View style={s.specTable}>
          <View style={s.specRow}>
            {(["REG", "TYPE", "DEW", "SOW", "MZFW", "MTOW", "MLDW", "FCR"] as const).map(
              (h) => (
                <Text key={h} style={s.specHead}>
                  {h}
                </Text>
              ),
            )}
            <Text style={s.specUnitHead}>단위 기준</Text>
          </View>
          <View style={s.specRow}>
            <Text style={s.specData}>{draft.regMark || "-"}</Text>
            <Text style={s.specData}>{draft.aircraftType}</Text>
            <Text style={s.specData}>{draft.dewKg ?? "—"}</Text>
            <Text style={s.specData}>{draft.sowKg ?? "—"}</Text>
            <Text style={s.specData}>{result.perf.mzfwKg}</Text>
            <Text style={s.specData}>{draft.mtowKg ?? "—"}</Text>
            <Text style={s.specData}>{result.perf.mldwKg}</Text>
            <Text style={s.specData}>
              {(result.perf.fcr * 100).toFixed(0)}%
            </Text>
            <Text style={s.specUnit}>Kg, NM, MIN, ft</Text>
          </View>
        </View>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* Block 4: PLAN SUMMARY                                              */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <Text style={s.sectionTitle}>PLAN SUMMARY</Text>
        <View style={s.planTable}>
          {/* 헤더 행: 운항구간 */}
          <View style={s.planRow} wrap={false}>
            <Text style={sectionLabelCell}>운항구간</Text>
            {legs.map((leg, i) => (
              <Text key={i} style={legHeadCell}>
                {leg.summary.label}
              </Text>
            ))}
          </View>

          {/* SKD */}
          {sumRow("SKD", (i) => skd(i))}

          {/* 운항종류 */}
          {sumRow(
            "운항종류",
            (i) =>
              draft.legs[i].flightRule === "V"
                ? "VFR"
                : "IFR, ALTN, TO ALTN",
          )}

          {/* 급유 */}
          {sumRow("급유", (i) => String(draft.legs[i].refuelKg))}

          {/* 운항고도 */}
          {sumRow("운항고도", (i) => n3(draft.legs[i].cruiseAltitudeFt))}

          {/* 지상온도 */}
          {sumRow("지상온도", (i) => String(draft.legs[i].groundTempC))}

          {/* Ground Speed */}
          {sumRow("Ground Speed", (i) =>
            String(draft.legs[i].groundSpeedKt),
          )}

          {/* 승객 (명) */}
          {sumRow("승객 (명)", (i) => String(legs[i].summary.pax))}

          {/* 화물 (kg) */}
          {sumRow("화물 (kg)", (i) => String(legs[i].summary.cargoKg))}

          {/* PLD */}
          {sumRow("PLD", (i) => String(legs[i].summary.pld))}

          {/* ZFW */}
          {sumRow(
            "ZFW",
            (i) => String(legs[i].summary.zfw),
            (i) => legs[i].summary.exceedances.mzfw,
          )}

          {/* TOF */}
          {sumRow("TOF", (i) => String(legs[i].summary.tof))}

          {/* TOW */}
          {sumRow(
            "TOW",
            (i) => String(legs[i].summary.tow),
            (i) => legs[i].summary.exceedances.mtow,
          )}

          {/* TRIP */}
          {sumRow("TRIP", (i) => String(legs[i].summary.tripKg))}

          {/* LDW */}
          {sumRow(
            "LDW",
            (i) => String(legs[i].summary.ldw),
            (i) => legs[i].summary.exceedances.mldw,
          )}

          {/* DISTANCE (NM) */}
          {sumRow("DISTANCE (NM)", (i) => String(legs[i].summary.distanceNm))}

          {/* FF(Kg/HR) / TAS(kt) — 각 레그 셀을 좌/우로 분할 */}
          <View key="ff-tas" style={s.planRow} wrap={false}>
            <Text style={labelCell}>FF(Kg/HR) / TAS(kt)</Text>
            {legs.map((leg, i) => (
              <View
                key={i}
                style={{
                  ...legDataCell,
                  flexDirection: "row",
                  paddingHorizontal: 0,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 6.5,
                    textAlign: "left",
                    paddingLeft: 4,
                    paddingVertical: 2.5,
                  }}
                >
                  {leg.summary.ffKgHr.toFixed(3)}
                </Text>
                <Text
                  style={{
                    flex: 1,
                    fontSize: 6.5,
                    textAlign: "right",
                    paddingRight: 4,
                    paddingVertical: 2.5,
                  }}
                >
                  {leg.summary.tasKt}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* Block 5: PLAN DETAIL (레그당 FUEL / TIME 2 서브열)                */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <Text style={s.sectionTitle}>PLAN DETAIL</Text>
        <View style={s.planTable}>
          {/* 헤더행 1: 운항구간 — 각 레그가 legW (= 2 × subW) 폭 */}
          <View style={s.planRow} wrap={false}>
            <Text style={sectionLabelCell}>운항구간</Text>
            {legs.map((leg, i) => (
              <Text key={i} style={legHeadCell}>
                {leg.summary.label}
              </Text>
            ))}
          </View>

          {/* 헤더행 2: 구분 | 레그마다 FUEL / TIME 서브열 */}
          <View style={s.planRow} wrap={false}>
            <Text style={sectionLabelCell}>구분</Text>
            {legs.map((_, i) => (
              <React.Fragment key={i}>
                <Text style={subHeadCell}>FUEL</Text>
                <Text style={subHeadCell}>TIME</Text>
              </React.Fragment>
            ))}
          </View>

          {/* 데이터 행 */}
          {detailRows.map(({ label, key, warn }) => (
            <View key={label} style={s.planRow} wrap={false}>
              <Text style={labelCell}>{label}</Text>
              {legs.map((leg, i) => {
                const ft = leg.detail[key];
                const isWarn = warn?.(i) ?? false;
                return (
                  <React.Fragment key={i}>
                    <Text style={isWarn ? subDataCellBad : subDataCell}>
                      {ft.fuel}
                    </Text>
                    <Text style={isWarn ? subDataCellBad : subDataCell}>
                      {ft.time}
                    </Text>
                  </React.Fragment>
                );
              })}
            </View>
          ))}
        </View>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* 푸터                                                               */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <Text style={s.footer}>
          Generated by AirDeck · {printedAt ?? nowKst()}
        </Text>
      </Page>
    </Document>
  );
}
