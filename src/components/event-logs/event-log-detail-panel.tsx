"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X as CloseIcon, ScrollText, Loader2, MailOpen, Mail } from "lucide-react";
import { toast } from "sonner";
import type { SystemEventLog } from "@/services/event-logs";
import { useEventLogDetail, useMarkEventLogRead } from "@/services/event-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { EVENT_SEVERITY } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface EventLogDetailPanelProps {
  logId: string | null;
  initialLog?: SystemEventLog | null;
  onClose: () => void;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

// JSON 문자열이면 pretty-print, 아니면 원문 그대로
function prettyJson(value: string | undefined): string {
  if (!value) return "-";
  try {
    const parsed = JSON.parse(value);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return value;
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

export function EventLogDetailPanel({
  logId,
  initialLog,
  onClose,
}: EventLogDetailPanelProps) {
  const detailQuery = useEventLogDetail(logId);
  const log = detailQuery.data ?? initialLog ?? null;
  const markRead = useMarkEventLogRead();
  const { t } = useLanguage();

  function handleToggleRead() {
    if (!log?.id) return;
    const nextIsRead = !(log.isRead === true);
    markRead.mutate(
      { id: log.id, isRead: nextIsRead },
      {
        onSuccess: () => {
          toast.success(t({ ko: "읽음 상태가 변경되었습니다.", en: "Read status updated." }));
        },
      }
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-primary" />
            Event Log
          </h2>
          <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">
            {log?.id ?? "-"}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {log && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToggleRead}
              disabled={markRead.isPending}
              aria-label={log.isRead === true ? t({ ko: "안읽음으로 표시", en: "Mark as Unread" }) : t({ ko: "읽음으로 표시", en: "Mark as Read" })}
            >
              {log.isRead === true ? (
                <>
                  <Mail className="h-4 w-4 mr-1" />
                  <span className="text-xs">{t({ ko: "안읽음", en: "Unread" })}</span>
                </>
              ) : (
                <>
                  <MailOpen className="h-4 w-4 mr-1" />
                  <span className="text-xs">{t({ ko: "읽음", en: "Read" })}</span>
                </>
              )}
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-4">
          {log ? (
            <>
              <div className="rounded-lg border p-4 space-y-3 bg-card">
                <h3 className="text-sm font-semibold text-foreground">
                  {log.title ?? "(no title)"}
                </h3>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {log.severity && (
                    <StatusBadge
                      config={EVENT_SEVERITY}
                      value={(log.severity ?? "").toUpperCase()}
                    />
                  )}
                  {log.eventType && (
                    <Badge variant="secondary" className="text-xs h-5">
                      {log.eventType}
                    </Badge>
                  )}
                  {log.eventCategory && (
                    <Badge variant="outline" className="text-xs h-5">
                      {log.eventCategory}
                    </Badge>
                  )}
                  {log.isRead === false && (
                    <Badge
                      variant="outline"
                      className="text-xs h-5 bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
                    >
                      UNREAD
                    </Badge>
                  )}
                </div>
                {log.description && (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {log.description}
                  </p>
                )}
              </div>

              <div className="rounded-lg border p-4 space-y-3 bg-card">
                <h3 className="text-sm font-semibold text-foreground">
                  {t({ ko: "컨텍스트", en: "Context" })}
                </h3>
                <dl className="grid grid-cols-2 gap-3">
                  <DetailField label={t({ ko: "소스 테이블", en: "Source Table" })}>
                    <span className="font-mono">
                      {log.sourceTable ?? "-"}
                    </span>
                  </DetailField>
                  <DetailField label={t({ ko: "소스 ID", en: "Source ID" })}>
                    <span className="font-mono break-all">
                      {log.sourceId ?? "-"}
                    </span>
                  </DetailField>
                  <DetailField label={t({ ko: "수행자", en: "Action By" })}>
                    {log.actionBy ?? "-"}
                  </DetailField>
                  <DetailField label={t({ ko: "수행일시", en: "Action At" })}>
                    <span className="font-mono">
                      {formatDateTime(log.actionAt)}
                    </span>
                  </DetailField>
                  <DetailField label={t({ ko: "IP 주소", en: "IP Address" })}>
                    <span className="font-mono">{log.ipAddress ?? "-"}</span>
                  </DetailField>
                  <DetailField label={t({ ko: "User Agent", en: "User Agent" })}>
                    <span className="font-mono text-xs truncate">
                      {log.userAgent ?? "-"}
                    </span>
                  </DetailField>
                  {log.targetUsers && (
                    <div className="col-span-2">
                      <DetailField label={t({ ko: "대상 사용자", en: "Target Users" })}>
                        <span className="font-mono text-xs break-all">
                          {log.targetUsers}
                        </span>
                      </DetailField>
                    </div>
                  )}
                  {log.readAt && (
                    <DetailField label={t({ ko: "읽은 시각", en: "Read At" })}>
                      <span className="font-mono">
                        {formatDateTime(log.readAt)}
                      </span>
                    </DetailField>
                  )}
                </dl>
              </div>

              {(log.oldValue || log.newValue) && (
                <div className="rounded-lg border p-4 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold text-foreground">
                    {t({ ko: "변경 내용", en: "Changes" })}
                  </h3>
                  {log.oldValue && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Old Value
                      </p>
                      <pre className="rounded-md bg-muted/50 p-3 text-xs overflow-x-auto font-mono">
                        {prettyJson(log.oldValue)}
                      </pre>
                    </div>
                  )}
                  {log.newValue && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        New Value
                      </p>
                      <pre className="rounded-md bg-muted/50 p-3 text-xs overflow-x-auto font-mono">
                        {prettyJson(log.newValue)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : detailQuery.isLoading ? (
            <div className="text-center text-muted-foreground py-8">
              <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
              <p className="text-sm">{t({ ko: "불러오는 중…", en: "Loading…" })}</p>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              <p className="text-sm">{t({ ko: "로그를 찾을 수 없습니다.", en: "Log not found." })}</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
