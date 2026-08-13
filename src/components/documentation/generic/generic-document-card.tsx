"use client";

import { Calendar, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Document } from "@/services/documents";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  getDocCode,
  type DocumentPanelConfig,
  type MasterInfo,
} from "./document-panel-config";
import { L } from "@/lib/i18n/common";

interface GenericDocumentCardProps {
  config: DocumentPanelConfig;
  doc: Document;
  master: MasterInfo | undefined;
  isSelected: boolean;
  onClick: () => void;
  /** 삭제 버튼 — 우상단 휴지통. 호출부가 ConfirmDialog 띄우는 방식. */
  onDelete?: () => void;
}

export function GenericDocumentCard({
  config,
  doc,
  master,
  isSelected,
  onClick,
  onDelete,
}: GenericDocumentCardProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const Icon = config.icon;
  const code = getDocCode(doc, config.keyField);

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
          <Icon className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {code ?? master?.primary ?? doc.originalFilename ?? "-"}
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
          <Icon className="h-3 w-3" />
          <span className="font-mono">{code ?? "-"}</span>
          {master?.primary && (
            <>
              <span>·</span>
              <span className="truncate">{master.primary}</span>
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
