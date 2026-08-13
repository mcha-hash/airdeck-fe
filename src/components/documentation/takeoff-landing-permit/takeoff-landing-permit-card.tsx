import { Stamp, Calendar, Download, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Schedule } from "@/services/schedule";
import { getDocumentFileUrl } from "@/services/documents";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface TakeoffLandingPermitCardProps {
  doc: Document;
  schedule: Schedule | undefined;
  isSelected: boolean;
  onClick: () => void;
  onDelete?: () => void;
}

export function TakeoffLandingPermitCard({
  doc,
  schedule,
  isSelected,
  onClick,
  onDelete,
}: TakeoffLandingPermitCardProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const downloadUrl =
    doc.scheduleId &&
    getDocumentFileUrl("takeoff-landing-permit", doc.scheduleId, doc.version);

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
          <Stamp className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {schedule?.scheduleNo ??
              doc.scheduleId?.slice(0, 8) ??
              doc.originalFilename ??
              "-"}
          </span>
        </h3>
        <div className="flex items-center gap-1 flex-none">
          <Badge variant="outline" className="font-mono text-xs">
            v{doc.version ?? "-"}
          </Badge>
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-accent text-muted-foreground"
              title={t(L.download)}
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              disabled={!canWrite("documentation")}
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title={t(L.delete)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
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
