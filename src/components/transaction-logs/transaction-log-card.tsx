"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe } from "lucide-react";
import type { TransactionLog } from "@/services/transaction-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { TRANSACTION_ACTION } from "@/lib/status";
import { cn } from "@/lib/utils";

interface TransactionLogCardProps {
  log: TransactionLog;
  isSelected: boolean;
  onSelect: (log: TransactionLog) => void;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function TransactionLogCard({
  log,
  isSelected,
  onSelect,
}: TransactionLogCardProps) {
  return (
    <Card
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        isSelected
          ? "border-primary bg-primary/5 shadow-md"
          : "hover:border-primary/50",
      )}
      onClick={() => onSelect(log)}
      data-testid={`transaction-log-card-${log.id}`}
    >
      <CardContent className="p-3">
        <div className="flex items-start gap-2 min-w-0">
          <Globe className="h-4 w-4 text-muted-foreground flex-none mt-0.5" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {log.action && (
                <StatusBadge config={TRANSACTION_ACTION} value={log.action} />
              )}
              <span className="font-mono text-xs truncate">
                {log.endpoint ?? "-"}
              </span>
            </div>
            {log.targetId && (
              <Badge variant="outline" className="text-xs h-5 font-mono">
                {log.targetId}
              </Badge>
            )}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-mono">{formatDateTime(log.time)}</span>
              {log.userId && <span>by {log.userId}</span>}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
