"use client";

import * as React from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/layout/language-provider";
import { formatDateTimeByLang } from "@/lib/tz";
import {
  buildContextDiff,
  formatDiffValue,
} from "@/lib/transaction-log-diff";
import {
  useTransactionLogHistory,
  type TransactionLog,
} from "@/services/transaction-logs";
import { L } from "@/lib/i18n/common";

/** 트랜잭션 로그의 endpoint 값 — BE 는 하위 경로가 아니라 BASE 를 기록한다(실측). */
const SCHEDULE_ENDPOINT = "/api/v1/operational-schedules";

export type TimeField =
  | "atd"
  | "ata"
  | "engineOn"
  | "engineOff"
  | "dutyReportTime"
  | "briefingTime";

const FIELD_LABEL: Record<TimeField, string> = {
  atd: "ATD",
  ata: "ATA",
  engineOn: "Engine On",
  engineOff: "Engine Off",
  dutyReportTime: "Report",
  briefingTime: "Briefing",
};

interface ScheduleTimeHistoryPopoverProps {
  scheduleId: string | undefined;
  /** 이 팝오버가 보여줄 시각 필드. 섹션별로 좁혀서 넘긴다. */
  fields: readonly TimeField[];
  /** 트리거 버튼 식별자 — 섹션마다 달라야 한다. */
  testId: string;
}

type HistoryRow = {
  id: string;
  time?: string;
  userId?: string;
  changes: { field: TimeField; prev: unknown; curr: unknown }[];
};

/**
 * ATD/ATA·엔진 시각의 입력 이력 — transaction_log 를 그대로 읽어 보여준다.
 * BE 는 context 에 변경된 필드만 담으므로 이전 값은 과거 로그에서 누적 재구성한다.
 * 조회 실패(권한 부족 등)는 화면의 주 기능이 아니므로 토스트 없이 조용히 안내만 한다.
 */
export function ScheduleTimeHistoryPopover({
  scheduleId,
  fields,
  testId,
}: ScheduleTimeHistoryPopoverProps) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = React.useState(false);

  // 팝오버를 열기 전에는 조회하지 않는다 — 스케줄을 열 때마다 로그를 긁지 않도록.
  const query = useTransactionLogHistory(
    open && scheduleId
      ? {
          endpoint: SCHEDULE_ENDPOINT,
          targetId: scheduleId,
          action: "PATCH",
        }
      : null,
    { skipErrorToast: true }
  );

  const rows: HistoryRow[] = React.useMemo(() => {
    const logs = query.data ?? [];
    // 대상 필드를 하나라도 건드린 로그만 남긴다. 이전 값 재구성에 필요한 과거 로그는
    // 같은 필드를 담고 있으므로 이 필터로 걸러지지 않는다.
    const relevant = logs.filter((l) => {
      const ctx = (l.context ?? {}) as Record<string, unknown>;
      return fields.some((f) => f in ctx);
    });
    return relevant
      .map((log: TransactionLog): HistoryRow => {
        const diff = buildContextDiff(log, relevant);
        return {
          id: log.id ?? `${log.time ?? ""}-${log.userId ?? ""}`,
          time: log.time,
          userId: log.userId,
          // context 에는 updatedAt·versionNo·파생 계산치가 늘 섞여 있어 대상 필드만 남긴다.
          changes: diff
            .filter((d): d is typeof d & { key: TimeField } =>
              (fields as readonly string[]).includes(d.key)
            )
            .map((d) => ({ field: d.key, prev: d.prev, curr: d.curr })),
        };
      })
      .filter((r) => r.changes.length > 0)
      .sort((a, b) => {
        const at = a.time ? new Date(a.time).getTime() : 0;
        const bt = b.time ? new Date(b.time).getTime() : 0;
        return bt - at; // 최신 우선
      });
  }, [query.data, fields]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
          disabled={!scheduleId}
          data-testid={testId}
          title={t("schedule.schedule-time-history-popover.viewInputHistory")}
        >
          <History className="h-3.5 w-3.5" />
          {t("schedule.schedule-time-history-popover.history")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-2"
        align="end"
        data-testid={`${testId}-content`}
      >
        {query.isPending ? (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            {t(L.loading)}
          </p>
        ) : query.isError ? (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            {t("schedule.schedule-time-history-popover.inputHistoryIsUnavailable")}
          </p>
        ) : rows.length === 0 ? (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            {t("schedule.schedule-time-history-popover.noInputHistory")}
          </p>
        ) : (
          <ScrollArea className="max-h-72">
            <ol className="space-y-1 pr-2">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="rounded border border-border/60 bg-muted/40 p-2 text-xs"
                  data-testid={`${testId}-row`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-muted-foreground">
                      {formatDateTimeByLang(row.time, lang)}
                    </span>
                    <span className="truncate font-medium">
                      {row.userId ?? "-"}
                    </span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {row.changes.map((c) => (
                      <div
                        key={c.field}
                        className="flex items-center gap-1.5 font-mono"
                      >
                        <Badge
                          variant="outline"
                          className="h-4 px-1 text-xs font-normal"
                        >
                          {FIELD_LABEL[c.field]}
                        </Badge>
                        {c.prev === undefined ? (
                          <span className="text-muted-foreground">
                            {t("schedule.schedule-time-history-popover.new")}
                          </span>
                        ) : (
                          <>
                            <span className="text-muted-foreground line-through">
                              {formatDiffValue(c.prev)}
                            </span>
                            <span className="text-muted-foreground">→</span>
                          </>
                        )}
                        <span className="font-medium">
                          {formatDiffValue(c.curr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
