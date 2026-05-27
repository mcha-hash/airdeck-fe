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

// 한글 폰트 등록 — 모듈 로드 시 1회. /public/fonts 의 ttf 를 dev/prod 모두 같은 path 로 fetch.
// @react-pdf/renderer 는 client 환경에서 window.location.origin 기준으로 상대 경로를 절대 URL 로 풀어 fetch.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});

// 한글 자동 줄바꿈 비활성화 시 단어 단위 wrap 문제 — Hyphenation 콜백을 단일 문자 split 으로 교체.
Font.registerHyphenationCallback((word) => Array.from(word));

export interface PaxPdfCrew {
  empNo: string;
  /** PIC / SIC / MECHANIC / … (대문자) */
  role: string;
  name: string;
  birthDate?: string;
  /** 승무원 주소는 회사명으로 고정 — 양식 관행 */
  affiliation?: string;
}

export interface PaxPdfPassenger {
  name: string;
  birthDate?: string;
  /** 양식의 "주소" — 회사명 (소속 회사) 으로 표기 */
  affiliation?: string;
  note?: string;
}

export interface SchedulePaxPdfDocumentProps {
  flightDate: string;
  aircraftId: string;
  departure: string;
  arrival: string;
  pilotName: string;
  /** 비행목적 — 양식의 "비행목적" 셀. 기본 "인원수송". */
  flightPurpose?: string;
  crewRows: PaxPdfCrew[];
  passengerRows: PaxPdfPassenger[];
  /** "경항공기 업체명" 라인 — 기본값 K-AVIATION 사용 */
  operatorLabel?: string;
  /** 양식 발행 일자 (오늘) — 한국식 표기 yyyy년 mm월 dd일 */
  printedDateKo?: string;
}

function nowKoreanDate(): string {
  const d = new Date();
  return `${d.getFullYear()}년 ${String(d.getMonth() + 1).padStart(2, "0")}월 ${String(d.getDate()).padStart(2, "0")}일`;
}

/** 양식 가독성용 — 최소 row 수 (빈 row 채워 표 모양 유지) */
const MIN_PASSENGER_ROWS = 10;

const C = {
  black: "#000000",
  yellow: "#fff2cc",
  gray: "#f2f2f2",
  red: "#cc0000",
};

// A4 portrait 595pt 폭, 좌우 42pt(=15mm) 패딩 → 표 inner width = 511pt 기준.
// Section 1(6열): 동일 분배 ≈ 85pt 씩 (flex:1).
// Section 2(5열): 구분 70 / 생년월일 110 / 비고 80 고정, 성명·주소 나머지 (flex:1).
// Section 3(4열): 동일 분배 (flex:1).
const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 11,
    paddingTop: 42,
    paddingBottom: 42,
    paddingLeft: 42,
    paddingRight: 42,
    color: C.black,
  },
  title: {
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 20,
    marginBottom: 22,
    letterSpacing: 1,
  },
  section: { marginBottom: 14 },
  sectionTitle: { fontWeight: "bold", fontSize: 12, marginBottom: 5 },
  table: {
    width: "100%",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
  },
  row: { flexDirection: "row" },
  cell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
    paddingVertical: 4,
    paddingHorizontal: 3,
    fontSize: 10,
  },
  thYellow: {
    backgroundColor: C.yellow,
    textAlign: "center",
    fontWeight: "bold",
  },
  thGray: {
    backgroundColor: C.gray,
    textAlign: "center",
    fontWeight: "bold",
  },
  center: { textAlign: "center" },
  consent: {
    fontSize: 9.5,
    marginBottom: 2,
    paddingLeft: 8,
    lineHeight: 1.5,
  },
  smallNote: { fontSize: 8.5, marginTop: 4 },
  smallNote9: { fontSize: 9, marginTop: 4 },
  redNote: {
    fontSize: 9,
    marginTop: 4,
    fontWeight: "bold",
    color: C.red,
  },
  printDate: { textAlign: "center", marginTop: 10, fontSize: 11 },
  operatorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingHorizontal: 4,
    fontSize: 10.5,
  },
  inkBlankWide: {
    borderBottomWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
    width: 90,
    marginHorizontal: 4,
  },
  confirmRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
    fontSize: 10.5,
  },
  confirmCell: { marginHorizontal: 12, flexDirection: "row", alignItems: "flex-end" },
});

/** Section 1 — 비행계획 (6 동일 column) */
function FlightPlanTable(props: SchedulePaxPdfDocumentProps) {
  const headers = ["일자", "등록기호", "출발지", "목적지", "조종사", "비행목적"];
  const values = [
    props.flightDate || "-",
    props.aircraftId || "-",
    props.departure || "-",
    props.arrival || "-",
    props.pilotName || "-",
    props.flightPurpose ?? "인원수송",
  ];
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        {headers.map((h) => (
          <View key={h} style={[styles.cell, styles.thYellow, { flex: 1 }]}>
            <Text>{h}</Text>
          </View>
        ))}
      </View>
      <View style={styles.row}>
        {values.map((v, i) => (
          <View key={i} style={[styles.cell, styles.center, { flex: 1 }]}>
            <Text>{v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// 열 폭 — Section 2 (탑승자 인적사항) 공용 상수. pt 단위 (A4 inner 511pt 기준).
// 성명·주소는 flex:1 로 잔여 폭 균등 분배.
const PAX_COL = { kind: 56, birth: 90, note: 66 } as const;

function PassengerTableHeader() {
  return (
    <View style={styles.row}>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.kind }]}>
        <Text>구분</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { flex: 1 }]}>
        <Text>성명</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.birth }]}>
        <Text>생년월일</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { flex: 1 }]}>
        <Text>주 소</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.note }]}>
        <Text>비고</Text>
      </View>
    </View>
  );
}

/** Section 2 — 탑승자 인적사항 (구분 / 성명 / 생년월일 / 주소 / 비고) */
function PassengerTable(props: {
  crewRows: PaxPdfCrew[];
  passengerRows: PaxPdfPassenger[];
  operatorLabel: string;
}) {
  const { crewRows, passengerRows, operatorLabel } = props;
  const totalRows = crewRows.length + passengerRows.length;
  const fillerCount = Math.max(0, MIN_PASSENGER_ROWS - totalRows);
  const W = PAX_COL;

  return (
    <View style={styles.table}>
      <PassengerTableHeader />
      {crewRows.map((c, i) => (
        <View key={`crew-${i}-${c.empNo}`} style={styles.row}>
          <View style={[styles.cell, styles.center, { width: W.kind }]}>
            <Text>승무원</Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text>{c.name}</Text>
          </View>
          <View style={[styles.cell, styles.center, { width: W.birth }]}>
            <Text>{c.birthDate ?? ""}</Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text>{c.affiliation ?? operatorLabel}</Text>
          </View>
          <View style={[styles.cell, styles.center, { width: W.note }]}>
            <Text>{c.role}</Text>
          </View>
        </View>
      ))}
      {passengerRows.map((p, i) => (
        <View key={`pax-${i}-${p.name}`} style={styles.row}>
          <View style={[styles.cell, styles.center, { width: W.kind }]}>
            <Text>승객</Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text>{p.name}</Text>
          </View>
          <View style={[styles.cell, styles.center, { width: W.birth }]}>
            <Text>{p.birthDate ?? ""}</Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text>{p.affiliation ?? ""}</Text>
          </View>
          <View style={[styles.cell, styles.center, { width: W.note }]}>
            <Text>{p.note ?? ""}</Text>
          </View>
        </View>
      ))}
      {Array.from({ length: fillerCount }).map((_, i) => (
        <View key={`filler-${i}`} style={styles.row}>
          <View style={[styles.cell, { width: W.kind }]}>
            <Text> </Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text> </Text>
          </View>
          <View style={[styles.cell, { width: W.birth }]}>
            <Text> </Text>
          </View>
          <View style={[styles.cell, { flex: 1 }]}>
            <Text> </Text>
          </View>
          <View style={[styles.cell, { width: W.note }]}>
            <Text> </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Section 3 — 개인정보 수집/이용 동의 (4 동일 column) */
function ConsentTable() {
  const headers = [
    "수집, 이용목적",
    "수집항목",
    "보유 및 이용기간",
    "개인정보 제3자 제공여부",
  ];
  const values = ["보호구역 출입", "상기내용과 동일", "1년", "미제공"];
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        {headers.map((h) => (
          <View key={h} style={[styles.cell, styles.thGray, { flex: 1 }]}>
            <Text>{h}</Text>
          </View>
        ))}
      </View>
      <View style={styles.row}>
        {values.map((v, i) => (
          <View key={i} style={[styles.cell, styles.center, { flex: 1 }]}>
            <Text>{v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SchedulePaxPdfDocument(props: SchedulePaxPdfDocumentProps) {
  const operatorLabel = props.operatorLabel ?? "케이에비에이션 ㈜";
  const printDate = props.printedDateKo ?? nowKoreanDate();

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>경항공기 탑승객 명단</Text>

        {/* 1. 비행계획 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. 비행계획</Text>
          <FlightPlanTable {...props} />
        </View>

        {/* 2. 탑승자 인적사항 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. 탑승자(승무원 포함) 인적사항</Text>
          <PassengerTable
            crewRows={props.crewRows}
            passengerRows={props.passengerRows}
            operatorLabel={operatorLabel}
          />
          <Text style={styles.smallNote}>
            ※ 구분: 승무원, 일반탑승객으로 구분(승무원 경우 담당직무 표시)
          </Text>
        </View>

        {/* 3. 이동경로 + 개인정보 동의 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            3. 이동경로(계류장지역 탑승객 이동 및 운송수단):
          </Text>
          <Text style={styles.consent}>
            상기와 같이 경항공기 탑승객(승무원포함) 명단을 제출하며, 항공관련
            법규와
          </Text>
          <Text style={styles.consent}>
            한국공항공사 보안 및 이동지역 관련 규정 등을 준수할 것을 서약합니다.
          </Text>
          <Text style={[styles.consent, { marginTop: 4 }]}>
            또한 상기 개인정보에 관련 사항이 「개인정보보호법」 등 관련 법률에
            따라 아래와 같이
          </Text>
          <Text style={styles.consent}>
            개인정보가 활용됨을 인지하고 이에 동의합니다.
          </Text>
          <View style={{ marginTop: 6 }}>
            <ConsentTable />
          </View>
          <Text style={styles.smallNote9}>
            ※ 상기 개인정보의 제공은 거부할 수 있으며, 거부시 보호구역 출입이
            제한될 수 있습니다.
          </Text>
          <Text style={styles.redNote}>
            ※ 민간항공 운항시 여객과 섞임 방지를 위하여 인솔자 책임아래 교육생
            이동지역 이동을 통제한다.
          </Text>
          <Text style={styles.printDate}>{printDate}</Text>
          <View style={styles.operatorRow}>
            <Text>
              <Text style={{ fontWeight: "bold" }}>경항공기 업체명 : </Text>
              {operatorLabel}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
              <Text style={{ fontWeight: "bold" }}>사업자 또는 기장 : </Text>
              <View style={styles.inkBlankWide} />
              <Text> (인)</Text>
            </View>
          </View>
        </View>

        {/* 4. 확인자 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. 확인자</Text>
          <Text style={[styles.consent, { fontSize: 10 }]}>
            상기 탑승객(승무원 포함) 명단을 확인함.
          </Text>
          <Text style={[styles.printDate, { marginTop: 6 }]}>
            년    월    일
          </Text>
          <View style={styles.confirmRow}>
            <Text style={{ fontWeight: "bold", marginRight: 12 }}>확인자</Text>
            <View style={styles.confirmCell}>
              <Text>소속: </Text>
              <View style={styles.inkBlankWide} />
            </View>
            <View style={styles.confirmCell}>
              <Text>성명: </Text>
              <View style={styles.inkBlankWide} />
              <Text> (인)</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}
