"use client";

import { SquareChartGantt, Calendar, Plane, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import type { Schedule } from "@/services/schedule";
import { getDocumentFileUrl, type Document } from "@/services/documents";

// documentation/fpl 페이지는 발간된 PDF 가 있어야 list 에 노출되므로 doc.scheduleId/version 은 항상 존재.
// 본문은 PDF iframe 뷰어. 폼 readOnly fallback 은 제거 — list 도달 자체가 PDF 존재의 보증.
export function FplDetailPanel({
  doc,
  schedule,
  scheduleId: scheduleIdProp,
}: {
  doc?: Document;
  schedule?: Schedule;
  scheduleId?: string;
}) {
  const { t } = useLanguage();

  const scheduleId = scheduleIdProp ?? doc?.scheduleId;

  const pdfUrl =
    doc?.scheduleId
      ? getDocumentFileUrl("fpl", doc.scheduleId, doc.version)
      : undefined;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <div className="flex-none border-b border-border p-4 bg-background">
        <div className="flex items-center justify-between mb-2 gap-2">
          <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
            <SquareChartGantt className="h-4 w-4 text-primary flex-none" />
            <span className="truncate">
              {schedule?.scheduleNo ?? scheduleId?.slice(0, 8) ?? "-"}
            </span>
          </h2>
          <div className="flex items-center gap-2 flex-none">
            {doc?.version != null && (
              <Badge
                variant="outline"
                className="font-mono bg-primary/10 text-primary border-primary/20"
              >
                v{doc.version} {t({ ko: "표시 중", en: "viewing" })}
              </Badge>
            )}
            <Badge variant="outline" className="font-mono">
              {t({ ko: "FPL", en: "FPL" })}
            </Badge>
            {pdfUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  {t({ ko: "다운로드", en: "Download" })}
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            <span>{schedule?.flightDate ?? doc?.docDate ?? "-"}</span>
          </div>
          {schedule && (
            <div className="flex items-center gap-1.5">
              <Plane className="h-3 w-3" />
              <span className="font-mono">{schedule.aircraftId ?? "-"}</span>
              <span>·</span>
              <span>
                {schedule.departureHeliportId ?? "?"} →{" "}
                {schedule.arrivalHeliportId ?? "?"}
              </span>
            </div>
          )}
          {doc?.originalFilename && (
            <p className="font-mono text-xs text-muted-foreground/80 truncate">
              {doc.originalFilename}
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-muted/20">
        {pdfUrl ? (
          <iframe
            src={pdfUrl}
            className="w-full h-full border-0"
            title={t({ ko: "FPL PDF 미리보기", en: "FPL PDF preview" })}
          />
        ) : (
          <div className="flex items-center justify-center h-full p-8">
            <p className="text-sm text-muted-foreground">
              {t({ ko: "PDF 정보가 없습니다.", en: "No PDF available." })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
