"use client";

import * as React from "react";
import { BarChart3, Plane } from "lucide-react";
import { Label } from "@/components/ui/label";
import { FormGrid } from "@/components/common/form-grid";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { StatusBadge } from "@/components/common/status-badge";
import { StatCell } from "@/components/common/stat-cell";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, formatLocalTime } from "@/services/schedule";
import { performedCount } from "@/lib/crew-currency";
import { todayInTz } from "@/lib/tz";
import {
  DEFAULT_RANGE_DAYS,
  formatMinutes,
  rangeDays,
  shiftDate,
} from "@/lib/performance-period";

/** 실적 = 종결된 운항. 기단 실적 탭(BE /history)의 모집단과 동일하게 맞춘다. */
const SETTLED_STATUS = ["FINISHED", "CANCELED"];

interface CrewPerformanceTabProps {
  /** 조회 대상 승무원 직원번호. */
  employeeNo?: string;
}

export function CrewPerformanceTab({ employeeNo }: CrewPerformanceTabProps) {
  const { t } = useLanguage();

  const [endDate, setEndDate] = React.useState(() => todayInTz());
  const [startDate, setStartDate] = React.useState(() =>
    shiftDate(todayInTz(), -(DEFAULT_RANGE_DAYS - 1)),
  );

  const days = startDate && endDate ? rangeDays(startDate, endDate) : 0;
  const canQuery = Boolean(employeeNo) && days > 0;

  // BE 는 승무원 필터를 지원하지 않는다(운항이력 API 도 마찬가지). 기간으로 받아
  // crew 배열의 employeeNo 로 거른다 — 이 패널의 다른 지표와 동일한 귀속 기준.
  const query = useScheduleList({ startDate, endDate }, { enabled: canQuery });

  const rows = (query.data ?? []).filter(
    (s) =>
      (s.crew ?? []).some((c) => c.crewId === employeeNo) &&
      SETTLED_STATUS.includes((s.status ?? "").toUpperCase()),
  );

  // 최신 운항이 위로.
  const sortedRows = [...rows].sort((a, b) =>
    (b.flightDate ?? "").localeCompare(a.flightDate ?? ""),
  );

  const totalFlights = rows.length;
  const completedFlights = rows.filter(
    (s) => (s.status ?? "").toUpperCase() === "FINISHED",
  ).length;
  const cancelledFlights = rows.filter(
    (s) => (s.status ?? "").toUpperCase() === "CANCELED",
  ).length;
  const totalMinutes = rows.reduce((n, s) => n + (s.flightTimeMinutes ?? 0), 0);
  const totalPassengers = rows.reduce((n, s) => n + (s.passengerCount ?? 0), 0);
  // 이착륙은 편조가 아니라 수행자 기준으로 귀속된다 — 자격유지(Currency) 와 같은 규칙.
  const totalTakeoffs = rows.reduce(
    (n, s) => n + performedCount(s.takeoffBy, s.takeoffCount, employeeNo ?? ""),
    0,
  );
  const totalLandings = rows.reduce(
    (n, s) => n + performedCount(s.landingBy, s.landingCount, employeeNo ?? ""),
    0,
  );
  // 수행자 미기재편은 레거시 규칙(탑승 전원 1회)으로 산입된다 — 숫자를 오해하지 않도록 건수를 알린다.
  const assumedCount = rows.filter((s) => !s.takeoffBy || !s.landingBy).length;
  const cancelRate =
    totalFlights > 0
      ? `${((cancelledFlights / totalFlights) * 100).toFixed(1)}%`
      : "-";
  const hasCancelled = cancelledFlights > 0;

  return (
    <div className="space-y-3">
      {/* 조회 기간 */}
      <div className="rounded-lg border p-3 space-y-3 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          {t({ ko: "조회 기간", en: "Period" })}
        </h3>
        <FormGrid cols={2} gap="sm">
          <div className="space-y-1.5">
            <Label
              htmlFor="crew-performance-start-date"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "시작일", en: "Start Date" })}
            </Label>
            <DatePickerHybrid
              id="crew-performance-start-date"
              value={startDate}
              onChange={setStartDate}
              maxDate={endDate}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="crew-performance-end-date"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "종료일", en: "End Date" })}
            </Label>
            <DatePickerHybrid
              id="crew-performance-end-date"
              value={endDate}
              onChange={setEndDate}
              minDate={startDate}
              className="h-9"
            />
          </div>
        </FormGrid>
        <p className="text-xs text-muted-foreground">
          {t({
            ko: "편조된 운항 중 완료·취소된 건만 집계됩니다.",
            en: "Counts assigned flights that are finished or cancelled.",
          })}
        </p>
      </div>

      {query.isError ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center"
          data-testid="crew-performance-error"
        >
          <p className="text-sm text-destructive">
            {t({
              ko: "실적을 불러오지 못했습니다.",
              en: "Failed to load performance data.",
            })}
          </p>
        </div>
      ) : query.isPending && canQuery ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t({ ko: "불러오는 중...", en: "Loading..." })}
          </p>
        </div>
      ) : (
        <>
          {/* 지표 요약 — 핵심 지표(총 편수·총 비행시간) 강조 + 보조 지표 구분 */}
          <div
            className="@container space-y-2"
            data-testid="crew-performance-stats"
          >
            <div className="grid grid-cols-2 gap-2">
              <StatCell
                emphasis
                label={t({ ko: "총 편수", en: "Total Flights" })}
                value={totalFlights}
              />
              <StatCell
                emphasis
                label={t({ ko: "총 비행시간", en: "Flight Time" })}
                value={formatMinutes(totalMinutes)}
              />
            </div>
            <div className="grid grid-cols-2 @[480px]:grid-cols-3 gap-2">
              <StatCell
                label={t({ ko: "완료", en: "Completed" })}
                value={completedFlights}
              />
              <StatCell
                label={t({ ko: "취소", en: "Cancelled" })}
                value={cancelledFlights}
                tone={hasCancelled ? "danger" : "default"}
              />
              <StatCell
                label={t({ ko: "취소율", en: "Cancel Rate" })}
                value={cancelRate}
                tone={hasCancelled ? "danger" : "default"}
              />
              <StatCell
                label={t({ ko: "이륙", en: "Takeoffs" })}
                value={totalTakeoffs}
              />
              <StatCell
                label={t({ ko: "착륙", en: "Landings" })}
                value={totalLandings}
              />
              <StatCell
                label={t({ ko: "총 승객", en: "Total Pax" })}
                value={`${totalPassengers.toLocaleString()}${t({ ko: "명", en: "" })}`}
              />
            </div>
          </div>

          {assumedCount > 0 && (
            <p className="text-xs text-muted-foreground">
              {t({
                ko: `이착륙 수행자가 기재되지 않은 ${assumedCount}건은 탑승 전원 1회로 산입되었습니다.`,
                en: `${assumedCount} flight(s) without a recorded takeoff/landing pilot are counted as 1 for everyone aboard.`,
              })}
            </p>
          )}

          {/* 운항 목록 */}
          {sortedRows.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                {t({
                  ko: "해당 기간에 완료·취소된 운항이 없습니다.",
                  en: "No finished or cancelled flights in this period.",
                })}
              </p>
            </div>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden isolate">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "운항일", en: "Date" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "편명", en: "Flight" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "기체", en: "Aircraft" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "노선", en: "Route" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "실제 시각", en: "Actual" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "비행시간", en: "Time" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "이/착륙", en: "T/L" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "상태", en: "Status" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRows.map((s, i) => {
                      const atd = formatLocalTime(s.atd);
                      const ata = formatLocalTime(s.ata);
                      const to = performedCount(
                        s.takeoffBy,
                        s.takeoffCount,
                        employeeNo ?? "",
                      );
                      const ld = performedCount(
                        s.landingBy,
                        s.landingCount,
                        employeeNo ?? "",
                      );
                      return (
                        <tr
                          key={s.id ?? s.scheduleNo ?? `crew-perf-${i}`}
                          className="border-b border-border last:border-b-0 hover:bg-muted/50 dark:hover:bg-muted/70 transition-colors"
                          data-testid={`crew-performance-row-${s.id ?? i}`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap text-center text-foreground">
                            {s.flightDate ?? (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center font-mono text-xs text-muted-foreground">
                            {s.scheduleNo || s.callsign || "-"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center font-mono text-xs text-foreground">
                            {s.aircraftId ?? (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-center gap-1.5 text-xs">
                              <span
                                className="max-w-[110px] truncate font-mono font-semibold text-foreground"
                                title={s.departureHeliportId ?? undefined}
                              >
                                {s.departureHeliportId ?? "-"}
                              </span>
                              <Plane className="h-3 w-3 text-primary shrink-0 rotate-45" />
                              <span
                                className="max-w-[110px] truncate font-mono font-semibold text-foreground"
                                title={s.arrivalHeliportId ?? undefined}
                              >
                                {s.arrivalHeliportId ?? "-"}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center font-mono text-xs text-muted-foreground tabular-nums">
                            {atd && ata ? (
                              `${atd}–${ata}`
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums text-foreground">
                            {s.flightTimeMinutes ? (
                              formatMinutes(s.flightTimeMinutes)
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums text-foreground">
                            {to}/{ld}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center">
                            <StatusBadge
                              config={SCHEDULE_STATUS}
                              value={s.status}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
