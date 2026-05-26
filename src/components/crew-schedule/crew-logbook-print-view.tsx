"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Printer, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/layout/language-provider";

export interface CrewLogbookRow {
  id: string;
  date: string;
  type: string;
  totalTime: number;
  registration: string;
  from: string;
  to: string;
  pic: number | null;
  sic: number | null;
  remarks: string;
}

interface Props {
  /** 사번 — PDF 파일명/헤더 표기용 */
  employeeNo: string;
  /** 한글 성명 */
  crewName: string | undefined;
  /** 영문 성명 */
  nameEn: string | undefined;
  /** 면허번호 — 헤더 표시 (있을 때만) */
  licenseNo: string | undefined;
  /** 합계가 계산된 로그북 row */
  rows: CrewLogbookRow[];
  /** Dialog 닫기 */
  onClose?: () => void;
  /** 동일 employeeNo 의 N번째 PDF — 파일명 suffix */
  nextPdfIndex?: number;
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

interface PrintBodyProps {
  employeeNo: string;
  crewName: string | undefined;
  nameEn: string | undefined;
  licenseNo: string | undefined;
  rows: CrewLogbookRow[];
  periodLabel: string;
  printedAt: string;
  t: (m: { ko: string; en: string }) => string;
}

function PrintBody({
  employeeNo,
  crewName,
  nameEn,
  licenseNo,
  rows,
  periodLabel,
  printedAt,
  t,
}: PrintBodyProps) {
  const sumTotal = rows.reduce((a, r) => a + r.totalTime, 0);
  const sumPic = rows.reduce((a, r) => a + (r.pic ?? 0), 0);
  const sumSic = rows.reduce((a, r) => a + (r.sic ?? 0), 0);

  // 가로 A4 (297mm x 210mm) — margin 10mm 가정 시 content width 277mm
  return (
    <div className="p-[10mm] w-[297mm] bg-white text-black">
      {/* 헤더 */}
      <div className="w-full flex flex-col items-center justify-center space-y-2 mb-4 border-b-2 border-black pb-3">
        <h1 className="text-2xl font-black tracking-tighter w-full text-center">
          K-AVIATION
        </h1>
        <h2 className="text-base font-bold border-y-2 border-black/20 py-1 px-6">
          PILOT FLIGHT LOGBOOK (비행 경력)
        </h2>
        <div className="text-[10px] text-center space-y-0.5 font-mono">
          <p>
            {t({ ko: "성명", en: "Name" })}:{" "}
            {crewName ?? "-"}
            {nameEn ? ` (${nameEn})` : ""}
            {"  ·  "}
            {t({ ko: "사번", en: "Emp No" })}: {employeeNo}
            {licenseNo ? `  ·  ${t({ ko: "면허", en: "License" })}: ${licenseNo}` : ""}
          </p>
          <p>
            {t({ ko: "기간", en: "Period" })}: {periodLabel}
            {"  ·  "}
            {t({ ko: "총 건수", en: "Entries" })}: {rows.length}
            {"  ·  "}
            {t({ ko: "출력", en: "Printed" })}: {printedAt}
          </p>
        </div>
      </div>

      {/* 표 */}
      <table className="w-full border-collapse text-[9px] font-mono tabular-nums">
        <thead>
          <tr className="bg-black/10">
            <Th>{t({ ko: "날짜", en: "Date" })}</Th>
            <Th>{t({ ko: "기종", en: "Type" })}</Th>
            <Th align="right">{t({ ko: "총 시간", en: "Total" })}</Th>
            <Th align="right">{t({ ko: "착륙", en: "LDG" })}</Th>
            <Th>{t({ ko: "등록기호", en: "Reg" })}</Th>
            <Th>{t({ ko: "출발", en: "From" })}</Th>
            <Th>{t({ ko: "경유", en: "Via" })}</Th>
            <Th>{t({ ko: "도착", en: "To" })}</Th>
            <Th align="right">PIC</Th>
            <Th align="right">{t({ ko: "교관", en: "Instr" })}</Th>
            <Th align="right">SIC</Th>
            <Th align="right">XC</Th>
            <Th align="right">{t({ ko: "교육", en: "Rcv" })}</Th>
            <Th align="right">{t({ ko: "야간", en: "Night" })}</Th>
            <Th align="right">{t({ ko: "계기 모의", en: "Inst Sim" })}</Th>
            <Th align="right">{t({ ko: "계기 실제", en: "Inst Act" })}</Th>
            <Th align="right">{t({ ko: "접근", en: "Appr" })}</Th>
            <Th align="right">{t({ ko: "체공", en: "Hold" })}</Th>
            <Th>{t({ ko: "비고", en: "Remarks" })}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={19}
                className="border border-black/60 p-3 text-center text-[10px]"
              >
                {t({ ko: "기록 없음", en: "No records" })}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id} className="break-inside-avoid">
                <Td>{r.date || "—"}</Td>
                <Td>{r.type || "—"}</Td>
                <Td align="right">
                  {r.totalTime > 0 ? r.totalTime.toFixed(1) : "—"}
                </Td>
                <Td align="right">—</Td>
                <Td>{r.registration || "—"}</Td>
                <Td>{r.from || "—"}</Td>
                <Td>—</Td>
                <Td>{r.to || "—"}</Td>
                <Td align="right">
                  {r.pic !== null ? r.pic.toFixed(1) : "—"}
                </Td>
                <Td align="right">—</Td>
                <Td align="right">
                  {r.sic !== null ? r.sic.toFixed(1) : "—"}
                </Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td align="right">—</Td>
                <Td>{r.remarks || "—"}</Td>
              </tr>
            ))
          )}
          {/* 합계 행 */}
          {rows.length > 0 && (
            <tr className="bg-black/10 font-bold">
              <Td>
                {t({ ko: "합계", en: "Total" })}
              </Td>
              <Td>—</Td>
              <Td align="right">{sumTotal.toFixed(1)}</Td>
              <Td align="right">—</Td>
              <Td>—</Td>
              <Td>—</Td>
              <Td>—</Td>
              <Td>—</Td>
              <Td align="right">{sumPic > 0 ? sumPic.toFixed(1) : "—"}</Td>
              <Td align="right">—</Td>
              <Td align="right">{sumSic > 0 ? sumSic.toFixed(1) : "—"}</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td align="right">—</Td>
              <Td>—</Td>
            </tr>
          )}
        </tbody>
      </table>

      {/* 서명란 */}
      <div className="grid grid-cols-2 gap-12 mt-8 pt-4" style={{ breakInside: "avoid" }}>
        <SignatureBox label={t({ ko: "본인 서명", en: "Pilot Signature" })} />
        <SignatureBox label={t({ ko: "확인자 서명", en: "Verifier Signature" })} />
      </div>

      {/* Footer */}
      <div className="text-center pt-6 mt-6 text-[9px] text-gray-500 border-t border-black/30">
        <p>
          {t({
            ko: "본 문서는 K-Aviation의 자산이며 대외비로 관리되어야 합니다.",
            en: "This document is the property of K-Aviation and must be handled as confidential.",
          })}
        </p>
        <p className="mt-1">
          © 2026 K-Aviation. All rights reserved. · Printed: {printedAt}
        </p>
      </div>
    </div>
  );
}

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`border border-black/60 px-1.5 py-1 font-bold uppercase tracking-wide text-[9px] ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <td
      className={`border border-black/40 px-1.5 py-0.5 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </td>
  );
}

function SignatureBox({ label }: { label: string }) {
  return (
    <div className="text-center">
      <div className="h-10 border-b border-black mb-1" />
      <p className="text-[10px] font-bold">{label}</p>
    </div>
  );
}

export function CrewLogbookPrintView({
  employeeNo,
  crewName,
  nameEn,
  licenseNo,
  rows,
  onClose,
  nextPdfIndex = 1,
}: Props) {
  const { t } = useLanguage();
  const [isPrinting, setIsPrinting] = React.useState(false);

  // 기간 라벨 — rows 의 first/last date (rows 는 DESC 정렬)
  const periodLabel = (() => {
    if (rows.length === 0) return "—";
    const first = rows[0].date;
    const last = rows[rows.length - 1].date;
    if (!first || !last) return first || last || "—";
    if (first === last) return first;
    return `${last} ~ ${first}`;
  })();

  const printedAt = nowKst();

  function handlePrint() {
    setIsPrinting(true);
    const originalTitle = document.title;
    const safe = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "-");
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${today.getFullYear()}${pad(today.getMonth() + 1)}${pad(today.getDate())}`;
    const filename = `LOGBOOK_${safe(employeeNo)}_${stamp}_${nextPdfIndex}`;
    document.title = filename;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const cleanup = () => {
          setIsPrinting(false);
          document.title = originalTitle;
          window.removeEventListener("afterprint", cleanup);
        };
        window.addEventListener("afterprint", cleanup);
        window.print();
      });
    });
  }

  const bodyProps: PrintBodyProps = {
    employeeNo,
    crewName,
    nameEn,
    licenseNo,
    rows,
    periodLabel,
    printedAt,
    t,
  };

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }

          body > *:not(#crew-logbook-print-portal) {
            display: none !important;
          }

          #crew-logbook-print-portal {
            display: block !important;
            width: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
          }
        }
      `}</style>

      <div className="flex flex-col h-full bg-card/50">
        <div className="flex-none p-4 border-b border-border flex justify-between items-center bg-background">
          <div className="flex flex-col">
            <h2 className="text-xl font-bold tracking-tight">
              {t({ ko: "로그북 인쇄 미리보기", en: "Logbook Print Preview" })}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 font-mono">
              {crewName ?? "-"} · {employeeNo}
            </p>
          </div>
          <div className="flex gap-2">
            {onClose && (
              <Button variant="outline" size="sm" onClick={onClose}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t({ ko: "닫기", en: "Close" })}
              </Button>
            )}
            <Button variant="default" size="sm" onClick={handlePrint}>
              <Printer className="mr-2 h-4 w-4" />
              {t({ ko: "인쇄 / PDF로 저장", en: "Print / Save as PDF" })}
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 relative">
          <ScrollArea className="h-full w-full">
            {/* 가로 A4 미리보기 — 297mm x 210mm */}
            <div className="my-6 mx-auto w-[297mm] min-h-[210mm] bg-white border border-border/60 shadow-sm rounded-xl overflow-hidden">
              <PrintBody {...bodyProps} />
            </div>
          </ScrollArea>
        </div>
      </div>

      {isPrinting &&
        typeof window !== "undefined" &&
        createPortal(
          <div id="crew-logbook-print-portal" style={{ display: "none" }}>
            <PrintBody {...bodyProps} />
          </div>,
          document.body
        )}
    </>
  );
}
