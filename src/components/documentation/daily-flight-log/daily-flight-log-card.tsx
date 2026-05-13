import { DailyFlightLog } from "@/services/daily-flight-log";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DailyFlightLogCardProps {
  log: DailyFlightLog;
  isSelected: boolean;
  onClick: () => void;
}

export function DailyFlightLogCard({
  log,
  isSelected,
  onClick,
}: DailyFlightLogCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold text-base">{log.logDate ?? "-"}</h3>
        <span className="text-xs text-muted-foreground font-mono">
          {log.id?.slice(0, 8) ?? "-"}
        </span>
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
