"use client";

import { Scale, Calendar, Plane, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/layout/language-provider";
import { useWbStore } from "@/store/use-wb-store";
import { useScheduleList } from "@/services/schedule";
import { getDocumentFileUrl } from "@/services/documents";
import { WbManifestCalculator } from "./wb-manifest-calculator";

export function WbDetailPanel() {
  const { t } = useLanguage();
  const { selectedDoc } = useWbStore();
  const { data: schedules = [] } = useScheduleList({});

  const schedule = selectedDoc?.scheduleId
    ? schedules.find((s) => s.id === selectedDoc.scheduleId)
    : undefined;

  const downloadUrl =
    selectedDoc?.scheduleId
      ? getDocumentFileUrl("wb", selectedDoc.scheduleId, selectedDoc.version)
      : null;

  const handlePrint = () => window.print();

  return (
    <div className="flex flex-col h-full overflow-hidden bg-card/50">
      {/* Header */}
      <div className="flex-none p-4 border-b border-border bg-background flex justify-between items-center gap-2">
        <div className="flex flex-col gap-1 min-w-0">
          {selectedDoc ? (
            <>
              <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
                <Scale className="h-4 w-4 text-primary flex-none" />
                <span className="truncate">
                  {schedule?.scheduleNo ??
                    selectedDoc.scheduleId?.slice(0, 8) ??
                    "-"}
                </span>
                <Badge variant="outline" className="font-mono text-xs flex-none">
                  v{selectedDoc.version ?? "-"}
                </Badge>
              </h2>
              <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {schedule?.flightDate ?? selectedDoc.docDate ?? "-"}
                </span>
                {schedule?.aircraftId && (
                  <span className="flex items-center gap-1">
                    <Plane className="h-3 w-3" />
                    <span className="font-mono">{schedule.aircraftId}</span>
                    {schedule.departureHeliportId && (
                      <span>
                        · {schedule.departureHeliportId} →{" "}
                        {schedule.arrivalHeliportId ?? "?"}
                      </span>
                    )}
                  </span>
                )}
              </div>
            </>
          ) : (
            <h2 className="text-base font-bold flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary flex-none" />
              <span>
                {t({ ko: "독립 계산기", en: "Standalone Calculator" })}
              </span>
            </h2>
          )}
        </div>

        {selectedDoc && (
          <div className="flex items-center gap-2 flex-none">
            <Button variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              {t({ ko: "인쇄", en: "Print" })}
            </Button>
            {downloadUrl ? (
              <Button variant="outline" size="sm" asChild>
                <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  {t({ ko: "다운로드", en: "Download" })}
                </a>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                {t({ ko: "다운로드", en: "Download" })}
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0">
        <ScrollArea className="h-full">
          <div className="p-4">
            <WbManifestCalculator
              initialScheduleId={selectedDoc?.scheduleId ?? null}
            />
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
