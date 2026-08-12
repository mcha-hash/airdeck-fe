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

// 한글 폰트 등록 — 모듈 로드 시 1회. PAX 와 동일한 Pretendard ttf 재사용.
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
  if (/[ㄱ-힝]/.test(word)) return Array.from(word);
  return [word];
});

export interface FlightplanPdfSchedule {
  scheduleNo?: string | null;
  flightDate?: string | null;
  callsign?: string | null;
  aircraftId?: string | null;
  aircraftModel?: string | null;
  departureHeliportId?: string | null;
  arrivalHeliportId?: string | null;
  etd?: string | null;
}

export interface FlightplanPdfData {
  dof?: string | null;
  regMark?: string | null;
  operator?: string | null;
  selcalCode?: string | null;
  flightRules?: string | null;
  flightRulesLabel?: string | null;
  flightType?: string | null;
  flightTypeLabel?: string | null;
  departureAerodrome?: string | null;
  departureTime?: string | null;
  departureAlternate?: string | null;
  destinationAerodrome?: string | null;
  totalEet?: string | null;
  alternateAerodrome?: string | null;
  secondAlternate?: string | null;
  cruisingSpeed?: string | null;
  cruisingLevel?: string | null;
  route?: string | null;
  takeoffFuel?: number | null;
  enrouteFuel?: number | null;
  reserveFuel?: number | null;
  finalReserveFuel?: number | null;
  diversionFuel?: number | null;
  pilotInCommand?: string | null;
  personsOnBoard?: number | null;
  endurance?: string | null;
  sarTime?: string | null;
  emergencyEquipment?: string | null;
  remarks?: string | null;
  otherInfo?: string | null;
  supplementaryInfo?: string | null;
}

export interface FlightplanPdfDocumentProps {
  schedule: FlightplanPdfSchedule;
  fpl: FlightplanPdfData;
  /** role(PIC/SIC/MECHANIC/...) → crew name 매핑 */
  crewByRole: Record<string, string>;
  /** heliportCode → heliportName 매핑 (aerodromeLabel 표시용) */
  heliportByCode: Record<string, string>;
  /** 연료 합계 — pre-computed */
  fuelTotal?: number;
  /** 탑승 인원 — pre-computed */
  personsOnBoard?: number;
  /** PDF 상단·푸터 timestamp — 호출부에서 지정 가능 */
  printedAt?: string;
  /** 다국어 t 함수 호출 결과를 PDF 컴포넌트로 전달하기 위한 label 번역기. ko 만 사용. */
  lang?: "ko" | "en";
  /** 출력 양식 — "form"(라벨식, 기본) | "ats"(ICAO ATS 전문). */
  mode?: "form" | "ats";
  /** ATS 전문 파트(제목 한글·본문 ASCII·주석). mode="ats" 일 때 사용. buildAtsFplParts 산출. */
  atsParts?: { title: string; mono: string; note?: string };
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
/** "HH:mm:ss" or "HH:mm" → "HH:mm" — print-view 의 formatLocalTime 과 동등 효과 */
function fmtLocalTime(v: string | undefined | null): string {
  if (!v) return "-";
  const m = v.match(/^(\d{1,2}:\d{2})/);
  return m ? m[1] : v;
}
function aerodromeLabel(
  code: string | undefined | null,
  byCode: Record<string, string>,
): string {
  if (!code) return "-";
  const name = byCode[code];
  return name ? `${code} (${name})` : code;
}

// 다국어 라벨 — PDF 는 ko 기본, en 옵션. 호출부에서 lang 지정.
const L = {
  flightInfo: { ko: "운항 정보", en: "Flight Information" },
  flightRulesType: { ko: "비행 규칙 및 유형", en: "Flight Rules / Type" },
  flightRules: { ko: "비행 규칙", en: "Flight Rules" },
  flightType: { ko: "비행 유형", en: "Type of Flight" },
  departure: { ko: "출발", en: "Departure" },
  departureAerodrome: { ko: "출발 비행장", en: "Aerodrome" },
  depAlt: { ko: "출발 교체 (DEP)", en: "Takeoff Alt (DEP)" },
  destAlt: { ko: "도착 및 교체 비행장", en: "Destination / Alternates" },
  destination: { ko: "도착 비행장", en: "Destination" },
  alt1: { ko: "교체 비행장 1", en: "1st Alternate" },
  alt2: { ko: "교체 비행장 2", en: "2nd Alternate" },
  cruise: { ko: "순항 및 경로", en: "Cruise / Route" },
  cruisingSpeed: { ko: "순항 속도", en: "Cruising Speed" },
  cruisingLevel: { ko: "순항 고도", en: "Cruising Level" },
  route: { ko: "경로", en: "Route" },
  fuelPlan: { ko: "연료 계획 (kg)", en: "Fuel Plan (kg)" },
  takeoff: { ko: "Takeoff", en: "Takeoff" },
  enroute: { ko: "Enroute", en: "Enroute" },
  reserve: { ko: "Reserve", en: "Reserve" },
  finalRes: { ko: "Final Res.", en: "Final Res." },
  diversion: { ko: "Diversion", en: "Diversion" },
  total: { ko: "합계", en: "Total" },
  crewPersons: { ko: "승무원 / 탑승객", en: "Crew / Persons" },
  pic: { ko: "기장 (PIC)", en: "PIC" },
  personsOnBoard: { ko: "탑승 인원", en: "Persons on Board" },
  supplementary: { ko: "비상 / 보충 정보", en: "Emergency / Supplementary" },
  endurance: { ko: "연료 잔여시간", en: "Endurance" },
  sarTime: { ko: "SAR 대기시간", en: "SAR Time" },
  emergencyEquipment: { ko: "비상장비", en: "Emergency Equipment" },
  remarks: { ko: "비고", en: "Remarks" },
  otherInfo: { ko: "원문 / 기타", en: "Other Info (Raw)" },
  supplementaryRaw: { ko: "원문 / 추가", en: "Supplementary (Raw)" },
  picSign: { ko: "PIC 서명", en: "PIC Signature" },
  dispSign: { ko: "디스패처 서명", en: "Dispatcher Signature" },
  atsAccept: { ko: "ATS 접수", en: "ATS Acceptance" },
  atsSub: { ko: "(일시 / 서명)", en: "(Date / Time / Sign)" },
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
  border: "#000000",
  borderSoft: "#666666",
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

  // grid (PrintGrid 대응) — 자식 cell 폭은 호출부에서 width="100%/N"
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridCell: { paddingRight: 4, paddingBottom: 4 },
  fieldLabel: {
    fontSize: 7,
    fontWeight: "bold",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  fieldValue: { fontSize: 9 },
  mono: { fontFamily: "Pretendard" }, // PDF 에 monospaced 폰트 미등록 — Pretendard 유지

  // ATS 전문 모드 — 제목/주석은 Pretendard(한글), 본문은 Courier(내장 모노스페이스, ASCII)
  atsTitle: {
    fontFamily: "Pretendard",
    fontSize: 13,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 18,
  },
  atsMono: {
    fontFamily: "Courier",
    fontSize: 10,
    lineHeight: 1.5,
  },
  atsNote: {
    fontFamily: "Pretendard",
    fontSize: 8,
    color: "#b45309", // amber-700 — 확인필요 경고
    marginTop: 14,
  },
  atsFooter: {
    fontFamily: "Pretendard",
    fontSize: 7,
    color: "#6b7280",
    marginTop: 24,
  },

  // row (PrintRow 대응)
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 2,
    marginBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: "#cccccc",
    borderStyle: "solid",
  },
  rowLabel: { fontSize: 8, fontWeight: "bold", textTransform: "uppercase" },
  rowValue: { fontSize: 8, textAlign: "right" },

  // route block
  routeBlock: {
    borderWidth: 1,
    borderColor: "#666666",
    borderStyle: "solid",
    padding: 4,
    minHeight: 24,
  },

  // raw block
  rawBlock: {
    borderWidth: 1,
    borderColor: "#666666",
    borderStyle: "solid",
    padding: 4,
    fontSize: 8,
    marginTop: 4,
  },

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
  signatureSub: { fontSize: 7, color: C.textSoft, textAlign: "center" },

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
  return <View style={[styles.gridCell, { width: widthPercent }]}>{children}</View>;
}

function Field({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text
        style={
          bold
            ? [styles.fieldValue, { fontWeight: "bold" as const }]
            : styles.fieldValue
        }
      >
        {value}
      </Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function SectionBox({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section} wrap={false}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function FlightplanPdfDocument(props: FlightplanPdfDocumentProps) {
  const {
    schedule,
    fpl,
    crewByRole,
    heliportByCode,
    fuelTotal,
    personsOnBoard,
    printedAt: printedAtProp,
    lang = "ko",
    mode = "form",
    atsParts,
  } = props;
  const printedAt = printedAtProp ?? nowKst();

  // ── ATS 전문 모드 — 제목/주석(한글)=Pretendard, 본문(ASCII 전문)=Courier(모노스페이스) ──
  if (mode === "ats" && atsParts) {
    return (
      <Document>
        <Page size="A4" style={styles.page}>
          <Text style={styles.atsTitle}>{atsParts.title}</Text>
          <Text style={styles.atsMono}>{atsParts.mono}</Text>
          {atsParts.note ? (
            <Text style={styles.atsNote}>{atsParts.note}</Text>
          ) : null}
          <Text style={styles.atsFooter}>
            {lang === "ko" ? "생성" : "Generated"}: {printedAt}
          </Text>
        </Page>
      </Document>
    );
  }

  const flightRulesValue = fpl.flightRules
    ? fpl.flightRulesLabel
      ? `${fpl.flightRules} — ${fpl.flightRulesLabel}`
      : fpl.flightRules
    : "-";
  const flightTypeValue = fpl.flightType
    ? fpl.flightTypeLabel
      ? `${fpl.flightType} — ${fpl.flightTypeLabel}`
      : fpl.flightType
    : "-";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>FLIGHT PLAN (비행계획서)</Text>
          <Text style={styles.headerMetaLine}>
            Schedule No: {fmtString(schedule.scheduleNo)}
          </Text>
          <Text style={styles.headerMetaLine}>
            Date of Flight (DOF): {fmtString(fpl.dof ?? schedule.flightDate)}
          </Text>
          <Text style={styles.headerMetaLine}>Printed: {printedAt}</Text>
        </View>

        {/* §1 운항 정보 */}
        <SectionBox title={tr(lang, "flightInfo")}>
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field label="DOF" value={fmtString(fpl.dof ?? schedule.flightDate)} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "스케줄 No" : "Schedule No"}
                value={fmtString(schedule.scheduleNo)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "콜사인" : "Callsign"}
                value={fmtString(schedule.callsign)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "등록기호 (REG)" : "Registration (REG)"}
                value={fmtString(fpl.regMark ?? schedule.aircraftId)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "항공기 모델" : "Aircraft Model"}
                value={fmtString(schedule.aircraftModel)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "운항사 (OPR)" : "Operator (OPR)"}
                value={fmtString(fpl.operator)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={lang === "ko" ? "SELCAL 코드" : "SELCAL"}
                value={fmtString(fpl.selcalCode)}
              />
            </GridCell>
          </View>
        </SectionBox>

        {/* §2 비행 규칙 / 유형 */}
        <SectionBox title={tr(lang, "flightRulesType")}>
          <View style={styles.grid}>
            <GridCell cols={2}>
              <Field label={tr(lang, "flightRules")} value={flightRulesValue} />
            </GridCell>
            <GridCell cols={2}>
              <Field label={tr(lang, "flightType")} value={flightTypeValue} />
            </GridCell>
          </View>
        </SectionBox>

        {/* §3 출발 / 도착 — 좌우 2 섹션 */}
        <View style={{ flexDirection: "row", marginBottom: 6 }} wrap={false}>
          <View style={{ flex: 1, marginRight: 3 }}>
            <View style={[styles.section, { marginBottom: 0 }]}>
              <Text style={styles.sectionTitle}>{tr(lang, "departure")}</Text>
              <Row
                label={tr(lang, "departureAerodrome")}
                value={aerodromeLabel(
                  fpl.departureAerodrome ?? schedule.departureHeliportId,
                  heliportByCode,
                )}
              />
              <Row
                label="EOBT"
                value={fmtLocalTime(fpl.departureTime ?? schedule.etd)}
              />
              <Row
                label={tr(lang, "depAlt")}
                value={aerodromeLabel(fpl.departureAlternate, heliportByCode)}
              />
            </View>
          </View>
          <View style={{ flex: 1, marginLeft: 3 }}>
            <View style={[styles.section, { marginBottom: 0 }]}>
              <Text style={styles.sectionTitle}>{tr(lang, "destAlt")}</Text>
              <Row
                label={tr(lang, "destination")}
                value={aerodromeLabel(
                  fpl.destinationAerodrome ?? schedule.arrivalHeliportId,
                  heliportByCode,
                )}
              />
              <Row label="Total EET" value={fmtString(fpl.totalEet)} />
              <Row
                label={tr(lang, "alt1")}
                value={aerodromeLabel(fpl.alternateAerodrome, heliportByCode)}
              />
              <Row
                label={tr(lang, "alt2")}
                value={aerodromeLabel(fpl.secondAlternate, heliportByCode)}
              />
            </View>
          </View>
        </View>

        {/* §4 순항 / 경로 */}
        <SectionBox title={tr(lang, "cruise")}>
          <View style={styles.grid}>
            <GridCell cols={2}>
              <Field
                label={tr(lang, "cruisingSpeed")}
                value={fmtString(fpl.cruisingSpeed)}
              />
            </GridCell>
            <GridCell cols={2}>
              <Field
                label={tr(lang, "cruisingLevel")}
                value={fmtString(fpl.cruisingLevel)}
              />
            </GridCell>
          </View>
          <View style={{ marginTop: 4 }}>
            <Text style={styles.fieldLabel}>{tr(lang, "route")}</Text>
            <View style={styles.routeBlock}>
              <Text style={{ fontSize: 8 }}>{fmtString(fpl.route)}</Text>
            </View>
          </View>
        </SectionBox>

        {/* §5 연료 계획 */}
        <SectionBox title={tr(lang, "fuelPlan")}>
          <View style={styles.grid}>
            <GridCell cols={6}>
              <Field label={tr(lang, "takeoff")} value={fmtNumber(fpl.takeoffFuel)} />
            </GridCell>
            <GridCell cols={6}>
              <Field label={tr(lang, "enroute")} value={fmtNumber(fpl.enrouteFuel)} />
            </GridCell>
            <GridCell cols={6}>
              <Field label={tr(lang, "reserve")} value={fmtNumber(fpl.reserveFuel)} />
            </GridCell>
            <GridCell cols={6}>
              <Field label={tr(lang, "finalRes")} value={fmtNumber(fpl.finalReserveFuel)} />
            </GridCell>
            <GridCell cols={6}>
              <Field label={tr(lang, "diversion")} value={fmtNumber(fpl.diversionFuel)} />
            </GridCell>
            <GridCell cols={6}>
              <Field
                label={tr(lang, "total")}
                value={fmtNumber(fuelTotal)}
                bold
              />
            </GridCell>
          </View>
        </SectionBox>

        {/* §6 승무원 / 탑승객 */}
        <SectionBox title={tr(lang, "crewPersons")}>
          <View style={styles.grid}>
            <GridCell cols={4}>
              <Field
                label={tr(lang, "pic")}
                value={fmtString(fpl.pilotInCommand ?? crewByRole.C)}
              />
            </GridCell>
            <GridCell cols={4}>
              <Field label="SIC" value={fmtString(crewByRole.F)} />
            </GridCell>
            <GridCell cols={4}>
              <Field
                label="Mechanic"
                value={fmtString(crewByRole.MECHANIC ?? crewByRole.Loadmaster)}
              />
            </GridCell>
            <GridCell cols={4}>
              <Field
                label={tr(lang, "personsOnBoard")}
                value={personsOnBoard ? String(personsOnBoard) : "-"}
              />
            </GridCell>
          </View>
        </SectionBox>

        {/* §7 비상 / 보충 */}
        <SectionBox title={tr(lang, "supplementary")}>
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field label={tr(lang, "endurance")} value={fmtString(fpl.endurance)} />
            </GridCell>
            <GridCell cols={3}>
              <Field label={tr(lang, "sarTime")} value={fmtString(fpl.sarTime)} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "emergencyEquipment")}
                value={fmtString(fpl.emergencyEquipment)}
              />
            </GridCell>
          </View>
          {fpl.remarks && (
            <View style={{ marginTop: 6 }}>
              <Text style={styles.fieldLabel}>{tr(lang, "remarks")}</Text>
              <View style={styles.rawBlock}>
                <Text>{fpl.remarks}</Text>
              </View>
            </View>
          )}
          {fpl.otherInfo && (
            <View>
              <Text style={[styles.fieldLabel, { marginTop: 4 }]}>
                {tr(lang, "otherInfo")}
              </Text>
              <View style={styles.rawBlock}>
                <Text>{fpl.otherInfo}</Text>
              </View>
            </View>
          )}
          {fpl.supplementaryInfo && (
            <View>
              <Text style={[styles.fieldLabel, { marginTop: 4 }]}>
                {tr(lang, "supplementaryRaw")}
              </Text>
              <View style={styles.rawBlock}>
                <Text>{fpl.supplementaryInfo}</Text>
              </View>
            </View>
          )}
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
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>{tr(lang, "atsAccept")}</Text>
            <Text style={styles.signatureSub}>{tr(lang, "atsSub")}</Text>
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
