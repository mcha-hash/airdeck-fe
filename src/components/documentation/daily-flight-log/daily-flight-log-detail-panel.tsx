"use client";

import { useState, useEffect } from "react";
import { useDailyFlightLogStore } from "@/store/use-daily-flight-log-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Edit,
  Printer,
  Trash2,
  Clock,
  User,
  Navigation,
  CloudSun,
  AlertTriangle,
  Info,
  ChevronRight,
  Save,
  X,
  Plus,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DailyFlightLog, FlightCrewRoute } from "@/types/documentation";
import { dailyFlightLogSchema, flattenIssues } from "@/lib/form-validation";
import { useLanguage } from "@/components/layout/language-provider";

export function DailyFlightLogDetailPanel() {
  const { selectedLog, deleteLog, updateLog } = useDailyFlightLogStore();
  const { t } = useLanguage();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<DailyFlightLog | null>(null);

  useEffect(() => {
    if (selectedLog) {
      // 외부(store)에서 선택된 항목이 바뀔 때 편집 상태를 새 항목으로 초기화하는 의도적 패턴.
      /* eslint-disable react-hooks/set-state-in-effect */
      setEditData(selectedLog);
      setIsEditing(false);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [selectedLog]);

  if (!selectedLog || !editData) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/5">
        <div className="text-center text-muted-foreground">
          <Info className="mx-auto h-12 w-12 opacity-20 mb-4" />
          <p className="text-sm font-medium">{t({ ko: "선택된 로그 없음", en: "No log selected" })}</p>
          <p className="text-xs">
            {t({ ko: "목록에서 운항 일지를 선택하세요", en: "Select a flight log from the list to view details" })}
          </p>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditData(selectedLog);
    setIsEditing(false);
  };

  const handleSave = () => {
    if (!editData) return;
    const parsed = dailyFlightLogSchema.safeParse(editData);
    if (!parsed.success) {
      const flat = flattenIssues(parsed.error.issues);
      const firstKey = Object.keys(flat)[0];
      toast.error(flat[firstKey] ?? t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
      return;
    }
    updateLog({
      ...editData,
      updatedAt: new Date().toISOString(),
    });
    setIsEditing(false);
    toast.success(t({ ko: "일일 운항 일지가 성공적으로 수정되었습니다.", en: "Daily flight log updated successfully." }));
  };

  const handleDeleteConfirm = () => {
    deleteLog(selectedLog.id);
    toast.success(t({ ko: "일일 운항 일지가 삭제되었습니다.", en: "Daily flight log deleted successfully." }));
  };

  const handleAddCrew = () => {
    if (!editData) return;
    const newCrew: FlightCrewRoute = {
      id: crypto.randomUUID(),
      route: "RKSS -> RKPC",
      pic: "",
      sic: "",
      mechanic: "",
      dispatcher: "",
    };
    setEditData({
      ...editData,
      flightCrews: [...editData.flightCrews, newCrew],
    });
  };

  const handleRemoveCrew = (id: string) => {
    if (!editData) return;
    setEditData({
      ...editData,
      flightCrews: editData.flightCrews.filter((c) => c.id !== id),
    });
  };

  const handleCrewChange = (
    id: string,
    field: keyof FlightCrewRoute,
    value: string,
  ) => {
    if (!editData) return;
    setEditData({
      ...editData,
      flightCrews: editData.flightCrews.map((c) =>
        c.id === id ? { ...c, [field]: value } : c,
      ),
    });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-card/50 print:bg-white print:block print:static print:h-auto print:w-full print:overflow-visible">
      <style jsx global>{`
        @media print {
          /* 1. 최상위 레이아웃 초기화: 부모의 flex 영향을 완전히 제거 */
          html,
          body {
            height: auto !important;
            overflow: visible !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* 2. 현재 컴포넌트의 모든 조상 요소들에 대해 flex 해제 */
          /* 이 부분이 "오른쪽 쏠림" 현상을 해결하는 핵심입니다 */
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

          /* 3. 인쇄 시 불필요한 요소 숨기기 */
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

          /* 4. ScrollArea 컴포넌트 무력화 (일반 div처럼 동작하게 함) */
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

          /* 5. 실제 인쇄 영역 설정 */
          #print-area {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            margin: 0 !important;
            padding: 15mm !important; /* 브라우저 기본 헤더/푸터 제거를 위해 @page margin을 0으로 설정하고 대신 여기서 여백 확보 */
            z-index: 9999 !important;
            background: white !important;
          }

          /* 6. 페이지 및 여백 설정 */
          @page {
            size: A4;
            margin: 0; /* 날짜, URL, 페이지 번호 등 브라우저 기본 헤더/푸터 숨기기 */
          }

          /* 7. 텍스트 및 배경 강제 출력 */
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Header Actions - Hidden on Print */}
      <div className="flex-none p-4 border-b border-border flex justify-between items-center bg-background print:hidden">
        <div className="flex flex-col">
          {isEditing ? (
            <Input
              value={editData.date}
              onChange={(e) =>
                setEditData({ ...editData, date: e.target.value })
              }
              className="h-8 font-bold text-lg w-[200px]"
            />
          ) : (
            <h2 className="text-xl font-bold tracking-tight">
              {selectedLog.date}
            </h2>
          )}
        </div>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="mr-2 h-4 w-4" /> {t({ ko: "취소", en: "Cancel" })}
              </Button>
              <Button variant="default" size="sm" onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" /> {t({ ko: "변경 저장", en: "Save Changes" })}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={handleEdit}>
                <Edit className="mr-2 h-4 w-4" /> {t({ ko: "편집", en: "Edit" })}
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" /> {t({ ko: "인쇄", en: "Print" })}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> {t({ ko: "삭제", en: "Delete" })}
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
          <div className="p-8 my-6 mx-3 print:mx-auto space-y-3 max-w-[900px] bg-white border border-border/60 shadow-sm rounded-xl print:p-0 print:my-0 print:max-w-none print:w-full print:shadow-none print:border-none print:rounded-none">
            {/* Print Only Header */}
            <div className="hidden print:flex w-full flex-col items-center justify-center space-y-4 mb-10 border-b-2 border-black pb-8">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-black tracking-tighter w-full text-center">
                  K-AVIATION
                </h1>
              </div>
              <div className="text-center w-full space-y-1">
                <h2 className="text-2xl font-bold border-y-2 border-black/20 py-2 px-8">
                  DAILY FLIGHT LOG (일일 운항 일지)
                </h2>
                <p className="text-sm font-medium pt-2">
                  Date: {selectedLog.date}
                </p>
                <p className="text-xxs text-muted-foreground font-mono my-1">
                  ID: {selectedLog.id}
                </p>
              </div>
            </div>

            {/* Metadata Section */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 print:grid-cols-3 print:gap-4 print:text-xs">
              <div className="space-y-1">
                <span className="text-xxs font-bold text-muted-foreground uppercase tracking-widest print:text-[8px]">
                  Created At
                </span>
                <p className="text-sm font-medium">
                  {new Date(selectedLog.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xxs font-bold text-muted-foreground uppercase tracking-widest print:text-[8px]">
                  Updated At
                </span>
                <p className="text-sm font-medium">
                  {new Date(selectedLog.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xxs font-bold text-muted-foreground uppercase tracking-widest print:text-[8px]">
                  PIC/Signer
                </span>
                {isEditing ? (
                  <Input
                    value={editData.modifier}
                    onChange={(e) =>
                      setEditData({ ...editData, modifier: e.target.value })
                    }
                    className="h-8 text-sm"
                  />
                ) : (
                  <p className="text-sm font-bold text-primary print:text-black">
                    {selectedLog.modifier}
                  </p>
                )}
              </div>
            </div>

            <Separator className="print:bg-black/50" />

            {/* Duty Personnel Section */}
            <section className="space-y-4 print:space-y-2 ">
              <div className="flex items-center gap-2 print:border-l-4 print:border-black print:pl-2">
                <Clock className="h-5 w-5 text-primary print:hidden" />
                <h3 className="font-bold text-lg print:text-sm print:ml-2">
                  Duty Personnel (근무자)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2 mt-2">
                {[
                  { label: "Morning (아침)", field: "morningDuty" },
                  { label: "Day (낮)", field: "dayDuty" },
                  { label: "Evening (오후/저녁)", field: "eveningDuty" },
                  { label: "Night (밤샘)", field: "nightDuty" },
                ].map((duty, i) => (
                  <div
                    key={i}
                    className="p-3 bg-muted/30 rounded-lg border border-border print:bg-transparent print:border-black/20 print:p-2"
                  >
                    <span className="text-xxs font-bold text-muted-foreground uppercase print:text-[8px]">
                      {duty.label}
                    </span>
                    {isEditing ? (
                      <Input
                        value={
                          editData[duty.field as keyof DailyFlightLog] as string
                        }
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            [duty.field]: e.target.value,
                          })
                        }
                        className="h-8 text-sm mt-1"
                      />
                    ) : (
                      <p className="text-sm font-medium print:text-xs">
                        {
                          selectedLog[
                            duty.field as keyof DailyFlightLog
                          ] as string
                        }
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Flight Crews Section */}
            <section className="space-y-4 print:space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 print:border-l-4 print:border-black print:pl-2">
                  <User className="h-5 w-5 text-primary print:hidden" />
                  <h3 className="font-bold text-lg print:text-sm print:ml-2">
                    Flight Crew & Routes (운항승무원/노선)
                  </h3>
                </div>
                {isEditing && (
                  <Button variant="outline" size="sm" onClick={handleAddCrew}>
                    <Plus className="mr-2 h-4 w-4" /> {t({ ko: "노선 추가", en: "Add Route" })}
                  </Button>
                )}
              </div>
              <div className="space-y-3 print:space-y-2  mt-2">
                {(isEditing
                  ? editData.flightCrews
                  : selectedLog.flightCrews
                ).map((crew, idx) => (
                  <div
                    key={crew.id}
                    className="p-4 bg-muted/20 rounded-xl border border-border/60 print:bg-transparent print:border-black print:p-3 print:rounded-none relative group"
                  >
                    {isEditing && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleRemoveCrew(crew.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                    <div className="flex justify-between items-center mb-3 print:mb-2">
                      <Badge
                        variant="secondary"
                        className="bg-primary/10 text-primary border-primary/20 print:bg-transparent print:text-black print:border-black print:text-[10px]"
                      >
                        Route {idx + 1}
                      </Badge>
                      {isEditing ? (
                        <Input
                          value={crew.route}
                          onChange={(e) =>
                            handleCrewChange(crew.id, "route", e.target.value)
                          }
                          className="h-8 text-sm w-[200px]"
                        />
                      ) : (
                        <span className="text-sm font-bold flex items-center gap-2 print:text-xs">
                          {crew.route.split(" -> ").map((apt, i) => (
                            <span key={i} className="flex items-center gap-1">
                              {i > 0 && (
                                <ChevronRight className="h-3 w-3 text-muted-foreground" />
                              )}
                              {apt}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm print:grid-cols-4 print:gap-2 print:text-[10px]">
                      <div className="print:border-l print:pl-2 print:border-black/20">
                        <span className="text-xxs text-muted-foreground block uppercase font-bold">
                          PIC
                        </span>
                        {isEditing ? (
                          <Input
                            value={crew.pic}
                            onChange={(e) =>
                              handleCrewChange(crew.id, "pic", e.target.value)
                            }
                            className="h-7 text-xs mt-1"
                          />
                        ) : (
                          <span className="font-medium">{crew.pic}</span>
                        )}
                      </div>
                      <div className="print:border-l print:pl-2 print:border-black/20">
                        <span className="text-xxs text-muted-foreground block uppercase font-bold">
                          SIC
                        </span>
                        {isEditing ? (
                          <Input
                            value={crew.sic}
                            onChange={(e) =>
                              handleCrewChange(crew.id, "sic", e.target.value)
                            }
                            className="h-7 text-xs mt-1"
                          />
                        ) : (
                          <span className="font-medium">{crew.sic}</span>
                        )}
                      </div>
                      <div className="print:border-l print:pl-2 print:border-black/20">
                        <span className="text-xxs text-muted-foreground block uppercase font-bold">
                          Mechanic
                        </span>
                        {isEditing ? (
                          <Input
                            value={crew.mechanic || ""}
                            onChange={(e) =>
                              handleCrewChange(
                                crew.id,
                                "mechanic",
                                e.target.value,
                              )
                            }
                            className="h-7 text-xs mt-1"
                          />
                        ) : (
                          <span className="font-medium">
                            {crew.mechanic || "-"}
                          </span>
                        )}
                      </div>
                      <div className="print:border-l print:pl-2 print:border-black/20">
                        <span className="text-xxs text-muted-foreground block uppercase font-bold">
                          Dispatcher
                        </span>
                        {isEditing ? (
                          <Input
                            value={crew.dispatcher || ""}
                            onChange={(e) =>
                              handleCrewChange(
                                crew.id,
                                "dispatcher",
                                e.target.value,
                              )
                            }
                            className="h-7 text-xs mt-1"
                          />
                        ) : (
                          <span className="font-medium">
                            {crew.dispatcher || "-"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Performance & Weather Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 print:gap-4 print:grid-cols-1">
              {/* Performance Section */}
              <section className="space-y-4 print:space-y-2">
                <div className="flex items-center gap-2 print:border-l-4 print:border-black print:pl-2">
                  <Navigation className="h-5 w-5 text-primary print:hidden" />
                  <h3 className="font-bold text-lg print:text-sm print:ml-2">
                    Flight Performance (운항 실적)
                  </h3>
                </div>
                <div className="space-y-3">
                  {[
                    {
                      label: "Regular Routes",
                      field: "regularRoutes",
                      color: "bg-primary/5 border-primary/10",
                    },
                    {
                      label: "Special Notes",
                      field: "specialNotes",
                      color: "bg-accent/5 border-accent/10",
                    },
                    {
                      label: "Training & Evaluation",
                      field: "trainingAndEvaluation",
                      color: "bg-warning/5 border-warning/10",
                    },
                  ].map((perf, i) => (
                    <div key={i} className="space-y-1">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest print:text-[8px]">
                        {perf.label}
                      </span>
                      {isEditing ? (
                        <Textarea
                          value={
                            editData.performance[
                              perf.field as keyof typeof editData.performance
                            ]
                          }
                          onChange={(e) =>
                            setEditData({
                              ...editData,
                              performance: {
                                ...editData.performance,
                                [perf.field]: e.target.value,
                              },
                            })
                          }
                          className="text-sm min-h-[80px]"
                        />
                      ) : (
                        <div
                          className={cn(
                            "p-4 rounded-lg border text-sm leading-relaxed min-h-[80px] print:p-2 print:min-h-0 print:text-[10px] print:bg-transparent print:border-black/20",
                            perf.color,
                          )}
                        >
                          {selectedLog.performance[
                            perf.field as keyof typeof selectedLog.performance
                          ] || "N/A"}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Weather Section */}
              <section className="space-y-4 print:space-y-2">
                <div className="flex items-center gap-2 print:border-l-4 print:border-black print:pl-2">
                  <CloudSun className="h-5 w-5 text-primary print:hidden" />
                  <h3 className="font-bold text-lg print:text-sm print:ml-2">
                    Weather Conditions (기상 현황)
                  </h3>
                </div>
                <div className="space-y-3">
                  {[
                    { label: "Departure", field: "departure" },
                    { label: "Destination", field: "destination" },
                    { label: "En-route", field: "route" },
                  ].map((weather, i) => (
                    <div key={i} className="space-y-1">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest print:text-[8px]">
                        {weather.label} Weather
                      </span>
                      {isEditing ? (
                        <Textarea
                          value={
                            editData.weather[
                              weather.field as keyof typeof editData.weather
                            ]
                          }
                          onChange={(e) =>
                            setEditData({
                              ...editData,
                              weather: {
                                ...editData.weather,
                                [weather.field]: e.target.value,
                              },
                            })
                          }
                          className="text-sm min-h-[80px]"
                        />
                      ) : (
                        <div className="p-4 bg-blue-50/30 dark:bg-blue-950/20 rounded-lg border border-blue-100 dark:border-blue-900 min-h-[80px] text-sm leading-relaxed print:bg-transparent print:border-black/20 print:p-2 print:min-h-0 print:text-[10px]">
                          {
                            selectedLog.weather[
                              weather.field as keyof typeof selectedLog.weather
                            ]
                          }
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* NOTAMs Section */}
            <section className="space-y-4 print:space-y-2">
              <div className="flex items-center gap-2 print:border-l-4 print:border-black print:pl-2">
                <AlertTriangle className="h-5 w-5 text-destructive print:hidden" />
                <h3 className="font-bold text-lg print:text-sm print:ml-2">
                  Special NOTAMs / Remarks
                </h3>
              </div>
              {isEditing ? (
                <Textarea
                  value={editData.notams}
                  onChange={(e) =>
                    setEditData({ ...editData, notams: e.target.value })
                  }
                  className="text-sm min-h-[120px] "
                />
              ) : (
                <div className="p-5 bg-destructive/5 rounded-xl border border-destructive/10 text-sm leading-relaxed print:bg-transparent print:border-black print:p-3 print:text-[10px] print:rounded-none  mt-2">
                  {selectedLog.notams}
                </div>
              )}
            </section>

            {/* Signatures Section - Only on Print */}
            <div className="hidden print:grid grid-cols-3 gap-8 mt-12 pt-12 ">
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Prepared By</p>
                <div className="h-16 border-b border-black w-full mx-auto" />
                <p className="text-[10px] text-muted-foreground">
                  (Dispatcher / Crew)
                </p>
              </div>
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Reviewed By</p>
                <div className="h-16 border-b border-black w-full mx-auto" />
                <p className="text-[10px] text-muted-foreground">
                  (Chief Dispatcher / Operations)
                </p>
              </div>
              <div className="text-center space-y-4">
                <p className="text-xs font-bold uppercase">Approved By</p>
                <div className="h-16 border-b border-black w-full mx-auto" />
                <p className="text-[10px] text-muted-foreground">
                  (Director of Flight Ops)
                </p>
              </div>
            </div>

            {/* Legal Footer - Only on Print */}
            <div className="hidden print:block text-center pt-10 text-[8px] text-muted-foreground">
              <p>
                {t({
                  ko: "본 문서는 K-Aviation의 자산이며 대외비로 관리되어야 합니다.",
                  en: "This document is the property of K-Aviation and must be handled as confidential.",
                })}
                {" "}(CONFIDENTIAL - FOR INTERNAL USE ONLY)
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
        description={t({ ko: "정말로 이 운항 일지를 삭제하시겠습니까? 삭제된 데이터는 복구할 수 없습니다.", en: "Are you sure you want to delete this flight log? This action cannot be undone." })}
        type="danger"
        confirmText={t({ ko: "삭제하기", en: "Delete" })}
        cancelText={t({ ko: "취소", en: "Cancel" })}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
