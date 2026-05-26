import { Briefcase, Calendar, Download } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Crew } from "@/services/crew";
import { getDocumentFileUrl } from "@/services/documents";
import { useLanguage } from "@/components/layout/language-provider";

interface FlightExperienceRetentionCardProps {
  doc: Document;
  crew: Crew | undefined;
  isSelected: boolean;
  onClick: () => void;
}

export function FlightExperienceRetentionCard({
  doc,
  crew,
  isSelected,
  onClick,
}: FlightExperienceRetentionCardProps) {
  const { t } = useLanguage();
  // 2026-05-26 sync-api: BE 가 DocumentResponse 에 employeeNo 정식 필드 추가.
  const employeeNo = doc.employeeNo ?? "";
  const downloadUrl =
    employeeNo &&
    getDocumentFileUrl("flight-experience-retention", employeeNo, doc.version);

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
          <Briefcase className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {crew?.crewName ?? employeeNo ?? doc.originalFilename ?? "-"}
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
              title={t({ ko: "다운로드", en: "Download" })}
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="font-mono">{employeeNo || "-"}</span>
          {crew?.crewRole && (
            <>
              <span>·</span>
              <span>{crew.crewRole}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3 w-3" />
          <span>{doc.docDate ?? doc.createdAt?.slice(0, 10) ?? "-"}</span>
        </div>
        {doc.originalFilename && (
          <div className="text-xs font-mono text-muted-foreground/70 truncate">
            {doc.originalFilename}
          </div>
        )}
      </div>
    </Card>
  );
}
