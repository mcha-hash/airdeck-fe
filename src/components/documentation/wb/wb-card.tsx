import { Scale, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Schedule } from "@/services/schedule";

interface WbCardProps {
  doc: Document;
  schedule: Schedule | undefined;
  isSelected: boolean;
  onClick: () => void;
}

export function WbCard({ doc, schedule, isSelected, onClick }: WbCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      <div className="flex justify-between items-start mb-2 gap-2">
        <h3 className="font-semibold text-sm flex items-center gap-2 min-w-0">
          <Scale className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {schedule?.scheduleNo ??
              doc.scheduleId?.slice(0, 8) ??
              doc.originalFilename ??
              "-"}
          </span>
        </h3>
        <Badge variant="outline" className="font-mono text-xs flex-none">
          v{doc.version ?? "-"}
        </Badge>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3 w-3" />
          <span>{schedule?.flightDate ?? doc.docDate ?? "-"}</span>
          {schedule?.aircraftId && (
            <>
              <span>·</span>
              <span className="font-mono">{schedule.aircraftId}</span>
            </>
          )}
        </div>
        {schedule && (
          <div className="text-xs">
            {schedule.departureHeliportId ?? "?"} →{" "}
            {schedule.arrivalHeliportId ?? "?"}
          </div>
        )}
        {doc.originalFilename && (
          <div className="text-xs font-mono text-muted-foreground/70 truncate">
            {doc.originalFilename}
          </div>
        )}
      </div>
    </Card>
  );
}
