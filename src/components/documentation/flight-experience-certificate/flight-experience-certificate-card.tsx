import { Award, User, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import type { Crew } from "@/services/crew";

interface FlightExperienceCertificateCardProps {
  doc: Document;
  crew: Crew | undefined;
  isSelected: boolean;
  onClick: () => void;
}

export function FlightExperienceCertificateCard({
  doc,
  crew,
  isSelected,
  onClick,
}: FlightExperienceCertificateCardProps) {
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
          <Award className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {crew?.crewName ??
              doc.employeeNo ??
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
          <User className="h-3 w-3" />
          <span className="font-mono">{doc.employeeNo ?? "-"}</span>
          {crew?.crewRole && (
            <>
              <span>·</span>
              <span>{crew.crewRole}</span>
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
