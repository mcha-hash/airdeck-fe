"use client";

import { useState, useEffect } from "react";
import { useDailyFlightLogStore } from "@/store/use-daily-flight-log-store";
import {
  DailyFlightLog,
  DailyFlightLogRequest,
  useUpdateDailyFlightLog,
  useDeleteDailyFlightLog,
} from "@/services/daily-flight-log";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Edit,
  Printer,
  Trash2,
  CloudSun,
  AlertTriangle,
  Info,
  Save,
  X,
  Users,
  BarChart3,
  StickyNote,
  Download,
  History,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/components/layout/language-provider";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { useDocumentList, getDocumentFileUrl } from "@/services/documents";

function toRequest(log: DailyFlightLog): DailyFlightLogRequest {
  return {
    logDate: log.logDate ?? "",
    scheduleId: log.scheduleId,
    totalFlights: log.totalFlights,
    completedFlights: log.completedFlights,
    cancelledFlights: log.cancelledFlights,
    delayedFlights: log.delayedFlights,
    totalFlightTime: log.totalFlightTime,
    totalPassengers: log.totalPassengers,
    totalFuelConsumed: log.totalFuelConsumed,
    weatherSummary: log.weatherSummary,
    issues: log.issues,
    remarks: log.remarks,
    dutyDispatcher: log.dutyDispatcher,
    dutyManager: log.dutyManager,
    standbyCrew: log.standbyCrew,
    notamInfo: log.notamInfo,
    handoverNotes: log.handoverNotes,
  };
}

export function DailyFlightLogDetailPanel() {
  const { selectedLog, setSelectedLog } = useDailyFlightLogStore();
  const { t } = useLanguage();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<DailyFlightLogRequest | null>(null);

  const logDate = selectedLog?.logDate ?? null;
  const historyQuery = useDocumentList("daily-flight-log", logDate);
  const pdfUrl = logDate ? getDocumentFileUrl("daily-flight-log", logDate) : null;

  const updateMutation = useUpdateDailyFlightLog(selectedLog?.id ?? "");
  const deleteMutation = useDeleteDailyFlightLog();

  useEffect(() => {
    if (selectedLog) {
      // 외부(store)에서 선택된 항목이 바뀔 때 편집 상태 초기화 — 의도적 패턴.
      /* eslint-disable react-hooks/set-state-in-effect */
      setEditData(toRequest(selectedLog));
      setIsEditing(false);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [selectedLog]);

  if (!selectedLog || !editData) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <Info className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">
            {t({ ko: "선택된 로그 없음", en: "No log selected" })}
          </p>
          <p className="text-xs">
            {t({
              ko: "목록에서 운항 일지를 선택하세요",
              en: "Select a flight log from the list to view details",
            })}
          </p>
        </div>
      </div>
    );
  }

  const handlePrint = () => window.print();

  const handleCancel = () => {
    setEditData(toRequest(selectedLog));
    setIsEditing(false);
  };

  const handleSave = () => {
    if (!editData) return;
    updateMutation.mutate(editData, {
      onSuccess: (updated) => {
        setSelectedLog(updated);
        setIsEditing(false);
        toast.success(
          t({
            ko: "일일 운항 일지가 수정되었습니다.",
            en: "Daily flight log updated successfully.",
          })
        );
      },
    });
  };

  const handleDeleteConfirm = () => {
    deleteMutation.mutate(selectedLog.id ?? "", {
      onSuccess: () => {
        setSelectedLog(null);
        toast.success(
          t({
            ko: "일일 운항 일지가 삭제되었습니다.",
            en: "Daily flight log deleted successfully.",
          })
        );
      },
    });
  };

  const setField = (field: keyof DailyFlightLogRequest, value: unknown) => {
    setEditData((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const numField = (
    field: keyof DailyFlightLogRequest,
    value: string
  ): void => {
    const parsed = value === "" ? undefined : Number(value);
    setField(field, parsed);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-card/50 print:bg-white print:block print:static print:h-auto print:w-full print:overflow-visible">
      <style jsx global>{`
        @media print {
          html,
          body {
            height: auto !important;
            overflow: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          div[class*="flex"],
          section[class*="flex"],
          main[class*="flex"] {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .print-hidden,
          header,
          aside,
          nav,
          footer,
          button,
          [role="navigation"],
          [role="banner"] {
            display: none !important;
          }
          [data-radix-scroll-area-viewport] {
            display: block !important;
            height: auto !important;
            width: 100% !important;
            overflow: visible !important;
            position: static !important;
          }
          [data-radix-scroll-area-viewport] > div {
            display: block !important;
            height: auto !important;
            width: 100% !important;
          }
          #print-area {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            margin: 0 !important;
            padding: 15mm !important;
            z-index: 9999 !important;
            background: white !important;
          }
          @page {
            size: A4;
            margin: 0;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Header Actions */}
      <div className="flex-none p-4 border-b border-border flex justify-between items-center bg-background print:hidden">
        <div className="flex flex-col">
          {isEditing ? (
            <DatePickerHybrid
              value={editData.logDate ?? ""}
              onChange={(v) => setField("logDate", v || "")}
              className="h-8 w-[200px]"
            />
          ) : (
            <h2 className="text-xl font-bold tracking-tight">
              {selectedLog.logDate ?? "-"}
            </h2>
          )}
        </div>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="mr-2 h-4 w-4" />
                {t({ ko: "취소", en: "Cancel" })}
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleSave}
                disabled={updateMutation.isPending}
              >
                <Save className="mr-2 h-4 w-4" />
                {t({ ko: "변경 저장", en: "Save Changes" })}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                <Edit className="mr-2 h-4 w-4" />
                {t({ ko: "편집", en: "Edit" })}
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" />
                {t({ ko: "인쇄", en: "Print" })}
              </Button>
              {pdfUrl ? (
                <a href={pdfUrl} download>
                  <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    {t({ ko: "PDF 다운로드", en: "Download PDF" })}
                  </Button>
                </a>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <Download className="mr-2 h-4 w-4" />
                  {t({ ko: "PDF 다운로드", en: "Download PDF" })}
                </Button>
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t({ ko: "삭제", en: "Delete" })}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 relative print:block print:static print:h-auto print:w-full">
        <ScrollArea
          className="h-full w-full print:block print:static print:h-auto print:overflow-visible"
          id="print-area"
        >
          <div className="p-8 my-6 mx-3 print:mx-auto space-y-6 max-w-[900px] bg-white border border-border/60 shadow-sm rounded-xl print:p-0 print:my-0 print:max-w-none print:w-full print:shadow-none print:border-none print:rounded-none">
            {/* Print Header */}
            <div className="hidden print:flex w-full flex-col items-center justify-center space-y-4 mb-10 border-b-2 border-black pb-8">
              <h1 className="text-3xl font-black tracking-tighter w-full text-center">
                K-AVIATION
              </h1>
              <div className="text-center w-full space-y-1">
                <h2 className="text-2xl font-bold border-y-2 border-black/20 py-2 px-8">
                  DAILY FLIGHT LOG (일일 운항 일지)
                </h2>
                <p className="text-sm font-medium pt-2">
                  Date: {selectedLog.logDate}
                </p>
                <p className="text-xs text-muted-foreground font-mono my-1">
                  ID: {selectedLog.id}
                </p>
              </div>
            </div>

            {/* Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  Created At
                </span>
                <p className="text-sm font-medium">
                  {selectedLog.createdAt
                    ? new Date(selectedLog.createdAt).toLocaleString()
                    : "-"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  Updated At
                </span>
                <p className="text-sm font-medium">
                  {selectedLog.updatedAt
                    ? new Date(selectedLog.updatedAt).toLocaleString()
                    : "-"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  Updated By
                </span>
                <p className="text-sm font-bold text-primary">
                  {selectedLog.updatedBy ?? selectedLog.createdBy ?? "-"}
                </p>
              </div>
            </div>

            <Separator />

            {/* Duty Personnel */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h3 className="font-bold text-lg">
                  {t({
                    ko: "근무자 정보",
                    en: "Duty Personnel",
                  })}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    {t({ ko: "당직 디스패처", en: "Duty Dispatcher" })}
                  </span>
                  {isEditing ? (
                    <Input
                      value={editData.dutyDispatcher ?? ""}
                      onChange={(e) =>
                        setField("dutyDispatcher", e.target.value || undefined)
                      }
                      className="h-8 text-sm"
                    />
                  ) : (
                    <p className="text-sm font-medium">
                      {selectedLog.dutyDispatcher ?? "-"}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    {t({ ko: "당직 매니저", en: "Duty Manager" })}
                  </span>
                  {isEditing ? (
                    <Input
                      value={editData.dutyManager ?? ""}
                      onChange={(e) =>
                        setField("dutyManager", e.target.value || undefined)
                      }
                      className="h-8 text-sm"
                    />
                  ) : (
                    <p className="text-sm font-medium">
                      {selectedLog.dutyManager ?? "-"}
                    </p>
                  )}
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                    {t({ ko: "대기 승무원", en: "Standby Crew" })}
                  </span>
                  {isEditing ? (
                    <Textarea
                      value={editData.standbyCrew ?? ""}
                      onChange={(e) =>
                        setField("standbyCrew", e.target.value || undefined)
                      }
                      className="text-sm min-h-[60px]"
                      placeholder='[{"role":"PIC","name":"이파일럿"}]'
                    />
                  ) : (
                    <p className="text-sm font-medium">
                      {selectedLog.standbyCrew ?? "-"}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <Separator />

            {/* Flight Statistics */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h3 className="font-bold text-lg">
                  {t({ ko: "운항 실적", en: "Flight Statistics" })}
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {(
                  [
                    {
                      label: t({ ko: "총 운항", en: "Total" }),
                      field: "totalFlights" as const,
                    },
                    {
                      label: t({ ko: "완료", en: "Completed" }),
                      field: "completedFlights" as const,
                    },
                    {
                      label: t({ ko: "취소", en: "Cancelled" }),
                      field: "cancelledFlights" as const,
                    },
                    {
                      label: t({ ko: "지연", en: "Delayed" }),
                      field: "delayedFlights" as const,
                    },
                    {
                      label: t({ ko: "비행 시간(h)", en: "Flight Time(h)" }),
                      field: "totalFlightTime" as const,
                    },
                    {
                      label: t({ ko: "총 승객", en: "Total PAX" }),
                      field: "totalPassengers" as const,
                    },
                    {
                      label: t({ ko: "연료 소모(L)", en: "Fuel(L)" }),
                      field: "totalFuelConsumed" as const,
                    },
                  ] as { label: string; field: keyof DailyFlightLogRequest }[]
                ).map(({ label, field }) => (
                  <div
                    key={field}
                    className="p-3 bg-muted/30 rounded-lg border border-border"
                  >
                    <span className="text-xs font-bold text-muted-foreground uppercase block">
                      {label}
                    </span>
                    {isEditing ? (
                      <Input
                        type="number"
                        value={
                          editData[field] != null
                            ? String(editData[field])
                            : ""
                        }
                        onChange={(e) => numField(field, e.target.value)}
                        className="h-7 text-sm mt-1"
                        min={0}
                      />
                    ) : (
                      <p className="text-sm font-semibold mt-1">
                        {selectedLog[field as keyof DailyFlightLog] != null
                          ? String(
                              selectedLog[field as keyof DailyFlightLog]
                            )
                          : "-"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <Separator />

            {/* Weather & Issues */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <CloudSun className="h-5 w-5 text-primary" />
                  <h3 className="font-bold text-lg">
                    {t({ ko: "기상 요약", en: "Weather Summary" })}
                  </h3>
                </div>
                {isEditing ? (
                  <Textarea
                    value={editData.weatherSummary ?? ""}
                    onChange={(e) =>
                      setField("weatherSummary", e.target.value || undefined)
                    }
                    className="text-sm min-h-[120px]"
                  />
                ) : (
                  <div className="p-4 bg-muted/30 rounded-lg border border-border min-h-[80px] text-sm leading-relaxed">
                    {selectedLog.weatherSummary ?? "N/A"}
                  </div>
                )}
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                  <h3 className="font-bold text-lg">
                    {t({ ko: "발생 이슈", en: "Issues" })}
                  </h3>
                </div>
                {isEditing ? (
                  <Textarea
                    value={editData.issues ?? ""}
                    onChange={(e) =>
                      setField("issues", e.target.value || undefined)
                    }
                    className="text-sm min-h-[120px]"
                  />
                ) : (
                  <div className="p-4 bg-destructive/5 rounded-lg border border-destructive/10 min-h-[80px] text-sm leading-relaxed">
                    {selectedLog.issues ?? "N/A"}
                  </div>
                )}
              </section>
            </div>

            {/* NOTAMs */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <h3 className="font-bold text-lg">NOTAM</h3>
              </div>
              {isEditing ? (
                <Textarea
                  value={editData.notamInfo ?? ""}
                  onChange={(e) =>
                    setField("notamInfo", e.target.value || undefined)
                  }
                  className="text-sm min-h-[100px]"
                />
              ) : (
                <div className="p-5 bg-warning/5 rounded-xl border border-warning/20 text-sm leading-relaxed">
                  {selectedLog.notamInfo ?? "N/A"}
                </div>
              )}
            </section>

            {/* Remarks & Handover */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <StickyNote className="h-5 w-5 text-primary" />
                  <h3 className="font-bold text-lg">
                    {t({ ko: "비고", en: "Remarks" })}
                  </h3>
                </div>
                {isEditing ? (
                  <Textarea
                    value={editData.remarks ?? ""}
                    onChange={(e) =>
                      setField("remarks", e.target.value || undefined)
                    }
                    className="text-sm min-h-[100px]"
                  />
                ) : (
                  <div className="p-4 bg-muted/30 rounded-lg border border-border min-h-[80px] text-sm leading-relaxed">
                    {selectedLog.remarks ?? "N/A"}
                  </div>
                )}
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <StickyNote className="h-5 w-5 text-primary" />
                  <h3 className="font-bold text-lg">
                    {t({ ko: "인수인계 메모", en: "Handover Notes" })}
                  </h3>
                </div>
                {isEditing ? (
                  <Textarea
                    value={editData.handoverNotes ?? ""}
                    onChange={(e) =>
                      setField("handoverNotes", e.target.value || undefined)
                    }
                    className="text-sm min-h-[100px]"
                  />
                ) : (
                  <div className="p-4 bg-muted/30 rounded-lg border border-border min-h-[80px] text-sm leading-relaxed">
                    {selectedLog.handoverNotes ?? "N/A"}
                  </div>
                )}
              </section>
            </div>

            {/* Revision History — list 2건 이상일 때만 표시 */}
            {historyQuery.data && historyQuery.data.length > 1 && (
              <>
                <Separator />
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
                              <Badge variant="outline" className="font-mono text-xs">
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
                          {logDate && (
                            <a
                              href={getDocumentFileUrl("daily-flight-log", logDate, doc.version)}
                              target="_blank"
                              rel="noopener noreferrer"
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
              </>
            )}

            {/* Print Signatures */}
            <div className="hidden print:grid grid-cols-3 gap-8 mt-12 pt-12">
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Prepared By</p>
                <div className="h-16 border-b border-black w-full" />
                <p className="text-xs text-muted-foreground">
                  (Dispatcher / Crew)
                </p>
              </div>
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Reviewed By</p>
                <div className="h-16 border-b border-black w-full" />
                <p className="text-xs text-muted-foreground">
                  (Chief Dispatcher / Operations)
                </p>
              </div>
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Approved By</p>
                <div className="h-16 border-b border-black w-full" />
                <p className="text-xs text-muted-foreground">
                  (Director of Flight Ops)
                </p>
              </div>
            </div>

            <div className="hidden print:block text-center pt-10 text-xs text-muted-foreground">
              <p>
                {t({
                  ko: "본 문서는 K-Aviation의 자산이며 대외비로 관리되어야 합니다.",
                  en: "This document is the property of K-Aviation and must be handled as confidential.",
                })}{" "}
                (CONFIDENTIAL - FOR INTERNAL USE ONLY)
              </p>
              <p>© 2026 K-Aviation. All rights reserved.</p>
            </div>
          </div>
        </ScrollArea>
      </div>

      <ConfirmationModal
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title={t({ ko: "일일 운항 일지 삭제", en: "Delete Daily Flight Log" })}
        description={t({
          ko: "정말로 이 운항 일지를 삭제하시겠습니까? 삭제된 데이터는 복구할 수 없습니다.",
          en: "Are you sure you want to delete this flight log? This action cannot be undone.",
        })}
        type="danger"
        confirmText={t({ ko: "삭제하기", en: "Delete" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
