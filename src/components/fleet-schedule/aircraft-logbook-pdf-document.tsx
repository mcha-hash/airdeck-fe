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

export interface AircraftLogbookRow {
  id: string;
  /** 운항일 YYYY-MM-DD */
  date: string;
  /** 스케줄 번호 (예: SCH-2026-001) */
  scheduleNo: string;
  /** 콜사인 (예: HL9999) — scheduleNo 와 별도 컬럼 */
  callsign: string;
  /** 출발 ICAO */
  from: string;
  /** 도착 ICAO */
  to: string;
  /** ETD HH:mm (계획) */
  etd: string;
  /** ETA HH:mm (계획) */
  eta: string;
  /** ATD HH:mm (실제) — 없으면 "-" */
  atd: string;
  /** ATA HH:mm (실제) — 없으면 "-" */
  ata: string;
  /** Block time h (ATD→ATA 기준, ATD/ATA 없으면 ETD→ETA fallback) */
  blockTime: number;
  /** Air time h — BE 분리값 없어 blockTime 동일값. 분리 도입 시 갱신 */
  airTime: number;
  /** 이착륙 횟수 — 한 schedule = 1/1. BE 추적 시 분리 */
  landings: number;
  /** 야간 비행 시간 h — BE 미지원, 표시는 "-" */
  nightTime: number | null;
  /** 계기 비행 시간 h — BE 미지원, 표시는 "-" */
  ifrTime: number | null;
  /** 비행 조건 — BE 미지원. FPL.flightRules 있으면 join 가능하나 join 비용 큼 → "-" */
  flightCondition: string;
  /** PIC 이름 */
  pic: string;
  /** SIC 이름 */
  sic: string;
  /** 출발 연료 kg — 없으면 null */
  fuelDeparture: number | null;
  /** 도착 연료 kg — 없으면 null */
  fuelArrival: number | null;
  /** 비행 중 특이사항 — schedule.memo */
  remarks: string;
  /** 정비 요구사항 (Snag/Defect) — BE 미지원 필드. delay 사유 잔존 시 fallback 표시 */
  snag: string;
}

// 같은 aircraft 의 logbook 이므로 REG 컬럼은 모든 row 가 동일값 — 헤더에서만 표시하고 row 컬럼은 생략.

export interface AircraftLogbookPdfDocumentProps {
  registrationNo: string;
  aircraftType?: string;
  aircraftModel?: string;
  manufacturer?: string;
  serialNo?: string;
  rows: AircraftLogbookRow[];
  /** 기간 라벨 — 예: "2026-01-01 ~ 2026-05-27" */
  periodLabel?: string;
  /** PDF 출력 시각 — 미지정 시 호출 시점 KST */
  printedAt?: string;
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

const C = {
  black: "#000000",
  border: "#000000",
  borderSoft: "#888888",
  muted: "#666666",
  rowHeader: "#dddddd",
  rowTotal: "#eeeeee",
};

// A4 landscape = 842 x 595 pt. 좌우 24pt padding → inner width = 794pt.
// 항목이 많아 7pt 폰트 + 좁은 컬럼. 합계 ~720pt + remarks flex.
// PDF 페이지 폭(inner) = 842 - 24*2 = 794pt.
// 컬럼이 많아 ETD/ATD, ETA/ATA 는 각각 한 셀에 "ETD/ATD" 결합 표시 (52pt 절약 → REMARKS 영역 확보).
const COL = {
  date: 52,
  sch: 95, // OP-20260528-002 (15자) 같은 긴 번호 한 줄 보장
  callsign: 42, // HL9999
  from: 35, // ICAO 4자
  to: 35,
  depTime: 56, // "03:00 / 03:02" 결합
  arrTime: 56, // "07:00 / 07:01" 결합
  block: 32, // h
  air: 32,
  ldg: 24, // 1
  night: 28,
  ifr: 24, // VFR/IFR
  pic: 50,
  sic: 50,
  fuelD: 34, // kg
  fuelA: 34,
  snag: 50,
  // 합계 ~ 717pt → remarks flex 가 약 77pt 확보
} as const;

const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 7,
    paddingTop: 24,
    paddingBottom: 24,
    paddingLeft: 24,
    paddingRight: 24,
    color: C.black,
  },

  // 헤더
  headerBlock: {
    alignItems: "center",
    paddingBottom: 8,
    marginBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: C.black,
    borderStyle: "solid",
  },
  headerBrand: {
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: "bold",
    paddingVertical: 3,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#cccccc",
    borderStyle: "solid",
    marginBottom: 4,
  },
  headerMetaLine: { fontSize: 8, textAlign: "center", marginTop: 1 },

  // 표
  table: {
    width: "100%",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
  },
  row: { flexDirection: "row" },
  rowHeader: { backgroundColor: C.rowHeader },
  rowTotal: { backgroundColor: C.rowTotal },
  cell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    paddingVertical: 2,
    paddingHorizontal: 2,
    fontSize: 7,
  },
  cellHeader: { fontWeight: "bold", textAlign: "center" },
  cellRight: { textAlign: "right" },
  cellCenter: { textAlign: "center" },

  // 푸터
  emptyMsg: {
    fontSize: 9,
    textAlign: "center",
    color: C.muted,
    paddingVertical: 12,
  },
  signatureRow: {
    flexDirection: "row",
    marginTop: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.borderSoft,
    borderStyle: "solid",
  },
  signatureBox: { flex: 1, marginHorizontal: 12, alignItems: "center" },
  signatureLine: {
    borderBottomWidth: 1,
    borderBottomColor: C.black,
    borderStyle: "solid",
    width: "100%",
    height: 22,
  },
  signatureLabel: {
    fontSize: 8,
    fontWeight: "bold",
    marginTop: 3,
    textAlign: "center",
  },
  footer: {
    marginTop: 10,
    fontSize: 7,
    color: C.muted,
    textAlign: "center",
  },
});

function HeaderRow() {
  return (
    <View style={[styles.row, styles.rowHeader]}>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.date }]}>
        DATE
      </Text>
      <Text
        style={[styles.cell, styles.cellHeader, { width: COL.sch }]}
        wrap={false}
      >
        SCH NO
      </Text>
      <Text
        style={[styles.cell, styles.cellHeader, { width: COL.callsign }]}
        wrap={false}
      >
        CALLSIGN
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.from }]}>
        FROM
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.to }]}>
        TO
      </Text>
      <Text
        style={[styles.cell, styles.cellHeader, { width: COL.depTime }]}
        wrap={false}
      >
        ETD / ATD
      </Text>
      <Text
        style={[styles.cell, styles.cellHeader, { width: COL.arrTime }]}
        wrap={false}
      >
        ETA / ATA
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.block }]}>
        BLOCK
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.air }]}>
        AIR
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.ldg }]}>
        LDG
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.night }]}>
        NIGHT
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.ifr }]}>
        V/I
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.pic }]}>
        PIC
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.sic }]}>
        SIC
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.fuelD }]}>
        FUEL{"\n"}DEP
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.fuelA }]}>
        FUEL{"\n"}ARR
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.snag }]}>
        SNAG
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { flex: 1 }]}>REMARKS</Text>
    </View>
  );
}

export function AircraftLogbookPdfDocument(props: AircraftLogbookPdfDocumentProps) {
  const {
    registrationNo,
    aircraftType,
    aircraftModel,
    manufacturer,
    serialNo,
    rows,
    periodLabel,
    printedAt: printedAtProp,
  } = props;
  const printedAt = printedAtProp ?? nowKst();

  const sumBlock = rows.reduce((a, r) => a + r.blockTime, 0);
  const sumAir = rows.reduce((a, r) => a + r.airTime, 0);
  const sumLdg = rows.reduce((a, r) => a + r.landings, 0);
  const aircraftLine = [
    aircraftType,
    aircraftModel,
    manufacturer ? `MFR: ${manufacturer}` : null,
    serialNo ? `S/N: ${serialNo}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>
            AIRCRAFT FLIGHT LOGBOOK (기단 운항 기록)
          </Text>
          <Text style={styles.headerMetaLine}>
            등록기호: {registrationNo}
            {aircraftLine ? `  ·  ${aircraftLine}` : ""}
          </Text>
          <Text style={styles.headerMetaLine}>
            기간: {periodLabel ?? "-"}  ·  총 건수: {rows.length}  ·  출력: {printedAt}
          </Text>
        </View>

        {/* 표 */}
        <View style={styles.table}>
          <HeaderRow />
          {rows.length === 0 ? (
            <View style={styles.row}>
              <View style={[styles.cell, { flex: 1 }]}>
                <Text style={styles.emptyMsg}>기록 없음</Text>
              </View>
            </View>
          ) : (
            <>
              {rows.map((r) => (
                <View key={r.id} style={styles.row} wrap={false}>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.date }]}>
                    {r.date || "-"}
                  </Text>
                  <Text
                    style={[styles.cell, styles.cellCenter, { width: COL.sch }]}
                    wrap={false}
                  >
                    {r.scheduleNo || "-"}
                  </Text>
                  <Text
                    style={[styles.cell, styles.cellCenter, { width: COL.callsign }]}
                    wrap={false}
                  >
                    {r.callsign || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.from }]}>
                    {r.from || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.to }]}>
                    {r.to || "-"}
                  </Text>
                  <Text
                    style={[styles.cell, styles.cellCenter, { width: COL.depTime }]}
                    wrap={false}
                  >
                    {`${r.etd || "-"} / ${r.atd || "-"}`}
                  </Text>
                  <Text
                    style={[styles.cell, styles.cellCenter, { width: COL.arrTime }]}
                    wrap={false}
                  >
                    {`${r.eta || "-"} / ${r.ata || "-"}`}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.block }]}>
                    {r.blockTime > 0 ? r.blockTime.toFixed(1) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.air }]}>
                    {r.airTime > 0 ? r.airTime.toFixed(1) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.ldg }]}>
                    {r.landings > 0 ? String(r.landings) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.night }]}>
                    {r.nightTime != null ? r.nightTime.toFixed(1) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.ifr }]}>
                    {r.flightCondition || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.pic }]}>
                    {r.pic || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.sic }]}>
                    {r.sic || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.fuelD }]}>
                    {r.fuelDeparture != null ? String(r.fuelDeparture) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.fuelA }]}>
                    {r.fuelArrival != null ? String(r.fuelArrival) : "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { width: COL.snag }]}>
                    {r.snag || "-"}
                  </Text>
                  <Text style={[styles.cell, styles.cellCenter, { flex: 1 }]}>
                    {r.remarks || "-"}
                  </Text>
                </View>
              ))}
              {/* 합계 행 — Block/Air/LDG 합산 + 연료 합산 */}
              <View style={[styles.row, styles.rowTotal]} wrap={false}>
                <Text
                  style={[
                    styles.cell,
                    styles.cellCenter,
                    { width: COL.date, fontWeight: "bold" },
                  ]}
                >
                  합계
                </Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.sch }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.callsign }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.from }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.to }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.depTime }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.arrTime }]}>-</Text>
                <Text
                  style={[
                    styles.cell,
                    styles.cellCenter,
                    { width: COL.block, fontWeight: "bold" },
                  ]}
                >
                  {sumBlock.toFixed(1)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.cellCenter,
                    { width: COL.air, fontWeight: "bold" },
                  ]}
                >
                  {sumAir.toFixed(1)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.cellCenter,
                    { width: COL.ldg, fontWeight: "bold" },
                  ]}
                >
                  {sumLdg}
                </Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.night }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.ifr }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.pic }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.sic }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.fuelD }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.fuelA }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { width: COL.snag }]}>-</Text>
                <Text style={[styles.cell, styles.cellCenter, { flex: 1 }]}>-</Text>
              </View>
            </>
          )}
        </View>

        {/* 서명 + 푸터 */}
        <View style={styles.signatureRow} wrap={false}>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>정비 책임자 서명</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>운항 책임자 서명</Text>
          </View>
        </View>

        <Text style={styles.footer}>
          © 2026 K-AVIATION · 본 문서는 사내 운영 자료로 외부 유출 시 책임을 동반합니다.
        </Text>
      </Page>
    </Document>
  );
}
