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

// 한글 폰트 등록 — 모듈 로드 시 1회. FPL/PAX 와 동일한 Pretendard ttf 재사용.
Font.register({
  family: "Pretendard",
  fonts: [
    { src: "/fonts/Pretendard-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" },
  ],
});

// 한글 단어 wrap 회피 — 단일 문자 split 으로 hyphenation 비활성화.
Font.registerHyphenationCallback((word) => Array.from(word));

export interface BriefingPdfSchedule {
  scheduleNo?: string | null;
  flightDate?: string | null;
  aircraftId?: string | null;
  aircraftModel?: string | null;
  departureHeliportId?: string | null;
  arrivalHeliportId?: string | null;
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

/** 공항별 METAR/TAF — BE /external/weather (KMA 캐시) 응답 기반. */
export interface BriefingPdfWeather {
  icaoCode: string;
  label?: string | null;
  metar?: string | null;
  taf?: string | null;
}

/** NOTAM 항목 — BE /external/notam 응답 기반. */
export interface BriefingPdfNotam {
  notamId?: string | null;
  text?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

/** 첨부 차트 — 정부 항공기상·NOTAM 사이트에서 수동 캡처한 이미지(PNG/JPG data URL). */
export interface BriefingPdfChart {
  label: string;
  dataUrl: string;
}

export interface BriefingPdfDocumentProps {
  schedule: BriefingPdfSchedule;
  briefing: BriefingPdfData;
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
  /** PDF 라벨 언어. ko 기본, en 옵션. */
  lang?: "ko" | "en";
}

function fmtString(v: string | undefined | null): string {
  return v && v.length > 0 ? v : "-";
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

// 다국어 라벨 — PDF 는 ko 기본, en 옵션. 호출부에서 lang 지정.
const L = {
  flightInfo: { ko: "FPL", en: "FPL" },
  scheduleNo: { ko: "스케줄 No", en: "Schedule No" },
  flightDate: { ko: "운항일", en: "Flight Date" },
  aircraft: { ko: "항공기", en: "Aircraft" },
  route: { ko: "구간", en: "Route" },
  briefingNo: { ko: "브리핑 No", en: "Briefing No" },
  callsign: { ko: "콜사인", en: "Callsign" },
  flightRules: { ko: "비행 규칙", en: "Flight Rules" },
  etd: { ko: "EOBT", en: "EOBT" },
  totalEet: { ko: "Total EET", en: "Total EET" },
  cruisingSpeed: { ko: "순항 속도", en: "Cruise Speed" },
  cruisingLevel: { ko: "순항 고도", en: "Cruise Level" },
  pic: { ko: "기장 (PIC)", en: "PIC" },
  personsOnBoard: { ko: "탑승 인원", en: "Persons on Board" },
  fplRoute: { ko: "경로 (ROUTE)", en: "Route" },
  riskTitle: { ko: "위험 평가", en: "Risk Assessment" },
  riskLevel: { ko: "위험 등급", en: "Risk Level" },
  riskAssessment: { ko: "위험 평가 내용", en: "Assessment" },
  briefingTitle: { ko: "브리핑", en: "Briefing" },
  crewBriefing: { ko: "승무원 브리핑", en: "Crew Briefing" },
  passengerBriefing: { ko: "승객 브리핑", en: "Passenger Briefing" },
  specialInstructions: { ko: "특이사항", en: "Special Instructions" },
  weatherTitle: { ko: "기상", en: "Weather" },
  weatherSummary: { ko: "기상 개황", en: "Weather Summary" },
  chartsTitle: { ko: "차트", en: "Charts" },
  notamTitle: { ko: "NOTAM", en: "NOTAM" },
  notamSummary: { ko: "NOTAM 요약", en: "NOTAM Summary" },
  noData: { ko: "데이터 없음", en: "No data" },
  effective: { ko: "유효", en: "Effective" },
  opsTitle: { ko: "운항 상태", en: "Operational Status" },
  fuel: { ko: "연료 가용", en: "Fuel Available" },
  aircraftStatus: { ko: "항공기 상태", en: "Aircraft Status" },
  heliportStatus: { ko: "헬리포트 상태", en: "Heliport Status" },
  confirmTitle: { ko: "확인 정보", en: "Confirmation" },
  briefedBy: { ko: "브리핑 실시자", en: "Briefed By" },
  picConfirmed: { ko: "PIC 확정", en: "PIC Confirmed" },
  approvedBy: { ko: "승인자", en: "Approved By" },
  yes: { ko: "예", en: "Yes" },
  no: { ko: "아니오", en: "No" },
  picSign: { ko: "PIC 서명", en: "PIC Signature" },
  dispSign: { ko: "디스패처 서명", en: "Dispatcher Signature" },
  legal: {
    ko: "본 문서는 K-Aviation의 자산이며 대외비로 관리되어야 합니다.",
    en: "This document is the property of K-Aviation and must be handled as confidential.",
  },
} as const;
function tr(lang: "ko" | "en", key: keyof typeof L): string {
  return L[key][lang];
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
  notamId: { fontSize: 8, fontWeight: "bold" },
  notamPeriod: { fontSize: 7, color: C.textSoft },
  notamText: { fontSize: 7, lineHeight: 1.3 },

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

  const routeValue =
    schedule.departureHeliportId || schedule.arrivalHeliportId
      ? `${fmtString(schedule.departureHeliportId)} → ${fmtString(schedule.arrivalHeliportId)}`
      : "-";
  const aircraftValue = schedule.aircraftModel
    ? `${fmtString(schedule.aircraftId)} (${schedule.aircraftModel})`
    : fmtString(schedule.aircraftId);
  const fuelValue =
    briefing.fuelAvailability === true
      ? tr(lang, "yes")
      : briefing.fuelAvailability === false
        ? tr(lang, "no")
        : "-";
  const picValue = briefing.picId
    ? briefing.picConfirmed
      ? `${briefing.picId} (${tr(lang, "picConfirmed")})`
      : briefing.picId
    : "-";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>BRIEFING SHEET (브리핑 시트)</Text>
          <Text style={styles.headerMetaLine}>
            Schedule No: {fmtString(schedule.scheduleNo)}
          </Text>
          <Text style={styles.headerMetaLine}>
            Date: {fmtString(schedule.flightDate)}
          </Text>
          <Text style={styles.headerMetaLine}>Printed: {printedAt}</Text>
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
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image src={c.dataUrl} style={styles.chartImage} />
              </View>
            ))}
          </SectionBox>
        ) : null}

        {/* §3 위험 평가 */}
        <SectionBox title={tr(lang, "riskTitle")} wrap>
          <TextField
            label={tr(lang, "riskAssessment")}
            value={fmtString(briefing.riskAssessment)}
          />
        </SectionBox>

        {/* §3 브리핑 */}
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

        {/* §5 NOTAM */}
        <SectionBox title={tr(lang, "notamTitle")} wrap>
          {briefing.notamInfo ? (
            <TextField
              label={tr(lang, "notamSummary")}
              value={briefing.notamInfo}
            />
          ) : null}
          {notams.length === 0 ? (
            <Text style={[styles.notamText, { marginTop: 4, color: C.textSoft }]}>
              {tr(lang, "noData")}
            </Text>
          ) : (
            notams.map((n, i) => (
              <View
                key={n.notamId ?? `notam-${i}`}
                style={styles.notamItem}
                wrap={false}
              >
                <View style={styles.notamHead}>
                  <Text style={styles.notamId}>{fmtString(n.notamId)}</Text>
                  {(n.effectiveFrom || n.effectiveTo) && (
                    <Text style={styles.notamPeriod}>
                      {tr(lang, "effective")}: {fmtString(n.effectiveFrom)} ~{" "}
                      {fmtString(n.effectiveTo)}
                    </Text>
                  )}
                </View>
                <Text style={styles.notamText}>{fmtString(n.text)}</Text>
              </View>
            ))
          )}
        </SectionBox>

        {/* §6 운항 상태 */}
        <SectionBox title={tr(lang, "opsTitle")}>
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field label={tr(lang, "fuel")} value={fuelValue} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "aircraftStatus")}
                value={fmtString(briefing.aircraftStatus)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "heliportStatus")}
                value={fmtString(briefing.heliportStatusSnapshot)}
              />
            </GridCell>
          </View>
        </SectionBox>

        {/* §7 확인 정보 */}
        <SectionBox title={tr(lang, "confirmTitle")}>
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "briefedBy")}
                value={
                  briefing.briefedBy
                    ? briefing.briefedAt
                      ? `${briefing.briefedBy} · ${briefing.briefedAt}`
                      : briefing.briefedBy
                    : "-"
                }
              />
            </GridCell>
            <GridCell cols={3}>
              <Field label={tr(lang, "pic")} value={picValue} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "approvedBy")}
                value={fmtString(briefing.approvedBy)}
              />
            </GridCell>
          </View>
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
            © 2026 K-Aviation. All rights reserved. · Printed: {printedAt}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
