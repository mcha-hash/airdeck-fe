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
import { translate, type Lang } from "@/lib/i18n";
import { pdfFontFamily } from "@/lib/pdf-font";

// 한글 폰트 등록 — 모듈 로드 시 1회. PAX 와 동일한 Pretendard ttf 재사용.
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
  /** PDF 라벨 언어 — 호출부에서 화면 언어를 넘긴다. 미지정 시 ko. */
  lang?: Lang;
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

// 다국어 라벨 — 호출부에서 화면 언어(lang)를 넘긴다. 미지정 시 ko.
const L = {
  flightInfo: { key: "schedule.flightplan-pdf-document.flightInfo" },
  flightRulesType: { key: "schedule.flightplan-pdf-document.flightRulesType" },
  flightRules: { key: "schedule.flightplan-pdf-document.flightRules" },
  flightType: { key: "schedule.flightplan-pdf-document.flightType" },
  departure: { key: "schedule.flightplan-pdf-document.departure" },
  departureAerodrome: { key: "schedule.flightplan-pdf-document.departureAerodrome" },
  depAlt: { key: "schedule.flightplan-pdf-document.depAlt" },
  destAlt: { key: "schedule.flightplan-pdf-document.destAlt" },
  destination: { key: "schedule.flightplan-pdf-document.destination" },
  alt1: { key: "schedule.flightplan-pdf-document.alt1" },
  alt2: { key: "schedule.flightplan-pdf-document.alt2" },
  cruise: { key: "schedule.flightplan-pdf-document.cruise" },
  cruisingSpeed: { key: "schedule.flightplan-pdf-document.cruisingSpeed" },
  cruisingLevel: { key: "schedule.flightplan-pdf-document.cruisingLevel" },
  route: { key: "schedule.flightplan-pdf-document.route" },
  fuelPlan: { key: "schedule.flightplan-pdf-document.fuelPlan" },
  takeoff: { key: "schedule.flightplan-pdf-document.takeoff" },
  enroute: { key: "schedule.flightplan-pdf-document.enroute" },
  reserve: { key: "schedule.flightplan-pdf-document.reserve" },
  finalRes: { key: "schedule.flightplan-pdf-document.finalRes" },
  diversion: { key: "schedule.flightplan-pdf-document.diversion" },
  total: { key: "schedule.flightplan-pdf-document.total" },
  crewPersons: { key: "schedule.flightplan-pdf-document.crewPersons" },
  pic: { key: "schedule.flightplan-pdf-document.pic" },
  personsOnBoard: { key: "schedule.flightplan-pdf-document.personsOnBoard" },
  supplementary: { key: "schedule.flightplan-pdf-document.supplementary" },
  endurance: { key: "schedule.flightplan-pdf-document.endurance" },
  sarTime: { key: "schedule.flightplan-pdf-document.sarTime" },
  emergencyEquipment: { key: "schedule.flightplan-pdf-document.emergencyEquipment" },
  remarks: { key: "schedule.flightplan-pdf-document.remarks" },
  otherInfo: { key: "schedule.flightplan-pdf-document.otherInfo" },
  supplementaryRaw: { key: "schedule.flightplan-pdf-document.supplementaryRaw" },
  picSign: { key: "schedule.flightplan-pdf-document.picSign" },
  dispSign: { key: "schedule.flightplan-pdf-document.dispSign" },
  atsAccept: { key: "schedule.flightplan-pdf-document.atsAccept" },
  atsSub: { key: "schedule.flightplan-pdf-document.atsSub" },
  legal: { key: "schedule.flightplan-pdf-document.legal" },
  generatedAt: { key: "schedule.flightplan-pdf-document.generatedAt" },
  headerTitle: { key: "schedule.flightplan-pdf-document.headerTitle" },
  scheduleNoMeta: { key: "schedule.flightplan-pdf-document.scheduleNoMeta" },
  dofMeta: { key: "schedule.flightplan-pdf-document.dofMeta" },
  printedMeta: { key: "schedule.flightplan-pdf-document.printedMeta" },
  scheduleNo: { key: "schedule.flightplan-pdf-document.scheduleNo" },
  callsign: { key: "schedule.flightplan-pdf-document.callsign" },
  registration: { key: "schedule.flightplan-pdf-document.registration" },
  aircraftModel: { key: "schedule.flightplan-pdf-document.aircraftModel" },
  operator: { key: "schedule.flightplan-pdf-document.operator" },
  selcal: { key: "schedule.flightplan-pdf-document.selcal" },
  totalEet: { key: "schedule.flightplan-pdf-document.totalEet" },
  mechanic: { key: "schedule.flightplan-pdf-document.mechanic" },
  copyright: { key: "schedule.flightplan-pdf-document.copyright" },
} as const;
function tr(lang: Lang, key: keyof typeof L): string {
  return translate(lang, L[key]);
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
    fontSize: 8,
    color: "#b45309", // amber-700 — 확인필요 경고
    marginTop: 14,
  },
  atsFooter: {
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
        <Page size="A4" style={[styles.page, { fontFamily: pdfFontFamily(lang) }]}>
          <Text style={styles.atsTitle}>{atsParts.title}</Text>
          <Text style={styles.atsMono}>{atsParts.mono}</Text>
          {atsParts.note ? (
            <Text style={styles.atsNote}>{atsParts.note}</Text>
          ) : null}
          <Text style={styles.atsFooter}>
            {translate(lang, L.generatedAt, { printedAt })}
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
            {translate(lang, L.dofMeta, {
              dof: fmtString(fpl.dof ?? schedule.flightDate),
            })}
          </Text>
          <Text style={styles.headerMetaLine}>
            {translate(lang, L.printedMeta, { printedAt })}
          </Text>
        </View>

        {/* §1 운항 정보 */}
        <SectionBox title={tr(lang, "flightInfo")}>
          <View style={styles.grid}>
            <GridCell cols={3}>
              <Field label="DOF" value={fmtString(fpl.dof ?? schedule.flightDate)} />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "scheduleNo")}
                value={fmtString(schedule.scheduleNo)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "callsign")}
                value={fmtString(schedule.callsign)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "registration")}
                value={fmtString(fpl.regMark ?? schedule.aircraftId)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "aircraftModel")}
                value={fmtString(schedule.aircraftModel)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "operator")}
                value={fmtString(fpl.operator)}
              />
            </GridCell>
            <GridCell cols={3}>
              <Field
                label={tr(lang, "selcal")}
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
              <Row label={tr(lang, "totalEet")} value={fmtString(fpl.totalEet)} />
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
                label={tr(lang, "mechanic")}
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
            {translate(lang, L.copyright, { printedAt })}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
