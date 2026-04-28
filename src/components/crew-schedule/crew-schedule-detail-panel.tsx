"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, User, Phone, Mail, Shield, Calendar, Clock, Plane } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Crew } from "@/services/crew";
import { useCrewDetail } from "@/services/crew";
import { useFlightHours } from "@/services/crew";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import { CREW_STATUS, SCHEDULE_STATUS, getStatusConfig } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import type { components } from "@/types/api";
import { useLanguage } from "@/components/layout/language-provider";

type CrewExperience = components["schemas"]["CrewExperienceResponse"];

interface CrewScheduleDetailPanelProps {
  crewMember: Crew;
  schedules?: Schedule[];
  onClose?: () => void;
}

// CrewRole 색상 (style-guide §3)
const CREW_ROLE_COLOR: Record<string, string> = {
  PIC: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  SIC: "bg-green-500/10 text-green-600 border-green-500/20",
  LOADMASTER: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  MAINTENANCE: "bg-amber-500/10 text-amber-600 border-amber-500/20",
};

function crewRoleColor(role: string | undefined): string {
  if (!role) return "bg-gray-500/10 text-gray-600 border-gray-500/20";
  return CREW_ROLE_COLOR[role.toUpperCase()] ?? "bg-gray-500/10 text-gray-600 border-gray-500/20";
}

function formatDate(val: string | undefined): string {
  if (!val) return "-";
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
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

function ExpiryWarning({ dateStr }: { dateStr: string | undefined }) {
  const { t } = useLanguage();
  const days = daysUntil(dateStr);
  if (days === null) return null;
  if (days < 0)
    return (
      <Badge variant="outline" className="text-xs bg-red-500/10 text-red-600 border-red-500/20 ml-1">
        {t({ ko: "만료됨", en: "Expired" })}
      </Badge>
    );
  if (days <= 30)
    return (
      <Badge variant="outline" className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20 ml-1">
        D-{days}
      </Badge>
    );
  return null;
}

function InfoRow({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="text-xs text-muted-foreground w-28 shrink-0 pt-0.5">{label}</dt>
      <dd className={cn("text-sm text-foreground flex-1", mono && "font-mono text-xxs text-muted-foreground")}>
        {value ?? "-"}
      </dd>
    </div>
  );
}

function SectionCard({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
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

// 이니셜 아바타
function InitialsAvatar({ name, role }: { name: string | undefined; role: string | undefined }) {
  const initials = (name ?? "?")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const colorClass =
    role?.toUpperCase() === "PIC"
      ? "bg-blue-500/10 text-blue-600"
      : role?.toUpperCase() === "SIC"
      ? "bg-green-500/10 text-green-600"
      : "bg-gray-500/10 text-gray-600";
  return (
    <div
      className={cn(
        "rounded-full h-12 w-12 flex items-center justify-center text-base font-bold shrink-0",
        colorClass
      )}
    >
      {initials}
    </div>
  );
}

export function CrewScheduleDetailPanel({
  crewMember,
  schedules = [],
}: CrewScheduleDetailPanelProps) {
  // useCrewDetail 로 experiences + licenseExpiringSoon + medicalExpiringSoon 포함 상세 로드
  const detailQuery = useCrewDetail(crewMember.id ?? crewMember.employeeNo);
  const flightHoursQuery = useFlightHours(crewMember.id ?? crewMember.employeeNo);
  const { t } = useLanguage();

  // crewMember(list 캐시) + detail(상세 캐시) 병합 — detail이 오면 덮어쓰기
  const data = detailQuery.data ?? crewMember;
  const experiences: CrewExperience[] = (detailQuery.data as { experiences?: CrewExperience[] })?.experiences ?? [];
  const flightHours = flightHoursQuery.data;

  // 이 crew에게 배정된 스케줄 필터 — BE ScheduleResponse.crew[].crewId(=employeeNo PK) 매칭
  const empNo = data.employeeNo ?? "";
  const assignedSchedules = empNo
    ? schedules.filter((s) =>
        (s.crew ?? []).some((c) => c.crewId === empNo)
      )
    : [];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 헤더 — 닫기 X 버튼은 DialogContent가 우상단에 자체 렌더하므로 패널에는 두지 않는다. */}
      <div className="flex-none flex items-start border-b border-border p-4 gap-3 pr-12">
        <InitialsAvatar name={data.crewName} role={data.crewRole} />
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold text-foreground leading-tight">
              {data.crewName ?? "-"}
            </h2>
            {data.nameEn && (
              <span className="text-sm text-muted-foreground">{data.nameEn}</span>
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
          </div>
          <p className="font-mono text-xxs text-muted-foreground">
            {data.employeeNo ?? "-"}
          </p>
        </div>
      </div>

      {/* 로딩 인디케이터 (헤더 아래 얇은 줄) */}
      {detailQuery.isFetching && (
        <div className="flex-none flex items-center gap-1.5 px-4 py-1 bg-muted/30">
          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
          <span className="text-xxs text-muted-foreground">{t({ ko: "불러오는 중…", en: "Loading…" })}</span>
        </div>
      )}

      {/* 탭 콘텐츠 */}
      <Tabs defaultValue="profile" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <TabsList className="flex-none mx-4 mt-3 w-auto justify-start">
          <TabsTrigger value="profile">{t({ ko: "프로필", en: "Profile" })}</TabsTrigger>
          <TabsTrigger value="license">{t({ ko: "면허·신검", en: "License & Medical" })}</TabsTrigger>
          <TabsTrigger value="schedules">
            {t({ ko: "스케줄", en: "Schedules" })}
            {assignedSchedules.length > 0 && (
              <Badge variant="secondary" className="ml-1 text-xxs px-1 py-0">
                {assignedSchedules.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
        </TabsList>

        <ScrollArea className="flex-1 min-h-0">
          {/* Tab: Profile */}
          <TabsContent value="profile" className="p-4 space-y-3 mt-0">
            <SectionCard
              title={t({ ko: "인적사항", en: "Personal Info" })}
              icon={<User className="h-4 w-4 text-primary" />}
            >
              <dl className="space-y-2">
                <InfoRow label={t({ ko: "성명 (한글)", en: "Name (Korean)" })} value={data.crewName ?? "-"} />
                <InfoRow label={t({ ko: "성명 (영문)", en: "Name (English)" })} value={data.nameEn ?? "-"} />
                <InfoRow label={t({ ko: "사번", en: "Employee No" })} value={data.employeeNo} mono />
                <InfoRow label={t({ ko: "직위 / 역할", en: "Position / Role" })} value={data.crewRole ?? "-"} />
                <InfoRow label={t({ ko: "생년월일", en: "Date of Birth" })} value={formatDate(data.birthDate)} />
                <InfoRow
                  label={t({ ko: "체중 (kg)", en: "Weight (kg)" })}
                  value={data.weightKg != null ? `${data.weightKg} kg` : "-"}
                />
                <InfoRow label={t({ ko: "입사일", en: "Hire Date" })} value={formatDate(data.hireDate)} />
              </dl>
            </SectionCard>

            <SectionCard
              title={t({ ko: "연락처", en: "Contact" })}
              icon={<Phone className="h-3.5 w-3.5 text-primary" />}
            >
              <dl className="space-y-2">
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

            {/* 비행시간 요약 */}
            {flightHours && (
              <SectionCard
                title={t({ ko: "비행시간 요약", en: "Flight Hours Summary" })}
                icon={<Clock className="h-3.5 w-3.5 text-primary" />}
              >
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "주간", value: flightHours.weeklyHours },
                    { label: "월간", value: flightHours.monthlyHours },
                    { label: "누적", value: flightHours.totalHours },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-md border p-2 text-center bg-muted/30">
                      <p className="text-xxs text-muted-foreground">{label}</p>
                      <p className="text-sm font-semibold text-foreground">
                        {value != null ? `${value}h` : "-"}
                      </p>
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}
          </TabsContent>

          {/* Tab: License & Medical */}
          <TabsContent value="license" className="p-4 space-y-3 mt-0">
            <SectionCard
              title={t({ ko: "자격·면허", en: "Licenses" })}
              icon={<Shield className="h-4 w-4 text-primary" />}
            >
              <dl className="space-y-2">
                <InfoRow label={t({ ko: "면허 종류", en: "License Type" })} value={data.licenseType ?? "-"} />
                <InfoRow label={t({ ko: "면허 번호", en: "License No" })} value={data.licenseNo ?? "-"} mono />
                <InfoRow
                  label={t({ ko: "면허 만료일", en: "License Expiry" })}
                  value={
                    <span className="flex items-center gap-1">
                      {formatDate(data.licenseExpiry)}
                      {(detailQuery.data as { licenseExpiringSoon?: boolean })?.licenseExpiringSoon ? (
                        <ExpiryWarning dateStr={data.licenseExpiry} />
                      ) : (
                        <ExpiryWarning dateStr={data.licenseExpiry} />
                      )}
                    </span>
                  }
                />
              </dl>
            </SectionCard>

            <SectionCard
              title={t({ ko: "신체검사", en: "Medical" })}
              icon={<Calendar className="h-4 w-4 text-primary" />}
            >
              <dl className="space-y-2">
                <InfoRow
                  label={t({ ko: "신체검사 만료일", en: "Medical Expiry" })}
                  value={
                    <span className="flex items-center gap-1">
                      {formatDate(data.medicalExpiry)}
                      <ExpiryWarning dateStr={data.medicalExpiry} />
                    </span>
                  }
                />
              </dl>
            </SectionCard>

            {/* 경력 (experiences) */}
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
                <EmptyState message={t({ ko: "등록된 비행 경력이 없습니다.", en: "No flight experience records." })} />
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-1">
                    {/* 헤더 */}
                    <span className="text-xxs font-medium text-muted-foreground">{t({ ko: "기종", en: "Aircraft Type" })}</span>
                    <span className="text-xxs font-medium text-muted-foreground text-right">{t({ ko: "경력 유형", en: "Experience Type" })}</span>
                    <span className="text-xxs font-medium text-muted-foreground text-right">{t({ ko: "비행시간", en: "Flight Hours" })}</span>
                    <span className="text-xxs font-medium text-muted-foreground text-right">{t({ ko: "착륙 횟수", en: "Landing Count" })}</span>

                    {/* 데이터 행 */}
                    {experiences.map((exp, idx) => (
                      <React.Fragment key={exp.id ?? idx}>
                        <div className="text-sm text-foreground font-medium py-1 border-t border-border/40">
                          {exp.aircraftType ?? "-"}
                          {exp.organization && (
                            <span className="ml-1 text-xxs text-muted-foreground font-normal">
                              ({exp.organization})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground text-right py-1 border-t border-border/40">
                          {exp.experienceType ?? "-"}
                        </div>
                        <div className="text-sm font-mono text-foreground text-right py-1 border-t border-border/40">
                          {exp.flightHours != null ? `${exp.flightHours}h` : "-"}
                        </div>
                        <div className="text-sm font-mono text-foreground text-right py-1 border-t border-border/40">
                          {exp.landingCount != null ? exp.landingCount : "-"}
                        </div>
                      </React.Fragment>
                    ))}

                    {/* 합계 */}
                    <div className="text-xs font-semibold text-foreground pt-2 border-t border-border">
                      {t({ ko: "합계", en: "Total" })}
                    </div>
                    <div className="pt-2 border-t border-border" />
                    <div className="text-sm font-semibold font-mono text-foreground text-right pt-2 border-t border-border">
                      {experiences.reduce((sum, e) => sum + (e.flightHours ?? 0), 0)}h
                    </div>
                    <div className="text-sm font-semibold font-mono text-foreground text-right pt-2 border-t border-border">
                      {experiences.reduce((sum, e) => sum + (e.landingCount ?? 0), 0)}
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* Tab: Schedules */}
          <TabsContent value="schedules" className="p-4 mt-0">
            {assignedSchedules.length === 0 ? (
              <EmptyState message={t({ ko: "배정된 운항 스케줄이 없습니다.", en: "No assigned flight schedules." })} />
            ) : (
              <div className="space-y-2">
                {assignedSchedules.map((s) => (
                  <div
                    key={s.id ?? s.scheduleNo}
                    className="rounded-lg border p-3 bg-card space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {s.scheduleNo ?? s.id ?? "-"}
                      </span>
                      <StatusBadge config={SCHEDULE_STATUS} value={s.status} />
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
                          {formatLocalTime(s.etd)} – {formatLocalTime(s.eta)}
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
            )}
          </TabsContent>

          {/* Tab: System */}
          <TabsContent value="system" className="p-4 mt-0">
            <SectionCard title={t({ ko: "시스템 정보", en: "System Info" })}>
              <dl className="space-y-2">
                <InfoRow label={t({ ko: "ID (shim)", en: "ID (shim)" })} value={data.id ?? data.employeeNo} mono />
                <InfoRow label={t({ ko: "사번 (PK)", en: "Employee No (PK)" })} value={data.employeeNo} mono />
                <InfoRow label={t({ ko: "연결 계정", en: "Linked Account" })} value={data.userId ?? "-"} mono />
                <InfoRow label={t({ ko: "생성일시", en: "Created At" })} value={data.createdAt ? new Date(data.createdAt).toLocaleString("ko-KR") : "-"} />
                <InfoRow label={t({ ko: "수정일시", en: "Updated At" })} value={data.updatedAt ? new Date(data.updatedAt).toLocaleString("ko-KR") : "-"} />
                {data.deactivateReason && (
                  <InfoRow label={t({ ko: "비활성 사유", en: "Deactivate Reason" })} value={data.deactivateReason} />
                )}
              </dl>
            </SectionCard>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}
