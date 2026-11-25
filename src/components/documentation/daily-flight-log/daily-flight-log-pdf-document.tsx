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
import {
  type DailyFlightLog,
  parseStandbyCrew,
  parseDispatcherShifts,
  parseFlightCrewRoster,
} from "@/services/daily-flight-log";

// 한글 폰트 등록 — aircraft-logbook-pdf-document 와 동일 Pretendard ttf 재사용.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});
// CJK 한글만 글자 단위 split → 좁은 컬럼에서 wrap 회피.
Font.registerHyphenationCallback((word) => {
  if (/[ㄱ-힝぀-ヿ一-鿿]/.test(word)) return Array.from(word);
  return [word];
});

export interface DailyFlightLogPdfDocumentProps {
  log: DailyFlightLog;
  /** PDF 출력 시각 — 미지정 시 호출 시점 KST */
  printedAt?: string;
  /** 발간 리비전 번호 — 미지정 시 log.version. 업로드 순번(_1,_2…)과 일치시키기 위해 호출부에서 주입. */
  version?: number;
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
  sectionHeader: "#dddddd",
  cellBg: "#f5f5f5",
};

const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 9,
    paddingTop: 28,
    paddingBottom: 28,
    paddingLeft: 32,
    paddingRight: 32,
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
    fontSize: 20,
    fontWeight: "bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: "bold",
    paddingVertical: 4,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#cccccc",
    borderStyle: "solid",
    marginBottom: 5,
  },
  headerMeta: {
    fontSize: 9,
    textAlign: "center",
    marginTop: 2,
    color: C.muted,
  },
  headerMetaBold: {
    fontSize: 9,
    textAlign: "center",
    marginTop: 2,
    fontWeight: "bold",
  },

  // 섹션 공통
  sectionBlock: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 9,
    fontWeight: "bold",
    backgroundColor: C.sectionHeader,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
  },
  sectionBody: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    padding: 6,
  },

  // 그리드 행 (2컬럼 / 4컬럼)
  row2: {
    flexDirection: "row",
    marginBottom: 4,
  },
  col2: {
    flex: 1,
  },

  // 필드 라벨 + 값
  fieldLabel: {
    fontSize: 8,
    fontWeight: "bold",
    color: C.muted,
    marginBottom: 1,
    textTransform: "uppercase",
  },
  fieldValue: {
    fontSize: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#cccccc",
    borderStyle: "solid",
    paddingBottom: 2,
    minHeight: 14,
  },

  // 운항실적 표
  statTable: {
    width: "100%",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: 4,
  },
  statRow: { flexDirection: "row" },
  statCell: {
    flex: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    paddingVertical: 3,
    paddingHorizontal: 4,
  },
  statCellHeader: {
    backgroundColor: C.sectionHeader,
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
  },
  statCellValue: {
    fontSize: 10,
    fontWeight: "bold",
    textAlign: "center",
  },

  // 교대조 / 편조 미니 테이블
  miniTable: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.borderSoft,
    borderStyle: "solid",
    marginTop: 2,
  },
  miniRow: { flexDirection: "row" },
  miniCell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.borderSoft,
    borderStyle: "solid",
    paddingVertical: 2,
    paddingHorizontal: 4,
    fontSize: 8,
  },
  miniCellHeader: {
    backgroundColor: C.cellBg,
    fontWeight: "bold",
  },

  // 텍스트 영역 박스
  textBox: {
    fontSize: 9,
    borderWidth: 1,
    borderColor: "#cccccc",
    borderStyle: "solid",
    padding: 5,
    minHeight: 36,
    backgroundColor: C.cellBg,
  },
  textBoxNil: {
    fontSize: 9,
    color: C.muted,
  },

  // 구분선
  separator: {
    borderBottomWidth: 1,
    borderBottomColor: "#cccccc",
    borderStyle: "solid",
    marginVertical: 4,
  },

  // 서명란
  signatureRow: {
    flexDirection: "row",
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.borderSoft,
    borderStyle: "solid",
  },
  signatureBox: {
    flex: 1,
    marginHorizontal: 10,
    alignItems: "center",
  },
  signatureLine: {
    borderBottomWidth: 1,
    borderBottomColor: C.black,
    borderStyle: "solid",
    width: "100%",
    height: 28,
  },
  signatureTitle: {
    fontSize: 8,
    fontWeight: "bold",
    marginTop: 3,
    textAlign: "center",
  },
  signatureSubLabel: {
    fontSize: 7,
    color: C.muted,
    textAlign: "center",
    marginTop: 1,
  },

  // 푸터
  footer: {
    marginTop: 10,
    fontSize: 7,
    color: C.muted,
    textAlign: "center",
  },
});

/** 값이 없으면 "NIL" */
function val(v?: string | number | null): string {
  if (v === null || v === undefined || v === "") return "NIL";
  return String(v);
}

/** 섹션 제목 헤더 */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text>{children as string}</Text>
    </View>
  );
}

/** 단순 텍스트 영역 박스 */
function TextBox({ value }: { value?: string | null }) {
  const isEmpty = !value || value.trim().length === 0;
  return (
    <View style={styles.textBox}>
      <Text style={isEmpty ? styles.textBoxNil : undefined}>
        {isEmpty ? "NIL" : value}
      </Text>
    </View>
  );
}

/** 교대조 미니 테이블 (교대 / 시간 / 담당자) */
function DispatcherShiftsTable({ raw }: { raw?: string | null }) {
  const rows = parseDispatcherShifts(raw);
  if (rows.length === 0) {
    return <Text style={styles.fieldValue}>NIL</Text>;
  }
  return (
    <View style={styles.miniTable}>
      <View style={styles.miniRow}>
        <Text style={[styles.miniCell, styles.miniCellHeader, { width: 50 }]}>교대</Text>
        <Text style={[styles.miniCell, styles.miniCellHeader, { width: 90 }]}>시간</Text>
        <Text style={[styles.miniCell, styles.miniCellHeader, { flex: 1 }]}>담당자</Text>
      </View>
      {rows.map((r, i) => (
        <View style={styles.miniRow} key={i}>
          <Text style={[styles.miniCell, { width: 50 }]}>{val(r.shift)}</Text>
          <Text style={[styles.miniCell, { width: 90 }]}>{val(r.timeRange)}</Text>
          <Text style={[styles.miniCell, { flex: 1 }]}>{val(r.name)}</Text>
        </View>
      ))}
    </View>
  );
}

/** 편조 미니 테이블 (구분 / 승무원) */
function FlightCrewRosterTable({ raw }: { raw?: string | null }) {
  const rows = parseFlightCrewRoster(raw);
  if (rows.length === 0) {
    return <Text style={styles.fieldValue}>NIL</Text>;
  }
  return (
    <View style={styles.miniTable}>
      <View style={styles.miniRow}>
        <Text style={[styles.miniCell, styles.miniCellHeader, { width: 90 }]}>구분</Text>
        <Text style={[styles.miniCell, styles.miniCellHeader, { flex: 1 }]}>승무원</Text>
      </View>
      {rows.map((r, i) => (
        <View style={styles.miniRow} key={i}>
          <Text style={[styles.miniCell, { width: 90 }]}>{val(r.category)}</Text>
          <Text style={[styles.miniCell, { flex: 1 }]}>{val(r.crew)}</Text>
        </View>
      ))}
    </View>
  );
}

export function DailyFlightLogPdfDocument({
  log,
  printedAt: printedAtProp,
  version,
}: DailyFlightLogPdfDocumentProps) {
  const printedAt = printedAtProp ?? nowKst();
  const displayVersion = version ?? log.version;

  return (
    <Document>
      <Page size="A4" orientation="portrait" style={styles.page}>
        {/* ── 헤더 ── */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>
            DAILY FLIGHT LOG (일일 운항 일지)
          </Text>
          <Text style={styles.headerMetaBold}>
            Date: {val(log.logDate)}
          </Text>
          <Text style={styles.headerMeta}>
            ID: {val(log.id)}  ·  Ver: {displayVersion ?? "-"}  ·  출력: {printedAt}
          </Text>
          <Text style={styles.headerMeta}>
            작성: {val(log.createdBy)}  ·  수정: {val(log.updatedBy)}
          </Text>
        </View>

        {/* ── 1. 근무자 정보 ── */}
        <View style={styles.sectionBlock} wrap={false}>
          <SectionTitle>1. 근무자 정보 (Duty Personnel)</SectionTitle>
          <View style={styles.sectionBody}>
            <View style={styles.row2}>
              <View style={[styles.col2, { paddingRight: 8 }]}>
                <Text style={styles.fieldLabel}>당직 디스패처 (Duty Dispatcher)</Text>
                <Text style={styles.fieldValue}>{val(log.dutyDispatcher)}</Text>
              </View>
              <View style={styles.col2}>
                <Text style={styles.fieldLabel}>당직 매니저 (Duty Manager)</Text>
                <Text style={styles.fieldValue}>{val(log.dutyManager)}</Text>
              </View>
            </View>
            <View style={{ marginTop: 4 }}>
              <Text style={styles.fieldLabel}>대기 승무원 (Standby Crew)</Text>
              <Text style={styles.fieldValue}>
                {val(parseStandbyCrew(log.standbyCrew))}
              </Text>
            </View>
            <View style={{ marginTop: 4 }}>
              <Text style={styles.fieldLabel}>운항관리사 교대조 (Dispatcher Shifts)</Text>
              <DispatcherShiftsTable raw={log.dispatcherShifts} />
            </View>
            <View style={{ marginTop: 4 }}>
              <Text style={styles.fieldLabel}>운항승무원 편조 (Flight Crew Roster)</Text>
              <FlightCrewRosterTable raw={log.flightCrewRoster} />
            </View>
          </View>
        </View>

        {/* ── 2. 운항 실적 ── */}
        <View style={styles.sectionBlock} wrap={false}>
          <SectionTitle>2. 운항 실적 (Flight Statistics)</SectionTitle>
          <View style={styles.sectionBody}>
            {/* 집계 표 */}
            <View style={styles.statTable}>
              {/* 헤더 행 */}
              <View style={styles.statRow}>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>총 편수{"\n"}Total</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>완료{"\n"}Completed</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>취소{"\n"}Cancelled</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>지연{"\n"}Delayed</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>비행시간(m){"\n"}Flight Time</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>승객(PAX){"\n"}Passengers</Text>
                </View>
                <View style={[styles.statCell, styles.statCellHeader]}>
                  <Text>연료(kg){"\n"}Fuel</Text>
                </View>
              </View>
              {/* 값 행 */}
              <View style={styles.statRow}>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.totalFlights)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.completedFlights)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.cancelledFlights)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.delayedFlights)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.totalFlightTime)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.totalPassengers)}</Text>
                </View>
                <View style={[styles.statCell]}>
                  <Text style={styles.statCellValue}>{val(log.totalFuelConsumed)}</Text>
                </View>
              </View>
            </View>
            {/* 노선별 특이사항 */}
            <View style={styles.row2}>
              <View style={[styles.col2, { paddingRight: 4 }]}>
                <Text style={styles.fieldLabel}>정기 노선 (Regular)</Text>
                <TextBox value={log.regularRouteNotes} />
              </View>
              <View style={[styles.col2, { paddingRight: 4 }]}>
                <Text style={styles.fieldLabel}>훈련·심사 (Training/Check)</Text>
                <TextBox value={log.trainingCheckNotes} />
              </View>
              <View style={styles.col2}>
                <Text style={styles.fieldLabel}>전세 운항 (Charter)</Text>
                <TextBox value={log.charterNotes} />
              </View>
            </View>
            {/* 그 외 특이사항 */}
            <View style={{ marginTop: 4 }}>
              <Text style={styles.fieldLabel}>그 외 특이사항 (Other Notes)</Text>
              <TextBox value={log.issues} />
            </View>
          </View>
        </View>

        {/* ── 3. 기상 ── */}
        <View style={styles.sectionBlock} wrap={false}>
          <SectionTitle>3. 기상 (Weather)</SectionTitle>
          <View style={styles.sectionBody}>
            <View style={styles.row2}>
              <View style={[styles.col2, { paddingRight: 6 }]}>
                <Text style={styles.fieldLabel}>출발지 기상 (Departure)</Text>
                <TextBox value={log.departureWeather ?? log.weatherSummary} />
              </View>
              <View style={styles.col2}>
                <Text style={styles.fieldLabel}>목적지·항로 기상 (Enroute / Destination)</Text>
                <TextBox value={log.enrouteDestWeather} />
              </View>
            </View>
          </View>
        </View>

        {/* ── 4. NOTAM ── */}
        <View style={styles.sectionBlock} wrap={false}>
          <SectionTitle>4. NOTAM</SectionTitle>
          <View style={styles.sectionBody}>
            <TextBox value={log.notamInfo} />
          </View>
        </View>

        {/* ── 5. 비고 / 인수인계 ── */}
        <View style={styles.sectionBlock} wrap={false}>
          <SectionTitle>5. 비고 및 인수인계 (Remarks / Handover)</SectionTitle>
          <View style={styles.sectionBody}>
            <View style={{ marginBottom: 6 }}>
              <Text style={styles.fieldLabel}>비고 (Remarks)</Text>
              <TextBox value={log.remarks} />
            </View>
            <View>
              <Text style={styles.fieldLabel}>인수인계 메모 (Handover Notes)</Text>
              <TextBox value={log.handoverNotes} />
            </View>
          </View>
        </View>

        {/* ── 서명란 ── */}
        <View style={styles.signatureRow} wrap={false}>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureTitle}>Prepared By</Text>
            <Text style={styles.signatureSubLabel}>(Dispatcher / Crew)</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureTitle}>Reviewed By</Text>
            <Text style={styles.signatureSubLabel}>(Chief Dispatcher / Operations)</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureTitle}>Approved By</Text>
            <Text style={styles.signatureSubLabel}>(Director of Flight Ops)</Text>
          </View>
        </View>

        {/* ── 하단 주의문구 ── */}
        <Text style={styles.footer}>
          본 문서는 K-Aviation의 자산이며 대외비로 관리되어야 합니다. (CONFIDENTIAL - FOR INTERNAL USE ONLY)
          {"\n"}© 2026 K-AVIATION · All rights reserved.
        </Text>
      </Page>
    </Document>
  );
}
