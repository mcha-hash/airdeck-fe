"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Clock, Plane, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Aircraft } from "@/services/aircraft";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import { SCHEDULE_STATUS } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { useLanguage } from "@/components/layout/language-provider";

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
    <div className="flex items-start gap-2">
      <dt className="text-xs text-muted-foreground w-24 shrink-0 pt-0.5">{label}</dt>
      <dd
        className={cn(
          "text-sm text-foreground flex-1",
          mono && "font-mono text-xs text-muted-foreground",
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

export function FleetScheduleDetailPanel({
  aircraft,
  schedules = [],
  referenceDate,
}: FleetScheduleDetailPanelProps) {
  const { t } = useLanguage();

  const regNo = aircraft.registrationNo;

  // 이 기체에 배정된 스케줄 필터 — aircraftId 로 직접 매칭 (1:1)
  const assignedSchedules = schedules.filter((s) => s.aircraftId === regNo);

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

  // 스케줄 분류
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

  const sortedUpcoming = [...upcomingSchedules].sort((a, b) => {
    const dateA = a.flightDate ?? "";
    const dateB = b.flightDate ?? "";
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return (a.etd ?? "").toString().localeCompare((b.etd ?? "").toString());
  });
  const sortedPast = [...pastSchedules].sort((a, b) => {
    const dateA = a.flightDate ?? "";
    const dateB = b.flightDate ?? "";
    return dateB.localeCompare(dateA);
  });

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
            <p className="font-mono text-xs text-muted-foreground">
              {aircraft.serialNo ?? "-"}
            </p>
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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="info">{t({ ko: "기체 정보", en: "Aircraft Info" })}</TabsTrigger>
            <TabsTrigger value="schedules">
              {t({ ko: "스케줄", en: "Schedules" })}
              {assignedSchedules.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">
                  {assignedSchedules.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          {/* Tab: 기체 정보 */}
          <TabsContent value="info" className="p-4 space-y-3 mt-0">
            <SectionCard
              title={t({ ko: "기본 정보", en: "Basic Info" })}
              icon={<Plane className="h-4 w-4 text-primary" />}
            >
              <dl className="space-y-2">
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
                  label={t({ ko: "최대 승객", en: "Max PAX" })}
                  value={aircraft.maxPassenger != null ? `${aircraft.maxPassenger}명` : "-"}
                />
                <InfoRow
                  label={t({ ko: "최대 중량", en: "Max Weight" })}
                  value={aircraft.maxWeightKg != null ? `${aircraft.maxWeightKg} kg` : "-"}
                />
                <InfoRow
                  label={t({ ko: "자체 중량", en: "Empty Weight" })}
                  value={aircraft.emptyWeightKg != null ? `${aircraft.emptyWeightKg} kg` : "-"}
                />
                <InfoRow
                  label={t({ ko: "AOC 번호", en: "AOC No" })}
                  value={aircraft.aocNo ?? "-"}
                  mono
                />
                <InfoRow
                  label={t({ ko: "누적 비행시간", en: "Total Flight Hours" })}
                  value={aircraft.totalFlightHours != null ? `${aircraft.totalFlightHours}h` : "-"}
                />
              </dl>
            </SectionCard>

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

                {/* 다가오는 운항 */}
                {sortedUpcoming.length > 0 && (
                  <div className="space-y-2">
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
                              <StatusBadge config={SCHEDULE_STATUS} value={s.status} />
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
                                {formatLocalTime(s.etd)} – {formatLocalTime(s.eta)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 지난 운항 */}
                {sortedPast.length > 0 && (
                  <>
                    <div className="flex items-center gap-2 pt-1">
                      <Separator className="flex-1" />
                      <span className="text-xs text-muted-foreground shrink-0">
                        {t({ ko: "지난 운항", en: "Past Schedules" })}
                      </span>
                      <Separator className="flex-1" />
                    </div>
                    <div className="space-y-2">
                      {sortedPast.map((s) => (
                        <div
                          key={s.id ?? s.scheduleNo}
                          className="rounded-lg border p-3 bg-card space-y-1.5 opacity-70"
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
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </TabsContent>

          {/* Tab: 시스템 */}
          <TabsContent value="system" className="p-4 mt-0">
            <SectionCard title={t({ ko: "시스템 정보", en: "System Info" })}>
              <dl className="space-y-2">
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
