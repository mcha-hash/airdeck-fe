"use client";

import { LOCALE_BY_LANG } from "@/lib/i18n";
import type { Lang, Msg } from "@/lib/i18n";
import * as React from "react";
import Link from "@/components/common/link";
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
  Volume2,
  FileBadge,
  RadioTower,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Aircraft } from "@/services/aircraft";
import type { Schedule, ScheduleCrew } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import { useQueries } from "@tanstack/react-query";
import {
  useDocumentList,
  useUploadDocument,
  getDocumentFileUrl,
  documentsKeys,
  fetchDocumentList,
  type DocumentType,
} from "@/services/documents";
import { DocumentAttachmentRow } from "@/components/common/document-attachment-row";
import { SCHEDULE_STATUS, MISSION_TYPE, getStatusConfig } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { SpeedKt } from "@/components/common/dual-unit";
import { useLanguage } from "@/components/layout/language-provider";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { WeekdayFlightTimeChart } from "@/components/common/weekday-flight-time-chart-lazy";
import type { AircraftLogbookRow } from "@/components/fleet-schedule/aircraft-logbook-pdf-document";
import { FleetPerformanceTab } from "@/components/fleet-schedule/fleet-performance-tab";
import { safePdfFilename } from "@/lib/pdf-utils";
import { findCrewBySeat } from "@/lib/crew-seat";
import { L } from "@/lib/i18n/common";

interface FleetScheduleDetailPanelProps {
  aircraft: Aircraft;
  schedules?: Schedule[];
  /** windowed 비행시간 계산 기준일 — timeline 의 보기 시점. 미지정 시 오늘. */
  referenceDate?: Date;
  onClose?: () => void;
}

function formatDate(val: string | undefined, lang: Lang): string {
  if (!val) return "-";
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString(LOCALE_BY_LANG[lang], {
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
  const { t, lang } = useLanguage();
  const days = daysUntil(dateStr);
  let badge: React.ReactNode = null;
  if (dateStr && days !== null) {
    // 만료(≤7일)=destructive, 임박(≤30일)=warning, 그 외=muted
    const tone =
      days <= 7
        ? "bg-destructive/10 text-destructive border-destructive/20"
        : days <= 30
          ? "bg-warning/10 text-warning border-warning/20"
          : "bg-muted text-muted-foreground border-border";
    badge = (
      <Badge
        variant="outline"
        className={cn("text-xs h-5 px-1.5 tabular-nums", tone)}
      >
        {days < 0 ? t("fleet-schedule.fleet-schedule-detail-panel.expired") : `D-${days}`}
      </Badge>
    );
  }
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <dt className="text-xs text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-sm text-foreground flex items-center gap-2">
        <span className="tabular-nums">{formatDate(dateStr, lang)}</span>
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

// "서류" 탭에 노출할 기단(registrationNo) 단위 문서. 뒤 4종은 sync-api 2026-07-30 신규.
// 각 항목은 documentation 탭의 전용 화면과 같은 BE endpoint 를 쓴다(여기선 기단 컨텍스트 업로드용).
const AIRCRAFT_DOC_SECTIONS: ReadonlyArray<{
  docType: DocumentType;
  Icon: LucideIcon;
  title: Msg;
  emptyMessage: Msg;
  uploadErrorMessage: Msg;
  testIdPrefix: string;
}> = [
  {
    docType: AIRWORTHINESS_DOC_TYPE,
    Icon: ShieldCheck,
    title: { key: "fleet-schedule.fleet-schedule-detail-panel.title" },
    emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage" },
    uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage" },
    testIdPrefix: "fleet-airworthiness",
  },
  {
    docType: "operating-limitations",
    Icon: Gauge,
    title: { key: "fleet-schedule.fleet-schedule-detail-panel.title_2" },
    emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage_2" },
    uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage_2" },
    testIdPrefix: "fleet-operating-limitations",
  },
  {
    docType: "noise-certificate",
    Icon: Volume2,
    title: { key: "fleet-schedule.fleet-schedule-detail-panel.title_3" },
    emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage_3" },
    uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage_3" },
    testIdPrefix: "fleet-noise-certificate",
  },
  {
    docType: "registration-certificate",
    Icon: FileBadge,
    title: { key: "fleet-schedule.fleet-schedule-detail-panel.title_4" },
    emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage_4" },
    uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage_4" },
    testIdPrefix: "fleet-registration-certificate",
  },
  {
    docType: "radio-station-license",
    Icon: RadioTower,
    title: { key: "fleet-schedule.fleet-schedule-detail-panel.title_5" },
    emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage_5" },
    uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage_5" },
    testIdPrefix: "fleet-radio-station-license",
  },
];

export function FleetScheduleDetailPanel({
  aircraft,
  schedules = [],
  referenceDate,
}: FleetScheduleDetailPanelProps) {
  const { t, lang } = useLanguage();

  const regNo = aircraft.registrationNo;

  // ─── Logbook PDF 첨부 + 자동 생성 (registrationNo 단위) ────────────────────
  const logbookFilesQuery = useDocumentList(LOGBOOK_DOC_TYPE, regNo);
  const logbookUploadMutation = useUploadDocument(LOGBOOK_DOC_TYPE);
  const logbookFiles = logbookFilesQuery.data ?? [];

  // 자동 PDF 미리보기 다이얼로그 — open 만 추적, 나머지는 PdfPreviewDialog 내부.
  const [logbookPreviewOpen, setLogbookPreviewOpen] = React.useState(false);

  // ─── 서류 5종 첨부 현황 (탭 배지 + 섹션 제목 요약 + 각 행 배지) ───────────────
  // 행마다 개별 구독하면 훅이 흩어지므로 useQueries 로 한 번에 모은다.
  // query key 가 useDocumentList 와 동일해 캐시를 공유 → 추가 네트워크 요청 없음.
  const docListQueries = useQueries({
    queries: AIRCRAFT_DOC_SECTIONS.map((sec) => ({
      queryKey: documentsKeys.list(sec.docType, regNo ?? ""),
      queryFn: () => fetchDocumentList(sec.docType, regNo as string),
      enabled: Boolean(regNo),
    })),
  });
  // 조회 중에는 undefined — 0 으로 두면 실제로 있는 문서가 잠깐 "없음" 으로 보인다.
  const docCounts = docListQueries.map((q) =>
    q.isPending ? undefined : (q.data?.length ?? 0),
  );
  const attachedTypeCount = docCounts.filter((n) => (n ?? 0) > 0).length;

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
          // 이착륙 횟수 — 기체 로그북이라 수행자와 무관하게 그 편의 실적을 쓴다.
          // 미기재편은 종전대로 1회 (한 schedule = 1착륙).
          landings: s.landingCount ?? 1,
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
    // IN_FLIGHT=success(운항중), MAINTENANCE=warning(점검), GROUNDED=destructive(운항불가), fallback=muted
    if (s === "IN_FLIGHT")
      return "bg-success/10 text-success border-success/20";
    if (s === "MAINTENANCE")
      return "bg-warning/10 text-warning border-warning/20";
    if (s === "GROUNDED")
      return "bg-destructive/10 text-destructive border-destructive/20";
    return "bg-muted text-muted-foreground border-border";
  }

  // 제원·성능 칩 — 값이 있는 항목만 노출 (없는 필드는 생략해 "-" 잡음 방지).
  // 순수 리터럴 + filter (mutation 없음 → React Compiler memoization 보존).
  const specItems = (
    [
      aircraft.maxPassenger != null && {
        key: "pax",
        label: t("fleet-schedule.fleet-schedule-detail-panel.maxPax"),
        value: `${aircraft.maxPassenger}${t("fleet-schedule.fleet-schedule-detail-panel.text")}`,
      },
      aircraft.maxWeightKg != null && {
        key: "mtow",
        label: t("fleet-schedule.fleet-schedule-detail-panel.maxWeight"),
        value: `${aircraft.maxWeightKg} kg`,
      },
      aircraft.maxLandingWeight != null && {
        key: "mlw",
        label: t("fleet-schedule.fleet-schedule-detail-panel.maxLanding"),
        value: `${aircraft.maxLandingWeight} kg`,
      },
      aircraft.maxZeroFuelWeight != null && {
        key: "mzfw",
        label: t("fleet-schedule.fleet-schedule-detail-panel.maxZeroFuel"),
        value: `${aircraft.maxZeroFuelWeight} kg`,
      },
      aircraft.emptyWeightKg != null && {
        key: "ew",
        label: t("fleet-schedule.fleet-schedule-detail-panel.emptyWeight"),
        value: `${aircraft.emptyWeightKg} kg`,
      },
      aircraft.fuelCapacityLiter != null && {
        key: "fuel",
        label: t("fleet-schedule.fleet-schedule-detail-panel.fuelCap"),
        value: `${aircraft.fuelCapacityLiter} L`,
      },
      aircraft.cruiseSpeedKt != null && {
        key: "spd",
        label: t("fleet-schedule.fleet-schedule-detail-panel.cruiseSpd"),
        value: <SpeedKt value={aircraft.cruiseSpeedKt} mode="inline" />,
      },
      aircraft.rangeNm != null && {
        key: "rng",
        label: t("fleet-schedule.fleet-schedule-detail-panel.range"),
        value: `${aircraft.rangeNm} nm`,
      },
      aircraft.totalFlightHours != null && {
        key: "tfh",
        label: t("fleet-schedule.fleet-schedule-detail-panel.totalHours"),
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
                  className="text-xs bg-warning/10 text-warning border-warning/20 flex items-center gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t("fleet-schedule.fleet-schedule-detail-panel.underMaintenance")}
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
                      {t("fleet-schedule.fleet-schedule-detail-panel.openInFleetManagement")}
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
              {t("fleet-schedule.fleet-schedule-detail-panel.thisWeek")}
              <span className="ml-1 font-mono text-muted-foreground/70">({weeklySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.weeklyHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("fleet-schedule.fleet-schedule-detail-panel.thisMonth")}
              <span className="ml-1 font-mono text-muted-foreground/70">({monthlySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.monthlyHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("fleet-schedule.fleet-schedule-detail-panel.ytd")}
              <span className="ml-1 font-mono text-muted-foreground/70">({yearlySubLabel})</span>
            </span>
            <span className="text-sm font-semibold text-foreground">{flightHours.totalHours}h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{t("fleet-schedule.fleet-schedule-detail-panel.schedules")}</span>
            <span className="text-sm font-semibold text-foreground">{assignedSchedules.length}</span>
            {assignedSchedules.length > 0 && (
              <span className="text-xs text-muted-foreground">
                ({t("fleet-schedule.fleet-schedule-detail-panel.upcoming")}{" "}
                <span className="font-semibold text-foreground">{statusCount.upcoming}</span>
                <span className="mx-1">·</span>
                {t("fleet-schedule.fleet-schedule-detail-panel.active")}{" "}
                <span className="font-semibold text-foreground">{statusCount.inFlight}</span>
                <span className="mx-1">·</span>
                {t("fleet-schedule.fleet-schedule-detail-panel.done")}{" "}
                <span className="font-semibold text-foreground">{statusCount.finished}</span>)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 탭 */}
      <Tabs defaultValue="info" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-4 mt-4 mb-4 flex-none">
          <TabsList className="flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible md:grid md:grid-cols-6">
            <TabsTrigger value="info">{t("fleet-schedule.fleet-schedule-detail-panel.aircraftInfo")}</TabsTrigger>
            <TabsTrigger value="schedules">
              {t("fleet-schedule.fleet-schedule-detail-panel.schedules")}
              {assignedSchedules.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {assignedSchedules.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="performance">
              {t("fleet-schedule.fleet-schedule-detail-panel.performance")}
            </TabsTrigger>
            <TabsTrigger value="logbook">
              {t("fleet-schedule.fleet-schedule-detail-panel.logbook")}
              {logbookFiles.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {logbookFiles.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="documents">
              {t("fleet-schedule.fleet-schedule-detail-panel.documents")}
              {/* 감항증명서 1종이 아니라 5종 중 첨부된 종수 — 기존 배지는 나머지 4종을 세지 않았다. */}
              {attachedTypeCount > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {attachedTypeCount}/{AIRCRAFT_DOC_SECTIONS.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="system">{t("fleet-schedule.fleet-schedule-detail-panel.system")}</TabsTrigger>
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
              title={t("fleet-schedule.fleet-schedule-detail-panel.identification")}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.regNo")}
                  value={aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.aircraftType")}
                  value={aircraft.aircraftType ?? "-"}
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.model")}
                  value={aircraft.aircraftModel ?? "-"}
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.manufacturer")}
                  value={aircraft.manufacturer ?? "-"}
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.serialNo")}
                  value={aircraft.serialNo ?? "-"}
                  mono
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.manufactureDate")}
                  value={formatDate(aircraft.manufactureDate, lang)}
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.aocNo")}
                  value={aircraft.aocNo ?? "-"}
                  mono
                />
              </dl>
            </SectionCard>

            {specItems.length > 0 && (
              <SectionCard
                title={t("fleet-schedule.fleet-schedule-detail-panel.specifications")}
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
                title={t("fleet-schedule.fleet-schedule-detail-panel.certificationsExpiry")}
                icon={<ShieldCheck className="h-4 w-4 text-primary" />}
              >
                <dl className="-my-1.5 divide-y divide-border/60">
                  {aircraft.airworthinessExpiry && (
                    <ExpiryRow
                      label={t("fleet-schedule.fleet-schedule-detail-panel.airworthiness")}
                      dateStr={aircraft.airworthinessExpiry}
                    />
                  )}
                  {aircraft.inspectionExpiry && (
                    <ExpiryRow
                      label={t("fleet-schedule.fleet-schedule-detail-panel.inspection")}
                      dateStr={aircraft.inspectionExpiry}
                    />
                  )}
                  {aircraft.registrationExpiry && (
                    <ExpiryRow
                      label={t("fleet-schedule.fleet-schedule-detail-panel.registration")}
                      dateStr={aircraft.registrationExpiry}
                    />
                  )}
                  {aircraft.insuranceExpiry && (
                    <ExpiryRow
                      label={t("fleet-schedule.fleet-schedule-detail-panel.insurance")}
                      dateStr={aircraft.insuranceExpiry}
                    />
                  )}
                </dl>
              </SectionCard>
            )}

            {aircraft.memo && (
              <SectionCard title={t("fleet-schedule.fleet-schedule-detail-panel.memo")}>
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
                message={t("fleet-schedule.fleet-schedule-detail-panel.noAssignedFlightSchedules")}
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
                      label: t("fleet-schedule.fleet-schedule-detail-panel.today"),
                    },
                    {
                      count: thisWeekCnt,
                      color: "bg-warning/70",
                      label: t("fleet-schedule.fleet-schedule-detail-panel.thisWeek"),
                    },
                    {
                      count: nextWeekCnt,
                      color: "bg-primary/60",
                      label: t("fleet-schedule.fleet-schedule-detail-panel.nextWeek"),
                    },
                    {
                      count: laterCnt,
                      color: "bg-muted-foreground/40",
                      label: t("fleet-schedule.fleet-schedule-detail-panel.later"),
                    },
                  ].filter((s) => s.count > 0);

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("fleet-schedule.fleet-schedule-detail-panel.upcomingDistributionByTime")}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground tabular-nums">
                          {total} {t("fleet-schedule.fleet-schedule-detail-panel.flights")}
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
                        {t("fleet-schedule.fleet-schedule-detail-panel.showingPastcountPastSchedule", { pastCount, p: pastCount === 1 ? "" : "s" })}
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
                        {t("fleet-schedule.fleet-schedule-detail-panel.hide")}
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowPast((v) => !v)}
                      aria-pressed={showPast}
                      className="w-full flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors bg-warning/10 border-warning/20 hover:bg-warning/15"
                    >
                      <EyeOff className="h-4 w-4 text-warning shrink-0" />
                      <span className="flex-1 text-xs font-medium text-warning">
                        {t("fleet-schedule.fleet-schedule-detail-panel.pastcountPastScheduleP", { pastCount, p: pastCount === 1 ? "" : "s" })}
                      </span>
                      <span className="text-xs font-semibold text-warning shrink-0 underline underline-offset-2">
                        {t("fleet-schedule.fleet-schedule-detail-panel.showAll")}
                      </span>
                    </button>
                  ))}

                {/* 스케줄 목록 — 컴팩트 테이블 (reservation Schedules 탭 컨벤션. 기체 컬럼은 기체 패널이라 생략) */}
                {visibleSchedules.length === 0 ? (
                  <EmptyState
                    message={t("fleet-schedule.fleet-schedule-detail-panel.allSchedulesAreIn", { pastCount })}
                  />
                ) : (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 border-b border-border">
                          <tr>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("fleet-schedule.fleet-schedule-detail-panel.date")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("fleet-schedule.fleet-schedule-detail-panel.route")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("fleet-schedule.fleet-schedule-detail-panel.pic")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("fleet-schedule.fleet-schedule-detail-panel.sic")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t(L.status)}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("fleet-schedule.fleet-schedule-detail-panel.actions")}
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
                                    <span className="text-xs font-mono text-muted-foreground">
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
                                        className="bg-muted text-muted-foreground border-border text-xs shrink-0"
                                      >
                                        {t("fleet-schedule.fleet-schedule-detail-panel.past")}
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
                                      aria-label={t("fleet-schedule.fleet-schedule-detail-panel.openInSchedulePage")}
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

          {/* Tab: 실적 조회 — 기간 입력 → BE /history/flights 조회. 종결(FINISHED/CANCELED) 운항만 담긴다. */}
          <TabsContent value="performance" className="p-4 mt-0">
            <FleetPerformanceTab registrationNo={regNo} />
          </TabsContent>

          {/* Tab: 로그북 — registrationNo 단위. 표(FINISHED 운항 누적) + 자동 PDF 미리보기·업로드 + 첨부 목록.
              BE v0.61.2 부터 logbook PK 가 pilot(employeeNo) → aircraft(registrationNo) 로 전환됨. */}
          <TabsContent value="logbook" className="p-4 mt-0 space-y-3">
            {/* 운항 기록 표 */}
            <SectionCard
              title={t("fleet-schedule.fleet-schedule-detail-panel.flightRecords")}
              icon={<Notebook className="h-4 w-4 text-primary" />}
            >
              {/* 액션 바 — 합계 정보 + PDF 미리보기 (가로 양식) */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    {t("fleet-schedule.fleet-schedule-detail-panel.entries")}:{" "}
                    <span className="font-semibold text-foreground">
                      {logbookRows.length}
                    </span>
                  </span>
                  <span>
                    {t("fleet-schedule.fleet-schedule-detail-panel.totalHours_2")}:{" "}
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
                  title={t("fleet-schedule.fleet-schedule-detail-panel.previewAircraftLogbookPdf")}
                >
                  <FileText className="mr-1 h-4 w-4" />
                  {t("fleet-schedule.fleet-schedule-detail-panel.previewPdf")}
                </Button>
              </div>

              {/* 표 — 항목이 많아 가로 스크롤. 텍스트 truncate 대신 nowrap + 셀 폭 자연 확장.
                  Pilot Logbook 항목(Block/Air/LDG/Night/V-I) + Journey Log 항목(UTC 시각/연료/Snag) 통합. */}
              {logbookRows.length === 0 ? (
                <EmptyState
                  message={t("fleet-schedule.fleet-schedule-detail-panel.noCompletedFlightRecords")}
                />
              ) : (
                <div className="rounded-lg border bg-card overflow-clip">
                  <ScrollArea className="w-full">
                    <table className="text-xs font-mono tabular-nums">
                      <thead className="bg-muted/50 border-b border-border">
                        <tr>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.date_2")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.schNo")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.callsign")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.from")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.to")}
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
                            {t("fleet-schedule.fleet-schedule-detail-panel.blkH")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.airH")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            LDG
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.night")}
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
                            {t("fleet-schedule.fleet-schedule-detail-panel.fuelD")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.fuelA")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.snag")}
                          </th>
                          <th className="px-2 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                            {t("fleet-schedule.fleet-schedule-detail-panel.remarks")}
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
                            {t("fleet-schedule.fleet-schedule-detail-panel.total")}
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
              title={t("fleet-schedule.fleet-schedule-detail-panel.attachedLogbookPdfs")}
              icon={<FileText className="h-4 w-4 text-primary" />}
            >
              {logbookFilesQuery.isPending ? (
                <p className="text-xs text-muted-foreground py-2">
                  {t(L.loading)}
                </p>
              ) : logbookFiles.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    {t("fleet-schedule.fleet-schedule-detail-panel.noLogbookPdfsAttached")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("fleet-schedule.fleet-schedule-detail-panel.generateAndUploadVia")}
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
                        title={t(L.download)}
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
              title={t("fleet-schedule.fleet-schedule-detail-panel.aircraftLogbookPdfPreview")}
              description={t("fleet-schedule.fleet-schedule-detail-panel.autoGeneratedLandscapePdf")}
              generateBlob={async () => {
                const { generateAircraftLogbookPdfBlob } = await import(
                  "@/lib/aircraft-logbook-pdf"
                );
                return generateAircraftLogbookPdfBlob(buildLogbookPdfProps());
              }}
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
                    t("fleet-schedule.fleet-schedule-detail-panel.uploadedName", { name: file.name }),
                  );
                  setLogbookPreviewOpen(false);
                } catch (err) {
                  toast.error(
                    t("fleet-schedule.fleet-schedule-detail-panel.failedToUploadPdf"),
                  );
                  console.error(err);
                }
              }}
              uploadPending={logbookUploadMutation.isPending}
              canUpload={!!regNo}
              uploadDisabledTitle={t("fleet-schedule.fleet-schedule-detail-panel.missingRegistrationNo")}
              testIdPrefix="fleet-logbook-preview"
            />

          </TabsContent>

          {/* Tab: 서류 — registrationNo 단위 외부 서류 PDF 보관 (기단 문서 5종). */}
          <TabsContent value="documents" className="p-4 mt-0 space-y-3">
            {/* 기단(registrationNo) 단위 문서 5종 — 접힌 리스트 자체가 "무엇이 빠졌는지"
                요약 역할을 한다. 펼친 행만 업로드·첨부목록을 렌더한다. */}
            <SectionCard
              title={t("fleet-schedule.fleet-schedule-detail-panel.documentsAttachedtypecountAircraftDoc", { AIRCRAFT_DOC_SECTIONSCount: AIRCRAFT_DOC_SECTIONS.length, attachedTypeCount })}
              icon={<FileText className="h-4 w-4 text-primary" />}
            >
              <div className="-my-1 divide-y divide-border/60">
                {AIRCRAFT_DOC_SECTIONS.map((sec, i) => (
                  <DocumentAttachmentRow
                    key={sec.docType}
                    documentKey={regNo}
                    docType={sec.docType}
                    Icon={sec.Icon}
                    title={sec.title}
                    emptyMessage={sec.emptyMessage}
                    uploadErrorMessage={sec.uploadErrorMessage}
                    testIdPrefix={sec.testIdPrefix}
                    count={docCounts[i]}
                  />
                ))}
              </div>
            </SectionCard>
          </TabsContent>

          {/* Tab: 시스템 */}
          <TabsContent value="system" className="p-4 mt-0">
            <SectionCard title={t("fleet-schedule.fleet-schedule-detail-panel.systemInfo")}>
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.regNoPk")}
                  value={aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.idShim")}
                  value={aircraft.id ?? aircraft.registrationNo}
                  mono
                />
                <InfoRow
                  label={t("fleet-schedule.fleet-schedule-detail-panel.created")}
                  value={
                    (aircraft as { createdAt?: string }).createdAt
                      ? new Date((aircraft as { createdAt?: string }).createdAt!).toLocaleString(LOCALE_BY_LANG[lang])
                      : "-"
                  }
                />
                <InfoRow
                  label={t(L.updatedAt)}
                  value={
                    (aircraft as { updatedAt?: string }).updatedAt
                      ? new Date((aircraft as { updatedAt?: string }).updatedAt!).toLocaleString(LOCALE_BY_LANG[lang])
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
