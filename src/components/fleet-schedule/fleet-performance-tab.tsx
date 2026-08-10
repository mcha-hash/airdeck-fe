"use client";

import * as React from "react";
import { BarChart3, Plane } from "lucide-react";
import { Label } from "@/components/ui/label";
import { FormGrid } from "@/components/common/form-grid";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useFlightHistory } from "@/services/history";
import { formatLocalTime } from "@/services/schedule";
import { todayInTz } from "@/lib/tz";
import { cn } from "@/lib/utils";
import { StatCell } from "@/components/common/stat-cell";
import {
  DEFAULT_RANGE_DAYS,
  formatMinutes,
  rangeDays,
  shiftDate,
} from "@/lib/performance-period";

/** BE 가 강제하는 운항이력 조회 기간 상한. 초과 시 400 을 내므로 FE 가 먼저 막는다. */
const MAX_RANGE_DAYS = 90;

interface FleetPerformanceTabProps {
  /** 조회 대상 기체 등록번호. */
  registrationNo?: string;
}

export function FleetPerformanceTab({
  registrationNo,
}: FleetPerformanceTabProps) {
  const { t } = useLanguage();

  const [endDate, setEndDate] = React.useState(() => todayInTz());
  const [startDate, setStartDate] = React.useState(() =>
    shiftDate(todayInTz(), -(DEFAULT_RANGE_DAYS - 1)),
  );

  const days = startDate && endDate ? rangeDays(startDate, endDate) : 0;
  const overLimit = days > MAX_RANGE_DAYS;
  const canQuery = Boolean(registrationNo) && days > 0 && !overLimit;

  const query = useFlightHistory(
    { startDate, endDate, aircraftId: registrationNo },
    { enabled: canQuery },
  );
  const rows = query.data ?? [];

  // 기간 상한 초과로 조회가 막힌 상태에서도 placeholderData 때문에 직전 유효 조회 결과가
  // 그대로 남아있다. 입력한 기간과 화면 숫자가 어긋나 보이지 않도록 결과 영역을 비활성 표시한다.
  const showingStaleResults = overLimit && rows.length > 0;

  // 최신 운항이 위로. BE 정렬을 신뢰하지 않고 화면에서 확정한다.
  const sortedRows = [...rows].sort((a, b) =>
    (b.flightDate ?? "").localeCompare(a.flightDate ?? ""),
  );

  // 지표 집계 — /history/flights 는 종결된 운항(FINISHED/CANCELED)만 담는다.
  const totalFlights = rows.length;
  const completedFlights = rows.filter(
    (r) => (r.status ?? "").toUpperCase() === "FINISHED",
  ).length;
  const cancelledFlights = rows.filter(
    (r) => (r.status ?? "").toUpperCase() === "CANCELED",
  ).length;
  const totalMinutes = rows.reduce((n, r) => n + (r.flightTimeMinutes ?? 0), 0);
  const totalPassengers = rows.reduce((n, r) => n + (r.passengerCount ?? 0), 0);
  const totalFuel = rows.reduce((n, r) => n + (r.fuelConsumed ?? 0), 0);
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
              htmlFor="fleet-performance-start-date"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "시작일", en: "Start Date" })}
            </Label>
            <DatePickerHybrid
              id="fleet-performance-start-date"
              value={startDate}
              onChange={setStartDate}
              maxDate={endDate}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="fleet-performance-end-date"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "종료일", en: "End Date" })}
            </Label>
            <DatePickerHybrid
              id="fleet-performance-end-date"
              value={endDate}
              onChange={setEndDate}
              minDate={startDate}
              className="h-9"
            />
          </div>
        </FormGrid>
        {overLimit ? (
          <>
            <p
              className="text-xs text-warning"
              data-testid="fleet-performance-range-error"
            >
              {t({
                ko: `조회 기간은 최대 ${MAX_RANGE_DAYS}일입니다 (현재 ${days}일).`,
                en: `Range is limited to ${MAX_RANGE_DAYS} days (currently ${days}).`,
              })}
            </p>
            {showingStaleResults && (
              <p className="text-xs text-muted-foreground">
                {t({
                  ko: "아래 결과는 이전에 조회된 값이며 현재 입력한 기간과 일치하지 않습니다.",
                  en: "The results below are from a previous query and do not match the currently entered dates.",
                })}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "완료·취소된 운항만 집계됩니다.",
              en: "Only finished and cancelled flights are counted.",
            })}
          </p>
        )}
      </div>

      {query.isError ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center"
          data-testid="fleet-performance-error"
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
        <div
          className={cn(
            "space-y-3",
            showingStaleResults && "opacity-50 pointer-events-none",
          )}
        >
          {/* 지표 요약 — 핵심 지표(총 편수·총 비행시간) 강조 + 보조 지표 구분 */}
          <div
            className="@container space-y-2"
            data-testid="fleet-performance-stats"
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
                label={t({ ko: "총 승객", en: "Total Pax" })}
                value={`${totalPassengers.toLocaleString()}${t({ ko: "명", en: "" })}`}
              />
              <StatCell
                label={t({ ko: "총 연료", en: "Total Fuel" })}
                value={`${Math.round(totalFuel).toLocaleString()} kg`}
              />
            </div>
          </div>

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
                        {t({ ko: "노선", en: "Route" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "실제 시각", en: "Actual" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "비행시간", en: "Time" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "승객", en: "Pax" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "연료", en: "Fuel" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "상태", en: "Status" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRows.map((r, i) => {
                      const atd = formatLocalTime(r.atd);
                      const ata = formatLocalTime(r.ata);
                      return (
                        <tr
                          key={r.scheduleId ?? r.scheduleNo ?? `hist-${i}`}
                          className="border-b border-border last:border-b-0 hover:bg-muted/50 dark:hover:bg-muted/70 transition-colors"
                          data-testid={`fleet-performance-row-${r.scheduleId ?? i}`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap text-center text-foreground">
                            {r.flightDate ?? (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center font-mono text-xs text-muted-foreground">
                            {r.scheduleNo || r.callsign || "-"}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-center gap-1.5 text-xs">
                              <span
                                className="max-w-[110px] truncate font-medium text-foreground"
                                title={r.departureHeliport ?? undefined}
                              >
                                {r.departureHeliport ?? "-"}
                              </span>
                              <Plane className="h-3 w-3 text-primary shrink-0 rotate-45" />
                              <span
                                className="max-w-[110px] truncate font-medium text-foreground"
                                title={r.arrivalHeliport ?? undefined}
                              >
                                {r.arrivalHeliport ?? "-"}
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
                            {r.flightTimeMinutes ? (
                              formatMinutes(r.flightTimeMinutes)
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums text-foreground">
                            {r.passengerCount ?? (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center tabular-nums text-foreground">
                            {r.fuelConsumed != null ? (
                              Math.round(r.fuelConsumed).toLocaleString()
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-center">
                            <StatusBadge
                              config={SCHEDULE_STATUS}
                              value={r.status}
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
        </div>
      )}
    </div>
  );
}
