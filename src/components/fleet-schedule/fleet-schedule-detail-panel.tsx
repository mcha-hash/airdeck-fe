"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Calendar,
  Clock,
  Plane,
  AlertTriangle,
  Notebook,
  Download,
  FileText,
  Gauge,
  ShieldCheck,
  ExternalLink,
  EyeOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Aircraft } from "@/services/aircraft";
import type { Schedule, ScheduleCrew } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import {
  useDocumentList,
  useUploadDocument,
  getDocumentFileUrl,
} from "@/services/documents";
import { SCHEDULE_STATUS, MISSION_TYPE, getStatusConfig } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { SpeedKt } from "@/components/common/dual-unit";
import { useLanguage } from "@/components/layout/language-provider";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { WeekdayFlightTimeChart } from "@/components/common/weekday-flight-time-chart";
import type { AircraftLogbookRow } from "@/components/fleet-schedule/aircraft-logbook-pdf-document";
import { generateAircraftLogbookPdfBlob } from "@/lib/aircraft-logbook-pdf";
import { safePdfFilename } from "@/lib/pdf-utils";
import { findCrewBySeat } from "@/lib/crew-seat";

interface FleetScheduleDetailPanelProps {
  aircraft: Aircraft;
  schedules?: Schedule[];
  /** windowed 비행시간 계산 기준일 — timeline 의 보기 시점. 미지정 시 오늘. */
  referenceDate?: Date;
  onClose?: () => void;
}

function formatDate(val: string | undefined): string {
  if (!val) return "-";
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return val;
  }
}

function daysUntil(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.floor((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="text-xs text-muted-foreground shrink-0 pt-0.5">{label}</dt>
      <dd
        className={cn(
          "text-sm text-foreground text-right min-w-0 break-words",
          // 코드/식별자는 monospace 로만 구분 — 크기·색은 나머지 값과 통일.
          mono && "font-mono",
        )}
      >
        {value ?? "-"}
      </dd>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
        {icon}
        {title}
      </h3>
      {children}
    </div>
  );
}

// 제원·성능 stat 칩 — 2열 그리드, 라벨 좌 / 값 우 정렬로 칩 폭을 채운다.
function SpecItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5">
      <dt className="text-xs text-muted-foreground min-w-0 truncate" title={label}>
        {label}
      </dt>
      <dd className="text-sm font-medium text-foreground tabular-nums shrink-0">
        {value}
      </dd>
    </div>
  );
}

// 인증·만료 행 — 날짜 + 임박도 배지(만료/D-7=red, ≤30=yellow, 그 외 muted).
function ExpiryRow({ label, dateStr }: { label: string; dateStr?: string }) {
  const { t } = useLanguage();
  const days = daysUntil(dateStr);
  let badge: React.ReactNode = null;
  if (dateStr && days !== null) {
    const tone =
      days <= 7
        ? "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
        : days <= 30
          ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
          : "bg-muted text-muted-foreground border-border";
    badge = (
      <Badge
        variant="outline"
        className={cn("text-xs h-5 px-1.5 tabular-nums", tone)}
      >
        {days < 0 ? t({ ko: "만료", en: "Expired" }) : `D-${days}`}
      </Badge>
    );
  }
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <dt className="text-xs text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-sm text-foreground flex items-center gap-2">
        <span className="tabular-nums">{formatDate(dateStr)}</span>
        {badge}
      </dd>
    </div>
  );
}

// 노선 셀 소요시간 — ETD/ETA(HH:mm) 차이를 "1h 20m" 형태로. 자정 wrap 보정.
function formatScheduleDuration(
  etd: string | undefined,
  eta: string | undefined,
): string | null {
  if (!etd || !eta) return null;
  const [eh, em] = etd.split(":").map(Number);
  const [ah, am] = eta.split(":").map(Number);
  if ([eh, em, ah, am].some(Number.isNaN)) return null;
  let m = ah * 60 + am - (eh * 60 + em);
  if (m < 0) m += 24 * 60;
  if (m <= 0) return null;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h > 0 && mm > 0) return `${h}h ${mm}m`;
  if (h > 0) return `${h}h`;
  return `${mm}m`;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

// logbook 은 BE v0.61.2 부터 기단(registrationNo) 단위. documents.ts EMPLOYEE_NO_TYPES 에서 분리되어
// REGISTRATION_NO_TYPES 에 포함됨 → upload query key="registrationNo" 자동 매핑.
const LOGBOOK_DOC_TYPE = "logbook" as const;
// 감항증명서도 logbook 과 동일하게 기단(registrationNo) 단위.
const AIRWORTHINESS_DOC_TYPE = "airworthiness-certificate" as const;

export function FleetScheduleDetailPanel({
  aircraft,
  schedules = [],
  referenceDate,
}: FleetScheduleDetailPanelProps) {
  const { t } = useLanguage();

  const regNo = aircraft.registrationNo;

  // ─── Logbook PDF 첨부 + 자동 생성 (registrationNo 단위) ────────────────────
  const logbookFilesQuery = useDocumentList(LOGBOOK_DOC_TYPE, regNo);
  const logbookUploadMutation = useUploadDocument(LOGBOOK_DOC_TYPE);
  const logbookFiles = logbookFilesQuery.data ?? [];

  // 자동 PDF 미리보기 다이얼로그 — open 만 추적, 나머지는 PdfPreviewDialog 내부.
  const [logbookPreviewOpen, setLogbookPreviewOpen] = React.useState(false);

  // ─── 감항증명서 PDF 첨부 (registrationNo 단위 — logbook 과 동일 패턴) ────────
  const airworthinessFilesQuery = useDocumentList(AIRWORTHINESS_DOC_TYPE, regNo);
  const airworthinessUploadMutation = useUploadDocument(AIRWORTHINESS_DOC_TYPE);
  const airworthinessFiles = airworthinessFilesQuery.data ?? [];
  const [airworthinessUploadPending, setAirworthinessUploadPending] =
    React.useState(false);

  // 스케줄 탭 — 지난 운항 표시 토글. 기본 OFF(다가오는 운항만 노출, 화면 정돈).
  const [showPast, setShowPast] = React.useState(false);
  // 스케줄 테이블 페이지네이션 — 15개 단위 (reservation Schedules 탭과 동일).
  const [schedulePage, setSchedulePage] = React.useState(1);

  // crew master — PIC/SIC 이름 enrich. 같은 query key 의 캐시 공유로 추가 fetch 없음.
  const crewListQuery = useCrewList({});
  const crewByEmpNo = (() => {
    const m = new Map<string, string>();
    for (const c of crewListQuery.data ?? []) {
      if (c.employeeNo && c.crewName) m.set(c.employeeNo, c.crewName);
    }
    return m;
  })();

  // 스케줄 crew 배열에서 좌석별 이름 — 이름 없으면 crewByEmpNo lookup, 그래도 없으면 crewId(직원번호).
  const crewNameByRole = (
    crew: ScheduleCrew[] | undefined,
    role: "C" | "F",
  ): string => {
    const entry = findCrewBySeat(crew, role);
    if (!entry?.crewId) return "";
    return entry.crewName ?? crewByEmpNo.get(entry.crewId) ?? entry.crewId;
  };
  // 스케줄 crew 배열에서 좌석별 mission 추출.
  const crewMissionByRole = (
    crew: ScheduleCrew[] | undefined,
    role: "C" | "F",
  ): string | null => {
    const entry = findCrewBySeat(crew, role);
    return entry?.mission ?? null;
  };

  // 이 기체에 배정된 스케줄 필터 — aircraftId 로 직접 매칭 (1:1)
  const assignedSchedules = schedules.filter((s) => s.aircraftId === regNo);

  // logbook row — FINISHED 운항만, 최신순. 옛 CrewLogbookPrintView 패턴을 aircraft 관점으로 재구성.
  // PIC/SIC 는 시간 대신 이름 표시 (기단 logbook 컨텍스트에서 누가 탔는지 추적이 본질).
  const logbookRows: AircraftLogbookRow[] = (() => {
    const findCrewName = (
      crew: ScheduleCrew[] | undefined,
      role: "C" | "F",
    ): string => {
      const entry = findCrewBySeat(crew, role);
      if (!entry?.crewId) return "";
      return entry.crewName ?? crewByEmpNo.get(entry.crewId) ?? entry.crewId;
    };
    // HH:mm 두 시각의 분 차이 (자정 wrap 보정). 둘 중 하나라도 없으면 0.
    const diffMinutes = (a: string, b: string): number => {
      if (!a || !b) return 0;
      const [ah, am] = a.split(":").map(Number);
      const [bh, bm] = b.split(":").map(Number);
      if ([ah, am, bh, bm].some(Number.isNaN)) return 0;
      let m = bh * 60 + bm - (ah * 60 + am);
      if (m < 0) m += 24 * 60;
      return m;
    };
    const toHours = (mins: number) => Math.round(mins / 6) / 10;

    const rows = assignedSchedules
      .filter((s) => (s.status ?? "").toUpperCase() === "FINISHED")
      .filter((s) => s.flightDate && s.etd && s.eta)
      .map((s): AircraftLogbookRow => {
        const etd = formatLocalTime(s.etd);
        const eta = formatLocalTime(s.eta);
        const atd = formatLocalTime(s.atd);
        const ata = formatLocalTime(s.ata);
        // Block time = ATD→ATA 실제. ATD/ATA 미보고 시 ETD→ETA 계획값 fallback.
        const blockMins =
          atd && ata ? diffMinutes(atd, ata) : diffMinutes(etd, eta);
        const blockHours = toHours(blockMins);
        return {
          id: s.id ?? s.scheduleNo ?? `${s.flightDate}-${etd}`,
          date: s.flightDate ?? "",
          scheduleNo: s.scheduleNo ?? "",
          callsign: s.callsign ?? "",
          from: s.departureHeliportId ?? "",
          to: s.arrivalHeliportId ?? "",
          etd,
          eta,
          atd,
          ata,
          blockTime: blockHours,
          // Air time — BE 분리 없음. 향후 taxi-out/taxi-in 차감 도입 시 갱신.
          airTime: blockHours,
          // 이착륙 횟수 — 한 schedule = 1. BE 미추적이라 고정.
          landings: 1,
          // 야간/계기 시간 — BE 미지원. null 로 표시 (양식 보존, 셀 "-")
          nightTime: null,
          ifrTime: null,
          // 비행 조건 — BE 미지원. FPL.flightRules join 비용 큼 → "-"
          flightCondition: "",
          pic: findCrewName(s.crew, "C"),
          sic: findCrewName(s.crew, "F"),
          fuelDeparture:
            typeof s.departureFuel === "number" ? s.departureFuel : null,
          fuelArrival: typeof s.arrivalFuel === "number" ? s.arrivalFuel : null,
          remarks: s.memo ?? "",
          // 정비 요구사항(Snag) — BE 전용 필드 없음. delay 사유가 정비 관련일 수도 있어 fallback 표시.
          snag: s.delayYn && s.delayReason ? s.delayReason : "",
        };
      });
    rows.sort((a, b) => b.date.localeCompare(a.date));
    return rows;
  })();

  // 미리보기 PDF 빌더 — 호출부가 매 render 새 함수를 보내도 PdfPreviewDialog 내부 ref 패턴으로 안정 호출.
  const buildLogbookPdfProps = () => ({
    registrationNo: regNo,
    aircraftType: aircraft.aircraftType ?? undefined,
    aircraftModel: aircraft.aircraftModel ?? undefined,
    manufacturer: aircraft.manufacturer ?? undefined,
    serialNo: aircraft.serialNo ?? undefined,
    rows: logbookRows,
    periodLabel:
      logbookRows.length > 0
        ? `${logbookRows[logbookRows.length - 1].date} ~ ${logbookRows[0].date}`
        : "-",
  });

  // Block 합계 — 표/PDF 헤더 합계 표시에 사용 (Air 는 동일값이라 별도 합계 생략)
  const totalLogbookHours = logbookRows.reduce((a, r) => a + r.blockTime, 0);
  const totalLandings = logbookRows.reduce((a, r) => a + r.landings, 0);

  // 새 PDF 파일명 suffix — 동일 기단의 첨부 중 trailing `_N` 패턴을 스캔해 max+1.
  // 파일이 없으면 1 부터 시작. 사용자가 중간 파일을 삭제해도 충돌 없이 다음 번호 부여.
  // FPL/W&B 탭과 동일 패턴.
  const nextLogbookPdfIndex = (() => {
    const indices = logbookFiles
      .map((f) => {
        const m = (f.originalFilename ?? "").match(/_(\d+)(?:\.pdf)?$/i);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    return indices.length > 0 ? Math.max(...indices) + 1 : 1;
  })();

  // referenceDate 기준 windowed 비행시간 계산
  const flightHours = React.useMemo(() => {
    const ref = referenceDate ? new Date(referenceDate) : new Date();
    ref.setHours(0, 0, 0, 0);
    // Mon-start week
    const dow = ref.getDay();
    const daysFromMon = dow === 0 ? 6 : dow - 1;
    const weekStart = new Date(ref);
    weekStart.setDate(ref.getDate() - daysFromMon);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const year = ref.getFullYear();
    const month = ref.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31);

    let weekly = 0;
    let monthly = 0;
    let yearly = 0;
    for (const s of assignedSchedules) {
      if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
      if (!s.flightDate) continue;
      const d = new Date(s.flightDate);
      d.setHours(0, 0, 0, 0);
      const etd = formatLocalTime(s.etd);
      const eta = formatLocalTime(s.eta);
      if (!etd || !eta) continue;
      const [eh, em] = etd.split(":").map(Number);
      const [ah, am] = eta.split(":").map(Number);
      if ([eh, em, ah, am].some(Number.isNaN)) continue;
      let mins = ah * 60 + am - (eh * 60 + em);
      if (mins < 0) mins += 24 * 60;
      const hours = mins / 60;
      if (d >= weekStart && d <= weekEnd) weekly += hours;
      if (d >= monthStart && d <= monthEnd) monthly += hours;
      if (d >= yearStart && d <= yearEnd) yearly += hours;
    }
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      weeklyHours: r1(weekly),
      monthlyHours: r1(monthly),
      totalHours: r1(yearly),
      weekStart,
      weekEnd,
      year,
      month,
    };
  }, [assignedSchedules, referenceDate]);

  const formatMD = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  const weeklySubLabel = `${formatMD(flightHours.weekStart)}–${formatMD(flightHours.weekEnd)}`;
  const monthlySubLabel = `${flightHours.year}.${String(flightHours.month + 1).padStart(2, "0")}`;
  const yearlySubLabel = `${flightHours.year}`;

  // 스케줄 분류 기준일(오늘 0시). past = flightDate 가 오늘 이전(날짜 단위).
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isPastSchedule = (s: Schedule): boolean => {
    if (!s.flightDate) return false;
    const d = new Date(s.flightDate);
    d.setHours(0, 0, 0, 0);
    return d < today;
  };

  // Schedules 탭 컴팩트 테이블 행 — 전체를 flightDate asc → etd asc 로 단일 정렬.
  // (reservation-detail-panel 의 Schedules 탭 컨벤션과 동일.)
  const sortedAssigned = [...assignedSchedules].sort((a, b) => {
    const dateA = a.flightDate ?? "";
    const dateB = b.flightDate ?? "";
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return (a.etd ?? "").toString().localeCompare((b.etd ?? "").toString());
  });
  const pastCount = sortedAssigned.reduce(
    (n, s) => n + (isPastSchedule(s) ? 1 : 0),
    0,
  );
  const visibleSchedules = showPast
    ? sortedAssigned
    : sortedAssigned.filter((s) => !isPastSchedule(s));

  // 15개 단위 페이지 슬라이스. 토글로 행 수가 줄어 현재 페이지가 범위를 벗어나면 보정.
  const SCHEDULE_PAGE_SIZE = 15;
  const scheduleTotalPages = Math.max(
    1,
    Math.ceil(visibleSchedules.length / SCHEDULE_PAGE_SIZE),
  );
  React.useEffect(() => {
    if (schedulePage > scheduleTotalPages) setSchedulePage(scheduleTotalPages);
  }, [schedulePage, scheduleTotalPages]);
  const pagedSchedules = visibleSchedules.slice(
    (schedulePage - 1) * SCHEDULE_PAGE_SIZE,
    schedulePage * SCHEDULE_PAGE_SIZE,
  );

  const statusCount = {
    upcoming: assignedSchedules.filter((s) =>
      ["PENDING", "PLANNED", "CONFIRMED"].includes((s.status ?? "").toUpperCase()),
    ).length,
    inFlight: assignedSchedules.filter(
      (s) => (s.status ?? "").toUpperCase() === "IN_FLIGHT",
    ).length,
    finished: assignedSchedules.filter(
      (s) => (s.status ?? "").toUpperCase() === "FINISHED",
    ).length,
    canceled: assignedSchedules.filter(
      (s) => (s.status ?? "").toUpperCase() === "CANCELED",
    ).length,
  };

  // 기체 상태 배지 색상
  function aircraftStatusColor(status: string | undefined): string {
    const s = (status ?? "").toUpperCase();
    if (s === "IN_FLIGHT")
      return "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30";
    if (s === "MAINTENANCE")
      return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30";
    if (s === "GROUNDED")
      return "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30";
    return "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30";
  }

  // 제원·성능 칩 — 값이 있는 항목만 노출 (없는 필드는 생략해 "-" 잡음 방지).
  // 순수 리터럴 + filter (mutation 없음 → React Compiler memoization 보존).
  const specItems = (
    [
      aircraft.maxPassenger != null && {
        key: "pax",
        label: t({ ko: "최대 승객", en: "Max PAX" }),
        value: `${aircraft.maxPassenger}${t({ ko: "명", en: "" })}`,
      },
      aircraft.maxWeightKg != null && {
        key: "mtow",
        label: t({ ko: "최대 중량", en: "Max Weight" }),
        value: `${aircraft.maxWeightKg} kg`,
      },
      aircraft.maxLandingWeight != null && {
        key: "mlw",
        label: t({ ko: "최대 착륙중량", en: "Max Landing" }),
        value: `${aircraft.maxLandingWeight} kg`,
      },
      aircraft.maxZeroFuelWeight != null && {
        key: "mzfw",
        label: t({ ko: "최대 무연료중량", en: "Max Zero-Fuel" }),
        value: `${aircraft.maxZeroFuelWeight} kg`,
      },
      aircraft.emptyWeightKg != null && {
        key: "ew",
        label: t({ ko: "자체 중량", en: "Empty Weight" }),
        value: `${aircraft.emptyWeightKg} kg`,
      },
      aircraft.fuelCapacityLiter != null && {
        key: "fuel",
        label: t({ ko: "연료 용량", en: "Fuel Cap." }),
        value: `${aircraft.fuelCapacityLiter} L`,
      },
      aircraft.cruiseSpeedKt != null && {
        key: "spd",
        label: t({ ko: "순항 속도", en: "Cruise Spd" }),
        value: <SpeedKt value={aircraft.cruiseSpeedKt} mode="inline" />,
      },
      aircraft.rangeNm != null && {
        key: "rng",
        label: t({ ko: "항속 거리", en: "Range" }),
        value: `${aircraft.rangeNm} nm`,
      },
      aircraft.totalFlightHours != null && {
        key: "tfh",
        label: t({ ko: "누적 비행시간", en: "Total Hours" }),
        value: `${aircraft.totalFlightHours} h`,
      },
    ] as const
  ).filter(Boolean) as { key: string; label: string; value: string }[];

  const hasExpiry = Boolean(
    aircraft.airworthinessExpiry ||
      aircraft.inspectionExpiry ||
      aircraft.registrationExpiry ||
      aircraft.insuranceExpiry,
  );

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 헤더 */}
      <div className="flex-none border-b border-border">
        <div className="flex items-start p-4 gap-3 pr-12">
          <div className="w-[60px] h-[60px] rounded-full bg-muted flex items-center justify-center shrink-0">
            <Plane className="h-7 w-7 text-muted-foreground" />
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-foreground leading-tight">
                {regNo}
              </h2>
              {aircraft.aircraftType && (
                <span className="text-sm text-muted-foreground">
                  {aircraft.aircraftType}
                  {aircraft.aircraftModel ? ` / ${aircraft.aircraftModel}` : ""}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {aircraft.status && (
                <Badge
                  variant="outline"
                  className={cn("text-xs", aircraftStatusColor(aircraft.status))}
                >
                  {aircraft.status}
                </Badge>
              )}
              {aircraft.status === "MAINTENANCE" && (
                <Badge
                  variant="outline"
                  className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30 flex items-center gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t({ ko: "점검 중", en: "Under Maintenance" })}
                </Badge>
              )}
            </div>
            {aircraft.serialNo ? (
              // 시리얼 넘버 클릭 → 기체 관리 페이지에서 이 기체(registrationNo PK)로 열기.
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={`/resource/fleet?id=${encodeURIComponent(regNo)}`}
                    className="group inline-flex w-fit items-center gap-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
                  >
                    {aircraft.serialNo}
                    <ExternalLink className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  hideArrow
                  className="bg-popover text-popover-foreground border border-border shadow-md"
                >
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {t({
                        ko: "기체 관리에서 열기",
                        en: "Open in Fleet management",
                      })}
                    </p>
                    <p className="font-mono text-xs opacity-80">{regNo}</p>
                  </div>
                </TooltipContent>
              </Tooltip>
            ) : (
              <p className="font-mono text-xs text-muted-foreground">-</p>
            )}
          </div>
        </div>

        {/* KPI band */}
        <div className="px-4 pb-3 flex flex-wrap gap-x-4 gap-y-2">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t({ ko: "이번 주", en: "This Week" })}
              <span className="ml-1 font-mono text-muted-foreground/70">({weeklySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.weeklyHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t({ ko: "이번 달", en: "This Month" })}
              <span className="ml-1 font-mono text-muted-foreground/70">({monthlySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.monthlyHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t({ ko: "누적(연)", en: "YTD" })}
              <span className="ml-1 font-mono text-muted-foreground/70">({yearlySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.totalHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{t({ ko: "스케줄", en: "Schedules" })}</span>
            <span className="text-sm font-semibold text-foreground">{assignedSchedules.length}</span>
            {assignedSchedules.length > 0 && (
              <span className="text-xs text-muted-foreground">
                ({t({ ko: "예정", en: "Upcoming" })}{" "}
                <span className="font-semibold text-foreground">{statusCount.upcoming}</span>
                <span className="mx-1">·</span>
                {t({ ko: "운항중", en: "Active" })}{" "}
                <span className="font-semibold text-foreground">{statusCount.inFlight}</span>
                <span className="mx-1">·</span>
                {t({ ko: "완료", en: "Done" })}{" "}
                <span className="font-semibold text-foreground">{statusCount.finished}</span>)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 탭 */}
      <Tabs defaultValue="info" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-4 mt-4 mb-4 flex-none">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="info">{t({ ko: "기체 정보", en: "Aircraft Info" })}</TabsTrigger>
            <TabsTrigger value="schedules">
              {t({ ko: "스케줄", en: "Schedules" })}
              {assignedSchedules.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {assignedSchedules.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="logbook">
              {t({ ko: "로그북", en: "Logbook" })}
              {logbookFiles.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {logbookFiles.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="documents">
              {t({ ko: "서류", en: "Documents" })}
              {airworthinessFiles.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {airworthinessFiles.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          {/* Tab: 기체 정보 */}
          <TabsContent value="info" className="p-4 space-y-3 mt-0">
            {/* 이 기체 중심 비행시간 차트 — 대시보드 컨벤션 재사용(스케줄 필터). */}
            <WeekdayFlightTimeChart
              filterSchedule={(s) => s.aircraftId === regNo}
            />

            <SectionCard
              title={t({ ko: "식별 정보", en: "Identification" })}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "등록번호", en: "Reg No" })}
                  value={aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "기종", en: "Aircraft Type" })}
                  value={aircraft.aircraftType ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "모델", en: "Model" })}
                  value={aircraft.aircraftModel ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "제조사", en: "Manufacturer" })}
                  value={aircraft.manufacturer ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "일련번호", en: "Serial No" })}
                  value={aircraft.serialNo ?? "-"}
                  mono
                />
                <InfoRow
                  label={t({ ko: "제조일", en: "Manufacture Date" })}
                  value={formatDate(aircraft.manufactureDate)}
                />
                <InfoRow
                  label={t({ ko: "AOC 번호", en: "AOC No" })}
                  value={aircraft.aocNo ?? "-"}
                  mono
                />
              </dl>
            </SectionCard>

            {specItems.length > 0 && (
              <SectionCard
                title={t({ ko: "제원 · 성능", en: "Specifications" })}
                icon={<Gauge className="h-4 w-4 text-primary" />}
              >
                <dl className="grid grid-cols-2 gap-2">
                  {specItems.map((s) => (
                    <SpecItem key={s.key} label={s.label} value={s.value} />
                  ))}
                </dl>
              </SectionCard>
            )}

            {hasExpiry && (
              <SectionCard
                title={t({ ko: "인증 · 만료", en: "Certifications & Expiry" })}
                icon={<ShieldCheck className="h-4 w-4 text-primary" />}
              >
                <dl className="-my-1.5 divide-y divide-border/60">
                  {aircraft.airworthinessExpiry && (
                    <ExpiryRow
                      label={t({ ko: "감항 만료", en: "Airworthiness" })}
                      dateStr={aircraft.airworthinessExpiry}
                    />
                  )}
                  {aircraft.inspectionExpiry && (
                    <ExpiryRow
                      label={t({ ko: "점검 만료", en: "Inspection" })}
                      dateStr={aircraft.inspectionExpiry}
                    />
                  )}
                  {aircraft.registrationExpiry && (
                    <ExpiryRow
                      label={t({ ko: "등록 만료", en: "Registration" })}
                      dateStr={aircraft.registrationExpiry}
                    />
                  )}
                  {aircraft.insuranceExpiry && (
                    <ExpiryRow
                      label={t({ ko: "보험 만료", en: "Insurance" })}
                      dateStr={aircraft.insuranceExpiry}
                    />
                  )}
                </dl>
              </SectionCard>
            )}

            {aircraft.memo && (
              <SectionCard title={t({ ko: "비고", en: "Memo" })}>
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                  {aircraft.memo}
                </p>
              </SectionCard>
            )}
          </TabsContent>

          {/* Tab: 스케줄 */}
          <TabsContent value="schedules" className="p-4 mt-0">
            {assignedSchedules.length === 0 ? (
              <EmptyState
                message={t({
                  ko: "배정된 운항 스케줄이 없습니다.",
                  en: "No assigned flight schedules.",
                })}
              />
            ) : (
              <div className="space-y-3">
                {/* 예정 운항 시점 분포 */}
                {(() => {
                  const upcomingByDate = assignedSchedules.filter(
                    (s) =>
                      ["PENDING", "PLANNED", "CONFIRMED"].includes(
                        (s.status ?? "").toUpperCase(),
                      ) && s.flightDate,
                  );
                  if (upcomingByDate.length === 0) return null;

                  const todayD = new Date();
                  todayD.setHours(0, 0, 0, 0);
                  const dow = todayD.getDay();
                  const daysToSunday = dow === 0 ? 0 : 7 - dow;
                  const thisWeekEnd = new Date(todayD);
                  thisWeekEnd.setDate(todayD.getDate() + daysToSunday);
                  const nextWeekEnd = new Date(thisWeekEnd);
                  nextWeekEnd.setDate(thisWeekEnd.getDate() + 7);

                  let todayCnt = 0,
                    thisWeekCnt = 0,
                    nextWeekCnt = 0,
                    laterCnt = 0;
                  for (const s of upcomingByDate) {
                    const d = new Date(s.flightDate!);
                    d.setHours(0, 0, 0, 0);
                    if (d.getTime() === todayD.getTime()) todayCnt++;
                    else if (d > todayD && d <= thisWeekEnd) thisWeekCnt++;
                    else if (d > thisWeekEnd && d <= nextWeekEnd) nextWeekCnt++;
                    else if (d > nextWeekEnd) laterCnt++;
                  }
                  const total = todayCnt + thisWeekCnt + nextWeekCnt + laterCnt;
                  if (total === 0) return null;

                  const segments = [
                    {
                      count: todayCnt,
                      color: "bg-destructive/70",
                      label: t({ ko: "오늘", en: "Today" }),
                    },
                    {
                      count: thisWeekCnt,
                      color: "bg-warning/70",
                      label: t({ ko: "이번 주", en: "This Week" }),
                    },
                    {
                      count: nextWeekCnt,
                      color: "bg-primary/60",
                      label: t({ ko: "다음 주", en: "Next Week" }),
                    },
                    {
                      count: laterCnt,
                      color: "bg-muted-foreground/40",
                      label: t({ ko: "이후", en: "Later" }),
                    },
                  ].filter((s) => s.count > 0);

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t({ ko: "예정 운항 시점 분포", en: "Upcoming Distribution by Time" })}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground tabular-nums">
                          {total} {t({ ko: "건", en: "flights" })}
                        </span>
                      </div>
                      <div className="flex h-2 w-full rounded-full overflow-hidden bg-muted border border-border/60">
                        {segments.map((seg) => (
                          <div
                            key={seg.label}
                            className={seg.color}
                            style={{ width: `${Math.round((seg.count / total) * 100)}%` }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {segments.map((seg) => (
                          <span key={seg.label} className="flex items-center gap-1">
                            <span
                              className={cn(
                                "inline-block h-2 w-2 rounded-full shrink-0",
                                seg.color,
                              )}
                            />
                            {seg.label}
                            <span className="font-semibold text-foreground">{seg.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 지난 스케줄 표시 토글 — 지난 항목이 1건 이상일 때만 노출 (reservation 컨벤션) */}
                {pastCount > 0 &&
                  (showPast ? (
                    <div className="flex items-center justify-end gap-2 px-0.5">
                      <span className="text-xs text-muted-foreground">
                        {t({
                          ko: `지난 스케줄 ${pastCount}건 표시 중`,
                          en: `Showing ${pastCount} past schedule${pastCount === 1 ? "" : "s"}`,
                        })}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setShowPast((v) => !v)}
                        aria-pressed={showPast}
                      >
                        <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                        {t({ ko: "숨기기", en: "Hide" })}
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowPast((v) => !v)}
                      aria-pressed={showPast}
                      className="w-full flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/15 dark:bg-amber-500/20 dark:border-amber-500/30"
                    >
                      <EyeOff className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="flex-1 text-xs font-medium text-amber-700 dark:text-amber-500">
                        {t({
                          ko: `지난 스케줄 ${pastCount}건이 숨겨져 있습니다`,
                          en: `${pastCount} past schedule${pastCount === 1 ? "" : "s"} hidden`,
                        })}
                      </span>
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-500 shrink-0 underline underline-offset-2">
                        {t({ ko: "모두 보기", en: "Show all" })}
                      </span>
                    </button>
                  ))}

                {/* 스케줄 목록 — 컴팩트 테이블 (reservation Schedules 탭 컨벤션. 기체 컬럼은 기체 패널이라 생략) */}
                {visibleSchedules.length === 0 ? (
                  <EmptyState
                    message={t({
                      ko: `모두 지난 스케줄입니다. '모두 보기' 로 ${pastCount}건을 확인하세요.`,
                      en: `All schedules are in the past. Click 'Show all' to view ${pastCount}.`,
                    })}
                  />
                ) : (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 border-b border-border">
                          <tr>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "운항일", en: "Date" })}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "노선", en: "Route" })}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "기장", en: "PIC" })}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "부기장", en: "SIC" })}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "상태", en: "Status" })}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t({ ko: "액션", en: "Actions" })}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedSchedules.map((s, i) => {
                            const past = isPastSchedule(s);
                            const etdText = formatLocalTime(s.etd);
                            const etaText = formatLocalTime(s.eta);
                            const dur = formatScheduleDuration(etdText, etaText);
                            const pic = crewNameByRole(s.crew, "C");
                            const picMission = crewMissionByRole(s.crew, "C");
                            const sic = crewNameByRole(s.crew, "F");
                            const sicMission = crewMissionByRole(s.crew, "F");
                            // 새 탭의 /schedule 리스트가 이 스케줄과 동일하게 보이도록
                            // 해당 운항일(flightDate)로 필터링(date 쿼리 → dateRange from=to).
                            const openInSchedule = () =>
                              window.open(
                                `/schedule?id=${encodeURIComponent(s.id ?? "")}${
                                  s.flightDate
                                    ? `&date=${encodeURIComponent(s.flightDate)}`
                                    : ""
                                }`,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            return (
                              <tr
                                key={s.id ?? s.scheduleNo ?? `sch-${i}`}
                                role={s.id ? "button" : undefined}
                                tabIndex={s.id ? 0 : undefined}
                                className={cn(
                                  "border-b border-border last:border-b-0 transition-colors",
                                  s.id && "cursor-pointer hover:bg-muted/50",
                                  past && "opacity-70 hover:opacity-100",
                                )}
                                onClick={s.id ? openInSchedule : undefined}
                                onKeyDown={
                                  s.id
                                    ? (e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                          e.preventDefault();
                                          openInSchedule();
                                        }
                                      }
                                    : undefined
                                }
                                data-testid={`fleet-schedule-row-${s.id ?? i}`}
                              >
                                {/* 운항일 + 식별자 */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle">
                                  <div className="flex flex-col items-center leading-tight">
                                    <span className="text-foreground">
                                      {s.flightDate ?? "-"}
                                    </span>
                                    <span className="text-[11px] font-mono text-muted-foreground">
                                      {s.scheduleNo ?? s.id ?? "-"}
                                    </span>
                                  </div>
                                </td>
                                {/* 노선: DEP etd ✈ ARR eta · 소요 */}
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5 font-mono text-xs">
                                    <span className="font-semibold text-foreground">
                                      {s.departureHeliportId ?? "-"}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {etdText || "-"}
                                    </span>
                                    <Plane className="h-3 w-3 text-primary shrink-0 rotate-45" />
                                    <span className="font-semibold text-foreground">
                                      {s.arrivalHeliportId ?? "-"}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {etaText || "-"}
                                    </span>
                                    {dur ? (
                                      <span className="text-muted-foreground">
                                        · {dur}
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                {/* 기장(PIC) */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle text-center">
                                  {pic ? (
                                    <span className="inline-flex items-center gap-1 text-xs text-foreground">
                                      {pic}
                                      {picMission && (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "px-1.5 font-mono text-xs",
                                            getStatusConfig(MISSION_TYPE, picMission).color,
                                          )}
                                        >
                                          {picMission}
                                        </Badge>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      -
                                    </span>
                                  )}
                                </td>
                                {/* 부기장(SIC) */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle text-center">
                                  {sic ? (
                                    <span className="inline-flex items-center gap-1 text-xs text-foreground">
                                      {sic}
                                      {sicMission && (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "px-1.5 font-mono text-xs",
                                            getStatusConfig(MISSION_TYPE, sicMission).color,
                                          )}
                                        >
                                          {sicMission}
                                        </Badge>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      -
                                    </span>
                                  )}
                                </td>
                                {/* 상태 */}
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <StatusBadge
                                      config={SCHEDULE_STATUS}
                                      value={s.status}
                                    />
                                    {past ? (
                                      <Badge
                                        variant="outline"
                                        className="bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30 text-[10px] shrink-0"
                                      >
                                        {t({ ko: "지남", en: "Past" })}
                                      </Badge>
                                    ) : null}
                                  </div>
                                </td>
                                {/* 액션 — /schedule 새 탭 열기 */}
                                <td className="px-3 py-2 whitespace-nowrap text-center">
                                  {s.id ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openInSchedule();
                                      }}
                                      aria-label={t({
                                        ko: "스케줄 페이지에서 열기",
                                        en: "Open in Schedule page",
                                      })}
                                      data-testid={`fleet-schedule-row-open-${s.id}`}
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Button>
                                  ) : null}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {scheduleTotalPages > 1 ? (
                      <div className="flex items-center justify-center gap-2 border-t border-border p-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={schedulePage === 1}
                          onClick={() =>
                            setSchedulePage((p) => Math.max(1, p - 1))
                          }
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <span className="text-xs text-muted-foreground min-w-[60px] text-center">
                          {schedulePage} / {scheduleTotalPages}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={schedulePage === scheduleTotalPages}
                          onClick={() =>
                            setSchedulePage((p) =>
                              Math.min(scheduleTotalPages, p + 1),
                            )
                          }
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* Tab: 로그북 — registrationNo 단위. 표(FINISHED 운항 누적) + 자동 PDF 미리보기·업로드 + 첨부 목록.
              BE v0.61.2 부터 logbook PK 가 pilot(employeeNo) → aircraft(registrationNo) 로 전환됨. */}
          <TabsContent value="logbook" className="p-4 mt-0 space-y-3">
            {/* 운항 기록 표 */}
            <SectionCard
              title={t({ ko: "운항 기록", en: "Flight Records" })}
              icon={<Notebook className="h-4 w-4 text-primary" />}
            >
              {/* 액션 바 — 합계 정보 + PDF 미리보기 (가로 양식) */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    {t({ ko: "총 건수", en: "Entries" })}:{" "}
                    <span className="font-semibold text-foreground">
                      {logbookRows.length}
                    </span>
                  </span>
                  <span>
                    {t({ ko: "총 시간", en: "Total Hours" })}:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {totalLogbookHours.toFixed(1)}h
                    </span>
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setLogbookPreviewOpen(true)}
                  disabled={logbookRows.length === 0}
                  data-testid="fleet-logbook-preview-button"
                  title={t({
                    ko: "기단 로그북 PDF 미리보기 (가로 양식, 다운로드·업로드)",
                    en: "Preview aircraft logbook PDF (landscape — download / upload)",
                  })}
                >
                  <FileText className="mr-1 h-4 w-4" />
                  {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
                </Button>
              </div>

              {/* 표 — 항목이 많아 가로 스크롤. 텍스트 truncate 대신 nowrap + 셀 폭 자연 확장.
                  Pilot Logbook 항목(Block/Air/LDG/Night/V-I) + Journey Log 항목(UTC 시각/연료/Snag) 통합. */}
              {logbookRows.length === 0 ? (
                <EmptyState
                  message={t({
                    ko: "완료된 운항 기록이 없습니다.",
                    en: "No completed flight records.",
                  })}
                />
              ) : (
                <div className="rounded-lg border bg-card overflow-clip">
                  <ScrollArea className="w-full">
                    <table className="text-xs font-mono tabular-nums">
                      <thead className="bg-muted/50 border-b border-border">
                        <tr>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "날짜", en: "Date" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "스케줄 No", en: "Sch No" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "콜사인", en: "Callsign" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "출발", en: "From" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "도착", en: "To" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            ETD
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            ATD
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            ETA
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            ATA
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "BLK(h)", en: "BLK(h)" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "AIR(h)", en: "AIR(h)" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            LDG
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "야간", en: "Night" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            V/I
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            PIC
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            SIC
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "연료(출)", en: "Fuel(D)" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "연료(도)", en: "Fuel(A)" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "정비요구", en: "Snag" })}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t({ ko: "비고", en: "Remarks" })}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {logbookRows.map((r) => (
                          <tr
                            key={r.id}
                            className="border-b border-border last:border-b-0 hover:bg-muted/40 transition-colors"
                          >
                            <td className="px-2 py-1.5 text-center whitespace-nowrap">{r.date || "-"}</td>
                            <td className="px-2 py-1.5 text-center whitespace-nowrap">{r.scheduleNo || "-"}</td>
                            <td className="px-2 py-1.5 text-center whitespace-nowrap">{r.callsign || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.from || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.to || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.etd || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.atd || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.eta || "-"}</td>
                            <td className="px-2 py-1.5 text-center">{r.ata || "-"}</td>
                            <td className="px-2 py-1.5 text-center">
                              {r.blockTime > 0 ? r.blockTime.toFixed(1) : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {r.airTime > 0 ? r.airTime.toFixed(1) : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {r.landings > 0 ? r.landings : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {r.nightTime != null ? r.nightTime.toFixed(1) : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center">{r.flightCondition || "-"}</td>
                            <td className="px-2 py-1.5 text-center whitespace-nowrap">{r.pic || "-"}</td>
                            <td className="px-2 py-1.5 text-center whitespace-nowrap">{r.sic || "-"}</td>
                            <td className="px-2 py-1.5 text-center">
                              {r.fuelDeparture != null ? r.fuelDeparture : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {r.fuelArrival != null ? r.fuelArrival : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center max-w-[160px] truncate">
                              {r.snag || "-"}
                            </td>
                            <td className="px-2 py-1.5 text-center max-w-[200px] truncate">
                              {r.remarks || "-"}
                            </td>
                          </tr>
                        ))}
                        {/* 합계 행 — Block/Air/LDG 합산 (셀 20개: Date + SchNo + Callsign + From + To + ETD + ATD + ETA + ATA + BLK + AIR + LDG + Night + V/I + PIC + SIC + FuelD + FuelA + Snag + Remarks) */}
                        <tr className="bg-muted/60 border-t-2 border-border font-semibold">
                          <td className="px-2 py-2 text-center">
                            {t({ ko: "합계", en: "Total" })}
                          </td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">
                            {totalLogbookHours.toFixed(1)}
                          </td>
                          <td className="px-2 py-2 text-center">
                            {totalLogbookHours.toFixed(1)}
                          </td>
                          <td className="px-2 py-2 text-center">{totalLandings}</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                          <td className="px-2 py-2 text-center">-</td>
                        </tr>
                      </tbody>
                    </table>
                  </ScrollArea>
                </div>
              )}
            </SectionCard>

            {/* 첨부 PDF 목록 — 미리보기에서 업로드한 양식 또는 외부 PDF */}
            <SectionCard
              title={t({ ko: "첨부된 로그북 PDF", en: "Attached Logbook PDFs" })}
              icon={<FileText className="h-4 w-4 text-primary" />}
            >
              {logbookFilesQuery.isPending ? (
                <p className="text-xs text-muted-foreground py-2">
                  {t({ ko: "불러오는 중...", en: "Loading..." })}
                </p>
              ) : logbookFiles.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    {t({
                      ko: "첨부된 로그북 PDF가 없습니다.",
                      en: "No logbook PDFs attached.",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t({
                      ko: "위 [PDF 미리보기] 에서 가로 양식을 생성·업로드하세요.",
                      en: "Generate and upload via the Preview PDF button above.",
                    })}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {logbookFiles.map((f) => (
                    <div
                      key={`${f.id ?? f.originalFilename}-${f.version ?? 0}`}
                      className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                      data-testid={`fleet-logbook-file-row-${f.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {f.originalFilename ?? "-"}
                        </p>
                        <p className="text-muted-foreground font-mono text-xs">
                          v{f.version ?? "-"}
                          {f.createdAt ? ` · ${f.createdAt}` : ""}
                        </p>
                      </div>
                      <a
                        href={getDocumentFileUrl(
                          LOGBOOK_DOC_TYPE,
                          regNo,
                          f.version,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                        title={t({ ko: "다운로드", en: "Download" })}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            {/* PDF 미리보기 통합 다이얼로그 — 공용 PdfPreviewDialog (PAX/FPL/W&B 와 동일 컨벤션) */}
            <PdfPreviewDialog
              open={logbookPreviewOpen}
              onOpenChange={setLogbookPreviewOpen}
              title={t({
                ko: "기단 로그북 PDF 미리보기",
                en: "Aircraft Logbook PDF Preview",
              })}
              description={t({
                ko: "현재 기단의 완료된 운항 기록으로 자동 생성된 가로 양식 PDF 입니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
                en: "Auto-generated landscape PDF from this aircraft's completed flights. Preview, then download or upload directly to BE.",
              })}
              generateBlob={() => generateAircraftLogbookPdfBlob(buildLogbookPdfProps())}
              filename={safePdfFilename({
                prefix: "LOGBOOK",
                scheduleNo: regNo,
                flightDate: new Date().toISOString().slice(0, 10),
                suffix: nextLogbookPdfIndex,
              })}
              onUpload={async (file) => {
                try {
                  await logbookUploadMutation.mutateAsync({ key: regNo, file });
                  toast.success(
                    t({
                      ko: `${file.name} 업로드 완료`,
                      en: `Uploaded ${file.name}`,
                    }),
                  );
                  setLogbookPreviewOpen(false);
                } catch (err) {
                  toast.error(
                    t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }),
                  );
                  console.error(err);
                }
              }}
              uploadPending={logbookUploadMutation.isPending}
              canUpload={!!regNo}
              uploadDisabledTitle={t({
                ko: "기단번호가 없어 업로드 불가",
                en: "Missing registration no.",
              })}
              testIdPrefix="fleet-logbook-preview"
            />

          </TabsContent>

          {/* Tab: 서류 — registrationNo 단위 외부 서류 PDF 보관. 현재: 감항증명서. 향후 다른 서류 추가 가능. */}
          <TabsContent value="documents" className="p-4 mt-0 space-y-3">
            {/* 감항증명서 첨부 섹션 */}
            <SectionCard
              title={t({ ko: "첨부된 감항증명서 PDF", en: "Attached Airworthiness Cert. PDFs" })}
              icon={<ShieldCheck className="h-4 w-4 text-primary" />}
            >
              {/* 외부 파일 업로드 버튼 */}
              <div className="flex justify-end mb-2">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    disabled={!regNo || airworthinessUploadPending}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !regNo) return;
                      setAirworthinessUploadPending(true);
                      try {
                        await airworthinessUploadMutation.mutateAsync({
                          key: regNo,
                          file,
                        });
                        toast.success(
                          t({
                            ko: `${file.name} 업로드 완료`,
                            en: `Uploaded ${file.name}`,
                          }),
                        );
                      } catch (err) {
                        toast.error(
                          t({
                            ko: "감항증명서 업로드 실패",
                            en: "Failed to upload airworthiness certificate",
                          }),
                        );
                        console.error(err);
                      } finally {
                        setAirworthinessUploadPending(false);
                        e.target.value = "";
                      }
                    }}
                  />
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors",
                      (!regNo || airworthinessUploadPending) &&
                        "opacity-50 cursor-not-allowed pointer-events-none",
                    )}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {airworthinessUploadPending
                      ? t({ ko: "업로드 중...", en: "Uploading..." })
                      : t({ ko: "PDF 업로드", en: "Upload PDF" })}
                  </span>
                </label>
              </div>

              {airworthinessFilesQuery.isPending ? (
                <p className="text-xs text-muted-foreground py-2">
                  {t({ ko: "불러오는 중...", en: "Loading..." })}
                </p>
              ) : airworthinessFiles.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    {t({
                      ko: "첨부된 감항증명서 PDF가 없습니다.",
                      en: "No airworthiness certificate PDFs attached.",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t({
                      ko: "위 [PDF 업로드] 버튼으로 파일을 추가하세요.",
                      en: "Use the Upload PDF button above to add a file.",
                    })}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {airworthinessFiles.map((f) => (
                    <div
                      key={`${f.id ?? f.originalFilename}-${f.version ?? 0}`}
                      className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                      data-testid={`fleet-airworthiness-file-row-${f.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {f.originalFilename ?? "-"}
                        </p>
                        <p className="text-muted-foreground font-mono text-xs">
                          v{f.version ?? "-"}
                          {f.createdAt ? ` · ${f.createdAt}` : ""}
                        </p>
                      </div>
                      <a
                        href={getDocumentFileUrl(
                          AIRWORTHINESS_DOC_TYPE,
                          regNo,
                          f.version,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                        title={t({ ko: "다운로드", en: "Download" })}
                        data-testid={`fleet-airworthiness-download-${f.id}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* Tab: 시스템 */}
          <TabsContent value="system" className="p-4 mt-0">
            <SectionCard title={t({ ko: "시스템 정보", en: "System Info" })}>
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "등록번호 (PK)", en: "Reg No (PK)" })}
                  value={aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "ID (shim)", en: "ID (shim)" })}
                  value={aircraft.id ?? aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "생성일시", en: "Created" })}
                  value={
                    (aircraft as { createdAt?: string }).createdAt
                      ? new Date((aircraft as { createdAt?: string }).createdAt!).toLocaleString("ko-KR")
                      : "-"
                  }
                />
                <InfoRow
                  label={t({ ko: "수정일시", en: "Updated" })}
                  value={
                    (aircraft as { updatedAt?: string }).updatedAt
                      ? new Date((aircraft as { updatedAt?: string }).updatedAt!).toLocaleString("ko-KR")
                      : "-"
                  }
                />
              </dl>
            </SectionCard>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}
