"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2,
  ClipboardList,
  Users,
  BarChart3,
  CloudSun,
  AlertTriangle,
  StickyNote,
} from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useCreateDailyFlightLog,
  serializeStandbyCrew,
  type DailyFlightLog,
  type DailyFlightLogRequest,
} from "@/services/daily-flight-log";
import { type Schedule } from "@/services/schedule";
import { computeDelay, ON_TIME_THRESHOLD_MIN } from "@/lib/schedule-delay";

interface DailyFlightLogCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 생성 대상 날짜 (YYYY-MM-DD) */
  date: string | null;
  /** 해당 날짜의 스케줄들 — 집계 자동 계산 소스 */
  schedules: Schedule[];
  /** 생성 성공 콜백 (생성된 로그 전달) */
  onCreated?: (log: DailyFlightLog) => void;
}

const norm = (s?: string) => (s ?? "").toUpperCase().replace(/-/g, "_");

// 해당 날짜 스케줄에서 운항일지 집계 산출.
function aggregate(schedules: Schedule[]) {
  let completed = 0;
  let cancelled = 0;
  let delayed = 0;
  let flightTime = 0;
  let passengers = 0;
  let fuel = 0;
  for (const s of schedules) {
    const status = norm(s.status);
    if (status === "FINISHED") completed += 1;
    if (status === "CANCELED") cancelled += 1;
    const depDelay = computeDelay(s.etd, s.atd);
    const arrDelay = computeDelay(s.eta, s.ata);
    const worst = [depDelay, arrDelay].filter(
      (d): d is number => d !== null
    );
    const isDelayed =
      s.delayYn === true ||
      worst.some((d) => d > ON_TIME_THRESHOLD_MIN);
    if (isDelayed) delayed += 1;
    flightTime += s.flightTimeMinutes ?? 0;
    passengers += s.passengerCount ?? 0;
    fuel += s.fuelConsumed ?? 0;
  }
  return {
    total: schedules.length,
    completed,
    cancelled,
    delayed,
    flightTime,
    passengers,
    fuel,
  };
}

export function DailyFlightLogCreateDialog({
  open,
  onOpenChange,
  date,
  schedules,
  onCreated,
}: DailyFlightLogCreateDialogProps) {
  const { t } = useLanguage();
  const createMutation = useCreateDailyFlightLog();

  const [dutyDispatcher, setDutyDispatcher] = React.useState("");
  const [dutyManager, setDutyManager] = React.useState("");
  const [standbyCrew, setStandbyCrew] = React.useState("");
  const [issues, setIssues] = React.useState("");
  const [weatherSummary, setWeatherSummary] = React.useState("");
  const [notamInfo, setNotamInfo] = React.useState("");
  const [remarks, setRemarks] = React.useState("");
  const [handoverNotes, setHandoverNotes] = React.useState("");

  // 다이얼로그가 열릴 때마다 입력 초기화 (날짜 전환 대비).
  React.useEffect(() => {
    if (open) {
      setDutyDispatcher("");
      setDutyManager("");
      setStandbyCrew("");
      setIssues("");
      setWeatherSummary("");
      setNotamInfo("");
      setRemarks("");
      setHandoverNotes("");
    }
  }, [open, date]);

  const stats = aggregate(schedules);

  const handleCreate = async () => {
    if (!date) return;
    const body: DailyFlightLogRequest = {
      logDate: date,
      totalFlights: stats.total,
      completedFlights: stats.completed,
      cancelledFlights: stats.cancelled,
      delayedFlights: stats.delayed,
      totalFlightTime: stats.flightTime || undefined,
      totalPassengers: stats.passengers || undefined,
      totalFuelConsumed: stats.fuel || undefined,
      dutyDispatcher: dutyDispatcher || undefined,
      dutyManager: dutyManager || undefined,
      standbyCrew: serializeStandbyCrew(standbyCrew),
      issues: issues || undefined,
      weatherSummary: weatherSummary || undefined,
      notamInfo: notamInfo || undefined,
      remarks: remarks || undefined,
      handoverNotes: handoverNotes || undefined,
    };
    try {
      const created = await createMutation.mutateAsync(body);
      toast.success(
        t({ ko: "운항일지가 생성되었습니다.", en: "Daily flight log created." })
      );
      onOpenChange(false);
      onCreated?.(created);
    } catch (err) {
      console.error("[createDailyFlightLog] failed", err);
    }
  };

  // 집계 미리보기 셀
  const stat = (label: string, value: React.ReactNode) => (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold font-mono text-foreground mt-0.5">
        {value}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A4 세로 비율(폭 210mm) + 고정 높이 90vh → flex 컨테이너 높이 확정으로 내부 ScrollArea 스크롤 안정화.
          베이스 DialogContent 의 grid·sm:max-w-lg 를 flex·w-[210mm] 로 override (twMerge 가 dedup). */}
      <DialogContent className="flex flex-col w-[210mm] max-w-[95vw] sm:max-w-[95vw] h-[90vh] bg-popover text-popover-foreground border dark:border-white/15 shadow-lg dark:shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
        <DialogHeader className="flex-none">
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            {t({ ko: "운항일지 생성", en: "Create Daily Flight Log" })}
            <span className="font-mono text-sm font-normal text-muted-foreground">
              {date ?? "-"}
            </span>
          </DialogTitle>
          <DialogDescription>
            {t({
              ko: "해당 날짜의 운항 집계를 확인하고 생성합니다. 세부 내용은 생성 후 운항일지에서 편집할 수 있습니다.",
              en: "Review the day's aggregated stats and create. Details can be edited in the log afterward.",
            })}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-4 py-1">

            {/* 1. 근무자 */}
            <section className="rounded-lg border p-3 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t({ ko: "근무자", en: "Duty Personnel" })}
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "당직 디스패처", en: "Duty Dispatcher" })}
                  </Label>
                  <Input
                    value={dutyDispatcher}
                    onChange={(e) => setDutyDispatcher(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "당직 매니저", en: "Duty Manager" })}
                  </Label>
                  <Input
                    value={dutyManager}
                    onChange={(e) => setDutyManager(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "대기 승무원", en: "Standby Crew" })}
                </Label>
                <Textarea
                  value={standbyCrew}
                  onChange={(e) => setStandbyCrew(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder={t({
                    ko: "대기 승무원 정보 (선택)",
                    en: "Standby crew info (optional)",
                  })}
                />
              </div>
            </section>

            {/* 2. 운항 실적 */}
            <section className="rounded-lg border p-3 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                {t({ ko: "운항 실적", en: "Flight Statistics" })}
              </h4>
              <div className="grid grid-cols-4 gap-2">
                {stat(t({ ko: "총 편수", en: "Total" }), stats.total)}
                {stat(t({ ko: "완료", en: "Completed" }), stats.completed)}
                {stat(t({ ko: "취소", en: "Cancelled" }), stats.cancelled)}
                {stat(t({ ko: "지연", en: "Delayed" }), stats.delayed)}
                {stat(
                  t({ ko: "비행시간", en: "Flight Time" }),
                  <span>
                    {stats.flightTime}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">m</span>
                  </span>
                )}
                {stat(
                  t({ ko: "승객", en: "Pax" }),
                  <span>
                    {stats.passengers}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">
                      {t({ ko: "명", en: "pax" })}
                    </span>
                  </span>
                )}
                {stat(
                  t({ ko: "연료", en: "Fuel" }),
                  <span>
                    {stats.fuel}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">kg</span>
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "발생 특이사항", en: "Issues" })}
                </Label>
                <Textarea
                  value={issues}
                  onChange={(e) => setIssues(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder={t({
                    ko: "발생한 특이사항 (선택)",
                    en: "Issues occurred (optional)",
                  })}
                />
              </div>
            </section>

            {/* 3. 기상 */}
            <section className="rounded-lg border p-3 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <CloudSun className="h-4 w-4 text-primary" />
                {t({ ko: "기상", en: "Weather" })}
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "기상 요약", en: "Weather Summary" })}
                </Label>
                <Textarea
                  value={weatherSummary}
                  onChange={(e) => setWeatherSummary(e.target.value)}
                  className="text-sm min-h-[72px] resize-none"
                  placeholder={t({
                    ko: "기상 요약 (선택)",
                    en: "Weather summary (optional)",
                  })}
                />
              </div>
            </section>

            {/* 4. NOTAM */}
            <section className="rounded-lg border p-3 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-primary" />
                NOTAM
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "NOTAM 정보", en: "NOTAM Info" })}
                </Label>
                <Textarea
                  value={notamInfo}
                  onChange={(e) => setNotamInfo(e.target.value)}
                  className="text-sm min-h-[72px] resize-none"
                  placeholder={t({
                    ko: "NOTAM 내용 (선택)",
                    en: "NOTAM details (optional)",
                  })}
                />
              </div>
            </section>

            {/* 5. 비고/인수인계 */}
            <section className="rounded-lg border p-3 space-y-3 bg-card">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-primary" />
                {t({ ko: "비고 / 인수인계", en: "Remarks / Handover" })}
              </h4>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "비고", en: "Remarks" })}
                </Label>
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder={t({
                    ko: "비고 (선택)",
                    en: "Remarks (optional)",
                  })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "인수인계 메모", en: "Handover Notes" })}
                </Label>
                <Textarea
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder={t({
                    ko: "인수인계 메모 (선택)",
                    en: "Handover notes (optional)",
                  })}
                />
              </div>
            </section>

          </div>
        </ScrollArea>

        <DialogFooter className="flex-none">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={createMutation.isPending}
          >
            {t({ ko: "취소", en: "Cancel" })}
          </Button>
          <Button
            type="button"
            onClick={handleCreate}
            disabled={createMutation.isPending || !date}
            data-testid="create-daily-flight-log-confirm"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t({ ko: "생성 중…", en: "Creating…" })}
              </>
            ) : (
              t({ ko: "생성", en: "Create" })
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
