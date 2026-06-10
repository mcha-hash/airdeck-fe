"use client";

import * as React from "react";
import Link from "next/link";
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
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Crew } from "@/services/crew";
import { useCrewDetail, useCrewPhoto } from "@/services/crew";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import {
  useDocumentList,
  useUploadDocument,
  getDocumentFileUrl,
} from "@/services/documents";
import { fdpSegments } from "@/lib/fdp-progress";
import { CREW_STATUS, SCHEDULE_STATUS } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { WeekdayFlightTimeChart } from "@/components/common/weekday-flight-time-chart";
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
  generateFlightExperienceCertificatePdfBlob,
  EXPERIENCE_PERIOD_OPTIONS,
} from "@/lib/flight-experience-certificate-pdf";
import {
  buildCareerRows,
  generateFlightCareerCertificatePdfBlob,
} from "@/lib/flight-career-certificate-pdf";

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

// CrewRole 색상 (style-guide §3)
const CREW_ROLE_COLOR: Record<string, string> = {
  PIC: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  SIC: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  LOADMASTER:
    "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  MAINTENANCE:
    "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
};

function crewRoleColor(role: string | undefined): string {
  if (!role)
    return "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30";
  return (
    CREW_ROLE_COLOR[role.toUpperCase()] ??
    "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30"
  );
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
        className="text-xs bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30 ml-1"
      >
        {t({ ko: "만료됨", en: "Expired" })}
      </Badge>
    );
  }
  if (isSoon) {
    return (
      <Badge
        variant="outline"
        className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30 ml-1"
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
function ScheduleSectionHeader({
  label,
  count,
  open,
  onToggle,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full items-center gap-1.5 rounded-md px-1 py-1 text-left transition-colors hover:bg-muted/50"
    >
      <ChevronRight
        className={cn(
          "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
          open && "rotate-90",
        )}
      />
      <span className="text-xs font-semibold text-foreground">{label}</span>
      <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
        {count}
      </Badge>
    </button>
  );
}

// 접이식 섹션 본문 래퍼 — grid-rows 0fr↔1fr 트릭으로 부드럽게 펼침/접힘.
function CollapsibleBody({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-200 ease-out",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

/** 스케줄 날짜 기준 "오늘/내일/D-N" 라벨 */
function flightDateLabel(
  dateStr: string | undefined,
  t: (m: { ko: string; en: string }) => string,
): string | null {
  if (!dateStr) return null;
  const days = daysUntil(dateStr);
  if (days === null || days < 0) return null;
  if (days === 0) return t({ ko: "오늘", en: "Today" });
  if (days === 1) return t({ ko: "내일", en: "Tomorrow" });
  if (days <= 14) return `D-${days}`;
  return null;
}

export function CrewScheduleDetailPanel({
  crewMember,
  schedules = [],
  referenceDate,
}: CrewScheduleDetailPanelProps) {
  const detailQuery = useCrewDetail(crewMember.id ?? crewMember.employeeNo);
  const photoQuery = useCrewPhoto(crewMember.id ?? crewMember.employeeNo);
  const { t } = useLanguage();
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  // 스케줄 탭 — 다가오는/지난 운항 섹션 접힘 상태. 기본 모두 펼침(Set 에 있으면 접힘).
  const [collapsedSchedSections, setCollapsedSchedSections] = React.useState<
    Set<string>
  >(() => new Set());
  const toggleSchedSection = (key: string) =>
    setCollapsedSchedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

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
        t({
          ko: "사번이 없어 업로드할 수 없습니다.",
          en: "Missing employee no.",
        }),
      );
      return;
    }
    try {
      await currentCertUpload.mutateAsync({ key: empNo, file });
      toast.success(
        t({ ko: `${file.name} 업로드 완료`, en: `Uploaded ${file.name}` }),
      );
    } catch (err) {
      toast.error(t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }));
      console.error(err);
    }
  };

  // 스케줄 통계
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcomingSchedules = assignedSchedules.filter((s) => {
    if (!s.flightDate) return true;
    const d = new Date(s.flightDate);
    d.setHours(0, 0, 0, 0);
    return d >= today;
  });
  const pastSchedules = assignedSchedules.filter((s) => {
    if (!s.flightDate) return false;
    const d = new Date(s.flightDate);
    d.setHours(0, 0, 0, 0);
    return d < today;
  });

  // 다가오는 스케줄: flightDate ASC, etd ASC 정렬
  const sortedUpcoming = [...upcomingSchedules].sort((a, b) => {
    const dateA = a.flightDate ?? "";
    const dateB = b.flightDate ?? "";
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const etdA = a.etd ?? "";
    const etdB = b.etd ?? "";
    return etdA.localeCompare(etdB);
  });
  const sortedPast = [...pastSchedules].sort((a, b) => {
    const dateA = a.flightDate ?? "";
    const dateB = b.flightDate ?? "";
    return dateB.localeCompare(dateA); // 최신순
  });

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
            clickLabel={t({ ko: "사진 보기", en: "View photo" })}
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
                  className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30 flex items-center gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t({
                    ko: "면허/신검 만료 임박",
                    en: "License/Medical Expiring",
                  })}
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
                      {t({
                        ko: "승무원 관리에서 열기",
                        en: "Open in Crew management",
                      })}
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
              {t({ ko: "이번 주", en: "This Week" })}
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
              {t({ ko: "이번 달", en: "This Month" })}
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
              {t({ ko: "누적(연)", en: "YTD" })}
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
              {t({ ko: "스케줄", en: "Schedules" })}
            </span>
            <span className="text-sm font-semibold text-foreground">
              {assignedSchedules.length}
            </span>
            {assignedSchedules.length > 0 && (
              <span className="text-xs text-muted-foreground">
                ({t({ ko: "예정", en: "Upcoming" })}{" "}
                <span className="font-semibold text-foreground">
                  {statusCount.upcoming}
                </span>
                <span className="mx-1">·</span>
                {t({ ko: "운항중", en: "Active" })}{" "}
                <span className="font-semibold text-foreground">
                  {statusCount.inFlight}
                </span>
                <span className="mx-1">·</span>
                {t({ ko: "완료", en: "Done" })}{" "}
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
            {t({ ko: "불러오는 중…", en: "Loading…" })}
          </span>
        </div>
      )}

      {/* 탭 */}
      <Tabs
        defaultValue="profile"
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="px-4 mt-4 mb-4 flex-none">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="profile">
              {t({ ko: "프로필", en: "Profile" })}
            </TabsTrigger>
            <TabsTrigger value="license">
              {t({ ko: "면허·신검", en: "License & Medical" })}
            </TabsTrigger>
            <TabsTrigger value="schedules">
              {t({ ko: "스케줄", en: "Schedules" })}
              {assignedSchedules.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {assignedSchedules.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="documents">
              {t({ ko: "문서", en: "Documents" })}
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
              {t({ ko: "시스템", en: "System" })}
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
              const monthlySegs = fdpSegments(
                monthlyCompleted,
                monthlyPlanned,
                FDP_LIMITS.monthly,
              );
              const yearlySegs = fdpSegments(
                yearlyCompleted,
                yearlyPlanned,
                FDP_LIMITS.yearly,
              );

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
                      base.getTime() + 12 * 60 * 60 * 1000,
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
                  return `D-${diffDays} · ${t({ ko: "잔여", en: "rem." })} ${diffH}h`;
                return `${t({ ko: "잔여", en: "rem." })} ${diffH}h`;
              }

              return (
                <SectionCard
                  title={t({
                    ko: "비행 근무 시간 (FDP)",
                    en: "Flight Duty Period (FDP)",
                  })}
                  icon={<TrendingUp className="h-4 w-4 text-primary" />}
                >
                  <p className="text-xs text-muted-foreground italic -mt-1">
                    {t({
                      ko: "항공안전법 시행규칙 운송용 회전익 기준 잠정 적용 (월 100h · 연 1000h). 사내 운항규정에 따라 보정 필요.",
                      en: "Provisional per KR Aviation Safety Act (Helicopter, 100h/month · 1000h/year). Adjust per company OM.",
                    })}
                  </p>
                  <div className="space-y-2.5">
                    {/* 이번 달 */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t({ ko: "이번 달", en: "This Month" })}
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
                            ({t({ ko: "잔여", en: "rem." })}{" "}
                            {Math.max(FDP_LIMITS.monthly - monthly, 0).toFixed(
                              1,
                            )}
                            h)
                          </span>
                        </div>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex h-2 rounded-full bg-muted overflow-hidden cursor-help">
                            {monthlySegs.map((s) => (
                              <div
                                key={s.key}
                                className={s.color}
                                style={{ width: `${s.width}%` }}
                              />
                            ))}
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
                              {t({ ko: "실제", en: "Actual" })}{" "}
                              <span className="font-medium">
                                {monthlyCompleted}h
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                              {t({ ko: "예상", en: "Expected" })}{" "}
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
                          {t({ ko: "누적(연)", en: "YTD" })}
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
                            ({t({ ko: "잔여", en: "rem." })}{" "}
                            {Math.max(FDP_LIMITS.yearly - total, 0).toFixed(1)}
                            h)
                          </span>
                        </div>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex h-2 rounded-full bg-muted overflow-hidden cursor-help">
                            {yearlySegs.map((s) => (
                              <div
                                key={s.key}
                                className={s.color}
                                style={{ width: `${s.width}%` }}
                              />
                            ))}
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
                              {t({ ko: "실제", en: "Actual" })}{" "}
                              <span className="font-medium">
                                {yearlyCompleted}h
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                              {t({ ko: "예상", en: "Expected" })}{" "}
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
                        {t({ ko: "다음 가용 시각", en: "Next Available" })}
                      </span>
                      {isAvailableNow ? (
                        <Badge
                          variant="outline"
                          className="text-xs bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
                        >
                          {t({ ko: "즉시 가용", en: "Available Now" })}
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
                      {t({
                        ko: "최종 ETA + 12h 최소 휴식 기준",
                        en: "Based on last ETA + 12h minimum rest",
                      })}
                    </p>
                  </div>
                </SectionCard>
              );
            })()}

            <SectionCard
              title={t({ ko: "인적사항", en: "Personal Info" })}
              icon={<User className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "성명 (한글)", en: "Name (KR)" })}
                  value={data.crewName ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "성명 (영문)", en: "Name (EN)" })}
                  value={data.nameEn ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "사번", en: "Emp No" })}
                  value={data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "직위/역할", en: "Role" })}
                  value={data.crewRole ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "생년월일", en: "Birth Date" })}
                  value={formatDate(data.birthDate)}
                />
                <InfoRow
                  label={t({ ko: "체중 (kg)", en: "Weight" })}
                  value={data.weightKg != null ? `${data.weightKg} kg` : "-"}
                />
                <InfoRow
                  label={t({ ko: "입사일", en: "Hire Date" })}
                  value={formatDate(data.hireDate)}
                />
              </dl>
            </SectionCard>

            <SectionCard
              title={t({ ko: "연락처", en: "Contact" })}
              icon={<Phone className="h-3.5 w-3.5 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "전화번호", en: "Phone" })}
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
                  label={t({ ko: "이메일", en: "Email" })}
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
              title={t({ ko: "자격·면허", en: "Licenses" })}
              icon={<Shield className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "면허 종류", en: "Type" })}
                  value={data.licenseType ?? "-"}
                />
                <InfoRow
                  label={t({ ko: "면허 번호", en: "No" })}
                  value={data.licenseNo ?? "-"}
                  mono
                />
                <div
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-md px-2 py-1.5 -mx-2",
                    daysUntil(data.licenseExpiry) !== null &&
                      daysUntil(data.licenseExpiry)! < 0
                      ? "bg-red-500/5 border border-red-500/20 dark:bg-red-500/15 dark:border-red-500/30"
                      : licenseExpiringSoon
                        ? "bg-yellow-500/5 dark:bg-yellow-500/15"
                        : "",
                  )}
                >
                  <dt className="text-xs text-muted-foreground shrink-0 pt-0.5">
                    {t({ ko: "면허 만료일", en: "Expiry" })}
                  </dt>
                  <dd className="text-sm text-foreground flex items-center gap-1">
                    {formatDate(data.licenseExpiry)}
                    <ExpiryWarning
                      dateStr={data.licenseExpiry}
                      beFlag={licenseExpiringSoon}
                    />
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title={t({ ko: "신체검사", en: "Medical" })}
              icon={<Calendar className="h-4 w-4 text-primary" />}
            >
              <dl className="-my-1.5 divide-y divide-border/60">
                <div
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-md px-2 py-1.5 -mx-2",
                    daysUntil(data.medicalExpiry) !== null &&
                      daysUntil(data.medicalExpiry)! < 0
                      ? "bg-red-500/5 border border-red-500/20 dark:bg-red-500/15 dark:border-red-500/30"
                      : medicalExpiringSoon
                        ? "bg-yellow-500/5 dark:bg-yellow-500/15"
                        : "",
                  )}
                >
                  <dt className="text-xs text-muted-foreground shrink-0 pt-0.5">
                    {t({ ko: "신검 만료일", en: "Expiry" })}
                  </dt>
                  <dd className="text-sm text-foreground flex items-center gap-1">
                    {formatDate(data.medicalExpiry)}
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
              title={t({
                ko: "Type Rating / 보유 기종",
                en: "Type Rating / Qualified Types",
              })}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              {detailQuery.isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t({ ko: "불러오는 중…", en: "Loading…" })}
                </div>
              ) : experiences.length === 0 ? (
                <EmptyState
                  message={t({
                    ko: "등록된 기종 경력이 없습니다.",
                    en: "No aircraft type records found.",
                  })}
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
              title={t({ ko: "기종별 경력", en: "Type Experience" })}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              {detailQuery.isLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t({ ko: "불러오는 중…", en: "Loading…" })}
                </div>
              ) : experiences.length === 0 ? (
                <EmptyState
                  message={t({
                    ko: "등록된 비행 경력이 없습니다.",
                    en: "No flight experience records.",
                  })}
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
                            +{remaining} {t({ ko: "개 더", en: "more" })}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                  {/* 상세 테이블 */}
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t({ ko: "기종", en: "Aircraft Type" })}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t({ ko: "경력 유형", en: "Exp. Type" })}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t({ ko: "비행시간", en: "Hours" })}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground text-right">
                      {t({ ko: "착륙 횟수", en: "Landings" })}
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
                      {t({ ko: "합계", en: "Total" })}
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
              title={t({
                ko: "특수 자격 / Currency",
                en: "Endorsements / Currency",
              })}
              icon={<Shield className="h-4 w-4 text-primary" />}
            >
              <div className="rounded-md border border-dashed bg-muted/30 p-4 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t({
                    ko: "BE 연동 예정 항목",
                    en: "Pending backend integration",
                  })}
                </p>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>
                    NVG / IFR / External Load / Mountain / Offshore{" "}
                    {t({ ko: "자격", en: "qualifications" })}
                  </li>
                  <li>
                    90
                    {t({
                      ko: "일 이착륙 currency (Day/Night/IFR)",
                      en: "-day landing currency (Day/Night/IFR)",
                    })}
                  </li>
                  <li>ICAO English Level (4/5/6)</li>
                  <li>
                    CRM · Sim check · Line check{" "}
                    {t({ ko: "만료일", en: "expiry dates" })}
                  </li>
                </ul>
              </div>
            </SectionCard>
          </TabsContent>

          {/* Tab: Schedules */}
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
                          {t({
                            ko: "예정 운항 시점 분포",
                            en: "Upcoming Distribution by Time",
                          })}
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

                {/* 다가오는 운항 */}
                {sortedUpcoming.length > 0 && (
                  <div>
                    <ScheduleSectionHeader
                      label={t({ ko: "다가오는 운항", en: "Upcoming" })}
                      count={sortedUpcoming.length}
                      open={!collapsedSchedSections.has("upcoming")}
                      onToggle={() => toggleSchedSection("upcoming")}
                    />
                    <CollapsibleBody
                      open={!collapsedSchedSections.has("upcoming")}
                    >
                      <div className="space-y-2 pt-2">
                        {sortedUpcoming.map((s) => {
                      const dayLabel = flightDateLabel(s.flightDate, t);
                      return (
                        <div
                          key={s.id ?? s.scheduleNo}
                          className="rounded-lg border p-3 bg-card space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {s.scheduleNo ?? s.id ?? "-"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {dayLabel && (
                                <Badge
                                  variant="outline"
                                  className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20"
                                >
                                  {dayLabel}
                                </Badge>
                              )}
                              <StatusBadge
                                config={SCHEDULE_STATUS}
                                value={s.status}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-foreground">
                            <span>{s.departureHeliportId ?? "-"}</span>
                            <span className="text-muted-foreground">→</span>
                            <span>{s.arrivalHeliportId ?? "-"}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {s.flightDate ?? "-"}
                            </span>
                            {(s.etd || s.eta) && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatLocalTime(s.etd)} –{" "}
                                {formatLocalTime(s.eta)}
                              </span>
                            )}
                            {s.aircraftId && (
                              <span className="flex items-center gap-1">
                                <Plane className="h-3 w-3" />
                                {s.aircraftId}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                        })}
                      </div>
                    </CollapsibleBody>
                  </div>
                )}

                {/* 지난 운항 */}
                {sortedPast.length > 0 && (
                  <div>
                    <ScheduleSectionHeader
                      label={t({ ko: "지난 운항", en: "Past" })}
                      count={sortedPast.length}
                      open={!collapsedSchedSections.has("past")}
                      onToggle={() => toggleSchedSection("past")}
                    />
                    <CollapsibleBody open={!collapsedSchedSections.has("past")}>
                      <div className="space-y-2 pt-2">
                        {sortedPast.map((s) => (
                        <div
                          key={s.id ?? s.scheduleNo}
                          className="rounded-lg border p-3 bg-card space-y-1.5 opacity-70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {s.scheduleNo ?? s.id ?? "-"}
                            </span>
                            <StatusBadge
                              config={SCHEDULE_STATUS}
                              value={s.status}
                            />
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-foreground">
                            <span>{s.departureHeliportId ?? "-"}</span>
                            <span className="text-muted-foreground">→</span>
                            <span>{s.arrivalHeliportId ?? "-"}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {s.flightDate ?? "-"}
                            </span>
                            {(s.etd || s.eta) && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatLocalTime(s.etd)} –{" "}
                                {formatLocalTime(s.eta)}
                              </span>
                            )}
                            {s.aircraftId && (
                              <span className="flex items-center gap-1">
                                <Plane className="h-3 w-3" />
                                {s.aircraftId}
                              </span>
                            )}
                          </div>
                        </div>
                        ))}
                      </div>
                    </CollapsibleBody>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* Tab: Documents — 인증서 2종 (career / experience certificate) PDF 업로드 통합.
              BE 데이터 엔티티 없음 → 외부에서 만든 PDF 업로드만 가능 (Make PDF 없음). */}
          <TabsContent value="documents" className="p-4 mt-0 space-y-3">
            {/* 종류 select + 액션 바 */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "문서 종류", en: "Document Type" })}
                </span>
                <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
                  <Button
                    variant={certKind === "career" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCertKind("career")}
                  >
                    {t({ ko: "경력 증명", en: "Career Cert" })}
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
                    {t({ ko: "경력 증명서", en: "Experience Cert" })}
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
                      ? t({ ko: "사번 없음", en: "No employee no." })
                      : undefined
                  }
                >
                  <FileText className="mr-1 h-4 w-4" />
                  {t({ ko: "PDF 생성", en: "Make PDF" })}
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
                  {t({ ko: "PDF 업로드", en: "Upload PDF" })}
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
                  {t({ ko: "불러오는 중...", en: "Loading..." })}
                </p>
              </div>
            ) : currentCertFiles.length === 0 ? (
              <EmptyState
                message={t({
                  ko: "첨부된 PDF가 없습니다.",
                  en: "No attached PDFs.",
                })}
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
                          {t({ ko: "다운로드", en: "Download" })}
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
            <SectionCard title={t({ ko: "시스템 정보", en: "System Info" })}>
              <dl className="-my-1.5 divide-y divide-border/60">
                <InfoRow
                  label={t({ ko: "ID (shim)", en: "ID (shim)" })}
                  value={data.id ?? data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "사번 (PK)", en: "Emp No (PK)" })}
                  value={data.employeeNo}
                  mono
                />
                <InfoRow
                  label={t({ ko: "연결 계정", en: "User ID" })}
                  value={data.userId ?? "-"}
                  mono
                />
                <InfoRow
                  label={t({ ko: "생성일시", en: "Created" })}
                  value={
                    data.createdAt
                      ? new Date(data.createdAt).toLocaleString("ko-KR")
                      : "-"
                  }
                />
                <InfoRow
                  label={t({ ko: "수정일시", en: "Updated" })}
                  value={
                    data.updatedAt
                      ? new Date(data.updatedAt).toLocaleString("ko-KR")
                      : "-"
                  }
                />
                {data.deactivateReason && (
                  <InfoRow
                    label={t({ ko: "비활성 사유", en: "Deactivate Reason" })}
                    value={data.deactivateReason}
                  />
                )}
                {data.activateReason && (
                  <InfoRow
                    label={t({ ko: "활성화 사유", en: "Activate Reason" })}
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
        title={t({
          ko: "비행 경험 증명서",
          en: "Flight Experience Certificate",
        })}
        description={t({
          ko: "현재 승무원의 완료된 운항 기록으로 자동 생성된 PDF 입니다. 기간을 바꾸면 다이얼로그를 다시 열어 재생성하세요.",
          en: "Auto-generated PDF from this crew's completed flights. Change period and reopen the dialog to regenerate.",
        })}
        generateBlob={() =>
          generateFlightExperienceCertificatePdfBlob(buildExperiencePdfProps())
        }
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
              t({
                ko: `${file.name} 업로드 완료`,
                en: `Uploaded ${file.name}`,
              }),
            );
            setExperienceDialogOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }),
            );
            console.error(err);
          }
        }}
        uploadPending={experienceUploadMutation.isPending}
        canUpload={Boolean(empNo) && experienceRows.length > 0}
        uploadDisabledTitle={
          !empNo
            ? t({ ko: "사번 없음", en: "No employee no." })
            : experienceRows.length === 0
              ? t({ ko: "완료된 운항이 없습니다", en: "No completed flights" })
              : undefined
        }
        testIdPrefix="flight-experience-certificate"
        rightPanel={
          <>
            <div className="space-y-2 mx-1">
              <label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "기간", en: "Period" })}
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
                {t({
                  ko: "변경 후 [닫기] → 다시 [PDF 생성] 으로 재생성",
                  en: "Close and reopen to regenerate after changing",
                })}
              </p>
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1.5 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t({ ko: "포함된 기록", en: "Included records" })}
              </p>
              <p className="text-2xl font-semibold tabular-nums">
                {experienceRows.length}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  {t({ ko: "건", en: "rows" })}
                </span>
              </p>
              {experienceRows.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t({
                    ko: "기간 내 완료된 운항이 없습니다.",
                    en: "No completed flights in this period.",
                  })}
                </p>
              )}
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t({ ko: "메타", en: "Meta" })}
              </p>
              <div className="text-xs space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t({ ko: "사번", en: "Emp No" })}
                  </span>
                  <span className="font-mono">{empNo || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t({ ko: "성명", en: "Name" })}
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
        title={t({ ko: "비행 경력 증명서", en: "Flight Career Certificate" })}
        description={t({
          ko: "현재 승무원의 인적·자격·기종별 비행 경력으로 자동 생성된 PDF 입니다.",
          en: "Auto-generated PDF from this crew's personal/license/aircraft-type career records.",
        })}
        generateBlob={() =>
          generateFlightCareerCertificatePdfBlob(buildCareerPdfProps())
        }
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
              t({ ko: `${file.name} 업로드 완료`, en: `Uploaded ${file.name}` }),
            );
            setCareerDialogOpen(false);
          } catch (err) {
            toast.error(t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }));
            console.error(err);
          }
        }}
        uploadPending={careerUploadMutation.isPending}
        canUpload={Boolean(empNo)}
        uploadDisabledTitle={
          !empNo ? t({ ko: "사번 없음", en: "No employee no." }) : undefined
        }
        testIdPrefix="flight-career-certificate"
        rightPanel={
          <>
            <div className="rounded-lg border bg-card p-3 space-y-1.5 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t({ ko: "기종 경력", en: "Aircraft types" })}
              </p>
              <p className="text-2xl font-semibold tabular-nums">
                {careerRows.length}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  {t({ ko: "건", en: "rows" })}
                </span>
              </p>
              {careerRows.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t({
                    ko: "등록된 기종 경력이 없습니다.",
                    en: "No aircraft type records.",
                  })}
                </p>
              )}
            </div>

            <div className="rounded-lg border bg-card p-3 space-y-1 mx-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t({ ko: "총 비행시간", en: "Total flight hours" })}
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
                {t({ ko: "메타", en: "Meta" })}
              </p>
              <div className="text-xs space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t({ ko: "사번", en: "Emp No" })}
                  </span>
                  <span className="font-mono">{empNo || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t({ ko: "성명", en: "Name" })}
                  </span>
                  <span>{data.crewName ?? "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t({ ko: "면허", en: "License" })}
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
