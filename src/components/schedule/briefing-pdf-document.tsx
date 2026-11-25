"use client";

import * as React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Image,
} from "@react-pdf/renderer";
import { NOTAM_WARN_COLOR, NOTAM_INFO_COLOR } from "@/lib/notam-geo";
import { translate, type Lang } from "@/lib/i18n";
import { pdfFontFamily } from "@/lib/pdf-font";

// 한글 폰트 등록 — 모듈 로드 시 1회. FPL/PAX 와 동일한 Pretendard ttf 재사용.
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

export interface BriefingPdfSchedule {
  scheduleNo?: string | null;
  flightDate?: string | null;
  aircraftId?: string | null;
  aircraftModel?: string | null;
  departureHeliportId?: string | null;
  arrivalHeliportId?: string | null;
}

/** 연결편(trip) 레그 1건 — 레그가 2개 이상일 때만 레그 표로 표시된다. */
export interface BriefingPdfLeg {
  legSequence?: number | null;
  scheduleNo?: string | null;
  departureHeliportId?: string | null;
  arrivalHeliportId?: string | null;
  etd?: string | null;
  eta?: string | null;
}

export interface BriefingPdfData {
  briefingNo?: string | null;
  riskLevel?: string | null;
  riskAssessment?: string | null;
  crewBriefing?: string | null;
  passengerBriefing?: string | null;
  specialInstructions?: string | null;
  weatherInfo?: string | null;
  notamInfo?: string | null;
  routeInfo?: string | null;
  fuelAvailability?: boolean | null;
  aircraftStatus?: string | null;
  heliportStatusSnapshot?: string | null;
  briefedBy?: string | null;
  briefedAt?: string | null;
  picId?: string | null;
  picConfirmed?: boolean | null;
  approvedBy?: string | null;
}

/** FPL 요약 — flightplan 도메인에서 추출한 핵심 필드. */
export interface BriefingPdfFpl {
  callsign?: string | null;
  flightRules?: string | null;
  route?: string | null;
  cruisingSpeed?: string | null;
  cruisingLevel?: string | null;
  departureTime?: string | null;
  totalEet?: string | null;
  pic?: string | null;
  personsOnBoard?: number | null;
}

/** 공항별 METAR/TAF — BE /aip/metar/{icao}·/aip/taf/{icao} (수집본 최신 1건) 응답 기반. */
export interface BriefingPdfWeather {
  icaoCode: string;
  label?: string | null;
  metar?: string | null;
  taf?: string | null;
}

/** NOTAM 항목 — BE 경로 저촉 조회(POST /aip/notam/route) 결과의 요약(NotamItemSummary) 기반.
 * BE 가 항로 회랑·시각 겹침·항목 종류 3조건으로 판정한 뒤 넘어온다(취소·교체분만 FE 가 제거).
 * icaoCode = NOTAM 의 대상 공항(항로 공역 NOTAM 은 비어 있을 수 있음). */
export interface BriefingPdfNotam {
  icaoCode?: string | null;
  label?: string | null;
  notamId: string;
  location: string;
  category: string;
  text: string;
  altitude: string;
  effective: string;
  level: "warn" | "info";
  /** BE 저촉 판정. false = 지리적으로만 인접한 참고 건. */
  conflict?: boolean;
  /** 판정 사유. conflict=false 면 "참고 — " 로 시작한다. */
  conflictReason?: string;
  /** 같은 본문으로 재발행된 총 건수(1이면 중복 없음). 2 이상이면 "외 N건" 표기. */
  dupCount?: number;
}

/** 첨부 차트 — 정부 항공기상·NOTAM 사이트에서 수동 캡처한 이미지(PNG/JPG data URL). */
export interface BriefingPdfChart {
  label: string;
  dataUrl: string;
}

export interface BriefingPdfDocumentProps {
  schedule: BriefingPdfSchedule;
  briefing: BriefingPdfData;
  /** 연결편 레그 목록(legSequence 순). 2개 이상일 때만 레그 표 섹션이 나온다. */
  legs?: BriefingPdfLeg[];
  /** §1 FPL 요약 — 미제공 시 해당 필드 "-" 표시 */
  fpl?: BriefingPdfFpl;
  /** §4 기상 — 공항별 METAR/TAF 목록 */
  weather?: BriefingPdfWeather[];
  /** §5 NOTAM — 항목 목록 */
  notams?: BriefingPdfNotam[];
  /** 첨부 차트 — 수동 캡처 이미지(SIGWX/wind·temp/NOTAM 등). 없으면 섹션 생략 */
  charts?: BriefingPdfChart[];
  /** ATS FPL 전문(raw ICAO Doc4444 메시지) — §1 상단 표시 */
  fplMessage?: string;
  /** ATS FPL 제목 라인 (예: "HL9201 유지비행 GMP – 화성 남양 LCL - GMP") */
  fplTitle?: string;
  /** PDF 상단·푸터 timestamp — 호출부에서 지정 가능 */
  printedAt?: string;
  /** PDF 라벨 언어 — 호출부에서 화면 언어를 넘긴다. 미지정 시 ko. */
  lang?: Lang;
}

function fmtString(v: string | undefined | null): string {
  return v && v.length > 0 ? v : "-";
}
/** "HH:mm:ss" → "HH:mm". BE LocalTime 직렬화 형태 그대로 받는다. */
function fmtTime(v: string | undefined | null): string {
  return v && v.length >= 5 ? v.slice(0, 5) : "-";
}
function fmtNumber(v: number | undefined | null): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "-";
  return String(v);
}
function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

// 다국어 라벨 — 호출부에서 화면 언어(lang)를 넘긴다. 미지정 시 ko.
const L = {
  flightInfo: { key: "schedule.briefing-pdf-document.flightInfo" },
  scheduleNo: { key: "schedule.briefing-pdf-document.scheduleNo" },
  flightDate: { key: "schedule.briefing-pdf-document.flightDate" },
  aircraft: { key: "schedule.briefing-pdf-document.aircraft" },
  route: { key: "schedule.briefing-pdf-document.route" },
  briefingNo: { key: "schedule.briefing-pdf-document.briefingNo" },
  legsTitle: { key: "schedule.briefing-pdf-document.legsTitle" },
  callsign: { key: "schedule.briefing-pdf-document.callsign" },
  flightRules: { key: "schedule.briefing-pdf-document.flightRules" },
  etd: { key: "schedule.briefing-pdf-document.etd" },
  totalEet: { key: "schedule.briefing-pdf-document.totalEet" },
  cruisingSpeed: { key: "schedule.briefing-pdf-document.cruisingSpeed" },
  cruisingLevel: { key: "schedule.briefing-pdf-document.cruisingLevel" },
  pic: { key: "schedule.briefing-pdf-document.pic" },
  personsOnBoard: { key: "schedule.briefing-pdf-document.personsOnBoard" },
  fplRoute: { key: "schedule.briefing-pdf-document.fplRoute" },
  riskTitle: { key: "schedule.briefing-pdf-document.riskTitle" },
  riskLevel: { key: "schedule.briefing-pdf-document.riskLevel" },
  riskAssessment: { key: "schedule.briefing-pdf-document.riskAssessment" },
  briefingTitle: { key: "schedule.briefing-pdf-document.briefingTitle" },
  crewBriefing: { key: "schedule.briefing-pdf-document.crewBriefing" },
  passengerBriefing: { key: "schedule.briefing-pdf-document.passengerBriefing" },
  specialInstructions: { key: "schedule.briefing-pdf-document.specialInstructions" },
  weatherTitle: { key: "schedule.briefing-pdf-document.weatherTitle" },
  weatherSummary: { key: "schedule.briefing-pdf-document.weatherSummary" },
  chartsTitle: { key: "schedule.briefing-pdf-document.chartsTitle" },
  notamTitle: { key: "schedule.briefing-pdf-document.notamTitle" },
  notamSummary: { key: "schedule.briefing-pdf-document.notamSummary" },
  noData: { key: "schedule.briefing-pdf-document.noData" },
  effective: { key: "schedule.briefing-pdf-document.effective" },
  notamAdvisory: { key: "schedule.briefing-pdf-document.notamAdvisory" },
  notamReissued: { key: "schedule.briefing-pdf-document.notamReissued" },
  notamLevelWarn: { key: "schedule.briefing-pdf-document.notamLevelWarn" },
  notamLevelInfo: { key: "schedule.briefing-pdf-document.notamLevelInfo" },
  picSign: { key: "schedule.briefing-pdf-document.picSign" },
  dispSign: { key: "schedule.briefing-pdf-document.dispSign" },
  legal: { key: "schedule.briefing-pdf-document.legal" },
  headerTitle: { key: "schedule.briefing-pdf-document.headerTitle" },
  scheduleNoMeta: { key: "schedule.briefing-pdf-document.scheduleNoMeta" },
  dateMeta: { key: "schedule.briefing-pdf-document.dateMeta" },
  printedMeta: { key: "schedule.briefing-pdf-document.printedMeta" },
  copyright: { key: "schedule.briefing-pdf-document.copyright" },
} as const;
function tr(lang: Lang, key: keyof typeof L): string {
  return translate(lang, L[key]);
}

const C = {
  black: "#000000",
  textSoft: "#666666",
};

// A4 portrait = 595 x 842 pt. inner width (15mm 좌우 padding 42pt 씩) ≈ 511pt.
const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 9,
    paddingTop: 42,
    paddingBottom: 42,
    paddingLeft: 42,
    paddingRight: 42,
    color: C.black,
  },
  // 헤더
  headerBlock: {
    alignItems: "center",
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: C.black,
    borderStyle: "solid",
  },
  headerBrand: {
    fontSize: 22,
    fontWeight: "bold",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: "bold",
    paddingVertical: 4,
    paddingHorizontal: 16,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: "#cccccc",
    borderStyle: "solid",
    marginBottom: 6,
  },
  headerMetaLine: { fontSize: 8, textAlign: "center", marginTop: 1 },

  // 섹션 박스
  section: {
    borderWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
    padding: 6,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: "bold",
    textTransform: "uppercase",
    paddingBottom: 2,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#999999",
    borderStyle: "solid",
  },

  // grid
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridCell: { paddingRight: 4, paddingBottom: 4 },
  fieldLabel: {
    fontSize: 7,
    fontWeight: "bold",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  fieldValue: { fontSize: 9 },

  // 연결편 레그 표
  legHeadRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#999999",
    borderStyle: "solid",
    paddingBottom: 2,
  },
  legRow: {
    flexDirection: "row",
    paddingVertical: 2,
    borderBottomWidth: 1,
    borderBottomColor: "#dddddd",
    borderStyle: "solid",
  },
  legHeadCell: { fontSize: 7, fontWeight: "bold", textTransform: "uppercase" },
  legCell: { fontSize: 8 },

  // ATS FPL 전문 (raw ICAO 메시지)
  fplTitle: { fontSize: 9, fontWeight: "bold", marginBottom: 3 },
  fplMessageBox: {
    borderWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
    padding: 5,
    backgroundColor: "#f5f5f5",
    marginBottom: 6,
  },
  fplMessage: { fontSize: 8, lineHeight: 1.4 },

  // 자유 텍스트 블록
  textLabel: {
    fontSize: 7,
    fontWeight: "bold",
    textTransform: "uppercase",
    marginBottom: 2,
    marginTop: 4,
  },
  textBlock: {
    borderWidth: 1,
    borderColor: "#666666",
    borderStyle: "solid",
    padding: 4,
    fontSize: 8,
    minHeight: 22,
  },

  // 기상 — 공항별 METAR/TAF
  wxStation: {
    borderWidth: 1,
    borderColor: "#999999",
    borderStyle: "solid",
    padding: 4,
    marginTop: 4,
  },
  wxStationTitle: { fontSize: 8, fontWeight: "bold", marginBottom: 2 },
  wxRawLabel: {
    fontSize: 6,
    fontWeight: "bold",
    color: C.textSoft,
    marginTop: 2,
  },
  wxRaw: { fontSize: 7, lineHeight: 1.3 },

  // 차트 — 첨부 이미지
  chartItem: { marginTop: 4 },
  chartLabel: { fontSize: 8, fontWeight: "bold", marginBottom: 3 },
  chartImage: {
    width: "100%",
    objectFit: "contain",
    borderWidth: 1,
    borderColor: "#999999",
    borderStyle: "solid",
  },

  // NOTAM — 항목
  notamItem: {
    borderWidth: 1,
    borderColor: "#999999",
    borderStyle: "solid",
    padding: 4,
    marginTop: 4,
  },
  notamHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  notamIdRow: { flexDirection: "row", alignItems: "center" },
  notamId: { fontSize: 8, fontWeight: "bold" },
  notamCategory: { fontSize: 7, color: C.textSoft, marginLeft: 4 },
  notamLevelBadge: { fontSize: 7, fontWeight: "bold" },
  notamText: { fontSize: 7, lineHeight: 1.3 },
  notamFootRow: { fontSize: 7, color: C.textSoft, marginTop: 2 },

  // 서명
  signatureRow: { flexDirection: "row", marginTop: 18, paddingTop: 12 },
  signatureBox: { flex: 1, marginHorizontal: 6, alignItems: "center" },
  signatureLine: {
    borderBottomWidth: 1,
    borderBottomColor: C.black,
    borderStyle: "solid",
    width: "100%",
    height: 28,
  },
  signatureLabel: {
    fontSize: 8,
    fontWeight: "bold",
    marginTop: 4,
    textAlign: "center",
  },

  // footer
  footer: {
    marginTop: 16,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#888888",
    borderStyle: "solid",
    alignItems: "center",
  },
  footerText: { fontSize: 7, color: C.textSoft, textAlign: "center" },
});

/** N 등분 grid cell — width 백분율 */
function GridCell({
  cols,
  children,
}: {
  cols: 2 | 3 | 4 | 6;
  children: React.ReactNode;
}) {
  const widthPercent = `${100 / cols}%` as const;
  return (
    <View style={[styles.gridCell, { width: widthPercent }]}>{children}</View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

function SectionBox({
  title,
  wrap = false,
  children,
}: {
  title: string;
  wrap?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section} wrap={wrap}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

/** 라벨 + 테두리 텍스트 블록 (자유 텍스트 필드). */
function TextField({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={styles.textLabel}>{label}</Text>
      <View style={styles.textBlock}>
        <Text>{value}</Text>
      </View>
    </View>
  );
}

export function BriefingPdfDocument(props: BriefingPdfDocumentProps) {
  const {
    schedule,
    briefing,
    legs = [],
    fpl,
    weather = [],
    notams = [],
    charts = [],
    fplMessage,
    fplTitle,
    printedAt: printedAtProp,
    lang = "ko",
  } = props;
  const printedAt = printedAtProp ?? nowKst();
  // 연결편(레그 2개 이상)일 때만 레그 표를 덧붙인다 — 단독편 출력은 기존과 동일.
  const isMultiLeg = legs.length > 1;

  const routeValue =
    schedule.departureHeliportId || schedule.arrivalHeliportId
      ? `${fmtString(schedule.departureHeliportId)} → ${fmtString(schedule.arrivalHeliportId)}`
      : "-";
  const aircraftValue = schedule.aircraftModel
    ? `${fmtString(schedule.aircraftId)} (${schedule.aircraftModel})`
    : fmtString(schedule.aircraftId);

  return (
    <Document>
      <Page size="A4" style={[styles.page, { fontFamily: pdfFontFamily(lang) }]}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>{tr(lang, "headerTitle")}</Text>
          <Text style={styles.headerMetaLine}>
            {translate(lang, L.scheduleNoMeta, {
              scheduleNo: fmtString(schedule.scheduleNo),
            })}
          </Text>
          <Text style={styles.headerMetaLine}>
            {translate(lang, L.dateMeta, {
              date: fmtString(schedule.flightDate),
            })}
          </Text>
          {isMultiLeg ? (
            <Text style={styles.headerMetaLine}>
              {tr(lang, "legsTitle")}: {legs.length}
            </Text>
          ) : null}
          <Text style={styles.headerMetaLine}>
            {translate(lang, L.printedMeta, { printedAt })}
          </Text>
        </View>

        {/* §1 운항 정보 (schedule + FPL 요약) */}
        <SectionBox title={tr(lang, "flightInfo")} wrap>
          {fplMessage ? (
            <View wrap={false}>
              {fplTitle ? (
                <Text style={styles.fplTitle}>{fplTitle}</Text>
              ) : null}
              <View style={styles.fplMessageBox}>
                <Text style={styles.fplMessage}>{fplMessage}</Text>
              </View>
            </View>
          ) : null}
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "scheduleNo")}
                value={fmtString(schedule.scheduleNo)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "flightDate")}
                value={fmtString(schedule.flightDate)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "briefingNo")}
                value={fmtString(briefing.briefingNo)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field label={tr(lang, "aircraft")} value={aircraftValue} />
            </GridCell>
            <GridCell cols={3}>
              <Field label={tr(lang, "route")} value={routeValue} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "callsign")}
                value={fmtString(fpl?.callsign)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "flightRules")}
                value={fmtString(fpl?.flightRules)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "etd")}
                value={fmtString(fpl?.departureTime)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "totalEet")}
                value={fmtString(fpl?.totalEet)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "cruisingSpeed")}
                value={fmtString(fpl?.cruisingSpeed)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "cruisingLevel")}
                value={fmtString(fpl?.cruisingLevel)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field label={tr(lang, "pic")} value={fmtString(fpl?.pic)} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "personsOnBoard")}
                value={fmtNumber(fpl?.personsOnBoard)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "riskLevel")}
                value={fmtString(briefing.riskLevel)}
              />
            </GridCell>
          </View>
          <View style={{ marginTop: 4 }}>
            <Text style={styles.fieldLabel}>{tr(lang, "fplRoute")}</Text>
            <View style={styles.textBlock}>
              <Text style={{ fontSize: 8 }}>
                {fmtString(fpl?.route ?? briefing.routeInfo)}
              </Text>
            </View>
          </View>
        </SectionBox>

        {/* 연결편 레그 — 브리핑 1건이 커버하는 레그 전체(2개 이상일 때만) */}
        {isMultiLeg ? (
          <SectionBox title={tr(lang, "legsTitle")} wrap>
            <View style={styles.legHeadRow}>
              <Text style={[styles.legHeadCell, { width: "8%" }]}>#</Text>
              <Text style={[styles.legHeadCell, { width: "27%" }]}>
                {tr(lang, "scheduleNo")}
              </Text>
              <Text style={[styles.legHeadCell, { width: "37%" }]}>
                {tr(lang, "route")}
              </Text>
              <Text style={[styles.legHeadCell, { width: "14%" }]}>ETD</Text>
              <Text style={[styles.legHeadCell, { width: "14%" }]}>ETA</Text>
            </View>
            {legs.map((leg, i) => (
              <View
                key={`${leg.scheduleNo ?? ""}-${i}`}
                style={styles.legRow}
                wrap={false}
              >
                <Text style={[styles.legCell, { width: "8%" }]}>
                  {leg.legSequence ?? i + 1}
                </Text>
                <Text style={[styles.legCell, { width: "27%" }]}>
                  {fmtString(leg.scheduleNo)}
                </Text>
                <Text style={[styles.legCell, { width: "37%" }]}>
                  {fmtString(leg.departureHeliportId)} →{" "}
                  {fmtString(leg.arrivalHeliportId)}
                </Text>
                <Text style={[styles.legCell, { width: "14%" }]}>
                  {fmtTime(leg.etd)}
                </Text>
                <Text style={[styles.legCell, { width: "14%" }]}>
                  {fmtTime(leg.eta)}
                </Text>
              </View>
            ))}
          </SectionBox>
        ) : null}

        {/* §2 기상 — 개황 + 공항별 METAR/TAF */}
        <SectionBox title={tr(lang, "weatherTitle")} wrap>
          <TextField
            label={tr(lang, "weatherSummary")}
            value={fmtString(briefing.weatherInfo)}
          />
          {weather.length === 0 ? (
            <Text style={[styles.wxRaw, { marginTop: 4, color: C.textSoft }]}>
              {tr(lang, "noData")}
            </Text>
          ) : (
            weather.map((w) => (
              <View key={w.icaoCode} style={styles.wxStation} wrap={false}>
                <Text style={styles.wxStationTitle}>
                  {w.icaoCode}
                  {w.label ? ` · ${w.label}` : ""}
                </Text>
                <Text style={styles.wxRawLabel}>METAR</Text>
                <Text style={styles.wxRaw}>{fmtString(w.metar)}</Text>
                <Text style={styles.wxRawLabel}>TAF</Text>
                <Text style={styles.wxRaw}>{fmtString(w.taf)}</Text>
              </View>
            ))
          )}
        </SectionBox>

        {/* 첨부 차트 — SIGWX/wind·temp/NOTAM 캡처 이미지 (있을 때만) */}
        {charts.length > 0 ? (
          <SectionBox title={tr(lang, "chartsTitle")} wrap>
            {charts.map((c, i) => (
              <View key={`chart-${i}`} style={styles.chartItem} wrap={false}>
                <Text style={styles.chartLabel}>{c.label}</Text>
                {/* @react-pdf Image — HTML img 아님(alt prop 없음) */}
                <Image src={c.dataUrl} style={styles.chartImage} />
              </View>
            ))}
          </SectionBox>
        ) : null}

        {/* §5 NOTAM */}
        <SectionBox title={tr(lang, "notamTitle")} wrap>
          {briefing.notamInfo ? (
            <TextField
              label={tr(lang, "notamSummary")}
              value={briefing.notamInfo}
            />
          ) : null}
          {/* BE 가 notamInfo 를 채웠으면 "데이터 없음" 을 덧붙이지 않는다. BE 는 수집 실패 시
              "미확인, 별도 확인 필요" 를 보내는데, 그 아래 "데이터 없음" 이 같이 찍히면
              두 줄이 서로를 부정한다(BE 안내 2026-07-30). */}
          {notams.length === 0 ? (
            briefing.notamInfo ? null : (
              <Text
                style={[styles.notamText, { marginTop: 4, color: C.textSoft }]}
              >
                {tr(lang, "noData")}
              </Text>
            )
          ) : (
            notams.map((n, i) => (
              <View
                key={`${n.icaoCode ?? ""}-${n.notamId}-${i}`}
                style={styles.notamItem}
                wrap={false}
              >
                <View style={styles.notamHead}>
                  <View style={styles.notamIdRow}>
                    <Text style={styles.notamId}>
                      {n.icaoCode ?? "-"}
                      {n.label ? ` · ${n.label}` : ""}
                      {n.notamId ? ` · ${n.notamId}` : ""}
                    </Text>
                    {n.category ? (
                      <Text style={styles.notamCategory}>{n.category}</Text>
                    ) : null}
                    {/* 저촉 아님(참고) 건만 명시 — 저촉 건은 기본이라 표기하지 않는다. */}
                    {n.conflict === false ? (
                      <Text style={styles.notamCategory}>
                        · {tr(lang, "notamAdvisory")}
                      </Text>
                    ) : null}
                    {/* 같은 문구가 새 번호로 재발행된 건(GPS RAIM 등) — 대표 1건 + 총 건수. */}
                    {typeof n.dupCount === "number" && n.dupCount > 1 ? (
                      <Text style={styles.notamCategory}>
                        · {tr(lang, "notamReissued")} {n.dupCount}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.notamLevelBadge,
                      {
                        color:
                          n.level === "warn" ? NOTAM_WARN_COLOR : NOTAM_INFO_COLOR,
                      },
                    ]}
                  >
                    {n.level === "warn"
                      ? tr(lang, "notamLevelWarn")
                      : tr(lang, "notamLevelInfo")}
                  </Text>
                </View>
                <Text style={styles.notamText}>{fmtString(n.text)}</Text>
                {/* BE 판정 사유 — PIC 가 왜 이 NOTAM 이 실렸는지 판단할 근거. */}
                {n.conflictReason ? (
                  <Text style={styles.notamFootRow}>{n.conflictReason}</Text>
                ) : null}
                {(n.altitude || n.effective) && (
                  <Text style={styles.notamFootRow}>
                    {[
                      n.altitude ? `ALT ${n.altitude}` : "",
                      n.effective ? `${tr(lang, "effective")}: ${n.effective}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                )}
              </View>
            ))
          )}
        </SectionBox>

        {/* 위험 평가 */}
        <SectionBox title={tr(lang, "riskTitle")} wrap>
          <TextField
            label={tr(lang, "riskAssessment")}
            value={fmtString(briefing.riskAssessment)}
          />
        </SectionBox>

        {/* 브리핑 */}
        <SectionBox title={tr(lang, "briefingTitle")} wrap>
          <TextField
            label={tr(lang, "crewBriefing")}
            value={fmtString(briefing.crewBriefing)}
          />
          <TextField
            label={tr(lang, "passengerBriefing")}
            value={fmtString(briefing.passengerBriefing)}
          />
          <TextField
            label={tr(lang, "specialInstructions")}
            value={fmtString(briefing.specialInstructions)}
          />
        </SectionBox>

        {/* §8 서명란 */}
        <View style={styles.signatureRow} wrap={false}>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>{tr(lang, "picSign")}</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>{tr(lang, "dispSign")}</Text>
          </View>
        </View>

        {/* §9 Legal Footer */}
        <View style={styles.footer} wrap={false}>
          <Text style={styles.footerText}>{tr(lang, "legal")}</Text>
          <Text style={styles.footerText}>
            {translate(lang, L.copyright, { printedAt })}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
