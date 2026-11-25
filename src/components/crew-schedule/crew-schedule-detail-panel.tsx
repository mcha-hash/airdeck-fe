"use client";

import { LOCALE_BY_LANG } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import * as React from "react";
import Link from "@/components/common/link";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Loader2,
  User,
  Phone,
  Mail,
  Shield,
  Calendar,
  Clock,
  Plane,
  AlertTriangle,
  TrendingUp,
  Upload,
  Download,
  FileText,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  EyeOff,
  Moon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { REST_MINUTES, REST_HOURS } from "@/lib/crew-rest";
import type { Crew } from "@/services/crew";
import { useCrewCurrency, useCrewDetail, useCrewDutyTime, useCrewPhoto, useDutyLimits } from "@/services/crew";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import {
  useDocumentList,
  useUploadDocument,
  getDocumentFileUrl,
} from "@/services/documents";
import { fdpSegments } from "@/lib/fdp-progress";
import { CREW_STATUS, SCHEDULE_STATUS, CREW_ROLE, getStatusConfig } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { WeekdayFlightTimeChart } from "@/components/common/weekday-flight-time-chart-lazy";
import { CrewCurrencySection } from "@/components/resource/crew/crew-currency-section";
import { buildRecencyEvents } from "@/lib/crew-currency";
import { CrewDutyLimitsSection } from "@/components/resource/crew/crew-duty-limits-section";
import { CrewPerformanceTab } from "@/components/crew-schedule/crew-performance-tab";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { components } from "@/types/api";
import { useLanguage } from "@/components/layout/language-provider";
import { safePdfFilename } from "@/lib/pdf-utils";
import {
  buildExperienceRows,
  EXPERIENCE_PERIOD_OPTIONS,
} from "@/lib/flight-experience-certificate-pdf";
import { buildCareerRows } from "@/lib/flight-career-certificate-pdf";
import { L } from "@/lib/i18n/common";

type CrewExperience = components["schemas"]["CrewExperienceResponse"];

interface CrewScheduleDetailPanelProps {
  crewMember: Crew;
  schedules?: Schedule[];
  /** windowed flight hours 계산 기준일 — timeline 의 보기 시점. 미지정 시 오늘. */
  referenceDate?: Date;
  onClose?: () => void;
}

// FDP 법정 한계 상수 — 항공안전법 시행규칙 별표9 운송용 회전익(헬기) 기준 잠정 적용.
// 주 단위 한도는 규정상 명시 없음 → 진척바 미표시 (이번 주 비행시간은 헤더 KPI 에서 정보 표시).
// 사내 운항규정(OM)에 별도 한도가 있을 경우 그 값으로 교체할 것.
const FDP_LIMITS = {
  monthly: 100, // 시행규칙 — 28일 100시간
  yearly: 1000, // 시행규칙 — 365일 1000시간
} as const;

function crewRoleColor(role: string | undefined): string {
  // gray → muted(중립 fallback)
  const fallback = "bg-muted text-muted-foreground border-border";
  if (!role) return fallback;
  return getStatusConfig(CREW_ROLE, role.toUpperCase())?.color ?? fallback;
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

/** BE flag 우선, undefined 시 클라이언트 daysUntil 폴백 */
function ExpiryWarning({
  dateStr,
  beFlag,
}: {
  dateStr: string | undefined;
  beFlag?: boolean;
}) {
  const { t } = useLanguage();
  const days = daysUntil(dateStr);
  if (days === null) return null;

  const isExpired = days < 0;
  const isSoon = beFlag === true || (beFlag === undefined && days <= 30);

  if (isExpired) {
    return (
      <Badge
        variant="outline"
        className="text-xs bg-destructive/10 text-destructive border-destructive/20 ml-1"
      >
        {t("crew-schedule.crew-schedule-detail-panel.expired")}
      </Badge>
    );
  }
  if (isSoon) {
    return (
      <Badge
        variant="outline"
        className="text-xs bg-warning/10 text-warning border-warning/20 ml-1"
      >
        D-{days}
      </Badge>
    );
  }
  return null;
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

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

// 스케줄 탭 접이식 섹션 헤더 — chevron + 라벨 + 건수 배지. 클릭 시 펼침/접힘.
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

export function CrewScheduleDetailPanel({
  crewMember,
  schedules = [],
  referenceDate,
}: CrewScheduleDetailPanelProps) {
  const detailQuery = useCrewDetail(crewMember.id ?? crewMember.employeeNo);
  const photoQuery = useCrewPhoto(crewMember.id ?? crewMember.employeeNo);
  const { t, lang } = useLanguage();
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  // 스케줄 탭 — 지난 운항 표시 토글. 기본 OFF(다가오는 운항만 노출, 화면 정돈).
  const [showPast, setShowPast] = React.useState(false);
  // 스케줄 테이블 페이지네이션 — 15개 단위 (reservation Schedules 탭과 동일).
  const [schedulePage, setSchedulePage] = React.useState(1);

  // crewMember(list 캐시) + detail(상세 캐시) 병합 — detail 오면 덮어쓰기
  const data = detailQuery.data ?? crewMember;
  const experiences: CrewExperience[] =
    (detailQuery.data as { experiences?: CrewExperience[] })?.experiences ?? [];

  // BE flag — CrewMemberResponse 에 직접 존재
  const licenseExpiringSoon = data.licenseExpiringSoon;
  const medicalExpiringSoon = data.medicalExpiringSoon;
  const showExpiryAlert = licenseExpiringSoon || medicalExpiringSoon;

  // 이 crew 에게 배정된 스케줄 필터
  const empNo = data.employeeNo ?? "";
  // useMemo 로 안정화 — 아래 flightHours useMemo 의 의존성이라 매 render 새 배열이면
  // React Compiler 가 해당 메모를 보존하지 못한다(exhaustive-deps 경고 + compile skip).
  const assignedSchedules = React.useMemo(
    () =>
      empNo
        ? schedules.filter((s) =>
            (s.crew ?? []).some((c) => c.crewId === empNo),
          )
        : [],
    [schedules, empNo],
  );

  // referenceDate(타임라인 보기 시점) 기준 windowed 비행시간 클라이언트 계산.
  // BE 의 /flight-hours 가 항상 "현재 시점" 기준이라 타임라인 이동 시 동기화되지 않는 문제를 해소.
  // CANCELED 제외. FINISHED 와 그 외(planned) 로 분리 — FDP 진척바 stacked segment 용.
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

    let weeklyCompleted = 0,
      weeklyPlanned = 0,
      monthlyCompleted = 0,
      monthlyPlanned = 0,
      yearlyCompleted = 0,
      yearlyPlanned = 0;
    for (const s of assignedSchedules) {
      const status = (s.status ?? "").toUpperCase();
      if (status === "CANCELED") continue;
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
      const isCompleted = status === "FINISHED";
      if (d >= weekStart && d <= weekEnd) {
        if (isCompleted) weeklyCompleted += hours;
        else weeklyPlanned += hours;
      }
      if (d >= monthStart && d <= monthEnd) {
        if (isCompleted) monthlyCompleted += hours;
        else monthlyPlanned += hours;
      }
      if (d >= yearStart && d <= yearEnd) {
        if (isCompleted) yearlyCompleted += hours;
        else yearlyPlanned += hours;
      }
    }
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      weeklyCompleted: r1(weeklyCompleted),
      weeklyPlanned: r1(weeklyPlanned),
      monthlyCompleted: r1(monthlyCompleted),
      monthlyPlanned: r1(monthlyPlanned),
      yearlyCompleted: r1(yearlyCompleted),
      yearlyPlanned: r1(yearlyPlanned),
      // 합계 (KPI 헤더용)
      weeklyHours: r1(weeklyCompleted + weeklyPlanned),
      monthlyHours: r1(monthlyCompleted + monthlyPlanned),
      totalHours: r1(yearlyCompleted + yearlyPlanned),
      weekStart,
      weekEnd,
      year,
      month,
    };
  }, [assignedSchedules, referenceDate]);

  // 법정 누적 한도 (FOM 2.8.1) — BE 권위값. FDP 클라이언트 추정과 별개의 실집계.
  const dutyLimitsQuery = useDutyLimits(empNo);
  // 실적 집계 — 승무/비행근무/근무 시간 (전체 누적). "시간 집계" 카드에서 표시.
  const crewDutyTimeQuery = useCrewDutyTime(empNo);
  // 법정 자격유지 3요건 (GET /crew-members/{id}/currency).
  const currencyQuery = useCrewCurrency(empNo);

  // 최근비행경험 카운트의 근거 목록 — 창 길이는 BE 응답(windowDays)을 따른다.
  const recencyEvents = buildRecencyEvents(
    assignedSchedules,
    empNo,
    currencyQuery.data?.recentFlight.windowDays ?? 90,
  );

  // 라벨 부제 (referenceDate 기준 실제 기간)
  const formatMD = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  const weeklySubLabel = `${formatMD(flightHours.weekStart)}–${formatMD(flightHours.weekEnd)}`;
  const monthlySubLabel = `${flightHours.year}.${String(flightHours.month + 1).padStart(2, "0")}`;
  const yearlySubLabel = `${flightHours.year}`;

  // Logbook 은 BE v0.61.2 부터 기단(registrationNo) 단위로 전환되어 pilot 페이지 의미 상실 →
  // crew-schedule 탭에서 제거. 첨부 PDF + 자동 인쇄 모두 fleet-schedule(기체) detail panel 의 Logbook 탭으로 이전.

  // ─── 인증서 PDF 액션 (Documents 탭) ────────────────────────────────────────
  // PK: employeeNo. 2종 통합 — 종류 select 로 toggle. BE 데이터 엔티티 없음 → 업로드/다운로드만.
  type CertKind = "career" | "experience";
  const [certKind, setCertKind] = React.useState<CertKind>("career");
  const careerFilesQuery = useDocumentList(
    "flight-career-certificate",
    empNo ? empNo : null,
  );
  const experienceFilesQuery = useDocumentList(
    "flight-experience-certificate",
    empNo ? empNo : null,
  );
  const careerUploadMutation = useUploadDocument("flight-career-certificate");
  const experienceUploadMutation = useUploadDocument(
    "flight-experience-certificate",
  );
  const certFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const currentCertQuery =
    certKind === "career" ? careerFilesQuery : experienceFilesQuery;
  const currentCertUpload =
    certKind === "career" ? careerUploadMutation : experienceUploadMutation;
  const currentCertDocType =
    certKind === "career"
      ? "flight-career-certificate"
      : "flight-experience-certificate";
  const currentCertFiles = currentCertQuery.data ?? [];

  // ─── Make PDF (비행 경험/경력 증명서) ───────────────────────────────────────
  // FPL/PAX/W&B/Aircraft Logbook 과 동일 컨벤션: 양식을 클라이언트에서 PDF 생성 → 자동 업로드.
  // 두 종 모두 지원. trailing _N suffix 는 종류별 currentCertFiles 기반으로 분리 계산.
  const [experienceDialogOpen, setExperienceDialogOpen] = React.useState(false);
  const [experiencePeriodDays, setExperiencePeriodDays] = React.useState(90);
  const [careerDialogOpen, setCareerDialogOpen] = React.useState(false);

  const experienceRows = empNo
    ? buildExperienceRows(assignedSchedules, {
        employeeNo: empNo,
        rangeDays: experiencePeriodDays,
        fallbackRole: data.crewRole ?? undefined,
      })
    : [];

  const careerRows = buildCareerRows(experiences);

  const experienceFiles = experienceFilesQuery.data ?? [];
  const careerFiles = careerFilesQuery.data ?? [];

  // FPL/W&B/Logbook 과 동일 패턴 — trailing _N max+1.
  function nextPdfIndex(files: { originalFilename?: string }[]): number {
    const indices = files
      .map((f) => {
        const m = (f.originalFilename ?? "").match(/_(\d+)(?:\.pdf)?$/i);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    return indices.length > 0 ? Math.max(...indices) + 1 : 1;
  }
  const nextExperienceCertIndex = nextPdfIndex(experienceFiles);
  const nextCareerCertIndex = nextPdfIndex(careerFiles);

  const buildExperiencePdfProps = () => {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - experiencePeriodDays);
    const ymd = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
      employeeNo: empNo,
      crewName: data.crewName ?? "",
      rows: experienceRows,
      periodLabel: `${ymd(from)} ~ ${ymd(today)}`,
    };
  };

  const buildCareerPdfProps = () => ({
    employeeNo: empNo,
    crewName: data.crewName ?? "",
    birthDate: data.birthDate ?? undefined,
    serialNo: nextCareerCertIndex,
    rows: careerRows,
  });

  const handleCertFilePick = () => certFileInputRef.current?.click();
  const handleCertFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!empNo) {
      toast.error(
        t("crew-schedule.crew-schedule-detail-panel.missingEmployeeNo"),
      );
      return;
    }
    try {
      await currentCertUpload.mutateAsync({ key: empNo, file });
      toast.success(
        t("crew-schedule.crew-schedule-detail-panel.uploadedName", { name: file.name }),
      );
    } catch (err) {
      toast.error(t("crew-schedule.crew-schedule-detail-panel.failedToUploadPdf"));
      console.error(err);
    }
  };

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

  // 스케줄 상태 카운트
  const statusCount = {
    upcoming: assignedSchedules.filter((s) =>
      ["PENDING", "PLANNED", "CONFIRMED"].includes(
        (s.status ?? "").toUpperCase(),
      ),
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

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 헤더 — PhotoAvatar + 이름/영문명/role/status */}
      <div className="flex-none border-b border-border">
        <div className="flex items-start p-4 gap-3 pr-12">
          {/* PhotoAvatar 60px */}
          <PhotoAvatar
            blob={photoQuery.data}
            name={data.crewName}
            fallbackIcon={User}
            size={60}
            onClick={
              photoQuery.data
                ? (e) => {
                    e.stopPropagation();
                    setLightboxOpen(true);
                  }
                : undefined
            }
            clickLabel={t("crew-schedule.crew-schedule-detail-panel.viewPhoto")}
          />
          {photoQuery.data && (
            <PhotoLightbox
              open={lightboxOpen}
              onOpenChange={setLightboxOpen}
              blob={photoQuery.data}
              alt={data.crewName ?? undefined}
            />
          )}

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-foreground leading-tight">
                {data.crewName ?? "-"}
              </h2>
              {data.nameEn && (
                <span className="text-sm text-muted-foreground">
                  {data.nameEn}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {data.crewRole && (
                <Badge
                  variant="outline"
                  className={cn("text-xs", crewRoleColor(data.crewRole))}
                >
                  {data.crewRole}
                </Badge>
              )}
              <StatusBadge config={CREW_STATUS} value={data.status} />
              {showExpiryAlert && (
                <Badge
                  variant="outline"
                  className="text-xs bg-warning/10 text-warning border-warning/20 flex items-center gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t("crew-schedule.crew-schedule-detail-panel.licenseMedicalExpiring")}
                </Badge>
              )}
            </div>
            {data.employeeNo ? (
              // 사번 클릭 → 승무원 관리 페이지에서 이 크루(employeeNo PK)로 열기.
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={`/resource/crew?id=${encodeURIComponent(data.employeeNo)}`}
                    className="group inline-flex w-fit items-center gap-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
                  >
                    {data.employeeNo}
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
                      {t("crew-schedule.crew-schedule-detail-panel.openInCrewManagement")}
                    </p>
                    <p className="font-mono text-xs opacity-80">
                      {data.employeeNo}
                    </p>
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
          {/* 이번 주 */}
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("crew-schedule.crew-schedule-detail-panel.thisWeek")}
              <span className="ml-1 font-mono text-muted-foreground/70">
                ({weeklySubLabel})
              </span>
            </span>
            <span className="text-sm font-semibold text-foreground">
              {flightHours.weeklyHours}h
            </span>
          </div>
          {/* 이번 달 */}
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("crew-schedule.crew-schedule-detail-panel.thisMonth")}
              <span className="ml-1 font-mono text-muted-foreground/70">
                ({monthlySubLabel})
              </span>
            </span>
            <span className="text-sm font-semibold text-foreground">
              {flightHours.monthlyHours}h
            </span>
          </div>
          {/* 누적(연) */}
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("crew-schedule.crew-schedule-detail-panel.ytd")}
              <span className="ml-1 font-mono text-muted-foreground/70">
                ({yearlySubLabel})
              </span>
            </span>
            <span className="text-sm font-semibold text-foreground">
              {flightHours.totalHours}h
            </span>
          </div>
          {/* 배정 스케줄 + 상태별 인라인 카운터 */}
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("crew-schedule.crew-schedule-detail-panel.schedules")}
            </span>
            <span className="text-sm font-semibold text-foreground">
              {assignedSchedules.length}
            </span>
            {assignedSchedules.length > 0 && (
              <span className="text-xs text-muted-foreground">
                ({t("crew-schedule.crew-schedule-detail-panel.upcoming")}{" "}
                <span className="font-semibold text-foreground">
                  {statusCount.upcoming}
                </span>
                <span className="mx-1">·</span>
                {t("crew-schedule.crew-schedule-detail-panel.active")}{" "}
                <span className="font-semibold text-foreground">
                  {statusCount.inFlight}
                </span>
                <span className="mx-1">·</span>
                {t("crew-schedule.crew-schedule-detail-panel.done")}{" "}
                <span className="font-semibold text-foreground">
                  {statusCount.finished}
                </span>
                )
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 로딩 인디케이터 */}
      {detailQuery.isFetching && (
        <div className="flex-none flex items-center gap-1.5 px-4 py-1 bg-muted/30">
          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            {t("crew-schedule.crew-schedule-detail-panel.loading")}
          </span>
        </div>
      )}

      {/* 탭 */}
      <Tabs
        defaultValue="profile"
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="px-4 mt-4 mb-4 flex-none">
          <TabsList className="flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible md:grid md:grid-cols-7">
            <TabsTrigger value="profile">
              {t("crew-schedule.crew-schedule-detail-panel.profile")}
            </TabsTrigger>
            <TabsTrigger value="license">
              {t("crew-schedule.crew-schedule-detail-panel.licenseMedical")}
            </TabsTrigger>
            <TabsTrigger value="currency">
              {t("crew-schedule.crew-schedule-detail-panel.currency")}
            </TabsTrigger>
            <TabsTrigger value="schedules">
              {t("crew-schedule.crew-schedule-detail-panel.schedules")}
              {assignedSchedules.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {assignedSchedules.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="performance">
              {t("crew-schedule.crew-schedule-detail-panel.performance")}
            </TabsTrigger>
            <TabsTrigger value="documents">
              {t("crew-schedule.crew-schedule-detail-panel.documents")}
              {(careerFilesQuery.data?.length ?? 0) +
                (experienceFilesQuery.data?.length ?? 0) >
                0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {(careerFilesQuery.data?.length ?? 0) +
                    (experienceFilesQuery.data?.length ?? 0)}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="system">
              {t("crew-schedule.crew-schedule-detail-panel.system")}
            </TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          {/* Tab: Profile */}
          <TabsContent value="profile" className="p-4 space-y-3 mt-0">
            {/* 이 크루 중심 비행시간 차트 — 대시보드 컨벤션 재사용(스케줄 crew 필터). */}
            <WeekdayFlightTimeChart
              filterSchedule={(s) =>
                (s.crew ?? []).some((c) => c.crewId === empNo)
              }
            />

            {/* FDP 진척바 + Next Available — 진척바는 completed(녹색) + planned(주황) stacked segment.
                기존 임계치 70/90% 단일 색상은 폐기 (한도 시각 단서는 segment 비율로 일관). */}
            {(() => {
              const monthlyCompleted = flightHours?.monthlyCompleted ?? 0;
              const monthlyPlanned = flightHours?.monthlyPlanned ?? 0;
              const yearlyCompleted = flightHours?.yearlyCompleted ?? 0;
              const yearlyPlanned = flightHours?.yearlyPlanned ?? 0;
              const monthly = monthlyCompleted + monthlyPlanned;
              const total = yearlyCompleted + yearlyPlanned;
              const { segments: monthlySegs, limitMarkerPct: monthlyLimitMarkerPct } =
                fdpSegments(monthlyCompleted, monthlyPlanned, FDP_LIMITS.monthly);
              const { segments: yearlySegs, limitMarkerPct: yearlyLimitMarkerPct } =
                fdpSegments(yearlyCompleted, yearlyPlanned, FDP_LIMITS.yearly);

              // Next Available 계산 — CANCELED 제외, 배정 스케줄 중 flightDate+eta 가 가장 큰(최신) 운항.
              // BE LocalTime 은 "HH:mm:ss" 가 올 수 있어 formatLocalTime 으로 "HH:mm" 정규화 필수
              // (그대로 두면 ":00" 추가 시 ISO datetime 파싱 실패 → null → "즉시 가용" 오표시).
              let nextAvailableDate: Date | null = null;
              const candidates = assignedSchedules.filter(
                (s) => (s.status ?? "").toUpperCase() !== "CANCELED",
              );
              if (candidates.length > 0) {
                const latestEta = candidates.reduce<{
                  date: string;
                  etaHhmm: string;
                } | null>((best, s) => {
                  if (!s.flightDate) return best;
                  const etaHhmm = formatLocalTime(s.eta); // 항상 "HH:mm" 또는 ""
                  if (!best) return { date: s.flightDate, etaHhmm };
                  if (s.flightDate > best.date)
                    return { date: s.flightDate, etaHhmm };
                  if (s.flightDate === best.date && etaHhmm > best.etaHhmm)
                    return { date: s.flightDate, etaHhmm };
                  return best;
                }, null);
                if (latestEta) {
                  const base = new Date(
                    `${latestEta.date}T${latestEta.etaHhmm || "00:00"}:00`,
                  );
                  if (!Number.isNaN(base.getTime())) {
                    nextAvailableDate = new Date(
                      base.getTime() + REST_MINUTES * 60 * 1000,
                    );
                  }
                }
              }

              const now = new Date();
              const isAvailableNow =
                nextAvailableDate === null || nextAvailableDate <= now;

              function formatNextAvailable(d: Date): string {
                const yyyy = d.getFullYear();
                const mm = String(d.getMonth() + 1).padStart(2, "0");
                const dd = String(d.getDate()).padStart(2, "0");
                const hh = String(d.getHours()).padStart(2, "0");
                const min = String(d.getMinutes()).padStart(2, "0");
                return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
              }

              function remainingLabel(d: Date): string {
                const diffMs = d.getTime() - now.getTime();
                const diffH = Math.ceil(diffMs / (1000 * 60 * 60));
                const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                if (diffDays > 0)
                  return `D-${diffDays} · ${t("crew-schedule.crew-schedule-detail-panel.rem")} ${diffH}h`;
                return `${t("crew-schedule.crew-schedule-detail-panel.rem")} ${diffH}h`;
              }

              return (
                <SectionCard
                  title={t("crew-schedule.crew-schedule-detail-panel.flightDutyPeriodFdp")}
                  icon={<TrendingUp className="h-4 w-4 text-primary" />}
                >
                  <p className="text-xs text-muted-foreground italic -mt-1">
                    {t("crew-schedule.crew-schedule-detail-panel.projectionFromAssignedSchedules")}
                  </p>
                  <div className="space-y-2.5">
                    {/* 이번 달 */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("crew-schedule.crew-schedule-detail-panel.thisMonth")}
                          <span className="ml-1 font-mono text-muted-foreground/70">
                            ({monthlySubLabel})
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-foreground">
                            {Math.round(monthly * 10) / 10}h /{" "}
                            {FDP_LIMITS.monthly}h
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({t("crew-schedule.crew-schedule-detail-panel.rem")}{" "}
                            {Math.max(FDP_LIMITS.monthly - monthly, 0).toFixed(
                              1,
                            )}
                            h)
                          </span>
                        </div>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="relative flex h-2 rounded-full bg-muted overflow-hidden cursor-help">
                            {monthlySegs.map((s) => (
                              <div
                                key={s.key}
                                className={s.color}
                                style={{ width: `${s.width}%` }}
                              />
                            ))}
                            {monthlyLimitMarkerPct != null && (
                              <div
                                className="absolute top-0 bottom-0 w-px bg-foreground/50 pointer-events-none"
                                style={{ left: `${monthlyLimitMarkerPct}%` }}
                              />
                            )}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          hideArrow
                          className="bg-popover text-popover-foreground border border-border shadow-md"
                        >
                          <div className="space-y-0.5 text-xs tabular-nums">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-success" />
                              {t("crew-schedule.crew-schedule-detail-panel.actual")}{" "}
                              <span className="font-medium">
                                {monthlyCompleted}h
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                              {t("crew-schedule.crew-schedule-detail-panel.expected")}{" "}
                              <span className="font-medium">
                                {monthlyPlanned}h
                              </span>
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {/* 누적(연) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("crew-schedule.crew-schedule-detail-panel.ytd")}
                          <span className="ml-1 font-mono text-muted-foreground/70">
                            ({yearlySubLabel})
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-foreground">
                            {Math.round(total * 10) / 10}h / {FDP_LIMITS.yearly}
                            h
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({t("crew-schedule.crew-schedule-detail-panel.rem")}{" "}
                            {Math.max(FDP_LIMITS.yearly - total, 0).toFixed(1)}
                            h)
                          </span>
                        </div>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="relative flex h-2 rounded-full bg-muted overflow-hidden cursor-help">
                            {yearlySegs.map((s) => (
                              <div
                                key={s.key}
                                className={s.color}
                                style={{ width: `${s.width}%` }}
                              />
                            ))}
                            {yearlyLimitMarkerPct != null && (
                              <div
                                className="absolute top-0 bottom-0 w-px bg-foreground/50 pointer-events-none"
                                style={{ left: `${yearlyLimitMarkerPct}%` }}
                              />
                            )}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          hideArrow
                          className="bg-popover text-popover-foreground border border-border shadow-md"
                        >
                          <div className="space-y-0.5 text-xs tabular-nums">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-success" />
                              {t("crew-schedule.crew-schedule-detail-panel.actual")}{" "}
                              <span className="font-medium">
                                {yearlyCompleted}h
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                              {t("crew-schedule.crew-schedule-detail-panel.expected")}{" "}
                              <span className="font-medium">
                                {yearlyPlanned}h
                              </span>
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {/* Next Available 구분선 */}
                    <Separator className="my-1" />

                    {/* Next Available */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {t("crew-schedule.crew-schedule-detail-panel.nextAvailable")}
                      </span>
                      {isAvailableNow ? (
                        <Badge
                          variant="outline"
                          className="text-xs bg-success/10 text-success border-success/20"
                        >
                          {t("crew-schedule.crew-schedule-detail-panel.availableNow")}
                        </Badge>
                      ) : (
                        <span className="font-mono text-xs text-foreground tabular-nums text-right">
                          {formatNextAvailable(nextAvailableDate!)}
                          <span className="ml-1 text-muted-foreground">
                            ({remainingLabel(nextAvailableDate!)})
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("crew-schedule.crew-schedule-detail-panel.basedOnLastEta", { REST_HOURS })}
                    </p>
                  </div>
                </SectionCard>
              );
            })()}

            {/* 실적 집계 — duty-time-summary 엔드포인트(승무/비행근무/근무, 전체 누적). (3b) */}
            {crewDutyTimeQuery.data && (
              <SectionCard
                title={t("crew-schedule.crew-schedule-detail-panel.timeSummary")}
                icon={<Clock className="h-4 w-4 text-primary" />}
              >
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: "crew-schedule.crew-schedule-detail-panel.crewFlightTime" as const,
                      value: crewDutyTimeQuery.data.crewFlightHours,
                    },
                    {
                      label: "crew-schedule.crew-schedule-detail-panel.flightDutyTime" as const,
                      value: crewDutyTimeQuery.data.flightDutyHours,
                    },
                    {
                      label: "crew-schedule.crew-schedule-detail-panel.dutyTime" as const,
                      value: crewDutyTimeQuery.data.dutyHours,
                    },
                  ].map(({ label, value }) => (
                    <div
                      key={label}
                      className="rounded-md border border-border/60 bg-muted/40 p-2 text-center"
                    >
                      <p className="text-xs text-muted-foreground">
                        {t(label)}
                      </p>
                      <p className="text-sm font-semibold font-mono text-foreground">
                        {value != null ? `${value.toFixed(1)}h` : "-"}
                      </p>
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            <CrewDutyLimitsSection
              data={dutyLimitsQuery.data ?? undefined}
              loading={dutyLimitsQuery.isLoading}
            />

            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.personalInfo")}
              icon={<User className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.nameKr")}
                  value={data.crewName ?? "-"}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.nameEn")}
                  value={data.nameEn ?? "-"}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.empNo")}
                  value={data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.role")}
                  value={data.crewRole ?? "-"}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.birthDate")}
                  value={formatDate(data.birthDate, lang)}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.weight")}
                  value={data.weightKg != null ? `${data.weightKg} kg` : "-"}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.hireDate")}
                  value={formatDate(data.hireDate, lang)}
                />
              </dl>
            </SectionCard>

            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.contact")}
              icon={<Phone className="h-3.5 w-3.5 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.phone")}
                  value={
                    data.phone ? (
                      <a
                        href={`tel:${data.phone}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {data.phone}
                      </a>
                    ) : (
                      "-"
                    )
                  }
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.email")}
                  value={
                    data.email ? (
                      <a
                        href={`mailto:${data.email}`}
                        className="underline-offset-2 hover:underline flex items-center gap-1"
                      >
                        <Mail className="h-3 w-3" />
                        {data.email}
                      </a>
                    ) : (
                      "-"
                    )
                  }
                />
              </dl>
            </SectionCard>
          </TabsContent>

          {/* Tab: License & Medical */}
          <TabsContent value="license" className="p-4 space-y-3 mt-0">
            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.licenses")}
              icon={<Shield className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.type")}
                  value={data.licenseType ?? "-"}
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.no")}
                  value={data.licenseNo ?? "-"}
                  mono
                />
                <div
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-md px-2 py-1.5 -mx-2",
                    daysUntil(data.licenseExpiry) !== null &&
                      daysUntil(data.licenseExpiry)! < 0
                      ? "bg-destructive/5 border border-destructive/20"
                      : licenseExpiringSoon
                        ? "bg-warning/5"
                        : "",
                  )}
                >
                  <dt className="text-xs text-muted-foreground shrink-0 pt-0.5">
                    {t("crew-schedule.crew-schedule-detail-panel.expiry")}
                  </dt>
                  <dd className="text-sm text-foreground flex items-center gap-1">
                    {formatDate(data.licenseExpiry, lang)}
                    <ExpiryWarning
                      dateStr={data.licenseExpiry}
                      beFlag={licenseExpiringSoon}
                    />
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.medical")}
              icon={<Calendar className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <div
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-md px-2 py-1.5 -mx-2",
                    daysUntil(data.medicalExpiry) !== null &&
                      daysUntil(data.medicalExpiry)! < 0
                      ? "bg-destructive/5 border border-destructive/20"
                      : medicalExpiringSoon
                        ? "bg-warning/5"
                        : "",
                  )}
                >
                  <dt className="text-xs text-muted-foreground shrink-0 pt-0.5">
                    {t("crew-schedule.crew-schedule-detail-panel.expiry_2")}
                  </dt>
                  <dd className="text-sm text-foreground flex items-center gap-1">
                    {formatDate(data.medicalExpiry, lang)}
                    <ExpiryWarning
                      dateStr={data.medicalExpiry}
                      beFlag={medicalExpiringSoon}
                    />
                  </dd>
                </div>
              </dl>
            </SectionCard>

            {/* Type Rating / 보유 기종 경력 */}
            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.typeRatingQualifiedTypes")}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              {detailQuery.isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t("crew-schedule.crew-schedule-detail-panel.loading")}
                </div>
              ) : experiences.length === 0 ? (
                <EmptyState
                  message={t("crew-schedule.crew-schedule-detail-panel.noAircraftTypeRecords")}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    // aircraftType distinct + 누적시간 합산
                    const typeMap = experiences.reduce<Record<string, number>>(
                      (acc, exp) => {
                        const type = exp.aircraftType ?? "";
                        if (!type) return acc;
                        acc[type] = (acc[type] ?? 0) + (exp.flightHours ?? 0);
                        return acc;
                      },
                      {},
                    );
                    return Object.entries(typeMap).map(([type, hours]) => (
                      <Badge
                        key={type}
                        variant="outline"
                        className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
                      >
                        {type}
                        {hours > 0 && (
                          <span className="ml-1 font-mono">· {hours}h</span>
                        )}
                      </Badge>
                    ));
                  })()}
                </div>
              )}
            </SectionCard>

            {/* 기종별 경력 */}
            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.typeExperience")}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              {detailQuery.isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t("crew-schedule.crew-schedule-detail-panel.loading")}
                </div>
              ) : experiences.length === 0 ? (
                <EmptyState
                  message={t("crew-schedule.crew-schedule-detail-panel.noFlightExperienceRecords")}
                />
              ) : (
                <div className="space-y-3">
                  {/* 기종별 비행시간 가로 막대 차트 (최대 5개) */}
                  {(() => {
                    const maxHours = Math.max(
                      ...experiences.map((e) => e.flightHours ?? 0),
                      1,
                    );
                    const chartItems = experiences.slice(0, 5);
                    const remaining = experiences.length - 5;
                    return (
                      <div className="space-y-1.5 rounded-md border border-border/60 bg-muted/40 p-3">
                        {chartItems.map((exp, idx) => {
                          const hours = exp.flightHours ?? 0;
                          const pct = Math.round((hours / maxHours) * 100);
                          return (
                            <div
                              key={exp.id ?? idx}
                              className="flex items-center gap-2"
                            >
                              <span className="text-xs font-medium text-foreground w-20 shrink-0 truncate">
                                {exp.aircraftType ?? "-"}
                              </span>
                              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-primary/70 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs font-mono text-muted-foreground w-12 text-right shrink-0">
                                {hours}h
                              </span>
                            </div>
                          );
                        })}
                        {remaining > 0 && (
                          <p className="text-xs text-muted-foreground pt-0.5">
                            +{remaining} {t("crew-schedule.crew-schedule-detail-panel.more")}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                  {/* 상세 테이블 */}
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("crew-schedule.crew-schedule-detail-panel.aircraftType")}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t("crew-schedule.crew-schedule-detail-panel.expType")}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t("crew-schedule.crew-schedule-detail-panel.hours")}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t("crew-schedule.crew-schedule-detail-panel.landings")}
                    </span>

                    {experiences.map((exp, idx) => (
                      <React.Fragment key={exp.id ?? idx}>
                        <div className="text-sm text-foreground font-medium py-1 border-t border-border/40">
                          {exp.aircraftType ?? "-"}
                          {exp.organization && (
                            <span className="ml-1 text-xs text-muted-foreground font-normal">
                              ({exp.organization})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground text-right py-1 border-t border-border/40">
                          {exp.experienceType ?? "-"}
                        </div>
                        <div className="text-sm font-mono text-foreground text-right py-1 border-t border-border/40">
                          {exp.flightHours != null
                            ? `${exp.flightHours}h`
                            : "-"}
                        </div>
                        <div className="text-sm font-mono text-foreground text-right py-1 border-t border-border/40">
                          {exp.landingCount != null ? exp.landingCount : "-"}
                        </div>
                      </React.Fragment>
                    ))}

                    <div className="text-xs font-semibold text-foreground pt-2 border-t border-border">
                      {t("crew-schedule.crew-schedule-detail-panel.total")}
                    </div>
                    <div className="pt-2 border-t border-border" />
                    <div className="text-sm font-semibold font-mono text-foreground text-right pt-2 border-t border-border">
                      {experiences.reduce(
                        (sum, e) => sum + (e.flightHours ?? 0),
                        0,
                      )}
                      h
                    </div>
                    <div className="text-sm font-semibold font-mono text-foreground text-right pt-2 border-t border-border">
                      {experiences.reduce(
                        (sum, e) => sum + (e.landingCount ?? 0),
                        0,
                      )}
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
            {/* Endorsement / Recurrency placeholder */}
            <SectionCard
              title={t("crew-schedule.crew-schedule-detail-panel.endorsementsCurrency")}
              icon={<Shield className="h-4 w-4 text-primary" />}
            >
              <div className="rounded-md border border-dashed bg-muted/30 p-4 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("crew-schedule.crew-schedule-detail-panel.pendingBackendIntegration")}
                </p>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>{t("crew-schedule.crew-schedule-detail-panel.specialQualifications")}</li>
                  <li>
                    {t("crew-schedule.crew-schedule-detail-panel.landingCurrency", { days: 90 })}
                  </li>
                  <li>{t("crew-schedule.crew-schedule-detail-panel.icaoEnglishLevel")}</li>
                  <li>{t("crew-schedule.crew-schedule-detail-panel.checkExpiryDates")}</li>
                </ul>
              </div>
            </SectionCard>
          </TabsContent>

          {/* Tab: Currency — 법정 자격유지 3요건. GET /crew-members/{id}/currency 연동. */}
          <TabsContent value="currency" className="p-4 mt-0">
            <CrewCurrencySection
              data={currencyQuery.data}
              loading={currencyQuery.isLoading}
              events={recencyEvents}
              employeeNo={empNo}
            />
          </TabsContent>

          {/* Tab: Schedules */}
          <TabsContent value="schedules" className="p-4 mt-0">
            {assignedSchedules.length === 0 ? (
              <EmptyState
                message={t("crew-schedule.crew-schedule-detail-panel.noAssignedFlightSchedules")}
              />
            ) : (
              <div className="space-y-3">
                {/* 예정 운항 시점 분포 — 오늘 / 이번 주 / 다음 주 / 이후 (Mon-start week) */}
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
                  // Mon-start week 기준 이번 주 일요일 (0=Sun, 1=Mon, ... 6=Sat)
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
                      label: t("crew-schedule.crew-schedule-detail-panel.today"),
                    },
                    {
                      count: thisWeekCnt,
                      color: "bg-warning/70",
                      label: t("crew-schedule.crew-schedule-detail-panel.thisWeek"),
                    },
                    {
                      count: nextWeekCnt,
                      color: "bg-primary/60",
                      label: t("crew-schedule.crew-schedule-detail-panel.nextWeek"),
                    },
                    {
                      count: laterCnt,
                      color: "bg-muted-foreground/40",
                      label: t("crew-schedule.crew-schedule-detail-panel.later"),
                    },
                  ].filter((s) => s.count > 0);

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("crew-schedule.crew-schedule-detail-panel.upcomingDistributionByTime")}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground tabular-nums">
                          {total} {t("crew-schedule.crew-schedule-detail-panel.flights")}
                        </span>
                      </div>
                      <div className="flex h-2 w-full rounded-full overflow-hidden bg-muted border border-border/60">
                        {segments.map((seg) => (
                          <div
                            key={seg.label}
                            className={seg.color}
                            style={{
                              width: `${Math.round((seg.count / total) * 100)}%`,
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {segments.map((seg) => (
                          <span
                            key={seg.label}
                            className="flex items-center gap-1"
                          >
                            <span
                              className={cn(
                                "inline-block h-2 w-2 rounded-full shrink-0",
                                seg.color,
                              )}
                            />
                            {seg.label}
                            <span className="font-semibold text-foreground">
                              {seg.count}
                            </span>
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
                        {t("crew-schedule.crew-schedule-detail-panel.showingPastcountPastSchedule", { pastCount, p: pastCount === 1 ? "" : "s" })}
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
                        {t("crew-schedule.crew-schedule-detail-panel.hide")}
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
                        {t("crew-schedule.crew-schedule-detail-panel.pastcountPastScheduleP", { pastCount, p: pastCount === 1 ? "" : "s" })}
                      </span>
                      <span className="text-xs font-semibold text-warning shrink-0 underline underline-offset-2">
                        {t("crew-schedule.crew-schedule-detail-panel.showAll")}
                      </span>
                    </button>
                  ))}

                {/* 스케줄 목록 — 컴팩트 테이블 (reservation Schedules 탭 컨벤션) */}
                {visibleSchedules.length === 0 ? (
                  <EmptyState
                    message={t("crew-schedule.crew-schedule-detail-panel.allSchedulesAreIn", { pastCount })}
                  />
                ) : (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 border-b border-border">
                          <tr>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("crew-schedule.crew-schedule-detail-panel.date")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("crew-schedule.crew-schedule-detail-panel.route")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("crew-schedule.crew-schedule-detail-panel.aircraft")}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t(L.status)}
                            </th>
                            <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                              {t("crew-schedule.crew-schedule-detail-panel.actions")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedSchedules.map((s, i) => {
                            const past = isPastSchedule(s);
                            const etdText = formatLocalTime(s.etd);
                            const etaText = formatLocalTime(s.eta);
                            const dur = formatScheduleDuration(etdText, etaText);
                            // trip 단위 누진 휴식 창 — 다른 LocalTime 과 동일하게 "HH:mm:ss" 문자열.
                            const restStartText = formatLocalTime(s.restStartAt);
                            const restEndText = formatLocalTime(s.restEndAt);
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
                                data-testid={`crew-schedule-row-${s.id ?? i}`}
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
                                  {restStartText && restEndText && (
                                    <div className="flex items-center justify-center gap-1 mt-0.5 text-xs text-muted-foreground">
                                      <Moon className="h-3.5 w-3.5" />
                                      {t("crew-schedule.crew-schedule-detail-panel.restReststarttextRestendtext", { restStartText, restEndText })}
                                    </div>
                                  )}
                                </td>
                                {/* 기체 */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle text-center">
                                  {s.aircraftId ? (
                                    <span className="font-mono text-xs text-foreground">
                                      {s.aircraftId}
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
                                        {t("crew-schedule.crew-schedule-detail-panel.past")}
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
                                      aria-label={t("crew-schedule.crew-schedule-detail-panel.openInSchedulePage")}
                                      data-testid={`crew-schedule-row-open-${s.id}`}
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

          {/* Tab: Documents — 인증서 2종 (career / experience certificate) PDF 업로드 통합.
              BE 데이터 엔티티 없음 → 외부에서 만든 PDF 업로드만 가능 (Make PDF 없음). */}
          {/* Tab: 실적 조회 — 기간 입력 → 편조된 종결(FINISHED/CANCELED) 운항 집계.
              BE 운항이력 API 는 승무원 필터가 없고 목록 응답의 crews 가 전건 null 이라
              운항스케줄을 기간으로 받아 crewId 로 거른다. */}
          <TabsContent value="performance" className="p-4 mt-0">
            <CrewPerformanceTab employeeNo={empNo} />
          </TabsContent>

          <TabsContent value="documents" className="p-4 mt-0 space-y-3">
            {/* 종류 select + 액션 바 */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("crew-schedule.crew-schedule-detail-panel.documentType")}
                </span>
                <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
                  <Button
                    variant={certKind === "career" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCertKind("career")}
                  >
                    {t("crew-schedule.crew-schedule-detail-panel.careerCert")}
                    {(careerFilesQuery.data?.length ?? 0) > 0 && (
                      <Badge
                        variant="outline"
                        className="ml-1.5 h-4 px-1 text-xs font-mono"
                      >
                        {careerFilesQuery.data?.length}
                      </Badge>
                    )}
                  </Button>
                  <Button
                    variant={certKind === "experience" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCertKind("experience")}
                  >
                    {t("crew-schedule.crew-schedule-detail-panel.experienceCert")}
                    {(experienceFilesQuery.data?.length ?? 0) > 0 && (
                      <Badge
                        variant="outline"
                        className="ml-1.5 h-4 px-1 text-xs font-mono"
                      >
                        {experienceFilesQuery.data?.length}
                      </Badge>
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Make PDF — career/experience 양쪽 모두 지원. 종류별 다이얼로그로 분기. */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    certKind === "experience"
                      ? setExperienceDialogOpen(true)
                      : setCareerDialogOpen(true)
                  }
                  disabled={!empNo}
                  title={
                    !empNo
                      ? t("crew-schedule.crew-schedule-detail-panel.noEmployeeNo")
                      : undefined
                  }
                >
                  <FileText className="mr-1 h-4 w-4" />
                  {t("crew-schedule.crew-schedule-detail-panel.makePdf")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCertFilePick}
                  disabled={currentCertUpload.isPending || !empNo}
                >
                  {currentCertUpload.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-1 h-4 w-4" />
                  )}
                  {t("crew-schedule.crew-schedule-detail-panel.uploadPdf")}
                </Button>
                <input
                  ref={certFileInputRef}
                  type="file"
                  accept="application/pdf"
                  onChange={handleCertFileChange}
                  className="hidden"
                />
              </div>
            </div>

            {/* 종류별 첨부 PDF 리스트 */}
            {currentCertQuery.isPending ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">
                  {t(L.loading)}
                </p>
              </div>
            ) : currentCertFiles.length === 0 ? (
              <EmptyState
                message={t("crew-schedule.crew-schedule-detail-panel.noAttachedPdfs")}
              />
            ) : (
              <div className="space-y-2">
                {currentCertFiles.map((f) => (
                  <div
                    key={`${f.id ?? f.originalFilename}-${f.version ?? 0}`}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3"
                  >
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-sm font-medium truncate text-foreground">
                        {f.originalFilename ?? "-"}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono">
                        v{f.version ?? "-"}
                        {f.createdAt ? ` · ${f.createdAt}` : ""}
                      </p>
                    </div>
                    {empNo && (
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={getDocumentFileUrl(
                            currentCertDocType,
                            empNo,
                            f.version,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="mr-1 h-3.5 w-3.5" />
                          {t(L.download)}
                        </a>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Tab: System */}
          <TabsContent value="system" className="p-4 mt-0">
            <SectionCard title={t("crew-schedule.crew-schedule-detail-panel.systemInfo")}>
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.idShim")}
                  value={data.id ?? data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.empNoPk")}
                  value={data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.userId")}
                  value={data.userId ?? "-"}
                  mono
                />
                <InfoRow
                  label={t("crew-schedule.crew-schedule-detail-panel.created")}
                  value={
                    data.createdAt
                      ? new Date(data.createdAt).toLocaleString(LOCALE_BY_LANG[lang])
                      : "-"
                  }
                />
                <InfoRow
                  label={t(L.updatedAt)}
                  value={
                    data.updatedAt
                      ? new Date(data.updatedAt).toLocaleString(LOCALE_BY_LANG[lang])
                      : "-"
                  }
                />
                {data.deactivateReason && (
                  <InfoRow
                    label={t("crew-schedule.crew-schedule-detail-panel.deactivateReason")}
                    value={data.deactivateReason}
                  />
                )}
                {data.activateReason && (
                  <InfoRow
                    label={t("crew-schedule.crew-schedule-detail-panel.activateReason")}
                    value={data.activateReason}
                  />
                )}
              </dl>
            </SectionCard>
          </TabsContent>
        </ScrollArea>
      </Tabs>

      {/* 비행 경험 증명서 PDF 생성·자동 업로드 다이얼로그 — documents 탭 [Make PDF] 트리거. */}
      <PdfPreviewDialog
        open={experienceDialogOpen}
        onOpenChange={setExperienceDialogOpen}
        title={t("crew-schedule.crew-schedule-detail-panel.flightExperienceCertificate")}
        description={t("crew-schedule.crew-schedule-detail-panel.autoGeneratedPdfFrom")}
        generateBlob={async () => {
          const { generateFlightExperienceCertificatePdfBlob } = await import(
            "@/lib/flight-experience-certificate-pdf"
          );
          return generateFlightExperienceCertificatePdfBlob(
            buildExperiencePdfProps(),
          );
        }}
        filename={safePdfFilename({
          prefix: "FLT_EXP_CERT",
          scheduleNo: empNo,
          flightDate: new Date().toISOString().slice(0, 10),
          suffix: nextExperienceCertIndex,
        })}
        onUpload={async (file) => {
          if (!empNo) return;
          try {
            await experienceUploadMutation.mutateAsync({ key: empNo, file });
            toast.success(
              t("crew-schedule.crew-schedule-detail-panel.uploadedName", { name: file.name }),
            );
            setExperienceDialogOpen(false);
          } catch (err) {
            toast.error(
              t("crew-schedule.crew-schedule-detail-panel.failedToUploadPdf"),
            );
            console.error(err);
          }
        }}
        uploadPending={experienceUploadMutation.isPending}
        canUpload={Boolean(empNo) && experienceRows.length > 0}
        uploadDisabledTitle={
          !empNo
            ? t("crew-schedule.crew-schedule-detail-panel.noEmployeeNo")
            : experienceRows.length === 0
              ? t("crew-schedule.crew-schedule-detail-panel.noCompletedFlights")
              : undefined
        }
        testIdPrefix="flight-experience-certificate"
        rightPanel={
          <>
            <div className="space-y-2 mx-1">
              <label className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.period")}
              </label>
              <Select
                value={String(experiencePeriodDays)}
                onValueChange={(v) => setExperiencePeriodDays(Number(v))}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPERIENCE_PERIOD_OPTIONS.map((opt) => (
                    <SelectItem key={opt.days} value={String(opt.days)}>
                      {t(opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground italic">
                {t("crew-schedule.crew-schedule-detail-panel.closeAndReopenTo")}
              </p>
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1.5 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.includedRecords")}
              </p>
              <p className="text-2xl font-semibold tabular-nums">
                {experienceRows.length}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  {t("crew-schedule.crew-schedule-detail-panel.rows")}
                </span>
              </p>
              {experienceRows.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("crew-schedule.crew-schedule-detail-panel.noCompletedFlightsIn")}
                </p>
              )}
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.meta")}
              </p>
              <div className="text-xs space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("crew-schedule.crew-schedule-detail-panel.empNo")}
                  </span>
                  <span className="font-mono">{empNo || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("crew-schedule.crew-schedule-detail-panel.name")}
                  </span>
                  <span>{data.crewName ?? "-"}</span>
                </div>
              </div>
            </div>
          </>
        }
      />

      {/* 비행 경력 증명서 PDF 생성·자동 업로드 다이얼로그 — documents 탭 [Make PDF] (career) 트리거. */}
      <PdfPreviewDialog
        open={careerDialogOpen}
        onOpenChange={setCareerDialogOpen}
        title={t("crew-schedule.crew-schedule-detail-panel.flightCareerCertificate")}
        description={t("crew-schedule.crew-schedule-detail-panel.autoGeneratedPdfFrom_2")}
        generateBlob={async () => {
          const { generateFlightCareerCertificatePdfBlob } = await import(
            "@/lib/flight-career-certificate-pdf"
          );
          return generateFlightCareerCertificatePdfBlob(buildCareerPdfProps());
        }}
        filename={safePdfFilename({
          prefix: "FLT_CAR_CERT",
          scheduleNo: empNo,
          flightDate: new Date().toISOString().slice(0, 10),
          suffix: nextCareerCertIndex,
        })}
        onUpload={async (file) => {
          if (!empNo) return;
          try {
            await careerUploadMutation.mutateAsync({ key: empNo, file });
            toast.success(
              t("crew-schedule.crew-schedule-detail-panel.uploadedName", { name: file.name }),
            );
            setCareerDialogOpen(false);
          } catch (err) {
            toast.error(t("crew-schedule.crew-schedule-detail-panel.failedToUploadPdf"));
            console.error(err);
          }
        }}
        uploadPending={careerUploadMutation.isPending}
        canUpload={Boolean(empNo)}
        uploadDisabledTitle={
          !empNo ? t("crew-schedule.crew-schedule-detail-panel.noEmployeeNo") : undefined
        }
        testIdPrefix="flight-career-certificate"
        pdfOrientation="landscape"
        rightPanel={
          <>
            <div className="rounded-lg border bg-card p-3 space-y-1.5 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.aircraftTypes")}
              </p>
              <p className="text-2xl font-semibold tabular-nums">
                {careerRows.length}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  {t("crew-schedule.crew-schedule-detail-panel.rows")}
                </span>
              </p>
              {careerRows.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("crew-schedule.crew-schedule-detail-panel.noAircraftTypeRecords_2")}
                </p>
              )}
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.totalFlightHours")}
              </p>
              <p className="text-2xl font-semibold tabular-nums">
                {(
                  careerRows.reduce(
                    (a, r) =>
                      a +
                      r.pic +
                      r.picSupervised +
                      r.sicNonPic +
                      r.instructor +
                      r.student +
                      r.fe,
                    0,
                  ) / 60
                ).toFixed(1)}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  h
                </span>
              </p>
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("crew-schedule.crew-schedule-detail-panel.meta")}
              </p>
              <div className="text-xs space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("crew-schedule.crew-schedule-detail-panel.empNo")}
                  </span>
                  <span className="font-mono">{empNo || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("crew-schedule.crew-schedule-detail-panel.name")}
                  </span>
                  <span>{data.crewName ?? "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("crew-schedule.crew-schedule-detail-panel.license")}
                  </span>
                  <span>{data.licenseType ?? "-"}</span>
                </div>
              </div>
            </div>
          </>
        }
      />
    </div>
  );
}
