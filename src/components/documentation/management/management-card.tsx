"use client";

import { Archive, ArchiveRestore, FileText, RotateCcw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDateTimeByLang } from "@/lib/tz";
import type { Document } from "@/services/document-lifecycle";
import type { ManagementSource } from "@/store/use-management-store";
import { useLanguage } from "@/components/layout/language-provider";

interface ManagementCardProps {
  doc: Document;
  source: ManagementSource;
  isSelected: boolean;
  onClick: () => void;
  onRestore?: () => void;
  onArchive?: () => void;
  onPurge?: () => void;
  onUnarchive?: () => void;
}

export function ManagementCard({
  doc,
  source,
  isSelected,
  onClick,
  onRestore,
  onArchive,
  onPurge,
  onUnarchive,
}: ManagementCardProps) {
  const { t, lang } = useLanguage();

  const datetime = formatDateTimeByLang(
    (source === "trash" ? doc.deletedAt : doc.archivedAt) ?? doc.createdAt,
    lang
  );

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
          <FileText className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {doc.originalFilename ?? doc.id?.slice(0, 8) ?? "-"}
          </span>
        </h3>
        <div className="flex items-center gap-1 flex-none">
          {doc.type && (
            <Badge variant="outline" className="font-mono text-xs">
              {doc.type}
            </Badge>
          )}
          {source === "trash" ? (
            <>
              {onRestore && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-primary hover:bg-primary/10"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRestore();
                  }}
                  title={t("documentation.management.management-card.restore")}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              )}
              {onArchive && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted"
                  onClick={(e) => {
                    e.stopPropagation();
                    onArchive();
                  }}
                  title={t("documentation.management.management-card.moveToArchive")}
                >
                  <Archive className="h-3.5 w-3.5" />
                </Button>
              )}
              {onPurge && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPurge();
                  }}
                  title={t("documentation.management.management-card.purge")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </>
          ) : (
            onUnarchive && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground hover:text-primary hover:bg-primary/10"
                onClick={(e) => {
                  e.stopPropagation();
                  onUnarchive();
                }}
                title={t("documentation.management.management-card.unarchive")}
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
              </Button>
            )
          )}
        </div>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div>
          <span className="font-medium">
            {source === "trash"
              ? t("documentation.management.management-card.deletedAt")
              : t("documentation.management.management-card.archivedAt")}
            :{" "}
          </span>
          <span className="font-mono">{datetime}</span>
        </div>
        <div className="font-mono text-muted-foreground/70 truncate">
          ID: {doc.id?.slice(0, 8) ?? "-"}
        </div>
      </div>
    </Card>
  );
}
