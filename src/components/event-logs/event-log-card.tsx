"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, ScrollText } from "lucide-react";
import { useMarkEventLogRead, type SystemEventLog } from "@/services/event-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { EVENT_SEVERITY } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

interface EventLogCardProps {
  log: SystemEventLog;
  isSelected: boolean;
  onSelect: (log: SystemEventLog) => void;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function EventLogCard({ log, isSelected, onSelect }: EventLogCardProps) {
  const { t } = useLanguage();
  const isUnread = log.isRead === false;
  const markRead = useMarkEventLogRead();

  const handleMarkRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!log.id) return;
    markRead.mutate(
      { id: log.id, isRead: true },
      {
        onSuccess: () => toast.success(t({ ko: "읽음 처리되었습니다.", en: "Marked as read." })),
      }
    );
  };

  return (
    <Card
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        isSelected
          ? "border-primary bg-primary/5 shadow-md"
          : "hover:border-primary/50",
        isUnread && !isSelected && "border-blue-500/30"
      )}
      onClick={() => onSelect(log)}
      data-testid={`event-log-card-${log.id}`}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <ScrollText className="h-4 w-4 text-muted-foreground flex-none mt-0.5" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm font-semibold truncate">
                  {log.title ?? log.eventType ?? "(no title)"}
                </h3>
                {isUnread && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-blue-500 flex-none"
                    aria-label="unread"
                  />
                )}
              </div>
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
                {log.sourceTable && (
                  <Badge
                    variant="outline"
                    className="text-xs h-5 font-mono"
                  >
                    {log.sourceTable}
                  </Badge>
                )}
              </div>
              {log.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {log.description}
                </p>
              )}
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="font-mono">{formatDateTime(log.actionAt)}</span>
                {log.actionBy && <span>by {log.actionBy}</span>}
              </div>
            </div>
          </div>
          {isUnread && log.id && (
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 flex-none text-muted-foreground hover:text-blue-600 hover:bg-blue-500/10 dark:hover:text-blue-400 dark:hover:bg-blue-500/20"
              onClick={handleMarkRead}
              disabled={markRead.isPending}
              aria-label={t({ ko: "읽음 처리", en: "Mark as read" })}
              title={t({ ko: "읽음 처리", en: "Mark as read" })}
              data-testid={`event-log-card-mark-read-${log.id}`}
            >
              {markRead.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
