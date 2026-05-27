import { Trash2 } from "lucide-react";
import { DailyFlightLog } from "@/services/daily-flight-log";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

interface DailyFlightLogCardProps {
  log: DailyFlightLog;
  isSelected: boolean;
  onClick: () => void;
  onDelete?: () => void;
}

export function DailyFlightLogCard({
  log,
  isSelected,
  onClick,
  onDelete,
}: DailyFlightLogCardProps) {
  const { t } = useLanguage();
  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      <div className="flex justify-between items-start mb-2 gap-2">
        <h3 className="font-semibold text-base">{log.logDate ?? "-"}</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-mono">
            {log.id?.slice(0, 8) ?? "-"}
          </span>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title={t({ ko: "삭제", en: "Delete" })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <span>
            {log.totalFlights != null ? `총 ${log.totalFlights}편` : ""}
            {log.completedFlights != null
              ? ` / 완료 ${log.completedFlights}편`
              : ""}
          </span>
          <span>{log.dutyDispatcher ?? ""}</span>
        </div>
        {log.weatherSummary && (
          <div className="truncate italic">{log.weatherSummary}</div>
        )}
      </div>
    </Card>
  );
}
