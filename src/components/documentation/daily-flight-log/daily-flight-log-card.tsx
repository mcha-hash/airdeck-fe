import { format } from "date-fns";
import { DailyFlightLog } from "@/types/documentation";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DailyFlightLogCardProps {
  log: DailyFlightLog;
  isSelected: boolean;
  onClick: () => void;
}

export function DailyFlightLogCard({ log, isSelected, onClick }: DailyFlightLogCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold text-base">{log.date}</h3>
        <span className="text-xxs text-muted-foreground uppercase tracking-wider">{log.id}</span>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <span>PIC: {log.flightCrews[0]?.pic}</span>
          <span>Modifier: {log.modifier}</span>
        </div>
        <div className="truncate italic">
          {log.performance.regularRoutes}
        </div>
      </div>
    </Card>
  );
}
