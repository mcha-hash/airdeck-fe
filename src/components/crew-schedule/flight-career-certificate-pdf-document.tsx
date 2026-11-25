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

// 한글 폰트 등록 — Pretendard. 모듈 load 시 1회만 등록되며 중복 호출 무해.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});
Font.registerHyphenationCallback((word) => {
  if (/[ㄱ-힝぀-ヿ一-鿿]/.test(word)) return Array.from(word);
  return [word];
});

// ─── Row 인터페이스 ────────────────────────────────────────────────────
// 항공안전법 시행규칙 별지 양식 기준. 시간 단위는 모두 분(minute) 정수.
// PDF 에서 fmtMin() 으로 "H:MM" 변환.
export interface CareerExperienceRow {
  id: string;
  /** YYYY.MM.DD */
  date: string;
  /** 항공기 형식 (예: ACH160) */
  aircraftType: string;
  /** 착륙 횟수 */
  landings: number;

  // ── 비행임무별 비행시간 (단위: 분) ───────────────────────────────
  /** 기장 */
  pic: number;
  /** 부조종사 — 기장 감독하의 조종행위 */
  picSupervised: number;
  /** 부조종사 — 기장외의 조종사 */
  sicNonPic: number;
  /** 교관조종사 */
  instructor: number;
  /** 학생조종사 */
  student: number;
  /** 항공기관사 */
  fe: number;
  // 소계는 PDF 에서 위 6 항목 합으로 계산.

  // ── 비행종류별 비행시간 (단위: 분) ───────────────────────────────
  // 주간 / 야간 × 시계비행 / 야외비행 × 기장 / 기장외의 조종사
  dayVfrPic: number;
  dayVfrSic: number;
  dayCcPic: number;
  dayCcSic: number;
  nightVfrPic: number;
  nightVfrSic: number;
  nightCcPic: number;
  nightCcSic: number;

  // ── 계기비행 (단위: 분) ─────────────────────────────────────────
  ifrActual: number;
  ifrSimulated: number;

  /** 기타 / 비고 */
  remarks: string;
}

export interface FlightCareerCertificatePdfDocumentProps {
  employeeNo: string;
  crewName: string;
  /** 소속 — 디폴트 "운항승무팀" */
  organization?: string;
  /** 생년월일 YYYY-MM-DD 또는 YYYY.MM.DD */
  birthDate?: string;
  /** 양식 4번 — 일련번호 */
  serialNo?: string | number;
  rows: CareerExperienceRow[];
  /** PDF 출력 시각 — 미지정 시 호출 시점 KST */
  printedAt?: string;
}

// ─── 포맷 헬퍼 ────────────────────────────────────────────────────────

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

/** 분(minute) → "H:MM" 포맷. 0 이하는 "0:00". */
function fmtMin(m: number): string {
  if (m <= 0) return "0:00";
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}:${String(mm).padStart(2, "0")}`;
}

/** birthDate("1968-02-06" or "1968.02.06") → "1968.02.06" */
function formatBirthDate(birthDate: string | undefined): string {
  if (!birthDate) return "-";
  return birthDate.replace(/-/g, ".");
}

/** birthDate → "YYMMDD - XXXXXXX" (주민번호 뒷자리 마스킹) */
function maskRrn(birthDate: string | undefined): string {
  if (!birthDate) return "-";
  const ymd = birthDate.replace(/[-.]/g, "");
  if (ymd.length < 8) return "-";
  const yy = ymd.slice(2, 4);
  const mm = ymd.slice(4, 6);
  const dd = ymd.slice(6, 8);
  return `${yy}${mm}${dd} - XXXXXXX`;
}

// ─── 레이아웃 상수 ────────────────────────────────────────────────────
// A4 landscape inner width = 842 - 28*2 = 786pt.
// 종류별이 4 단계 헤더라 row 높이의 4배로 외부 헤더 영역을 잡음.

const ROW_H = 16;
const HEADER_H = ROW_H * 4; // 64pt (종류별이 4 level 깊이라 모든 area 공통 높이)

// leaf 컬럼 너비 (단위 pt) — A4 landscape inner=806pt(padding 18) 에 거의 정확히 fit.
// 합 = 144 + 258 + 264 + 72 + 68 = 806.
const COL = {
  // 좌측 fixed (3) — 합 144
  date: 60,
  aircraftType: 48,
  landings: 36,
  // 비행임무별 (7 leaf) — 합 258
  pic: 36,
  picSup: 42,
  sicOther: 38,
  instructor: 32,
  student: 32,
  fe: 36,
  subtotal: 42,
  // 비행종류별 (8 leaf) — 합 264 (각 sub group 66 × 4 = 264)
  dayVfrPic: 30,
  dayVfrSic: 36,
  dayCcPic: 30,
  dayCcSic: 36,
  nightVfrPic: 30,
  nightVfrSic: 36,
  nightCcPic: 30,
  nightCcSic: 36,
  // 계기비행 (2 leaf) — 합 72
  ifrActual: 36,
  ifrSim: 36,
  // 기타 (1)
  other: 68,
} as const;

const DUTY_W =
  COL.pic +
  COL.picSup +
  COL.sicOther +
  COL.instructor +
  COL.student +
  COL.fe +
  COL.subtotal; // 234
const SIC_GROUP_W = COL.picSup + COL.sicOther; // 72
const DAY_VFR_W = COL.dayVfrPic + COL.dayVfrSic; // 60
const DAY_CC_W = COL.dayCcPic + COL.dayCcSic; // 60
const DAY_W = DAY_VFR_W + DAY_CC_W; // 120
const NIGHT_VFR_W = COL.nightVfrPic + COL.nightVfrSic; // 60
const NIGHT_CC_W = COL.nightCcPic + COL.nightCcSic; // 60
const NIGHT_W = NIGHT_VFR_W + NIGHT_CC_W; // 120
const TYPE_W = DAY_W + NIGHT_W; // 240
const IFR_W = COL.ifrActual + COL.ifrSim; // 64

const C = {
  black: "#000000",
  border: "#000000",
  muted: "#666666",
  rowHeader: "#eeeeee",
  rowTotal: "#f5f5f5",
};

const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 6,
    paddingTop: 20,
    paddingBottom: 24,
    paddingLeft: 18,
    paddingRight: 18,
    color: C.black,
  },

  // 제목
  titleBar: {
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: "bold",
    letterSpacing: 4,
    textAlign: "center",
  },

  // 상단 메타 (1.성명 2.소속 3.생년월일 4.일련번호)
  metaBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 6,
    fontSize: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  metaItem: {
    fontSize: 8,
    marginRight: 18,
  },
  metaLabel: {
    fontWeight: "bold",
  },

  // 표
  table: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
  },
  row: { flexDirection: "row" },
  col: { flexDirection: "column" },

  cell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    padding: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cellHead: {
    backgroundColor: C.rowHeader,
  },
  cellTotal: {
    backgroundColor: C.rowTotal,
  },

  // 푸터
  noticeLine: {
    marginTop: 6,
    fontSize: 8,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 4,
  },
  issueBlock: {
    marginTop: 12,
    alignItems: "center",
  },
  issueDate: {
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  issueOrg: {
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 2,
    marginTop: 4,
  },

  printedFooter: {
    position: "absolute",
    bottom: 12,
    left: 18,
    right: 18,
    fontSize: 6.5,
    color: C.muted,
    textAlign: "center",
  },

  emptyMsg: {
    fontSize: 9,
    textAlign: "center",
    color: C.muted,
    paddingVertical: 16,
  },
});

// ─── Cell helpers ─────────────────────────────────────────────────────

function HeadCell({
  w,
  h,
  children,
  size = 6,
}: {
  w: number;
  h: number;
  children: React.ReactNode;
  size?: number;
}) {
  return (
    <View style={[styles.cell, styles.cellHead, { width: w, height: h }]}>
      <Text
        style={{
          fontSize: size,
          fontWeight: "bold",
          textAlign: "center",
        }}
      >
        {children}
      </Text>
    </View>
  );
}

function DataCell({
  w,
  children,
  total,
  bold,
}: {
  w: number;
  children?: React.ReactNode;
  total?: boolean;
  bold?: boolean;
}) {
  return (
    <View
      style={[
        styles.cell,
        { width: w, height: ROW_H },
        total ? styles.cellTotal : {},
      ]}
    >
      <Text
        style={{
          fontSize: 6,
          fontWeight: bold ? "bold" : "normal",
          textAlign: "center",
        }}
      >
        {children ?? ""}
      </Text>
    </View>
  );
}

// ─── 헤더 영역별 ──────────────────────────────────────────────────────

function DutyHeader() {
  return (
    <View style={[styles.col, { width: DUTY_W }]}>
      {/* top: "비행임무별 비행시간" — ROW_H */}
      <HeadCell w={DUTY_W} h={ROW_H} size={7}>
        비행임무별 비행시간
      </HeadCell>
      {/* body: ROW_H * 3 */}
      <View style={[styles.row, { height: ROW_H * 3 }]}>
        <HeadCell w={COL.pic} h={ROW_H * 3}>
          기장
        </HeadCell>
        {/* 부조종사 sub-group: header ROW_H*2 + leaf ROW_H */}
        <View style={[styles.col, { width: SIC_GROUP_W }]}>
          <HeadCell w={SIC_GROUP_W} h={ROW_H * 2}>
            부조종사
          </HeadCell>
          <View style={[styles.row, { height: ROW_H }]}>
            <HeadCell w={COL.picSup} h={ROW_H}>
              {"기장 감독하의\n조종행위"}
            </HeadCell>
            <HeadCell w={COL.sicOther} h={ROW_H}>
              {"기장외의\n조종사"}
            </HeadCell>
          </View>
        </View>
        <HeadCell w={COL.instructor} h={ROW_H * 3}>
          {"교관\n조종사"}
        </HeadCell>
        <HeadCell w={COL.student} h={ROW_H * 3}>
          {"학생\n조종사"}
        </HeadCell>
        <HeadCell w={COL.fe} h={ROW_H * 3}>
          {"항공\n기관사"}
        </HeadCell>
        <HeadCell w={COL.subtotal} h={ROW_H * 3}>
          소계
        </HeadCell>
      </View>
    </View>
  );
}

function TimeOfDayGroup({
  groupW,
  vfrW,
  ccW,
  vfrPicW,
  vfrSicW,
  ccPicW,
  ccSicW,
  groupLabel,
}: {
  groupW: number;
  vfrW: number;
  ccW: number;
  vfrPicW: number;
  vfrSicW: number;
  ccPicW: number;
  ccSicW: number;
  groupLabel: string;
}) {
  return (
    <View style={[styles.col, { width: groupW }]}>
      <HeadCell w={groupW} h={ROW_H}>
        {groupLabel}
      </HeadCell>
      <View style={[styles.row, { height: ROW_H * 2 }]}>
        {/* 시계비행 */}
        <View style={[styles.col, { width: vfrW }]}>
          <HeadCell w={vfrW} h={ROW_H}>
            시계비행
          </HeadCell>
          <View style={[styles.row, { height: ROW_H }]}>
            <HeadCell w={vfrPicW} h={ROW_H}>
              기장
            </HeadCell>
            <HeadCell w={vfrSicW} h={ROW_H}>
              {"기장외의\n조종사"}
            </HeadCell>
          </View>
        </View>
        {/* 야외비행 */}
        <View style={[styles.col, { width: ccW }]}>
          <HeadCell w={ccW} h={ROW_H}>
            야외비행
          </HeadCell>
          <View style={[styles.row, { height: ROW_H }]}>
            <HeadCell w={ccPicW} h={ROW_H}>
              기장
            </HeadCell>
            <HeadCell w={ccSicW} h={ROW_H}>
              {"기장외의\n조종사"}
            </HeadCell>
          </View>
        </View>
      </View>
    </View>
  );
}

function TypeHeader() {
  return (
    <View style={[styles.col, { width: TYPE_W }]}>
      <HeadCell w={TYPE_W} h={ROW_H} size={7}>
        비행종류별 비행시간
      </HeadCell>
      <View style={[styles.row, { height: ROW_H * 3 }]}>
        <TimeOfDayGroup
          groupW={DAY_W}
          vfrW={DAY_VFR_W}
          ccW={DAY_CC_W}
          vfrPicW={COL.dayVfrPic}
          vfrSicW={COL.dayVfrSic}
          ccPicW={COL.dayCcPic}
          ccSicW={COL.dayCcSic}
          groupLabel="주간비행"
        />
        <TimeOfDayGroup
          groupW={NIGHT_W}
          vfrW={NIGHT_VFR_W}
          ccW={NIGHT_CC_W}
          vfrPicW={COL.nightVfrPic}
          vfrSicW={COL.nightVfrSic}
          ccPicW={COL.nightCcPic}
          ccSicW={COL.nightCcSic}
          groupLabel="야간비행"
        />
      </View>
    </View>
  );
}

function IfrHeader() {
  return (
    <View style={[styles.col, { width: IFR_W }]}>
      <HeadCell w={IFR_W} h={ROW_H} size={7}>
        계기비행
      </HeadCell>
      <View style={[styles.row, { height: ROW_H * 3 }]}>
        <HeadCell w={COL.ifrActual} h={ROW_H * 3}>
          {"실제\n비행"}
        </HeadCell>
        <HeadCell w={COL.ifrSim} h={ROW_H * 3}>
          {"모의\n비행"}
        </HeadCell>
      </View>
    </View>
  );
}

function TableHeader() {
  return (
    <View style={styles.row} wrap={false}>
      <HeadCell w={COL.date} h={HEADER_H} size={7}>
        일자
      </HeadCell>
      <HeadCell w={COL.aircraftType} h={HEADER_H} size={7}>
        {"항공기\n형식"}
      </HeadCell>
      <HeadCell w={COL.landings} h={HEADER_H} size={7}>
        {"착륙\n횟수"}
      </HeadCell>
      <DutyHeader />
      <TypeHeader />
      <IfrHeader />
      <HeadCell w={COL.other} h={HEADER_H} size={7}>
        기타
      </HeadCell>
    </View>
  );
}

// ─── 데이터 / 합계 행 ─────────────────────────────────────────────────

function DataRow({ r }: { r: CareerExperienceRow }) {
  const subtotal =
    r.pic +
    r.picSupervised +
    r.sicNonPic +
    r.instructor +
    r.student +
    r.fe;
  return (
    <View style={styles.row} wrap={false}>
      <DataCell w={COL.date}>{r.date || "-"}</DataCell>
      <DataCell w={COL.aircraftType}>{r.aircraftType || "-"}</DataCell>
      <DataCell w={COL.landings}>
        {r.landings > 0 ? String(r.landings) : "0"}
      </DataCell>
      <DataCell w={COL.pic}>{fmtMin(r.pic)}</DataCell>
      <DataCell w={COL.picSup}>{fmtMin(r.picSupervised)}</DataCell>
      <DataCell w={COL.sicOther}>{fmtMin(r.sicNonPic)}</DataCell>
      <DataCell w={COL.instructor}>{fmtMin(r.instructor)}</DataCell>
      <DataCell w={COL.student}>{fmtMin(r.student)}</DataCell>
      <DataCell w={COL.fe}>{fmtMin(r.fe)}</DataCell>
      <DataCell w={COL.subtotal} bold>
        {fmtMin(subtotal)}
      </DataCell>
      <DataCell w={COL.dayVfrPic}>{fmtMin(r.dayVfrPic)}</DataCell>
      <DataCell w={COL.dayVfrSic}>{fmtMin(r.dayVfrSic)}</DataCell>
      <DataCell w={COL.dayCcPic}>{fmtMin(r.dayCcPic)}</DataCell>
      <DataCell w={COL.dayCcSic}>{fmtMin(r.dayCcSic)}</DataCell>
      <DataCell w={COL.nightVfrPic}>{fmtMin(r.nightVfrPic)}</DataCell>
      <DataCell w={COL.nightVfrSic}>{fmtMin(r.nightVfrSic)}</DataCell>
      <DataCell w={COL.nightCcPic}>{fmtMin(r.nightCcPic)}</DataCell>
      <DataCell w={COL.nightCcSic}>{fmtMin(r.nightCcSic)}</DataCell>
      <DataCell w={COL.ifrActual}>{fmtMin(r.ifrActual)}</DataCell>
      <DataCell w={COL.ifrSim}>{fmtMin(r.ifrSimulated)}</DataCell>
      <DataCell w={COL.other}>{r.remarks || ""}</DataCell>
    </View>
  );
}

interface SumAcc {
  landings: number;
  pic: number;
  picSupervised: number;
  sicNonPic: number;
  instructor: number;
  student: number;
  fe: number;
  dayVfrPic: number;
  dayVfrSic: number;
  dayCcPic: number;
  dayCcSic: number;
  nightVfrPic: number;
  nightVfrSic: number;
  nightCcPic: number;
  nightCcSic: number;
  ifrActual: number;
  ifrSimulated: number;
}

function computeSums(rows: CareerExperienceRow[]): SumAcc {
  return rows.reduce<SumAcc>(
    (a, r) => ({
      landings: a.landings + r.landings,
      pic: a.pic + r.pic,
      picSupervised: a.picSupervised + r.picSupervised,
      sicNonPic: a.sicNonPic + r.sicNonPic,
      instructor: a.instructor + r.instructor,
      student: a.student + r.student,
      fe: a.fe + r.fe,
      dayVfrPic: a.dayVfrPic + r.dayVfrPic,
      dayVfrSic: a.dayVfrSic + r.dayVfrSic,
      dayCcPic: a.dayCcPic + r.dayCcPic,
      dayCcSic: a.dayCcSic + r.dayCcSic,
      nightVfrPic: a.nightVfrPic + r.nightVfrPic,
      nightVfrSic: a.nightVfrSic + r.nightVfrSic,
      nightCcPic: a.nightCcPic + r.nightCcPic,
      nightCcSic: a.nightCcSic + r.nightCcSic,
      ifrActual: a.ifrActual + r.ifrActual,
      ifrSimulated: a.ifrSimulated + r.ifrSimulated,
    }),
    {
      landings: 0,
      pic: 0,
      picSupervised: 0,
      sicNonPic: 0,
      instructor: 0,
      student: 0,
      fe: 0,
      dayVfrPic: 0,
      dayVfrSic: 0,
      dayCcPic: 0,
      dayCcSic: 0,
      nightVfrPic: 0,
      nightVfrSic: 0,
      nightCcPic: 0,
      nightCcSic: 0,
      ifrActual: 0,
      ifrSimulated: 0,
    },
  );
}

function TotalRow({ sums }: { sums: SumAcc }) {
  const subtotal =
    sums.pic +
    sums.picSupervised +
    sums.sicNonPic +
    sums.instructor +
    sums.student +
    sums.fe;
  return (
    <View style={styles.row} wrap={false}>
      <DataCell w={COL.date} total bold>
        계
      </DataCell>
      <DataCell w={COL.aircraftType} total />
      <DataCell w={COL.landings} total bold>
        {sums.landings > 0 ? String(sums.landings) : "0"}
      </DataCell>
      <DataCell w={COL.pic} total bold>
        {fmtMin(sums.pic)}
      </DataCell>
      <DataCell w={COL.picSup} total bold>
        {fmtMin(sums.picSupervised)}
      </DataCell>
      <DataCell w={COL.sicOther} total bold>
        {fmtMin(sums.sicNonPic)}
      </DataCell>
      <DataCell w={COL.instructor} total bold>
        {fmtMin(sums.instructor)}
      </DataCell>
      <DataCell w={COL.student} total bold>
        {fmtMin(sums.student)}
      </DataCell>
      <DataCell w={COL.fe} total bold>
        {fmtMin(sums.fe)}
      </DataCell>
      <DataCell w={COL.subtotal} total bold>
        {fmtMin(subtotal)}
      </DataCell>
      <DataCell w={COL.dayVfrPic} total bold>
        {fmtMin(sums.dayVfrPic)}
      </DataCell>
      <DataCell w={COL.dayVfrSic} total bold>
        {fmtMin(sums.dayVfrSic)}
      </DataCell>
      <DataCell w={COL.dayCcPic} total bold>
        {fmtMin(sums.dayCcPic)}
      </DataCell>
      <DataCell w={COL.dayCcSic} total bold>
        {fmtMin(sums.dayCcSic)}
      </DataCell>
      <DataCell w={COL.nightVfrPic} total bold>
        {fmtMin(sums.nightVfrPic)}
      </DataCell>
      <DataCell w={COL.nightVfrSic} total bold>
        {fmtMin(sums.nightVfrSic)}
      </DataCell>
      <DataCell w={COL.nightCcPic} total bold>
        {fmtMin(sums.nightCcPic)}
      </DataCell>
      <DataCell w={COL.nightCcSic} total bold>
        {fmtMin(sums.nightCcSic)}
      </DataCell>
      <DataCell w={COL.ifrActual} total bold>
        {fmtMin(sums.ifrActual)}
      </DataCell>
      <DataCell w={COL.ifrSim} total bold>
        {fmtMin(sums.ifrSimulated)}
      </DataCell>
      <DataCell w={COL.other} total />
    </View>
  );
}

// ─── 메인 ─────────────────────────────────────────────────────────────

export function FlightCareerCertificatePdfDocument(
  props: FlightCareerCertificatePdfDocumentProps,
) {
  const {
    employeeNo,
    crewName,
    organization = "운항승무팀",
    birthDate,
    serialNo,
    rows,
    printedAt: printedAtProp,
  } = props;
  const printedAt = printedAtProp ?? nowKst();
  const today = new Date();
  const issueDate = `${today.getFullYear()}년 ${String(today.getMonth() + 1).padStart(2, "0")}월 ${String(today.getDate()).padStart(2, "0")}일`;
  const sums = computeSums(rows);

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* 제목 */}
        <View style={styles.titleBar} wrap={false}>
          <Text style={styles.title}>비 행 경 력 증 명 서</Text>
        </View>

        {/* 상단 메타 */}
        <View style={styles.metaBar} wrap={false}>
          <Text style={styles.metaItem}>
            <Text style={styles.metaLabel}>1. 성명:</Text> {crewName || "-"}
            {employeeNo ? `  (${employeeNo})` : ""}
          </Text>
          <Text style={styles.metaItem}>
            <Text style={styles.metaLabel}>2. 소속:</Text> {organization}
          </Text>
          <Text style={styles.metaItem}>
            <Text style={styles.metaLabel}>
              3. 생년월일(주민등록번호/여권번호):
            </Text>{" "}
            {formatBirthDate(birthDate)}
            {birthDate ? `  ( ${maskRrn(birthDate)} )` : ""}
          </Text>
          <Text style={styles.metaItem}>
            <Text style={styles.metaLabel}>4. 일련번호:</Text>{" "}
            {serialNo !== undefined ? String(serialNo) : "-"}
          </Text>
        </View>

        {/* 표 */}
        <View style={styles.table}>
          <TableHeader />
          {rows.length === 0 ? (
            <View style={styles.row}>
              <View style={[styles.cell, { flex: 1 }]}>
                <Text style={styles.emptyMsg}>등록된 비행 기록이 없습니다</Text>
              </View>
            </View>
          ) : (
            <>
              {rows.map((r) => (
                <DataRow key={r.id} r={r} />
              ))}
              <TotalRow sums={sums} />
            </>
          )}
        </View>

        {/* 인용 문구 */}
        <Text style={styles.noticeLine}>
          「항공안전법 시행규칙」 제77조제2항에 따라 위 사람의 비행경력을 위와 같이
          증명합니다.
        </Text>

        {/* 발급일·발급기관 */}
        <View style={styles.issueBlock} wrap={false}>
          <Text style={styles.issueDate}>{issueDate}</Text>
          <Text style={styles.issueOrg}>케이에비에이션(주)</Text>
        </View>

        {/* 출력 푸터 */}
        <Text
          style={styles.printedFooter}
          render={({ pageNumber, totalPages }) =>
            `출력: ${printedAt}    총 ${rows.length} 건    Page ${pageNumber} / ${totalPages}`
          }
          fixed
        />
      </Page>
    </Document>
  );
}
