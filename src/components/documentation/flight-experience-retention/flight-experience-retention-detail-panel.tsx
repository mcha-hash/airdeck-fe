"use client";

import { Briefcase, Calendar, IdCard, Download, History, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import { useFlightExperienceRetentionStore } from "@/store/use-flight-experience-retention-store";
import { useCrewList } from "@/services/crew";
import { getDocumentFileUrl, useDocumentList } from "@/services/documents";

export function FlightExperienceRetentionDetailPanel() {
  const { t } = useLanguage();
  const { selectedDoc } = useFlightExperienceRetentionStore();
  const { data: crews = [] } = useCrewList({});

  const employeeNo = selectedDoc?.employeeNo ?? "";
  const crew = employeeNo
    ? crews.find((c) => c.employeeNo === employeeNo)
    : undefined;

  const historyQuery = useDocumentList(
    "flight-experience-retention",
    employeeNo || null
  );

  const downloadUrl = employeeNo
    ? getDocumentFileUrl(
        "flight-experience-retention",
        employeeNo,
        selectedDoc?.version
      )
    : null;

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <Info className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t({ ko: "선택된 문서 없음", en: "No document selected" })}
          </p>
          <p className="text-xs">
            {t({
              ko: "목록에서 비행 경험 보유를 선택하세요",
              en: "Select a flight experience retention from the list",
            })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-card/50">
      <div className="flex-none p-4 border-b border-border bg-background flex justify-between items-center gap-2">
        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="text-base font-bold flex items-center gap-2 min-w-0">
            <Briefcase className="h-4 w-4 text-primary flex-none" />
            <span className="truncate">
              {crew?.crewName ?? employeeNo ?? "-"}
            </span>
            <Badge variant="outline" className="font-mono text-xs flex-none">
              v{selectedDoc.version ?? "-"}
            </Badge>
          </h2>
          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="flex items-center gap-1">
              <IdCard className="h-3 w-3" />
              <span className="font-mono">{employeeNo || "-"}</span>
            </span>
            {crew?.crewRole && (
              <span>· {crew.crewRole}</span>
            )}
            {(selectedDoc.docDate ?? selectedDoc.createdAt) && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {selectedDoc.docDate ?? selectedDoc.createdAt?.slice(0, 10)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-none">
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
      </div>

      <div className="flex-1 min-h-0">
        <ScrollArea className="h-full">
          <div className="p-6 space-y-6 max-w-[800px] mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  {t({ ko: "문서 날짜", en: "Doc Date" })}
                </span>
                <p className="text-sm font-medium">
                  {selectedDoc.docDate ?? "-"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  {t({ ko: "등록자", en: "Created By" })}
                </span>
                <p className="text-sm font-medium">
                  {selectedDoc.createdBy ?? "-"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  {t({ ko: "등록일시", en: "Created At" })}
                </span>
                <p className="text-sm font-medium">
                  {selectedDoc.createdAt
                    ? new Date(selectedDoc.createdAt).toLocaleString()
                    : "-"}
                </p>
              </div>
            </div>

            {selectedDoc.originalFilename && (
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  {t({ ko: "파일명", en: "Filename" })}
                </span>
                <p className="text-sm font-mono text-muted-foreground">
                  {selectedDoc.originalFilename}
                </p>
              </div>
            )}

            <Separator />

            {historyQuery.data && historyQuery.data.length > 1 && (
              <section className="rounded-lg border p-3 space-y-3 bg-card">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  {t({ ko: "개정 이력", en: "Revision History" })}
                  <Badge variant="outline" className="text-xs font-mono">
                    {historyQuery.data.length}
                  </Badge>
                </h3>
                {historyQuery.isPending ? (
                  <Skeleton className="h-12 w-full" />
                ) : (
                  <div className="space-y-1.5">
                    {historyQuery.data.map((doc) => (
                      <div
                        key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                        className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className="font-mono text-xs"
                            >
                              rev {doc.version ?? "-"}
                            </Badge>
                            <span className="font-medium truncate">
                              {doc.originalFilename ?? "-"}
                            </span>
                          </div>
                          <p className="text-muted-foreground font-mono text-xs mt-0.5">
                            {doc.createdBy ?? "-"}
                            {doc.createdAt ? ` · ${doc.createdAt}` : ""}
                          </p>
                        </div>
                        {employeeNo && (
                          <a
                            href={getDocumentFileUrl(
                              "flight-experience-retention",
                              employeeNo,
                              doc.version
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                            title={t({ ko: "다운로드", en: "Download" })}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
