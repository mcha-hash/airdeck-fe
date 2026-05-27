import { Notebook, Plane, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Aircraft } from "@/services/aircraft";

interface LogbookCardProps {
  doc: Document;
  aircraft: Aircraft | undefined;
  isSelected: boolean;
  onClick: () => void;
}

// logbook 의 PK 는 registrationNo (기단). BE v0.61.2 부터 pilot 단위 → aircraft 단위 전환.
export function LogbookCard({
  doc,
  aircraft,
  isSelected,
  onClick,
}: LogbookCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border",
      )}
    >
      <div className="flex justify-between items-start mb-2 gap-2">
        <h3 className="font-semibold text-sm flex items-center gap-2 min-w-0">
          <Notebook className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {doc.registrationNo ??
              aircraft?.aircraftModel ??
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
          <Plane className="h-3 w-3" />
          <span className="font-mono">{doc.registrationNo ?? "-"}</span>
          {aircraft?.aircraftModel && (
            <>
              <span>·</span>
              <span>{aircraft.aircraftModel}</span>
            </>
          )}
        </div>
        {doc.createdAt && (
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            <span>{doc.createdAt.slice(0, 10)}</span>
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
