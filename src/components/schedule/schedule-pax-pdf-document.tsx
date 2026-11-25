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
import type { CharterPaxRow, CharterSegment } from "@/lib/pax-charter-legs";
import { translate, type Lang } from "@/lib/i18n";
import { pdfFontFamily } from "@/lib/pdf-font";

// 한글 폰트 등록 — 모듈 로드 시 1회. /public/fonts 의 ttf 를 dev/prod 모두 같은 path 로 fetch.
// @react-pdf/renderer 는 client 환경에서 window.location.origin 기준으로 상대 경로를 절대 URL 로 풀어 fetch.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});

// CJK(한글·가나·한자) 만 글자 단위 split → 좁은 컬럼에서 CJK wrap 회피.
// 영문/숫자/하이픈 단어("SCH-2026-001" 등) 는 단어 통째로 유지 → 작은 폭에서 글자별 wrap 방지.
Font.registerHyphenationCallback((word) => {
  if (/[ㄱ-힝぀-ヿ一-鿿]/.test(word)) return Array.from(word);
  return [word];
});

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

/** 기본(단일편) 양식 props — manifestType 생략 또는 "REGULAR" */
export interface PaxRegularProps {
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
  lang?: Lang;
}

/** 장기전세 양식 props — 연결편 전 구간을 한 장에 담는다 */
export interface PaxCharterProps {
  flightDate: string;
  aircraftId: string;
  /** 전체 경로 체인 — "수원-구미-수원". 양식의 "출발지" 칸에 들어간다(목적지 칸은 비움). */
  routeChain: string;
  /** 비행목적 — 미지정 시 "인원수송(장기전세)" */
  flightPurpose?: string;
  /** 표 단위 구간 묶음 — 표 1개당 최대 2구간 (buildCharterLegs 결과) */
  segmentPairs: CharterSegment[][];
  operatorLabel?: string;
  printedDateKo?: string;
  lang?: Lang;
}

export type SchedulePaxPdfDocumentProps =
  | ({ manifestType?: "REGULAR" } & PaxRegularProps)
  | ({ manifestType: "LONG_TERM_CHARTER" } & PaxCharterProps);

function nowPrintDate(lang: Lang): string {
  const d = new Date();
  return translate(lang, L.printDate, {
    year: d.getFullYear(),
    month: String(d.getMonth() + 1).padStart(2, "0"),
    day: String(d.getDate()).padStart(2, "0"),
  });
}

/** 양식 가독성용 — 최소 row 수 (빈 row 채워 표 모양 유지). REGULAR 전용. */
const MIN_PASSENGER_ROWS = 10;

/** 장기전세 양식은 구간당 9행 고정 */
// 종이 양식의 기본 행 수. 승객이 이보다 많으면 행을 늘린다 — 공항공사 제출 명단에서
// 탑승객이 조용히 빠지면 안 되므로 "고정"이 아니라 "최소"로 취급한다.
const CHARTER_PASSENGER_MIN_ROWS = 9;

// 양식 라벨 — 호출부에서 화면 언어(lang)를 넘긴다. 미지정 시 ko.
const L = {
  title: { key: "schedule.schedule-pax-pdf-document.title" },
  section1: { key: "schedule.schedule-pax-pdf-document.section1" },
  section2Regular: { key: "schedule.schedule-pax-pdf-document.section2Regular" },
  pilot: { key: "schedule.schedule-pax-pdf-document.pilot" },
  purposeDefault: { key: "schedule.schedule-pax-pdf-document.purposeDefault" },
  kind: { key: "schedule.schedule-pax-pdf-document.kind" },
  name: { key: "schedule.schedule-pax-pdf-document.name" },
  birthDate: { key: "schedule.schedule-pax-pdf-document.birthDate" },
  address: { key: "schedule.schedule-pax-pdf-document.address" },
  note: { key: "schedule.schedule-pax-pdf-document.note" },
  crew: { key: "schedule.schedule-pax-pdf-document.crew" },
  passenger: { key: "schedule.schedule-pax-pdf-document.passenger" },
  kindNote: { key: "schedule.schedule-pax-pdf-document.kindNote" },
  consentPurpose: { key: "schedule.schedule-pax-pdf-document.consentPurpose" },
  consentItems: { key: "schedule.schedule-pax-pdf-document.consentItems" },
  consentPeriod: { key: "schedule.schedule-pax-pdf-document.consentPeriod" },
  consentThirdParty: { key: "schedule.schedule-pax-pdf-document.consentThirdParty" },
  consentPurposeValue: { key: "schedule.schedule-pax-pdf-document.consentPurposeValue" },
  consentItemsValue: { key: "schedule.schedule-pax-pdf-document.consentItemsValue" },
  consentPeriodValue: { key: "schedule.schedule-pax-pdf-document.consentPeriodValue" },
  consentThirdPartyValue: { key: "schedule.schedule-pax-pdf-document.consentThirdPartyValue" },
  section3: { key: "schedule.schedule-pax-pdf-document.section3" },
  pledgeLine1: { key: "schedule.schedule-pax-pdf-document.pledgeLine1" },
  pledgeLine2: { key: "schedule.schedule-pax-pdf-document.pledgeLine2" },
  privacyLine1: { key: "schedule.schedule-pax-pdf-document.privacyLine1" },
  privacyLine2: { key: "schedule.schedule-pax-pdf-document.privacyLine2" },
  refuseNote: { key: "schedule.schedule-pax-pdf-document.refuseNote" },
  traineeNote: { key: "schedule.schedule-pax-pdf-document.traineeNote" },
  operatorName: { key: "schedule.schedule-pax-pdf-document.operatorName" },
  ownerOrPic: { key: "schedule.schedule-pax-pdf-document.ownerOrPic" },
  seal: { key: "schedule.schedule-pax-pdf-document.seal" },
  section4: { key: "schedule.schedule-pax-pdf-document.section4" },
  confirmText: { key: "schedule.schedule-pax-pdf-document.confirmText" },
  dateBlank: { key: "schedule.schedule-pax-pdf-document.dateBlank" },
  confirmer: { key: "schedule.schedule-pax-pdf-document.confirmer" },
  affiliationLabel: { key: "schedule.schedule-pax-pdf-document.affiliationLabel" },
  nameLabel: { key: "schedule.schedule-pax-pdf-document.nameLabel" },
  operatorDefault: { key: "schedule.schedule-pax-pdf-document.operatorDefault" },
  printDate: { key: "schedule.schedule-pax-pdf-document.printDate" },
  section2: { key: "schedule.schedule-pax-pdf-document.section2" },
  date: { key: "schedule.schedule-pax-pdf-document.date" },
  registration: { key: "schedule.schedule-pax-pdf-document.registration" },
  departure: { key: "schedule.schedule-pax-pdf-document.departure" },
  destination: { key: "schedule.schedule-pax-pdf-document.destination" },
  purpose: { key: "schedule.schedule-pax-pdf-document.purpose" },
  no: { key: "schedule.schedule-pax-pdf-document.no" },
  segment: { key: "schedule.schedule-pax-pdf-document.segment" },
  baggage: { key: "schedule.schedule-pax-pdf-document.baggage" },
  baggageUnit: { key: "schedule.schedule-pax-pdf-document.baggageUnit" },
  purposeCharter: { key: "schedule.schedule-pax-pdf-document.purposeCharter" },
} as const;
function tr(lang: Lang, key: keyof typeof L): string {
  return translate(lang, L[key]);
}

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
  pageNo: {
    position: "absolute",
    bottom: 20,
    left: 42,
    right: 42,
    textAlign: "center",
    fontSize: 9,
    color: C.black,
  },
});

// 쪽 번호 — 공항공사 제출 서류라 여러 장이 섞였을 때 순서를 알 수 있어야 한다.
// fixed 로 모든 페이지에 렌더. 1장짜리에서도 "1/1" 이 찍힌다(제출물 일관성).
function PageNumber() {
  return (
    <Text
      style={styles.pageNo}
      fixed
      render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
    />
  );
}

// 표의 각 행(styles.row)에는 wrap={false} 를 붙인다. 없으면 페이지 경계에서 행이
// 셀 단위로 쪼개져 첫 셀만 하단 여백 밖으로 밀려나고 나머지 셀이 다음 페이지로 흩어진다.

/** Section 1 — 비행계획 (6 동일 column) */
function FlightPlanTable(props: PaxRegularProps & { lang: Lang }) {
  const { lang } = props;
  const headers = [
    tr(lang, "date"),
    tr(lang, "registration"),
    tr(lang, "departure"),
    tr(lang, "destination"),
    tr(lang, "pilot"),
    tr(lang, "purpose"),
  ];
  const values = [
    props.flightDate || "-",
    props.aircraftId || "-",
    props.departure || "-",
    props.arrival || "-",
    props.pilotName || "-",
    props.flightPurpose ?? tr(lang, "purposeDefault"),
  ];
  return (
    <View style={styles.table}>
      <View style={styles.row} wrap={false}>
        {headers.map((h) => (
          <View key={h} style={[styles.cell, styles.thYellow, { flex: 1 }]}>
            <Text>{h}</Text>
          </View>
        ))}
      </View>
      <View style={styles.row} wrap={false}>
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

function PassengerTableHeader({ lang }: { lang: Lang }) {
  return (
    <View style={styles.row} wrap={false}>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.kind }]}>
        <Text>{tr(lang, "kind")}</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { flex: 1 }]}>
        <Text>{tr(lang, "name")}</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.birth }]}>
        <Text>{tr(lang, "birthDate")}</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { flex: 1 }]}>
        <Text>{tr(lang, "address")}</Text>
      </View>
      <View style={[styles.cell, styles.thGray, { width: PAX_COL.note }]}>
        <Text>{tr(lang, "note")}</Text>
      </View>
    </View>
  );
}

/** Section 2 — 탑승자 인적사항 (구분 / 성명 / 생년월일 / 주소 / 비고) */
function PassengerTable(props: {
  crewRows: PaxPdfCrew[];
  passengerRows: PaxPdfPassenger[];
  operatorLabel: string;
  lang: Lang;
}) {
  const { crewRows, passengerRows, operatorLabel, lang } = props;
  const totalRows = crewRows.length + passengerRows.length;
  const fillerCount = Math.max(0, MIN_PASSENGER_ROWS - totalRows);
  const W = PAX_COL;

  return (
    <View style={styles.table}>
      <PassengerTableHeader lang={lang} />
      {crewRows.map((c, i) => (
        <View key={`crew-${i}-${c.empNo}`} style={styles.row} wrap={false}>
          <View style={[styles.cell, styles.center, { width: W.kind }]}>
            <Text>{tr(lang, "crew")}</Text>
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
        <View key={`pax-${i}-${p.name}`} style={styles.row} wrap={false}>
          <View style={[styles.cell, styles.center, { width: W.kind }]}>
            <Text>{tr(lang, "passenger")}</Text>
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
        <View key={`filler-${i}`} style={styles.row} wrap={false}>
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
function ConsentTable({ lang }: { lang: Lang }) {
  const headers = [
    tr(lang, "consentPurpose"),
    tr(lang, "consentItems"),
    tr(lang, "consentPeriod"),
    tr(lang, "consentThirdParty"),
  ];
  const values = [
    tr(lang, "consentPurposeValue"),
    tr(lang, "consentItemsValue"),
    tr(lang, "consentPeriodValue"),
    tr(lang, "consentThirdPartyValue"),
  ];
  return (
    // 2행짜리 작은 표 — 헤더와 값이 다른 페이지로 갈리지 않게 통째로 이동시킨다.
    <View style={styles.table} wrap={false}>
      <View style={styles.row} wrap={false}>
        {headers.map((h) => (
          <View key={h} style={[styles.cell, styles.thGray, { flex: 1 }]}>
            <Text>{h}</Text>
          </View>
        ))}
      </View>
      <View style={styles.row} wrap={false}>
        {values.map((v, i) => (
          <View key={i} style={[styles.cell, styles.center, { flex: 1 }]}>
            <Text>{v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// 열 폭 — 장기전세 Section 2. 2단 헤더와 평면 행의 기준 폭을 맞추려면 flex 가 아닌
// 고정 pt 여야 한다 (flex:1 은 부모 잔여폭 기준이라 두 행의 계산 기준이 달라짐).
// 40 + 170 + 65 + 170 + 65 = 510pt (A4 inner 511pt).
const CHARTER_COL = { no: 40, seg: 170, bag: 65 } as const;

/** Section 1 (장기전세) — 비행계획 5열. 조종사 열 없음, 목적지 칸은 양식상 공백. */
function CharterFlightPlanTable(props: {
  flightDate: string;
  aircraftId: string;
  routeChain: string;
  flightPurpose: string;
  lang: Lang;
}) {
  const { lang } = props;
  const headers = [
    tr(lang, "date"),
    tr(lang, "registration"),
    tr(lang, "departure"),
    tr(lang, "destination"),
    tr(lang, "purpose"),
  ];
  return (
    <View style={styles.table}>
      <View style={styles.row} wrap={false}>
        {headers.map((h) => (
          <View key={h} style={[styles.cell, styles.thYellow, { flex: 1 }]}>
            <Text>{h}</Text>
          </View>
        ))}
      </View>
      {/* 값 행 — 출발지·목적지 칸을 병합(flex:2)해 전 구간 경로를 한 칸에 넣는다.
          장기전세는 왕복·다구간이라 출발/도착 한 쌍으로 못 적고 "수원-구미-수원"
          형태의 경로 체인으로 표기하기 때문. 헤더는 5칸 그대로 둔다. */}
      <View style={styles.row} wrap={false}>
        <View style={[styles.cell, styles.center, { flex: 1 }]}>
          <Text>{props.flightDate || "-"}</Text>
        </View>
        <View style={[styles.cell, styles.center, { flex: 1 }]}>
          <Text>{props.aircraftId || "-"}</Text>
        </View>
        <View style={[styles.cell, styles.center, { flex: 2 }]}>
          <Text>{props.routeChain || "-"}</Text>
        </View>
        <View style={[styles.cell, styles.center, { flex: 1 }]}>
          <Text>{props.flightPurpose}</Text>
        </View>
      </View>
    </View>
  );
}

/** Section 2 (장기전세) — 2단 헤더 5열 × 9행 고정. 표 1개당 구간 2개. */
function CharterSegmentTable({
  pair = [],
  lang = "ko",
}: {
  pair?: CharterSegment[];
  lang?: Lang;
}) {
  const W = CHARTER_COL;
  const left = pair[0];
  const right = pair[1];
  const leftRows = left ? left.rows : [];
  const rightRows = right ? right.rows : [];
  const bag = (row: CharterPaxRow | undefined) =>
    row && row.baggageKg !== null ? String(row.baggageKg) : " ";

  return (
    <View style={styles.table}>
      {/* 2단 헤더 상단 — 구분 / 구간 / 수화물 / 구간 / 수화물 */}
      <View style={styles.row} wrap={false}>
        <View style={[styles.cell, styles.thGray, { width: W.no }]}>
          <Text>{tr(lang, "no")}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.seg }]}>
          <Text>{tr(lang, "segment")}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.bag }]}>
          <Text>{tr(lang, "baggage")}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.seg }]}>
          <Text>{tr(lang, "segment")}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.bag }]}>
          <Text>{tr(lang, "baggage")}</Text>
        </View>
      </View>
      {/* 2단 헤더 하단 — 구분 칸은 상단과 병합된 모양(공백), 구간 칸에 구간명 */}
      <View style={styles.row} wrap={false}>
        <View style={[styles.cell, styles.thGray, { width: W.no }]}>
          <Text> </Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.seg }]}>
          <Text>{left ? left.label : " "}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.bag }]}>
          <Text>{tr(lang, "baggageUnit")}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.seg }]}>
          <Text>{right ? right.label : " "}</Text>
        </View>
        <View style={[styles.cell, styles.thGray, { width: W.bag }]}>
          <Text>{tr(lang, "baggageUnit")}</Text>
        </View>
      </View>
      {Array.from({
        length: Math.max(
          CHARTER_PASSENGER_MIN_ROWS,
          leftRows.length,
          rightRows.length,
        ),
      }).map((_, i) => {
        const l = leftRows[i];
        const r = rightRows[i];
        return (
          <View key={`charter-row-${i}`} style={styles.row} wrap={false}>
            <View style={[styles.cell, styles.center, { width: W.no }]}>
              <Text>{i + 1}</Text>
            </View>
            <View style={[styles.cell, styles.center, { width: W.seg }]}>
              <Text>{l ? l.name : " "}</Text>
            </View>
            <View style={[styles.cell, styles.center, { width: W.bag }]}>
              <Text>{bag(l)}</Text>
            </View>
            <View style={[styles.cell, styles.center, { width: W.seg }]}>
              <Text>{r ? r.name : " "}</Text>
            </View>
            <View style={[styles.cell, styles.center, { width: W.bag }]}>
              <Text>{bag(r)}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Section 3·4 — 두 양식 공통(동의표·서약문·확인자). */
function ConsentSections({
  operatorLabel,
  printDate,
  showTraineeNote = false,
  lang,
}: {
  operatorLabel: string;
  printDate: string;
  /** 적색 "교육생 이동지역 통제" 주석 — REGULAR 양식에만 존재 */
  showTraineeNote?: boolean;
  lang: Lang;
}) {
  return (
    <>
      {/* 3. 이동경로 + 개인정보 동의 — 서약문·동의표·서명란은 한 덩어리로 유지 */}
      <View style={styles.section} wrap={false}>
        <Text style={styles.sectionTitle}>{tr(lang, "section3")}</Text>
        <Text style={styles.consent}>{tr(lang, "pledgeLine1")}</Text>
        <Text style={styles.consent}>{tr(lang, "pledgeLine2")}</Text>
        <Text style={[styles.consent, { marginTop: 4 }]}>
          {tr(lang, "privacyLine1")}
        </Text>
        <Text style={styles.consent}>{tr(lang, "privacyLine2")}</Text>
        <View style={{ marginTop: 6 }}>
          <ConsentTable lang={lang} />
        </View>
        <Text style={styles.smallNote9}>{tr(lang, "refuseNote")}</Text>
        {showTraineeNote ? (
          <Text style={styles.redNote}>{tr(lang, "traineeNote")}</Text>
        ) : null}
        <Text style={styles.printDate}>{printDate}</Text>
        <View style={styles.operatorRow}>
          <Text>
            <Text style={{ fontWeight: "bold" }}>{tr(lang, "operatorName")}</Text>
            {operatorLabel}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <Text style={{ fontWeight: "bold" }}>{tr(lang, "ownerOrPic")}</Text>
            <View style={styles.inkBlankWide} />
            <Text>{tr(lang, "seal")}</Text>
          </View>
        </View>
      </View>

      {/* 4. 확인자 — 안내문과 서명란이 갈리지 않게 한 덩어리로 유지 */}
      <View style={styles.section} wrap={false}>
        <Text style={styles.sectionTitle}>{tr(lang, "section4")}</Text>
        <Text style={[styles.consent, { fontSize: 10 }]}>
          {tr(lang, "confirmText")}
        </Text>
        <Text style={[styles.printDate, { marginTop: 6 }]}>
          {tr(lang, "dateBlank")}
        </Text>
        <View style={styles.confirmRow}>
          <Text style={{ fontWeight: "bold", marginRight: 12 }}>
            {tr(lang, "confirmer")}
          </Text>
          <View style={styles.confirmCell}>
            <Text>{tr(lang, "affiliationLabel")}</Text>
            <View style={styles.inkBlankWide} />
          </View>
          <View style={styles.confirmCell}>
            <Text>{tr(lang, "nameLabel")}</Text>
            <View style={styles.inkBlankWide} />
            <Text>{tr(lang, "seal")}</Text>
          </View>
        </View>
      </View>
    </>
  );
}

/** 장기전세(LONG_TERM_CHARTER) 양식 — 연결편 전 구간을 한 장에 담는다. */
function CharterManifestDocument({
  flightDate,
  aircraftId,
  routeChain,
  flightPurpose,
  segmentPairs = [],
  operatorLabel,
  printedDateKo,
  lang = "ko",
}: PaxCharterProps) {
  const printDate = printedDateKo ? printedDateKo : nowPrintDate(lang);
  // 구간이 하나도 없어도 빈 표 1개는 그려 양식 모양을 유지.
  const pairs = segmentPairs.length > 0 ? segmentPairs : [[]];

  return (
    <Document>
      <Page
        size="A4"
        style={[styles.page, { fontFamily: pdfFontFamily(lang) }]}
      >
        <Text style={styles.title}>{tr(lang, "title")}</Text>

        {/* 1. 비행계획 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tr(lang, "section1")}</Text>
          <CharterFlightPlanTable
            flightDate={flightDate}
            aircraftId={aircraftId}
            routeChain={routeChain}
            flightPurpose={
              flightPurpose ? flightPurpose : tr(lang, "purposeCharter")
            }
            lang={lang}
          />
        </View>

        {/* 2. 탑승자 인적사항 — 구간 2개씩 표 반복.
            섹션 아래 여백을 이 View 의 marginBottom 으로 주면, react-pdf 가
            "본문은 들어가지만 여백까지는 안 들어간다"고 판단해 섹션 전체를 다음
            페이지로 밀어 앞 페이지가 거의 비어버린다. 여백은 아래 spacer 로 준다. */}
        <View>
          <Text style={styles.sectionTitle}>{tr(lang, "section2")}</Text>
          {/* 표는 통째로 다음 페이지로 넘긴다 — 표 중간에서 잘리지 않게 */}
          {pairs.map((pair, i) => (
            <View
              key={`pair-${i}`}
              style={i > 0 ? { marginTop: 8 } : undefined}
              wrap={false}
            >
              <CharterSegmentTable pair={pair} lang={lang} />
            </View>
          ))}
        </View>
        <View style={{ height: 14 }} />

        <ConsentSections
          operatorLabel={operatorLabel ?? tr(lang, "operatorDefault")}
          printDate={printDate}
          lang={lang}
        />
        <PageNumber />
      </Page>
    </Document>
  );
}

export function SchedulePaxPdfDocument(props: SchedulePaxPdfDocumentProps) {
  if (props.manifestType === "LONG_TERM_CHARTER") {
    return <CharterManifestDocument {...props} />;
  }

  const lang = props.lang ?? "ko";
  const operatorLabel = props.operatorLabel ?? tr(lang, "operatorDefault");
  const printDate = props.printedDateKo ?? nowPrintDate(lang);

  return (
    <Document>
      <Page
        size="A4"
        style={[styles.page, { fontFamily: pdfFontFamily(lang) }]}
      >
        <Text style={styles.title}>{tr(lang, "title")}</Text>

        {/* 1. 비행계획 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tr(lang, "section1")}</Text>
          <FlightPlanTable {...props} lang={lang} />
        </View>

        {/* 2. 탑승자 인적사항 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tr(lang, "section2Regular")}</Text>
          <PassengerTable
            crewRows={props.crewRows}
            passengerRows={props.passengerRows}
            operatorLabel={operatorLabel}
            lang={lang}
          />
          <Text style={styles.smallNote}>{tr(lang, "kindNote")}</Text>
        </View>

        <ConsentSections
          operatorLabel={operatorLabel}
          printDate={printDate}
          showTraineeNote
          lang={lang}
        />
        <PageNumber />
      </Page>
    </Document>
  );
}
