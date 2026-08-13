import { ShieldCheck, Plane, Calendar, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Aircraft } from "@/services/aircraft";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface AirworthinessCardProps {
  doc: Document;
  aircraft: Aircraft | undefined;
  isSelected: boolean;
  onClick: () => void;
  /** 삭제 버튼 — 우상단 휴지통. 호출부가 ConfirmDialog 띄우는 방식. */
  onDelete?: () => void;
}

// 감항증명서의 PK 는 registrationNo (기단) — logbook 과 동일 패턴.
export function AirworthinessCard({
  doc,
  aircraft,
  isSelected,
  onClick,
  onDelete,
}: AirworthinessCardProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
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
          <ShieldCheck className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {doc.registrationNo ??
              aircraft?.aircraftModel ??
              doc.originalFilename ??
              "-"}
          </span>
        </h3>
        <div className="flex items-center gap-1 flex-none">
          <Badge variant="outline" className="font-mono text-xs">
            v{doc.version ?? "-"}
          </Badge>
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
