"use client";

import * as React from "react";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { TransactionLogListPanel } from "@/components/transaction-logs/transaction-log-list-panel";
import { TransactionLogDetailPanel } from "@/components/transaction-logs/transaction-log-detail-panel";
import type { TransactionLog } from "@/services/transaction-logs";
import {
  useTransactionLogList,
  useTransactionLogEndpoints,
  type TransactionLogSearchParams,
  type TransactionAction,
} from "@/services/transaction-logs";
import type { TransactionLogFilterValues } from "@/components/transaction-logs/transaction-log-filters";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, Globe } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { TRANSACTION_ACTION } from "@/lib/status";
import { L } from "@/lib/i18n/common";

// date-range 는 일(day) 단위 선택이므로 쿼리 윈도우를 그날 경계로 정규화한다.
// (BE 는 ISO 시각으로 필터 — from 을 00:00, to 를 23:59:59.999 로 확장해야
//  "today" 프리셋 {now,now} 가 오늘 하루 전체 로그를 포함한다.)
//
// ⚠️ 타임존: BE 는 from/to 의 오프셋을 버리고 wall-clock 자릿수를 (KST) 로컬 기준으로 비교한다.
// 따라서 toISOString() 의 UTC 변환을 쓰면 KST 하루가 9시간 앞으로 밀려 저녁 로그가 잘린다.
// → 로컬 연/월/일/시/분/초 자릿수를 그대로 담은 문자열을 보낸다(포맷 호환 위해 Z 접미 유지).
function toLocalWallClockIso(d: Date): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `.${pad(d.getMilliseconds(), 3)}Z`
  );
}

function startOfDayIso(d: Date | undefined): string | undefined {
  if (!d) return undefined;
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return toLocalWallClockIso(x);
}

function endOfDayIso(d: Date | undefined): string | undefined {
  if (!d) return undefined;
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return toLocalWallClockIso(x);
}

const TRANSACTION_ACTIONS = Object.keys(TRANSACTION_ACTION) as TransactionAction[];

function isTransactionAction(v: unknown): v is TransactionAction {
  return (
    typeof v === "string" &&
    (TRANSACTION_ACTIONS as string[]).includes(v as string)
  );
}

export default function TransactionLogsPageClient() {
  const { t } = useLanguage();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(55);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [selectedLog, setSelectedLog] = React.useState<TransactionLog | null>(
    null,
  );
  // 기본 period = 1d (오늘). "today" 프리셋과 동일한 {now,now} 로 시드해 1D 토글이 활성화되고,
  // 쿼리는 startOfDayIso/endOfDayIso 로 오늘 하루 전체(00:00~23:59)를 포함한다.
  const [filters, setFilters] = React.useState<TransactionLogFilterValues>(
    () => {
      const now = new Date();
      return { range: { from: now, to: now } };
    },
  );
  // 활성 사용자 탭 상태 (null = 전체)
  const [activeUser, setActiveUser] = React.useState<string | null>(null);

  const queryParams: TransactionLogSearchParams = {
    endpoint: filters.endpoint || undefined,
    action: isTransactionAction(filters.action) ? filters.action : undefined,
    from: startOfDayIso(filters.range?.from),
    to: endOfDayIso(filters.range?.to),
  };

  const {
    data: logs = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTransactionLogList(queryParams);
  const { data: endpoints = [] } = useTransactionLogEndpoints();
  // action enum(POST/PUT/PATCH/DELETE)은 정적값 — BE 가 /actions 옵션 endpoint 를
  // /enums 정본으로 통합·폐기하여 상수를 직접 사용한다.
  const actions = TRANSACTION_ACTIONS;

  // 기간 로그에서 활성 userId 집합 및 건수 집계 (건수 desc, 동률 userId asc)
  const activeUserIdsSorted = Array.from(
    new Set(logs.map((l) => l.userId).filter(Boolean) as string[]),
  ).sort();
  const activeUsers: { userId: string; count: number }[] = (() => {
    const countMap = new Map<string, number>();
    for (const log of logs) {
      if (!log.userId) continue;
      countMap.set(log.userId, (countMap.get(log.userId) ?? 0) + 1);
    }
    return Array.from(countMap.entries())
      .map(([userId, count]) => ({ userId, count }))
      .sort((a, b) => b.count - a.count || a.userId.localeCompare(b.userId));
  })();

  // 기간 변경으로 activeUser 가 활성 집합에서 사라지면 전체로 폴백.
  // join 문자열로 참조를 안정화해 무한루프를 방지한다.
  const activeUserIdsKey = activeUserIdsSorted.join(",");
  React.useEffect(() => {
    if (activeUser !== null && !activeUserIdsKey.split(",").includes(activeUser)) {
      setActiveUser(null);
    }
  }, [activeUserIdsKey, activeUser]);

  // 키워드 필터 — BE 미지원, 클라이언트 사이드
  let filtered = [...logs];
  if (filters.keyword) {
    const q = filters.keyword.toLowerCase();
    filtered = filtered.filter((l) => {
      return (
        (l.endpoint ?? "").toLowerCase().includes(q) ||
        (l.targetId ?? "").toLowerCase().includes(q) ||
        (l.userId ?? "").toLowerCase().includes(q)
      );
    });
  }
  // 사용자 탭 필터
  if (activeUser !== null) {
    filtered = filtered.filter((l) => l.userId === activeUser);
  }
  // 최신순 정렬
  filtered.sort((a, b) => {
    const aT = a.time ? new Date(a.time).getTime() : 0;
    const bT = b.time ? new Date(b.time).getTime() : 0;
    return bT - aT;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-3">Failed to load transaction logs</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            {t(L.retry)}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={35}
          maxWidth={70}
          mobileShow={selectedLog ? "right" : "left"}
          leftPanel={
            <TransactionLogListPanel
              logs={filtered}
              selectedId={selectedLog?.id ?? null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={setFilters}
              endpoints={endpoints}
              actions={actions as string[]}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => refetch()}
              onSelect={setSelectedLog}
              onRefresh={() => refetch()}
              isFetching={isFetching}
              refetchIntervalMs={30_000}
              activeUser={activeUser}
              activeUsers={activeUsers}
              totalCount={logs.length}
              onUserTabChange={setActiveUser}
            />
          }
          rightPanel={
            selectedLog ? (
              <TransactionLogDetailPanel
                log={selectedLog}
                onClose={() => setSelectedLog(null)}
                onSelectLog={setSelectedLog}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <Globe className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">
                    {t({
                      ko: "선택된 트랜잭션 없음",
                      en: "No Transaction Selected",
                    })}
                  </p>
                  <p className="text-xs">
                    {t({
                      ko: "리스트에서 로그를 선택하면 상세 정보가 표시됩니다",
                      en: "Select a log from the list to view details",
                    })}
                  </p>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}
