"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Printer, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useScheduleDetail,
  formatLocalTime,
  type ScheduleCrew,
} from "@/services/schedule";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useCrewList } from "@/services/crew";
import { useFlightplan } from "@/services/flightplan";
import { useFlightplanDraftStore } from "@/store/use-flightplan-draft-store";
import {
  FLIGHT_RULES_OPTIONS,
  FLIGHT_TYPE_OPTIONS,
} from "@/lib/flightplan-options";
import { findCrewBySeat } from "@/lib/crew-seat";

interface Props {
  scheduleId: string;
  /** 닫기 핸들러 — Dialog 모드에서 부모가 close 처리. 미제공 시 "돌아가기" 버튼 숨김. */
  onClose?: () => void;
  /** PDF 파일명 자동 증가 인덱스 — 동일 schedule N번째 PDF. 미지정 시 1. */
  nextPdfIndex?: number;
}

type LangMap = { ko: string; en: string };

function lookupCodeLabel(
  value: string | undefined,
  options: readonly { value: string; label: LangMap }[],
  lang: "ko" | "en"
): string {
  if (!value) return "-";
  const opt = options.find((o) => o.value === value);
  return opt ? opt.label[lang] : value;
}

function fmtNumber(v: number | undefined | null, unit?: string): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "-";
  return unit ? `${v} ${unit}` : String(v);
}

function fmtString(v: string | undefined | null): string {
  return v && v.length > 0 ? v : "-";
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

// ─── 인쇄용 데이터 타입 ────────────────────────────────────────────────────────

interface PrintData {
  scheduleNo: string | undefined | null;
  flightDate: string | undefined | null;
  callsign: string | undefined | null;
  aircraftId: string | undefined | null;
  aircraftModel: string | undefined;
  departureHeliportId: string | undefined | null;
  arrivalHeliportId: string | undefined | null;
  etd: string | undefined | null;
  crewCount: number;
  passengerCount: number;
}

interface FplData {
  dof?: string | null;
  regMark?: string | null;
  operator?: string | null;
  selcalCode?: string | null;
  flightRules?: string | null;
  flightType?: string | null;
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

// ─── 실제 인쇄 마크업 — 미리보기와 portal 인쇄 양쪽에서 공유 ──────────────────

interface PrintBodyProps {
  schedule: PrintData;
  fpl: FplData;
  crewByRole: Record<string, string>;
  heliportByCode: Map<string, string>;
  lang: "ko" | "en";
  t: (map: { ko: string; en: string }) => string;
  printedAt: string;
  fuelTotal: number | undefined;
  personsOnBoard: number;
}

function PrintBody({
  schedule,
  fpl,
  crewByRole,
  heliportByCode,
  lang,
  t,
  printedAt,
  fuelTotal,
  personsOnBoard,
}: PrintBodyProps) {
  function aerodromeLabel(code: string | undefined | null): string {
    if (!code) return "-";
    const name = heliportByCode.get(code);
    return name ? `${code} (${name})` : code;
  }

  return (
    <div className="p-[15mm] space-y-3 w-[210mm] bg-white text-black">
      {/* 헤더 */}
      <div className="w-full flex flex-col items-center justify-center space-y-3 mb-8 border-b-2 border-black pb-6">
        <h1 className="text-3xl font-black tracking-tighter w-full text-center">
          K-AVIATION
        </h1>
        <h2 className="text-xl font-bold border-y-2 border-black/20 py-2 px-8">
          FLIGHT PLAN (비행계획서)
        </h2>
        <div className="text-xs text-center space-y-0.5 font-mono">
          <p>Schedule No: {fmtString(schedule.scheduleNo)}</p>
          <p>Date of Flight (DOF): {fmtString(fpl.dof ?? schedule.flightDate)}</p>
          <p>Printed: {printedAt}</p>
        </div>
      </div>

      {/* §1 운항 정보 */}
      <PrintSection title={t({ ko: "운항 정보", en: "Flight Information" })}>
        <PrintGrid cols={3}>
          <PrintField label="DOF" value={fmtString(fpl.dof ?? schedule.flightDate)} mono />
          <PrintField label={t({ ko: "스케줄 No", en: "Schedule No" })} value={fmtString(schedule.scheduleNo)} mono />
          <PrintField label={t({ ko: "콜사인", en: "Callsign" })} value={fmtString(schedule.callsign)} mono />
          <PrintField label={t({ ko: "등록기호 (REG)", en: "Registration (REG)" })} value={fmtString(fpl.regMark ?? schedule.aircraftId)} mono />
          <PrintField label={t({ ko: "항공기 모델", en: "Aircraft Model" })} value={fmtString(schedule.aircraftModel)} />
          <PrintField label={t({ ko: "운항사 (OPR)", en: "Operator (OPR)" })} value={fmtString(fpl.operator)} />
          <PrintField label={t({ ko: "SELCAL 코드", en: "SELCAL" })} value={fmtString(fpl.selcalCode)} mono />
        </PrintGrid>
      </PrintSection>

      {/* §2 비행 규칙 / 유형 */}
      <PrintSection title={t({ ko: "비행 규칙 및 유형", en: "Flight Rules / Type" })}>
        <PrintGrid cols={2}>
          <PrintField
            label={t({ ko: "비행 규칙", en: "Flight Rules" })}
            value={
              fpl.flightRules
                ? `${fpl.flightRules} — ${lookupCodeLabel(fpl.flightRules, FLIGHT_RULES_OPTIONS, lang)}`
                : "-"
            }
            mono
          />
          <PrintField
            label={t({ ko: "비행 유형", en: "Type of Flight" })}
            value={
              fpl.flightType
                ? `${fpl.flightType} — ${lookupCodeLabel(fpl.flightType, FLIGHT_TYPE_OPTIONS, lang)}`
                : "-"
            }
            mono
          />
        </PrintGrid>
      </PrintSection>

      {/* §3 출발 / 도착 */}
      <div className="grid grid-cols-2 gap-2" style={{ breakInside: "avoid" }}>
        <PrintSection title={t({ ko: "출발", en: "Departure" })}>
          <div className="space-y-2 text-xs">
            <PrintRow label={t({ ko: "출발 비행장", en: "Aerodrome" })} value={aerodromeLabel(fpl.departureAerodrome ?? schedule.departureHeliportId)} mono />
            <PrintRow label="EOBT" value={formatLocalTime((fpl.departureTime ?? schedule.etd) ?? undefined) || "-"} mono />
            <PrintRow label={t({ ko: "출발 교체 (DEP)", en: "Takeoff Alt (DEP)" })} value={aerodromeLabel(fpl.departureAlternate)} mono />
          </div>
        </PrintSection>
        <PrintSection title={t({ ko: "도착 및 교체 비행장", en: "Destination / Alternates" })}>
          <div className="space-y-2 text-xs">
            <PrintRow label={t({ ko: "도착 비행장", en: "Destination" })} value={aerodromeLabel(fpl.destinationAerodrome ?? schedule.arrivalHeliportId)} mono />
            <PrintRow label="Total EET" value={fmtString(fpl.totalEet)} mono />
            <PrintRow label={t({ ko: "교체 비행장 1", en: "1st Alternate" })} value={aerodromeLabel(fpl.alternateAerodrome)} mono />
            <PrintRow label={t({ ko: "교체 비행장 2", en: "2nd Alternate" })} value={aerodromeLabel(fpl.secondAlternate)} mono />
          </div>
        </PrintSection>
      </div>

      {/* §4 순항 및 경로 */}
      <PrintSection title={t({ ko: "순항 및 경로", en: "Cruise / Route" })}>
        <PrintGrid cols={2}>
          <PrintField label={t({ ko: "순항 속도", en: "Cruising Speed" })} value={fmtString(fpl.cruisingSpeed)} mono />
          <PrintField label={t({ ko: "순항 고도", en: "Cruising Level" })} value={fmtString(fpl.cruisingLevel)} mono />
        </PrintGrid>
        <div className="mt-2">
          <p className="text-xs font-bold uppercase text-black tracking-wide mb-1">
            {t({ ko: "경로", en: "Route" })}
          </p>
          <p className="font-mono text-xs whitespace-pre-wrap break-words border border-black/40 p-2 min-h-[36px]">
            {fmtString(fpl.route)}
          </p>
        </div>
      </PrintSection>

      {/* §5 연료 계획 */}
      <PrintSection title={t({ ko: "연료 계획 (kg)", en: "Fuel Plan (kg)" })}>
        <PrintGrid cols={6}>
          <PrintField label="Takeoff" value={fmtNumber(fpl.takeoffFuel)} mono />
          <PrintField label="Enroute" value={fmtNumber(fpl.enrouteFuel)} mono />
          <PrintField label="Reserve" value={fmtNumber(fpl.reserveFuel)} mono />
          <PrintField label="Final Res." value={fmtNumber(fpl.finalReserveFuel)} mono />
          <PrintField label="Diversion" value={fmtNumber(fpl.diversionFuel)} mono />
          <PrintField label={t({ ko: "합계", en: "Total" })} value={fmtNumber(fuelTotal)} mono bold />
        </PrintGrid>
      </PrintSection>

      {/* §6 승무원·탑승객 */}
      <PrintSection title={t({ ko: "승무원 / 탑승객", en: "Crew / Persons" })}>
        <PrintGrid cols={4}>
          <PrintField label={t({ ko: "기장 (PIC)", en: "PIC" })} value={fmtString(fpl.pilotInCommand ?? crewByRole.C)} />
          <PrintField label="SIC" value={fmtString(crewByRole.F)} />
          <PrintField label="Mechanic" value={fmtString(crewByRole.MECHANIC ?? crewByRole.Loadmaster)} />
          <PrintField label={t({ ko: "탑승 인원", en: "Persons on Board" })} value={personsOnBoard ? String(personsOnBoard) : "-"} mono />
        </PrintGrid>
      </PrintSection>

      {/* §7 비상 / 보충 정보 */}
      <PrintSection title={t({ ko: "비상 / 보충 정보", en: "Emergency / Supplementary" })}>
        <PrintGrid cols={3}>
          <PrintField label={t({ ko: "연료 잔여시간", en: "Endurance" })} value={fmtString(fpl.endurance)} mono />
          <PrintField label={t({ ko: "SAR 대기시간", en: "SAR Time" })} value={fmtString(fpl.sarTime)} mono />
          <PrintField label={t({ ko: "비상장비", en: "Emergency Equipment" })} value={fmtString(fpl.emergencyEquipment)} mono />
        </PrintGrid>
        {(fpl.remarks || fpl.otherInfo || fpl.supplementaryInfo) && (
          <div className="mt-3 space-y-2">
            {fpl.remarks && (
              <RawBlock label={t({ ko: "비고", en: "Remarks" })} value={fpl.remarks} />
            )}
            {fpl.otherInfo && (
              <RawBlock label={t({ ko: "원문 / 기타", en: "Other Info (Raw)" })} value={fpl.otherInfo} />
            )}
            {fpl.supplementaryInfo && (
              <RawBlock label={t({ ko: "원문 / 추가", en: "Supplementary (Raw)" })} value={fpl.supplementaryInfo} />
            )}
          </div>
        )}
      </PrintSection>

      {/* §8 서명란 */}
      <div className="grid grid-cols-3 gap-8 mt-10 pt-8" style={{ breakInside: "avoid" }}>
        <SignatureBox label={t({ ko: "PIC 서명", en: "PIC Signature" })} />
        <SignatureBox label={t({ ko: "디스패처 서명", en: "Dispatcher Signature" })} />
        <SignatureBox label={t({ ko: "ATS 접수", en: "ATS Acceptance" })} subLabel={t({ ko: "(일시 / 서명)", en: "(Date / Time / Sign)" })} />
      </div>

      {/* §9 Legal Footer */}
      <div className="text-center pt-8 mt-8 text-xs text-gray-500 border-t border-black/30">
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

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export function FlightplanPrintView({
  scheduleId,
  onClose,
  nextPdfIndex = 1,
}: Props) {
  const { t, lang } = useLanguage();
  const scheduleQuery = useScheduleDetail(scheduleId);
  const aircraftsQuery = useAircraftList({});
  const heliportsQuery = useHeliportList({});
  const crewListQuery = useCrewList({});

  // BE FPL 조회 — 404 (미생성) 는 skipErrorToast 로 억제, 정상 케이스.
  const fplQuery = useFlightplan(scheduleId);
  // draft: PDF 생성 버튼으로 현재 폼 상태가 commit 된 경우 (미저장 편집 반영).
  const draft = useFlightplanDraftStore((s) => s.drafts[scheduleId]);

  // data source 우선순위: 의미 있는 draft(현재 세션 편집) > BE 응답 > null.
  // 빈 draft({}) 는 saveDraft 가 form={} 으로 호출됐을 때 발생 — 안내 분기 회피 방지를 위해 무시.
  const draftHasData = !!draft && Object.keys(draft).length > 0;
  const fpl: FplData | null = draftHasData ? draft : (fplQuery.data ?? null);

  const schedule = scheduleQuery.data;
  const aircrafts = aircraftsQuery.data ?? [];
  const heliports = heliportsQuery.data ?? [];
  const crewMaster = crewListQuery.data ?? [];

  // isPrinting: body portal 인쇄 div 마운트 여부
  const [isPrinting, setIsPrinting] = React.useState(false);

  const isLoading =
    scheduleQuery.isPending ||
    aircraftsQuery.isPending ||
    heliportsQuery.isPending ||
    crewListQuery.isPending ||
    fplQuery.isPending;

  // React Compiler 자동 메모이제이션 — 수동 useMemo 미사용.
  const aircraft = schedule?.aircraftId
    ? aircrafts.find((a) => a.registrationNo === schedule.aircraftId)
    : undefined;

  const heliportByCode = new Map<string, string>();
  for (const h of heliports) {
    if (h.heliportCode && h.heliportName)
      heliportByCode.set(h.heliportCode, h.heliportName);
  }

  // 승무원 좌석별 이름 map (C/F 좌석 기준)
  const crewByRole: Record<string, string> = {};
  {
    const crews = (schedule?.crew ?? []) as ScheduleCrew[];
    for (const seat of ["C", "F"] as const) {
      const e = findCrewBySeat(crews, seat);
      if (!e?.crewId) continue;
      const master = crewMaster.find((m) => m.employeeNo === e.crewId);
      crewByRole[seat] = e.crewName ?? master?.crewName ?? e.crewId;
    }
  }

  const personsOnBoard =
    fpl?.personsOnBoard ??
    (schedule?.crew?.length ?? 0) + (schedule?.passengers?.length ?? 0);

  const fuelSum = [
    fpl?.takeoffFuel,
    fpl?.enrouteFuel,
    fpl?.reserveFuel,
    fpl?.finalReserveFuel,
    fpl?.diversionFuel,
  ]
    .filter((v): v is number => typeof v === "number")
    .reduce((a, b) => a + b, 0);
  const fuelTotal = fuelSum > 0 ? fuelSum : undefined;

  // 인쇄 버튼 핸들러 — portal 마운트 후 window.print() 실행
  // React Compiler 자동 메모이제이션 사용 (useCallback 미사용)
  function handlePrint() {
    setIsPrinting(true);
    // PDF 파일명 = document.title — Chrome/Edge 의 "PDF 로 저장" 기본 파일명에 사용.
    // 포맷: FPL_{scheduleNo}_{DOF}.pdf — 공백/특수문자는 안전 치환.
    const originalTitle = document.title;
    const scheduleNo = schedule?.scheduleNo ?? scheduleId;
    const dof = fpl?.dof ?? schedule?.flightDate ?? "";
    const safe = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "-");
    const base = dof
      ? `FPL_${safe(scheduleNo)}_${safe(dof)}`
      : `FPL_${safe(scheduleNo)}`;
    const filename = `${base}_${nextPdfIndex}`;
    document.title = filename;

    // 다음 렌더 사이클에 portal 이 DOM 에 마운트된 뒤 print 호출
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

  if (isLoading) {
    return (
      <div className="p-8 space-y-3 max-w-[900px] mx-auto">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!schedule) {
    return (
      <div className="flex items-center justify-center min-h-[300px] p-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t({ ko: "스케줄을 찾을 수 없습니다.", en: "Schedule not found." })}
        </p>
      </div>
    );
  }

  // draft 도 없고 BE 데이터도 없는 경우 (404 포함) — FPL 미생성 안내.
  if (!fpl) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center gap-4">
        <div>
          <p className="text-sm font-semibold text-foreground mb-2">
            {t({
              ko: "FPL 데이터가 없습니다.",
              en: "No FPL data available.",
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "이 스케줄에 대한 FPL 이 아직 생성되지 않았습니다. FPL 탭에서 작성 후 저장해 주세요.",
              en: "No FPL has been created for this schedule yet. Please fill in and save the FPL tab first.",
            })}
          </p>
        </div>
        {onClose && (
          <Button variant="outline" size="sm" onClick={onClose}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t({ ko: "닫기", en: "Close" })}
          </Button>
        )}
      </div>
    );
  }

  const printedAt = nowKst();

  // PrintBody 에 전달할 schedule 요약 객체
  const scheduleData: PrintData = {
    scheduleNo: schedule.scheduleNo,
    flightDate: schedule.flightDate,
    callsign: schedule.callsign,
    aircraftId: schedule.aircraftId,
    aircraftModel: aircraft?.aircraftModel,
    departureHeliportId: schedule.departureHeliportId,
    arrivalHeliportId: schedule.arrivalHeliportId,
    etd: schedule.etd,
    crewCount: schedule.crew?.length ?? 0,
    passengerCount: schedule.passengers?.length ?? 0,
  };

  const commonBodyProps: Omit<PrintBodyProps, never> = {
    schedule: scheduleData,
    fpl,
    crewByRole,
    heliportByCode,
    lang,
    t,
    printedAt,
    fuelTotal,
    personsOnBoard,
  };

  return (
    <>
      {/* ── 글로벌 인쇄 CSS — portal 방식이라 간단함 ── */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }

          /* 모든 앱 UI 숨김 */
          body > *:not(#fpl-print-portal) {
            display: none !important;
          }

          /* portal div 자체는 block */
          #fpl-print-portal {
            display: block !important;
            width: 210mm !important;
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

      {/* ── 다이얼로그 내부 화면 미리보기 ── */}
      <div className="flex flex-col h-full bg-card/50">
        {/* 헤더 액션 */}
        <div className="flex-none p-4 border-b border-border flex justify-between items-center bg-background">
          <div className="flex flex-col">
            <h2 className="text-xl font-bold tracking-tight">
              {t({ ko: "비행계획서 인쇄 미리보기", en: "Flight Plan Print Preview" })}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {fmtString(schedule.scheduleNo)}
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

        {/* 스크롤 미리보기 영역 */}
        <div className="flex-1 min-h-0 relative">
          <ScrollArea className="h-full w-full">
            {/* A4 비율 카드 — 화면 전용 */}
            <div className="my-6 mx-auto w-[210mm] min-h-[297mm] bg-white border border-border/60 shadow-sm rounded-xl overflow-hidden">
              <PrintBody {...commonBodyProps} />
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* ── 인쇄 전용 Portal — body 직속 마운트, 화면엔 hidden ── */}
      {isPrinting &&
        typeof window !== "undefined" &&
        createPortal(
          <div id="fpl-print-portal" style={{ display: "none" }}>
            <PrintBody {...commonBodyProps} />
          </div>,
          document.body
        )}
    </>
  );
}

// ─── 헬퍼 컴포넌트 ─────────────────────────────────────────────────────────────

function PrintSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="border border-black p-2"
      style={{ breakInside: "avoid" }}
    >
      <h3 className="text-xs font-bold uppercase tracking-wide border-b border-black/40 pb-1 mb-2">
        {title}
      </h3>
      {children}
    </section>
  );
}

function PrintGrid({
  cols,
  children,
}: {
  cols: 2 | 3 | 4 | 6;
  children: React.ReactNode;
}) {
  const colsClass: Record<typeof cols, string> = {
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
    6: "grid-cols-6",
  };
  return (
    <div className={`grid gap-1 text-xs ${colsClass[cols]}`}>{children}</div>
  );
}

function PrintField({
  label,
  value,
  mono,
  bold,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-bold uppercase text-black tracking-wide leading-tight">
        {label}
      </p>
      <p
        className={`${mono ? "font-mono" : ""} ${bold ? "font-bold" : ""} text-xs leading-tight`}
      >
        {value}
      </p>
    </div>
  );
}

function PrintRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-2 border-b border-black/20 pb-1 last:border-0 last:pb-0">
      <span className="text-xs font-bold uppercase text-black tracking-wide flex-none">
        {label}
      </span>
      <span className={`${mono ? "font-mono" : ""} text-xs text-right`}>
        {value}
      </span>
    </div>
  );
}

function RawBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase text-black tracking-wide mb-1">
        {label}
      </p>
      <p className="font-mono text-xs whitespace-pre-wrap break-words border border-black/40 p-2">
        {value}
      </p>
    </div>
  );
}

function SignatureBox({
  label,
  subLabel,
}: {
  label: string;
  subLabel?: string;
}) {
  return (
    <div className="text-center">
      <div className="h-12 border-b border-black mb-1" />
      <p className="text-xs font-bold">{label}</p>
      {subLabel && <p className="text-xs text-gray-500">{subLabel}</p>}
    </div>
  );
}
