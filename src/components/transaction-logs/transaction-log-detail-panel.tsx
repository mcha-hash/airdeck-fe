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
import { formatDateTimeByLang } from "@/lib/tz";
import { cn } from "@/lib/utils";
import {
  buildContextDiff,
  formatDiffValue,
  isUnchanged,
} from "@/lib/transaction-log-diff";

interface TransactionLogDetailPanelProps {
  log: TransactionLog;
  onClose: () => void;
  onSelectLog?: (log: TransactionLog) => void;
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

export function TransactionLogDetailPanel({
  log,
  onClose,
  onSelectLog,
}: TransactionLogDetailPanelProps) {
  const { t, lang } = useLanguage();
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
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            {t("transaction-logs.transaction-log-detail-panel.transactionLog")}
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
              <DetailField label={t("transaction-logs.transaction-log-detail-panel.targetId")}>
                <span className="font-mono break-all">
                  {log.targetId ?? "-"}
                </span>
              </DetailField>
              <DetailField label={t("transaction-logs.transaction-log-detail-panel.user")}>
                <span className="font-mono">{log.userId ?? "-"}</span>
              </DetailField>
              <DetailField label={t("transaction-logs.transaction-log-detail-panel.time")}>
                <span className="font-mono">{formatDateTimeByLang(log.time, lang)}</span>
              </DetailField>
            </dl>
          </div>

          {hasContext && !isDiffAction && (
            <div
              className="rounded-lg border p-4 space-y-3 bg-card"
              data-testid="transaction-log-context-json"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {t("transaction-logs.transaction-log-detail-panel.context")}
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
                {t("transaction-logs.transaction-log-detail-panel.changes")}
                {diffEntries.length > 0 && (
                  <span className="text-xs font-normal text-muted-foreground">
                    {diffEntries.length}{" "}
                    {t("transaction-logs.transaction-log-detail-panel.fieldS")}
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
                            <span className="text-xs uppercase font-medium text-success">
                              {t("transaction-logs.transaction-log-detail-panel.new")}
                            </span>
                          )}
                          {same && (
                            <span className="text-xs uppercase font-medium text-muted-foreground">
                              {t("transaction-logs.transaction-log-detail-panel.same")}
                            </span>
                          )}
                        </div>
                        {!isNew && (
                          <div className="font-mono text-xs rounded px-2 py-1 border bg-destructive/10 text-destructive border-destructive/30 break-all whitespace-pre-wrap">
                            <span className="select-none mr-1">−</span>
                            {formatDiffValue(prev)}
                          </div>
                        )}
                        <div className="font-mono text-xs rounded px-2 py-1 border bg-success/10 text-success border-success/30 break-all whitespace-pre-wrap">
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
                {t("transaction-logs.transaction-log-detail-panel.rowHistory")}
                {history.length > 0 && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {history.length}
                    {t("transaction-logs.transaction-log-detail-panel.text")}
                  </span>
                )}
              </h3>
              {historyQuery.isLoading ? (
                <div className="text-center text-muted-foreground py-4">
                  <Loader2 className="h-5 w-5 mx-auto animate-spin" />
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t("transaction-logs.transaction-log-detail-panel.noHistoryForThis")}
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
                          {formatDateTimeByLang(h.time, lang)}
                        </span>
                        {h.userId && (
                          <span className="text-muted-foreground">
                            by {h.userId}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="ml-auto text-xs font-medium text-primary uppercase">
                            {t("transaction-logs.transaction-log-detail-panel.current")}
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
