"use client";

import * as React from "react";
import type { SchedulePassengerEntry } from "@/services/schedule";
import type { Passenger } from "@/services/passenger";
import type { Crew } from "@/services/crew";

/** 본 컴포넌트는 한국 항공보안 양식 "경항공기 탑승객 명단" 을 그대로 인쇄용으로 렌더링한다.
 *  A4 portrait · 1페이지 기준. wb-manifest-print-view 의 스타일 컨벤션을 따른다. */

interface PaxPrintCrew {
  empNo: string;
  /** PIC / SIC / MECHANIC / … (대문자) */
  role: string;
  name: string;
  birthDate?: string;
  /** 승무원 주소는 회사명으로 고정 — 양식 관행 */
  affiliation?: string;
}

interface PaxPrintPassenger {
  name: string;
  birthDate?: string;
  /** 양식의 "주소" — 회사명 (소속 회사) 으로 표기 */
  affiliation?: string;
  note?: string;
}

interface Props {
  flightDate: string;
  aircraftId: string;
  departure: string;
  arrival: string;
  pilotName: string;
  /** 비행목적 — 양식의 "비행목적" 셀. 기본 "인원수송". */
  flightPurpose?: string;
  crewRows: PaxPrintCrew[];
  passengerRows: PaxPrintPassenger[];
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

export function SchedulePaxPrintView({
  flightDate,
  aircraftId,
  departure,
  arrival,
  pilotName,
  flightPurpose = "인원수송",
  crewRows,
  passengerRows,
  operatorLabel = "케이에비에이션 ㈜",
  printedDateKo,
}: Props) {
  const printDate = printedDateKo ?? nowKoreanDate();

  // 빈 row 채우기 — 양식 시각적 일관성. 너무 많으면 1페이지 초과하므로 MIN_PASSENGER_ROWS 기준.
  const totalRows = crewRows.length + passengerRows.length;
  const fillerCount = Math.max(0, MIN_PASSENGER_ROWS - totalRows);

  return (
    <div
      className="p-[15mm] bg-white text-black font-sans"
      style={{ width: "210mm", boxSizing: "border-box", fontSize: "11pt" }}
    >
      {/* ── 제목 ──────────────────────────────────────────────────────────── */}
      <h1
        className="text-center font-bold mb-6"
        style={{ fontSize: "20pt", letterSpacing: "0.05em" }}
      >
        경항공기 탑승객 명단
      </h1>

      {/* ── 1. 비행계획 ──────────────────────────────────────────────────── */}
      <section className="mb-4" style={{ breakInside: "avoid" }}>
        <h2 className="font-bold mb-1.5" style={{ fontSize: "12pt" }}>
          1. 비행계획
        </h2>
        <table
          className="w-full border-collapse"
          style={{ fontSize: "10pt" }}
        >
          <thead>
            <tr style={{ backgroundColor: "#fff2cc" }}>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                일자
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                등록기호
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                출발지
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                목적지
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                조종사
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                비행목적
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-1.5 text-center">
                {flightDate || "-"}
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                {aircraftId || "-"}
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                {departure || "-"}
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                {arrival || "-"}
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                {pilotName || "-"}
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                {flightPurpose}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ── 2. 탑승자(승무원 포함) 인적사항 ───────────────────────────────── */}
      <section className="mb-4" style={{ breakInside: "avoid" }}>
        <h2 className="font-bold mb-1.5" style={{ fontSize: "12pt" }}>
          2. 탑승자(승무원 포함) 인적사항
        </h2>
        <table
          className="w-full border-collapse"
          style={{ fontSize: "10pt" }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f2f2f2" }}>
              <th className="border border-black px-2 py-1 text-center font-semibold w-[70px]">
                구분
              </th>
              <th className="border border-black px-2 py-1 text-center font-semibold">
                성명
              </th>
              <th className="border border-black px-2 py-1 text-center font-semibold w-[110px]">
                생년월일
              </th>
              <th className="border border-black px-2 py-1 text-center font-semibold">
                주&nbsp;&nbsp;소
              </th>
              <th className="border border-black px-2 py-1 text-center font-semibold w-[80px]">
                비고
              </th>
            </tr>
          </thead>
          <tbody>
            {crewRows.map((c, i) => (
              <tr key={`crew-${i}-${c.empNo}`}>
                <td className="border border-black px-2 py-1 text-center">
                  승무원
                </td>
                <td className="border border-black px-2 py-1">{c.name}</td>
                <td className="border border-black px-2 py-1 text-center font-mono">
                  {c.birthDate ?? ""}
                </td>
                <td className="border border-black px-2 py-1">
                  {c.affiliation ?? operatorLabel}
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {c.role}
                </td>
              </tr>
            ))}
            {passengerRows.map((p, i) => (
              <tr key={`pax-${i}-${p.name}`}>
                <td className="border border-black px-2 py-1 text-center">
                  승객
                </td>
                <td className="border border-black px-2 py-1">{p.name}</td>
                <td className="border border-black px-2 py-1 text-center font-mono">
                  {p.birthDate ?? ""}
                </td>
                <td className="border border-black px-2 py-1">
                  {p.affiliation ?? ""}
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {p.note ?? ""}
                </td>
              </tr>
            ))}
            {Array.from({ length: fillerCount }).map((_, i) => (
              <tr key={`filler-${i}`}>
                <td className="border border-black px-2 py-1 text-center">
                  &nbsp;
                </td>
                <td className="border border-black px-2 py-1">&nbsp;</td>
                <td className="border border-black px-2 py-1">&nbsp;</td>
                <td className="border border-black px-2 py-1">&nbsp;</td>
                <td className="border border-black px-2 py-1">&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1" style={{ fontSize: "8.5pt" }}>
          ※ 구분: 승무원, 일반탑승객으로 구분(승무원 경우 담당직무 표시)
        </p>
      </section>

      {/* ── 3. 이동경로 + 동의 ──────────────────────────────────────────── */}
      <section className="mb-4" style={{ breakInside: "avoid" }}>
        <h2 className="font-bold mb-1.5" style={{ fontSize: "12pt" }}>
          3. 이동경로(계류장지역 탑승객 이동 및 운송수단):
        </h2>
        <div
          className="mb-2 leading-relaxed pl-3"
          style={{ fontSize: "9.5pt" }}
        >
          <p>
            상기와 같이 경항공기 탑승객(승무원포함) 명단을 제출하며, 항공관련
            법규와
          </p>
          <p>
            한국공항공사 보안 및 이동지역 관련 규정 등을 준수할 것을 서약합니다.
          </p>
          <p className="mt-1">
            또한 상기 개인정보에 관련 사항이 「개인정보보호법」 등 관련 법률에
            따라 아래와 같이
          </p>
          <p>개인정보가 활용됨을 인지하고 이에 동의합니다.</p>
        </div>

        <table
          className="w-full border-collapse"
          style={{ fontSize: "10pt" }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f2f2f2" }}>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                수집, 이용목적
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                수집항목
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                보유 및 이용기간
              </th>
              <th className="border border-black px-2 py-1.5 text-center font-semibold">
                개인정보 제3자 제공여부
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-1.5 text-center">
                보호구역 출입
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                상기내용과 동일
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                1년
              </td>
              <td className="border border-black px-2 py-1.5 text-center">
                미제공
              </td>
            </tr>
          </tbody>
        </table>

        <p
          className="mt-2 leading-relaxed"
          style={{ fontSize: "9pt" }}
        >
          ※ 상기 개인정보의 제공은 거부할 수 있으며, 거부시 보호구역 출입이
          제한될 수 있습니다.
        </p>
        <p
          className="mt-1 leading-relaxed font-semibold"
          style={{ fontSize: "9pt", color: "#cc0000" }}
        >
          ※ 민간항공 운항시 여객과 섞임 방지를 위하여 인솔자 책임아래 교육생
          이동지역 이동을 통제한다.
        </p>

        <div className="text-center mt-3" style={{ fontSize: "11pt" }}>
          {printDate}
        </div>

        <div className="flex items-center justify-between mt-3 px-2">
          <div style={{ fontSize: "10.5pt" }}>
            <span className="font-semibold">경항공기 업체명 :</span>{" "}
            {operatorLabel}
          </div>
          <div style={{ fontSize: "10.5pt" }}>
            <span className="font-semibold">사업자 또는 기장 :</span>{" "}
            <span className="inline-block w-24 border-b border-black">
              &nbsp;
            </span>{" "}
            (인)
          </div>
        </div>
      </section>

      {/* ── 4. 확인자 ──────────────────────────────────────────────────── */}
      <section style={{ breakInside: "avoid" }}>
        <h2 className="font-bold mb-1.5" style={{ fontSize: "12pt" }}>
          4. 확인자
        </h2>
        <p className="pl-3 mb-3" style={{ fontSize: "10pt" }}>
          상기 탑승객(승무원 포함) 명단을 확인함.
        </p>
        <div className="text-center my-3" style={{ fontSize: "11pt" }}>
          년&nbsp;&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;일
        </div>
        <div
          className="flex items-center justify-center gap-6 mt-2"
          style={{ fontSize: "10.5pt" }}
        >
          <span className="font-semibold">확인자</span>
          <span>
            소속:{" "}
            <span className="inline-block w-32 border-b border-black">
              &nbsp;
            </span>
          </span>
          <span>
            성명:{" "}
            <span className="inline-block w-32 border-b border-black">
              &nbsp;
            </span>{" "}
            (인)
          </span>
        </div>
      </section>
    </div>
  );
}

/** 외부에서 쉽게 데이터 매핑할 수 있는 헬퍼 — Crew/Passenger master + schedule entry 를 PaxPrintCrew/Passenger 로 변환 */
export function mapPaxPrintRows(args: {
  crews: { crewId?: string; role?: string; crewName?: string }[];
  crewMaster: Map<string, Crew & { employeeNo: string }>;
  passengers: SchedulePassengerEntry[];
  passengerMaster: Map<string, Passenger & { id: string }>;
  /** businessNo → companyName lookup. 양식 "소속" 컬럼에 회사명 표기용. */
  companyMap?: Record<string, string>;
  operatorLabel?: string;
}): { crewRows: PaxPrintCrew[]; passengerRows: PaxPrintPassenger[] } {
  const {
    crews,
    crewMaster,
    passengers,
    passengerMaster,
    companyMap = {},
    operatorLabel,
  } = args;

  // role 우선순위: PIC > SIC > 나머지
  const roleOrder = (r: string) =>
    r === "PIC" ? 0 : r === "SIC" ? 1 : r === "MECHANIC" ? 2 : 3;
  const orderedCrews = [...crews].sort(
    (a, b) =>
      roleOrder((a.role ?? "").toUpperCase()) -
      roleOrder((b.role ?? "").toUpperCase()),
  );

  const crewRows: PaxPrintCrew[] = orderedCrews
    .filter((c) => c.crewId)
    .map((c) => {
      const m = c.crewId ? crewMaster.get(c.crewId) : undefined;
      return {
        empNo: c.crewId ?? "",
        role: (c.role ?? "").toUpperCase(),
        name: m?.crewName ?? c.crewName ?? c.crewId ?? "",
        birthDate: m?.birthDate,
        affiliation: operatorLabel,
      };
    });

  const passengerRows: PaxPrintPassenger[] = passengers.map((p) => {
    const m = p.passengerId ? passengerMaster.get(p.passengerId) : undefined;
    // 양식의 "소속" — companyId(=businessNo) → companyName lookup. 매핑 실패 시 companyId 자연키 fallback.
    const companyName =
      m?.companyId && companyMap[m.companyId]
        ? companyMap[m.companyId]
        : (m?.companyId ?? "");
    return {
      name: p.passengerName ?? m?.passengerName ?? "",
      birthDate: m?.birthDate,
      affiliation: companyName,
      note: p.seatNo ?? "",
    };
  });

  return { crewRows, passengerRows };
}
