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

// 한글 폰트 등록 — PAX/FPL/W&B/Aircraft Logbook 과 동일 Pretendard ttf 재사용.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});
// CJK(한글) 만 글자 단위 split → 좁은 컬럼에서 한글 wrap 회피.
// 영문/숫자/하이픈 단어("ACH160" 등) 는 단어 통째로 유지.
Font.registerHyphenationCallback((word) => {
  if (/[ㄱ-힝぀-ヿ一-鿿]/.test(word)) return Array.from(word);
  return [word];
});

export interface ExperienceRow {
  id: string;
  /** 운항일 YYYY-MM-DD */
  date: string;
  /** 직무 — "기장" / "부기장" / 그 외 */
  role: string;
  /** 항공기형식 (예: ACH160) */
  aircraftType: string;
  /** 비행시간 — 양식 컨벤션 "H+MM" (예: "0+50") */
  flightTime: string;
  /** 비행방식 — "VFR" / "IFR" */
  flightRule: string;
  /** 비행구간 — "ICAO1/ICAO2" 또는 한글명 */
  route: string;
  /** 이착륙 횟수 */
  landings: number;
}

export interface FlightExperienceCertificatePdfDocumentProps {
  employeeNo: string;
  crewName: string;
  /** 소속 — 디폴트 "케이에비에이션(주)" */
  organization?: string;
  rows: ExperienceRow[];
  /** 기간 라벨 — 예: "2026-02-26 ~ 2026-05-27" */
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
};

// A4 portrait = 595 x 842 pt. 좌우 28pt padding → inner width = 539pt.
// 7컬럼: 합계 380pt + 비행구간 flex (159pt 확보)
const COL = {
  date: 75,
  role: 60,
  type: 80,
  time: 55,
  rule: 55,
  ldg: 55,
} as const;

const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 9,
    paddingTop: 28,
    paddingBottom: 28,
    paddingLeft: 28,
    paddingRight: 28,
    color: C.black,
  },

  // 헤더
  headerBlock: {
    alignItems: "center",
    paddingBottom: 10,
    marginBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: C.black,
    borderStyle: "solid",
  },
  headerBrand: {
    fontSize: 14,
    fontWeight: "bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 6,
    paddingVertical: 6,
    paddingHorizontal: 24,
    marginTop: 4,
  },

  // 메타 셀 (사번 / 성명 / 소속)
  metaTable: {
    width: "100%",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: 16,
  },
  metaRow: { flexDirection: "row" },
  metaLabel: {
    width: 70,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    backgroundColor: C.rowHeader,
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 10,
    fontWeight: "bold",
    textAlign: "center",
  },
  metaValue: {
    flex: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 10,
  },

  // 섹션 제목 ("최근 비행 기록")
  sectionTitle: {
    fontSize: 12,
    fontWeight: "bold",
    textAlign: "center",
    letterSpacing: 3,
    paddingVertical: 6,
    backgroundColor: C.rowHeader,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: -1,
  },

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
  cell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    paddingVertical: 4,
    paddingHorizontal: 3,
    fontSize: 9,
    textAlign: "center",
  },
  cellHeader: { fontWeight: "bold" },

  emptyMsg: {
    fontSize: 10,
    textAlign: "center",
    color: C.muted,
    paddingVertical: 16,
  },

  // 푸터
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    fontSize: 8,
    color: C.muted,
    textAlign: "center",
  },
});

function TableHeader() {
  return (
    <View style={[styles.row, styles.rowHeader]} fixed>
      <Text
        style={[styles.cell, styles.cellHeader, { width: COL.date }]}
        wrap={false}
      >
        년-월-일
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.role }]}>
        직무
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.type }]}>
        항공기형식
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.time }]}>
        비행시간
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.rule }]}>
        비행방식
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { flex: 1 }]}>
        비행구간
      </Text>
      <Text style={[styles.cell, styles.cellHeader, { width: COL.ldg }]}>
        이착륙횟수
      </Text>
    </View>
  );
}

export function FlightExperienceCertificatePdfDocument(
  props: FlightExperienceCertificatePdfDocumentProps,
) {
  const {
    employeeNo,
    crewName,
    organization = "케이에비에이션(주)",
    rows,
    periodLabel,
    printedAt: printedAtProp,
  } = props;
  const printedAt = printedAtProp ?? nowKst();

  return (
    <Document>
      <Page size="A4" orientation="portrait" style={styles.page}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>비 행 경 험 증 명 서</Text>
        </View>

        {/* 사번 / 성명 / 소속 메타 */}
        <View style={styles.metaTable} wrap={false}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>사 번</Text>
            <Text style={styles.metaValue}>{employeeNo || "-"}</Text>
            <Text style={styles.metaLabel}>성 명</Text>
            <Text style={styles.metaValue}>{crewName || "-"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>소 속</Text>
            <Text style={[styles.metaValue, { flex: 3 }]}>{organization}</Text>
          </View>
          {periodLabel ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>기 간</Text>
              <Text style={[styles.metaValue, { flex: 3 }]}>{periodLabel}</Text>
            </View>
          ) : null}
        </View>

        {/* 섹션 제목 */}
        <Text style={styles.sectionTitle}>최 근 비 행 기 록</Text>

        {/* 표 */}
        <View style={styles.table}>
          <TableHeader />
          {rows.length === 0 ? (
            <View style={styles.row}>
              <View style={[styles.cell, { flex: 1 }]}>
                <Text style={styles.emptyMsg}>기록 없음</Text>
              </View>
            </View>
          ) : (
            rows.map((r) => (
              <View key={r.id} style={styles.row} wrap={false}>
                <Text style={[styles.cell, { width: COL.date }]} wrap={false}>
                  {r.date || "-"}
                </Text>
                <Text style={[styles.cell, { width: COL.role }]}>
                  {r.role || "-"}
                </Text>
                <Text style={[styles.cell, { width: COL.type }]}>
                  {r.aircraftType || "-"}
                </Text>
                <Text style={[styles.cell, { width: COL.time }]} wrap={false}>
                  {r.flightTime || "-"}
                </Text>
                <Text style={[styles.cell, { width: COL.rule }]}>
                  {r.flightRule || "-"}
                </Text>
                <Text style={[styles.cell, { flex: 1 }]}>{r.route || "-"}</Text>
                <Text style={[styles.cell, { width: COL.ldg }]}>
                  {String(r.landings)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* 푸터 */}
        <Text
          style={styles.footer}
          render={({ pageNumber, totalPages }) =>
            `출력: ${printedAt}    총 ${rows.length} 건    Page ${pageNumber} / ${totalPages}`
          }
          fixed
        />
      </Page>
    </Document>
  );
}
