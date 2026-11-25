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
import type { AircraftVariant } from "@/lib/wb-aircraft-data";
import type { WbResult } from "@/lib/wb-calculator";
import { translate } from "@/lib/i18n";
import {
  CgEnvelopePdfChart,
  WeightBreakdownPdfChart,
} from "./wb-pdf-charts";

// 한글 폰트 등록 — PAX/FPL 와 동일 Pretendard ttf 재사용.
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

export interface WbManifestPdfDocumentProps {
  variant: AircraftVariant;
  result: WbResult;
  flightDate: string;
  scheduleNo?: string;
  /** PDF 상단·푸터 timestamp — 호출부에서 지정 가능 */
  printedAt?: string;
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

const C = {
  black: "#000000",
  border: "#333333",
  borderSoft: "#999999",
  muted: "#666666",
  rowSubtotal: "#f3f4f6",
  rowGrand: "#d1d5db",
  bgInfo: "#f9fafb",
  ok: "#166534",
  bad: "#991b1b",
};

const styles = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    fontSize: 9,
    paddingTop: 28,
    paddingBottom: 28,
    paddingLeft: 42,
    paddingRight: 42,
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
    fontSize: 14,
    fontWeight: "bold",
    paddingVertical: 3,
    paddingHorizontal: 16,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: "#cccccc",
    borderStyle: "solid",
    marginBottom: 4,
  },
  headerMetaLine: { fontSize: 8, textAlign: "center", marginTop: 1 },

  // 섹션
  section: {
    borderWidth: 1,
    borderColor: C.black,
    borderStyle: "solid",
    padding: 6,
    marginBottom: 4,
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
  // 섹션 제목 (table 위 — 박스 없는 버전)
  bareSectionTitle: {
    fontSize: 8,
    fontWeight: "bold",
    textTransform: "uppercase",
    paddingBottom: 2,
    marginBottom: 4,
    borderBottomWidth: 2,
    borderBottomColor: C.black,
    borderStyle: "solid",
  },

  // 기체 정보 grid
  infoGrid: { flexDirection: "row", flexWrap: "wrap" },
  infoCell: { width: "20%", paddingRight: 4, paddingBottom: 4 },
  infoLabel: {
    fontSize: 7,
    fontWeight: "bold",
    textTransform: "uppercase",
    color: C.muted,
  },
  infoValue: { fontSize: 9, marginTop: 1 },

  // 결과 표
  table: {
    width: "100%",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    marginBottom: 6,
  },
  trHeader: { flexDirection: "row", backgroundColor: "#1a1a1a" },
  tr: { flexDirection: "row" },
  trSubtotal: { backgroundColor: C.rowSubtotal },
  trGrand: { backgroundColor: C.rowGrand },
  th: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    borderStyle: "solid",
    paddingVertical: 2,
    paddingHorizontal: 4,
    fontSize: 8,
    fontWeight: "bold",
    color: "#ffffff",
  },
  td: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.borderSoft,
    borderStyle: "solid",
    paddingVertical: 2,
    paddingHorizontal: 4,
    fontSize: 8,
  },
  thLeft: { textAlign: "left" },
  thRight: { textAlign: "right" },
  tdLeft: { textAlign: "left" },
  tdRight: { textAlign: "right" },

  // 메트릭 박스
  metricsRow: { flexDirection: "row", marginTop: 0 },
  metricsCol: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.borderSoft,
    borderStyle: "solid",
    padding: 4,
    marginHorizontal: 2,
    alignItems: "center",
  },
  metricLabel: { fontSize: 7, color: C.muted, marginBottom: 1 },
  metricValue: { fontSize: 11, fontWeight: "bold" },
  metricSub: { fontSize: 7, color: C.muted, marginTop: 1 },

  // 시각화
  vizRow: { flexDirection: "row", marginTop: 2, marginBottom: 4 },
  vizBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.borderSoft,
    borderStyle: "solid",
    padding: 4,
    marginHorizontal: 2,
  },
  vizTitle: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 3,
  },

  // 한계 초과 박스
  exceedBox: {
    borderWidth: 2,
    borderColor: C.black,
    borderStyle: "solid",
    padding: 4,
    marginBottom: 4,
    backgroundColor: C.bgInfo,
  },

  // 서명
  signatureRow: {
    flexDirection: "row",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 2,
    borderTopColor: C.black,
    borderStyle: "solid",
  },
  signatureBox: { flex: 1, marginHorizontal: 6, alignItems: "center" },
  signatureLine: {
    borderBottomWidth: 1,
    borderBottomColor: C.black,
    borderStyle: "solid",
    width: "100%",
    height: 24,
  },
  signatureLabel: {
    fontSize: 8,
    fontWeight: "bold",
    marginTop: 4,
    textAlign: "center",
  },
  footerText: {
    flex: 1,
    fontSize: 7,
    color: C.muted,
    textAlign: "right",
    alignSelf: "flex-end",
  },
});

// ─── 컴포넌트 ────────────────────────────────────────────────────────────────

function InfoField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoCell}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Metric({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: "ok" | "danger";
}) {
  const color =
    highlight === "ok" ? C.ok : highlight === "danger" ? C.bad : C.black;
  return (
    <View style={styles.metricsCol}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      {sub ? <Text style={styles.metricSub}>{sub}</Text> : null}
    </View>
  );
}

export function WbManifestPdfDocument(props: WbManifestPdfDocumentProps) {
  const { variant, result, flightDate, scheduleNo, printedAt: printedAtProp } = props;
  const printedAt = printedAtProp ?? nowKst();

  const hasExceedances =
    !!result.exceedances.maxGrossWeight ||
    !!result.exceedances.baggage ||
    !!result.exceedances.cgForward ||
    !!result.exceedances.cgAft;

  // 열 폭 — 항목(자유), 수, 중량 KG, 중량 LB, ARM IN, MOMENT/100
  const TABLE_COL = {
    item: 0, // flex:1
    qty: 36,
    kg: 60,
    lb: 60,
    arm: 50,
    moment: 60,
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* 헤더 */}
        <View style={styles.headerBlock} wrap={false}>
          <Text style={styles.headerBrand}>K-AVIATION</Text>
          <Text style={styles.headerTitle}>WEIGHT & BALANCE MANIFEST</Text>
          {scheduleNo ? (
            <Text style={styles.headerMetaLine}>Schedule No: {scheduleNo}</Text>
          ) : null}
          <Text style={styles.headerMetaLine}>
            Date of Flight (DOF): {flightDate}
          </Text>
          <Text style={styles.headerMetaLine}>Printed: {printedAt}</Text>
        </View>

        {/* §1 기체 정보 */}
        <View style={styles.section} wrap={false}>
          <Text style={styles.sectionTitle}>기체 정보</Text>
          <View style={styles.infoGrid}>
            <InfoField label="등록기호" value={variant.regMark} />
            <InfoField label="구성" value={translate("ko", variant.variantLabel)} />
            <InfoField label="비행일" value={flightDate} />
            <InfoField
              label="계절 (인당 중량)"
              value={`${result.isSummer ? "하계" : "동계"} / ${result.paxKgPerPerson} kg`}
            />
            <InfoField
              label="기본 공허 중량"
              value={`${variant.basicEmptyWeightKg.toLocaleString()} kg`}
            />
            <InfoField
              label="최대 이륙 중량"
              value={`${variant.maxGrossWeightKg.toLocaleString()} kg`}
            />
            <InfoField
              label="CG 전방 한계"
              value={`${variant.cgLimitForwardIn} IN`}
            />
            <InfoField
              label="CG 후방 한계"
              value={`${variant.cgLimitAftIn} IN`}
            />
            <InfoField
              label="수하물 한계"
              value={`${variant.maxBaggageKg} kg`}
            />
          </View>
        </View>

        {/* §2 W&B 결과표 */}
        <Text style={styles.bareSectionTitle}>중량 및 평형 계산표</Text>
        <View style={styles.table} wrap={false}>
          <View style={styles.trHeader}>
            <Text style={[styles.th, styles.thLeft, { flex: 1 }]}>항목</Text>
            <Text style={[styles.th, styles.thRight, { width: TABLE_COL.qty }]}>수</Text>
            <Text style={[styles.th, styles.thRight, { width: TABLE_COL.kg }]}>중량 (KG)</Text>
            <Text style={[styles.th, styles.thRight, { width: TABLE_COL.lb }]}>중량 (LB)</Text>
            <Text style={[styles.th, styles.thRight, { width: TABLE_COL.arm }]}>ARM (IN)</Text>
            <Text style={[styles.th, styles.thRight, { width: TABLE_COL.moment }]}>모멘트/100</Text>
          </View>
          {result.rows.map((row) => {
            const rowStyle = row.isGrandTotal
              ? styles.trGrand
              : row.isSubtotal
                ? styles.trSubtotal
                : undefined;
            const weight = row.isGrandTotal || row.isSubtotal ? 600 : 400;
            return (
              <View
                key={row.key}
                style={rowStyle ? [styles.tr, rowStyle] : styles.tr}
              >
                <Text
                  style={[
                    styles.td,
                    styles.tdLeft,
                    { flex: 1, fontWeight: weight },
                  ]}
                >
                  {translate("ko", row.label)}
                </Text>
                <Text
                  style={[styles.td, styles.tdRight, { width: TABLE_COL.qty }]}
                >
                  {row.count != null ? String(row.count) : "—"}
                </Text>
                <Text
                  style={[
                    styles.td,
                    styles.tdRight,
                    { width: TABLE_COL.kg, fontWeight: weight },
                  ]}
                >
                  {row.weightKg.toFixed(1)}
                </Text>
                <Text
                  style={[
                    styles.td,
                    styles.tdRight,
                    { width: TABLE_COL.lb, color: C.muted },
                  ]}
                >
                  {row.weightLb.toFixed(1)}
                </Text>
                <Text
                  style={[styles.td, styles.tdRight, { width: TABLE_COL.arm }]}
                >
                  {row.armIn != null ? row.armIn.toFixed(1) : "—"}
                </Text>
                <Text
                  style={[
                    styles.td,
                    styles.tdRight,
                    { width: TABLE_COL.moment, fontWeight: weight },
                  ]}
                >
                  {row.momentDiv100 != null
                    ? row.momentDiv100.toFixed(1)
                    : "—"}
                </Text>
              </View>
            );
          })}
        </View>

        {/* §3 CG 요약 메트릭 */}
        <View style={styles.section} wrap={false}>
          <Text style={styles.sectionTitle}>CG 요약</Text>
          <View style={styles.metricsRow}>
            <Metric
              label="CG 위치"
              value={`${result.cgIn.toFixed(2)} IN`}
            />
            <Metric
              label="이륙 중량 (TOW)"
              value={`${result.takeoffWeightKg.toFixed(1)} kg`}
              sub={`${result.takeoffWeightLb.toFixed(1)} lb`}
            />
            <Metric
              label="영연료 중량 (ZFW)"
              value={`${result.zeroFuelWeightKg.toFixed(1)} kg`}
              sub={`${result.zeroFuelWeightLb.toFixed(1)} lb`}
            />
            <Metric
              label="한계 준수"
              value={result.withinLimits ? "정상" : "초과"}
              highlight={result.withinLimits ? "ok" : "danger"}
            />
          </View>
        </View>

        {/* §4 시각화 */}
        <Text style={styles.bareSectionTitle}>시각화</Text>
        <View style={styles.vizRow} wrap={false}>
          <View style={styles.vizBox}>
            <Text style={styles.vizTitle}>중량 분포</Text>
            <WeightBreakdownPdfChart result={result} />
          </View>
          <View style={styles.vizBox}>
            <Text style={styles.vizTitle}>CG 엔벨로프</Text>
            <CgEnvelopePdfChart variant={variant} result={result} />
          </View>
        </View>

        {/* §5 한계 초과 */}
        {hasExceedances && (
          <View style={styles.exceedBox} wrap={false}>
            <Text style={styles.sectionTitle}>한계 초과 항목</Text>
            {result.exceedances.maxGrossWeight && (
              <Text style={{ fontSize: 8, marginBottom: 1, fontWeight: 600 }}>
                {`이륙 중량 초과: ${result.takeoffWeightKg.toFixed(0)} kg > ${variant.maxGrossWeightKg.toLocaleString()} kg`}
              </Text>
            )}
            {result.exceedances.baggage && (
              <Text style={{ fontSize: 8, marginBottom: 1, fontWeight: 600 }}>
                수하물 한계 초과
              </Text>
            )}
            {result.exceedances.cgForward && (
              <Text style={{ fontSize: 8, marginBottom: 1, fontWeight: 600 }}>
                {`CG 전방 초과: ${result.cgIn.toFixed(2)} IN < ${variant.cgLimitForwardIn} IN`}
              </Text>
            )}
            {result.exceedances.cgAft && (
              <Text style={{ fontSize: 8, marginBottom: 1, fontWeight: 600 }}>
                {`CG 후방 초과: ${result.cgIn.toFixed(2)} IN > ${variant.cgLimitAftIn} IN`}
              </Text>
            )}
          </View>
        )}

        {/* §6 서명 + 푸터 */}
        <View style={styles.signatureRow} wrap={false}>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>조종사 서명 (PIC)</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>운항관리사 확인</Text>
          </View>
          <Text style={styles.footerText}>AirDeck v1</Text>
        </View>
      </Page>
    </Document>
  );
}
