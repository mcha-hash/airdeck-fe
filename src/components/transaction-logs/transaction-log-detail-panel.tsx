"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X as CloseIcon, Globe, Loader2 } from "lucide-react";
import type { TransactionLog } from "@/services/transaction-logs";
import { useTransactionLogHistory } from "@/services/transaction-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { TRANSACTION_ACTION } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

interface TransactionLogDetailPanelProps {
  log: TransactionLog;
  onClose: () => void;
  onSelectLog?: (log: TransactionLog) => void;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

type DiffEntry = {
  key: string;
  prev: unknown;
  curr: unknown;
};

// current.context 의 각 키에 대해, history 를 시간순으로 거슬러 올라가
// 같은 키가 마지막으로 등장한 값을 "이전 값" 으로 사용한다.
// context 가 변경된 필드만 담는 BE 정책에 맞춘 누적 재구성.
function buildContextDiff(
  current: TransactionLog,
  history: TransactionLog[],
): DiffEntry[] {
  const ctx = (current.context ?? {}) as Record<string, unknown>;
  const keys = Object.keys(ctx);
  if (keys.length === 0) return [];

  const sorted = [...history].sort((a, b) => {
    const at = a.time ? new Date(a.time).getTime() : 0;
    const bt = b.time ? new Date(b.time).getTime() : 0;
    return at - bt;
  });

  let prior: TransactionLog[];
  if (current.id != null) {
    const idx = sorted.findIndex((h) => h.id === current.id);
    prior = idx >= 0 ? sorted.slice(0, idx) : sorted;
  } else {
    const ct = current.time ? new Date(current.time).getTime() : Infinity;
    prior = sorted.filter((h) => {
      const ht = h.time ? new Date(h.time).getTime() : 0;
      return ht < ct;
    });
  }

  return keys.map((key) => {
    let prev: unknown = undefined;
    for (let i = prior.length - 1; i >= 0; i--) {
      const pCtx = (prior[i].context ?? {}) as Record<string, unknown>;
      if (key in pCtx) {
        prev = pCtx[key];
        break;
      }
    }
    return { key, prev, curr: ctx[key] };
  });
}

function formatDiffValue(v: unknown): string {
  if (v === undefined) return "—";
  if (v === null) return "null";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function isUnchanged(prev: unknown, curr: unknown): boolean {
  if (prev === undefined) return false;
  try {
    return JSON.stringify(prev) === JSON.stringify(curr);
  } catch {
    return prev === curr;
  }
}

export function TransactionLogDetailPanel({
  log,
  onClose,
  onSelectLog,
}: TransactionLogDetailPanelProps) {
  const { t } = useLanguage();
  const historyParams =
    log.endpoint && log.targetId
      ? { endpoint: log.endpoint, targetId: log.targetId }
      : null;
  const historyQuery = useTransactionLogHistory(historyParams);
  const history = historyQuery.data ?? [];
  const hasContext =
    log.context &&
    typeof log.context === "object" &&
    Object.keys(log.context).length > 0;
  // POST 는 최초 생성이라 "이전 값" 자체가 의미 없음 → diff 가 아니라 JSON 그대로 노출.
  // PUT/PATCH 만 row history 기반 diff 시각화.
  const isDiffAction = log.action === "PUT" || log.action === "PATCH";
  const diffEntries = React.useMemo(
    () => (hasContext && isDiffAction ? buildContextDiff(log, history) : []),
    [hasContext, isDiffAction, log, history],
  );

  return (
    <div className="h-full min-h-0 flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Transaction Log
          </h2>
          <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">
            {log.id ?? "-"}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          <CloseIcon className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-4">
          <div className="rounded-lg border p-4 space-y-3 bg-card">
            <div className="flex items-center gap-1.5 flex-wrap">
              {log.action && (
                <StatusBadge
                  config={TRANSACTION_ACTION}
                  value={log.action}
                />
              )}
              <span className="font-mono text-sm break-all">
                {log.endpoint ?? "-"}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label={t({ ko: "대상 ID", en: "Target ID" })}>
                <span className="font-mono break-all">
                  {log.targetId ?? "-"}
                </span>
              </DetailField>
              <DetailField label={t({ ko: "사용자", en: "User" })}>
                <span className="font-mono">{log.userId ?? "-"}</span>
              </DetailField>
              <DetailField label={t({ ko: "발생 시각", en: "Time" })}>
                <span className="font-mono">{formatDateTime(log.time)}</span>
              </DetailField>
            </dl>
          </div>

          {hasContext && !isDiffAction && (
            <div
              className="rounded-lg border p-4 space-y-3 bg-card"
              data-testid="transaction-log-context-json"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {t({ ko: "컨텍스트", en: "Context" })}
              </h3>
              <pre className="rounded-md bg-muted/50 p-3 text-xs overflow-x-auto font-mono whitespace-pre-wrap break-all">
                {JSON.stringify(log.context, null, 2)}
              </pre>
            </div>
          )}

          {hasContext && isDiffAction && (
            <div
              className="rounded-lg border p-4 space-y-3 bg-card"
              data-testid="transaction-log-context-diff"
            >
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                {t({ ko: "변경 내역", en: "Changes" })}
                {diffEntries.length > 0 && (
                  <span className="text-xs font-normal text-muted-foreground">
                    {diffEntries.length}{" "}
                    {t({ ko: "필드", en: "field(s)" })}
                  </span>
                )}
              </h3>
              {historyQuery.isLoading ? (
                <div className="py-2 text-center text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 mx-auto animate-spin" />
                </div>
              ) : (
                <div className="space-y-3">
                  {diffEntries.map(({ key, prev, curr }) => {
                    const isNew = prev === undefined;
                    const same = !isNew && isUnchanged(prev, curr);
                    return (
                      <div
                        key={key}
                        className="space-y-1"
                        data-testid={`transaction-log-diff-${key}`}
                      >
                        <div className="text-xs font-mono font-semibold text-foreground flex items-center gap-2">
                          <span>{key}</span>
                          {isNew && (
                            <span className="text-[10px] uppercase font-medium text-green-600 dark:text-green-400">
                              {t({ ko: "신규", en: "New" })}
                            </span>
                          )}
                          {same && (
                            <span className="text-[10px] uppercase font-medium text-muted-foreground">
                              {t({ ko: "동일", en: "Same" })}
                            </span>
                          )}
                        </div>
                        {!isNew && (
                          <div className="font-mono text-xs rounded px-2 py-1 border bg-red-500/10 text-red-700 border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30 break-all whitespace-pre-wrap">
                            <span className="select-none mr-1">−</span>
                            {formatDiffValue(prev)}
                          </div>
                        )}
                        <div className="font-mono text-xs rounded px-2 py-1 border bg-green-500/10 text-green-700 border-green-500/30 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/30 break-all whitespace-pre-wrap">
                          <span className="select-none mr-1">+</span>
                          {formatDiffValue(curr)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {historyParams && (
            <div
              className="rounded-lg border p-4 space-y-3 bg-card"
              data-testid="transaction-log-history"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {t({ ko: "행 변경 이력", en: "Row History" })}
                {history.length > 0 && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {history.length}
                    {t({ ko: "건", en: "" })}
                  </span>
                )}
              </h3>
              {historyQuery.isLoading ? (
                <div className="text-center text-muted-foreground py-4">
                  <Loader2 className="h-5 w-5 mx-auto animate-spin" />
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t({
                    ko: "이 행에 대한 이력이 없습니다.",
                    en: "No history for this row.",
                  })}
                </p>
              ) : (
                <ol className="space-y-2">
                  {history.map((h, idx) => {
                    const isCurrent = h.id != null && h.id === log.id;
                    const isClickable =
                      Boolean(onSelectLog) && Boolean(h.id) && !isCurrent;
                    return (
                      <li
                        key={h.id ?? `${h.time ?? ""}-${h.action ?? ""}-${idx}`}
                        className={cn(
                          "flex items-center gap-2 text-xs border rounded-md px-2 py-1.5 transition-colors",
                          isCurrent
                            ? "border-primary bg-primary/5"
                            : "border-border",
                          isClickable &&
                            "cursor-pointer hover:border-primary/50 hover:bg-accent",
                        )}
                        onClick={
                          isClickable && onSelectLog
                            ? () => onSelectLog(h)
                            : undefined
                        }
                        role={isClickable ? "button" : undefined}
                        tabIndex={isClickable ? 0 : undefined}
                        onKeyDown={
                          isClickable && onSelectLog
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onSelectLog(h);
                                }
                              }
                            : undefined
                        }
                        data-testid={
                          h.id
                            ? `transaction-log-history-item-${h.id}`
                            : undefined
                        }
                      >
                        {h.action && (
                          <StatusBadge
                            config={TRANSACTION_ACTION}
                            value={h.action}
                          />
                        )}
                        <span className="font-mono text-muted-foreground">
                          {formatDateTime(h.time)}
                        </span>
                        {h.userId && (
                          <span className="text-muted-foreground">
                            by {h.userId}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="ml-auto text-[10px] font-medium text-primary uppercase">
                            {t({ ko: "현재", en: "Current" })}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
