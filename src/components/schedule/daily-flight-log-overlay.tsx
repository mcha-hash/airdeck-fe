"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Loader2,
  ClipboardList,
  Users,
  BarChart3,
  CloudSun,
  AlertTriangle,
  StickyNote,
  X,
  Save,
  FileText,
  ChevronDown,
  Download,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useCreateDailyFlightLog,
  useUpdateDailyFlightLog,
  serializeStandbyCrew,
  parseStandbyCrew,
  parseDispatcherShifts,
  serializeDispatcherShifts,
  parseFlightCrewRoster,
  serializeFlightCrewRoster,
  type DailyFlightLog,
  type DailyFlightLogRequest,
  type DispatcherShift,
  type FlightCrewRosterEntry,
} from "@/services/daily-flight-log";
import { type Schedule } from "@/services/schedule";
import { computeDelay, ON_TIME_THRESHOLD_MIN } from "@/lib/schedule-delay";
import {
  useUploadDocument,
  useDocumentList,
  getDocumentFileUrl,
} from "@/services/documents";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
// PDF 생성기는 무거워서 동적 import — /schedule 최초 청크에서 분리한다.
// safePdfFilename 은 가벼운 유틸이라 원본 모듈(@/lib/pdf-utils)에서 정적으로 가져온다.
import { safePdfFilename } from "@/lib/pdf-utils";
import { L } from "@/lib/i18n/common";

interface DailyFlightLogOverlayProps {
  mode: "view" | "create";
  log: DailyFlightLog | null;
  date: string | null;
  schedules: Schedule[];
  onClose: () => void;
}

// ─── 집계 ────────────────────────────────────────────────────────────────────
const norm = (s?: string) => (s ?? "").toUpperCase().replace(/-/g, "_");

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
    const worst = [depDelay, arrDelay].filter((d): d is number => d !== null);
    const isDelayed =
      s.delayYn === true || worst.some((d) => d > ON_TIME_THRESHOLD_MIN);
    if (isDelayed) delayed += 1;
    flightTime += s.flightTimeMinutes ?? 0;
    passengers += s.passengerCount ?? 0;
    fuel += s.fuelConsumed ?? 0;
  }
  return { total: schedules.length, completed, cancelled, delayed, flightTime, passengers, fuel };
}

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
    departureWeather: log.departureWeather,
    enrouteDestWeather: log.enrouteDestWeather,
    issues: log.issues,
    regularRouteNotes: log.regularRouteNotes,
    trainingCheckNotes: log.trainingCheckNotes,
    charterNotes: log.charterNotes,
    remarks: log.remarks,
    dutyDispatcher: log.dutyDispatcher,
    dutyManager: log.dutyManager,
    standbyCrew: parseStandbyCrew(log.standbyCrew),
    notamInfo: log.notamInfo,
    handoverNotes: log.handoverNotes,
  };
  // dispatcherShifts/flightCrewRoster 는 행 편집기(별도 배열 state)에서 다룬다.
  // weatherSummary 는 deprecated — departureWeather/enrouteDestWeather 로 대체.
}

// ─── 공통 집계 셀 ──────────────────────────────────────────────────────────
function StatCell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold font-mono text-foreground mt-0.5">
        {value}
      </div>
    </div>
  );
}

// ─── 교대조 행 편집기 ─────────────────────────────────────────────────────
function DispatcherShiftsEditor({
  rows,
  onChange,
  t,
}: {
  rows: DispatcherShift[];
  onChange: (rows: DispatcherShift[]) => void;
  t: TFn;
}) {
  const update = (i: number, key: keyof DispatcherShift, v: string) =>
    onChange(rows.map((r, idx) => (idx === i ? { ...r, [key]: v } : r)));
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t("schedule.daily-flight-log-overlay.dispatcherShifts")}
      </Label>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              value={r.shift}
              onChange={(e) => update(i, "shift", e.target.value)}
              className="h-8 w-20 text-sm"
              placeholder={t("schedule.daily-flight-log-overlay.shift")}
            />
            <Input
              value={r.timeRange}
              onChange={(e) => update(i, "timeRange", e.target.value)}
              className="h-8 w-32 text-sm font-mono"
              placeholder="0730~1630"
            />
            <Input
              value={r.name}
              onChange={(e) => update(i, "name", e.target.value)}
              className="h-8 flex-1 text-sm"
              placeholder={t("schedule.daily-flight-log-overlay.name")}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 flex-none text-muted-foreground"
              onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
              aria-label={t("schedule.daily-flight-log-overlay.removeRow")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 text-xs"
        onClick={() => onChange([...rows, { shift: "", timeRange: "", name: "" }])}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        {t("schedule.daily-flight-log-overlay.addShift")}
      </Button>
    </div>
  );
}

// ─── 편조 행 편집기 ───────────────────────────────────────────────────────
function FlightCrewRosterEditor({
  rows,
  onChange,
  t,
}: {
  rows: FlightCrewRosterEntry[];
  onChange: (rows: FlightCrewRosterEntry[]) => void;
  t: TFn;
}) {
  const update = (i: number, key: keyof FlightCrewRosterEntry, v: string) =>
    onChange(rows.map((r, idx) => (idx === i ? { ...r, [key]: v } : r)));
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t("schedule.daily-flight-log-overlay.flightCrewRoster")}
      </Label>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              value={r.category}
              onChange={(e) => update(i, "category", e.target.value)}
              className="h-8 w-32 text-sm"
              placeholder={t("schedule.daily-flight-log-overlay.category")}
            />
            <Input
              value={r.crew}
              onChange={(e) => update(i, "crew", e.target.value)}
              className="h-8 flex-1 text-sm"
              placeholder={t("schedule.daily-flight-log-overlay.crew")}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 flex-none text-muted-foreground"
              onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
              aria-label={t("schedule.daily-flight-log-overlay.removeRow")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 text-xs"
        onClick={() => onChange([...rows, { category: "", crew: "" }])}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        {t("schedule.daily-flight-log-overlay.addRoster")}
      </Button>
    </div>
  );
}

// ─── 메인 오버레이 ──────────────────────────────────────────────────────────
export function DailyFlightLogOverlay({
  mode,
  log,
  date,
  schedules,
  onClose,
}: DailyFlightLogOverlayProps) {
  const { t } = useLanguage();
  const router = useRouter();

  // ESC 키 닫기
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const displayDate = mode === "view" ? (log?.logDate ?? "-") : (date ?? "-");
  const isView = mode === "view";

  return (
    <div className="flex flex-col h-full bg-background">
      {/* 헤더 */}
      <div className="flex-none border-b px-4 py-3 flex items-center gap-2">
        <ClipboardList className="h-4 w-4 text-primary shrink-0" />
        <span className="font-semibold text-sm">
          {t("schedule.daily-flight-log-overlay.dailyFlightLog")}
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          {displayDate}
        </span>
        {isView && log && (
          <Badge
            variant="outline"
            className="h-5 text-xs bg-success/10 text-success border-success/20" // 작성됨 상태 → success
          >
            {t("schedule.daily-flight-log-overlay.recorded")}
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-1">
          {isView && log && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      log.logDate
                        ? `/documentation/daily-flight-log?date=${encodeURIComponent(log.logDate)}`
                        : "/documentation/daily-flight-log",
                    )
                  }
                  className="rounded p-1 hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={t("schedule.daily-flight-log-overlay.openInDocumentation")}
                  data-testid="daily-flight-log-overlay-open-full-page"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t("schedule.daily-flight-log-overlay.openInDocumentation")}
              </TooltipContent>
            </Tooltip>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("schedule.daily-flight-log-overlay.close")}
            data-testid="daily-flight-log-overlay-close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 본문 */}
      {isView ? (
        <ViewForm log={log} t={t} />
      ) : (
        <CreateForm date={date} schedules={schedules} onClose={onClose} t={t} />
      )}
    </div>
  );
}

// ─── View 폼 ────────────────────────────────────────────────────────────────
function ViewForm({
  log,
  t,
}: {
  log: DailyFlightLog | null;
  t: TFn;
}) {
  const [pdfOpen, setPdfOpen] = React.useState(false);
  const [editData, setEditData] = React.useState<DailyFlightLogRequest | null>(null);
  const [shifts, setShifts] = React.useState<DispatcherShift[]>([]);
  const [roster, setRoster] = React.useState<FlightCrewRosterEntry[]>([]);

  const logId = log?.id ?? "";
  const logDate = log?.logDate ?? null;

  const updateMutation = useUpdateDailyFlightLog(logId);
  const uploadMutation = useUploadDocument("daily-flight-log");
  const historyQuery = useDocumentList("daily-flight-log", logDate);

  React.useEffect(() => {
    if (log) {
      setEditData(toRequest(log));
      setShifts(parseDispatcherShifts(log.dispatcherShifts));
      setRoster(parseFlightCrewRoster(log.flightCrewRoster));
    }
  }, [log]);

  if (!log || !editData) return null;

  const documents = historyQuery.data ?? [];

  const set = <K extends keyof DailyFlightLogRequest>(
    key: K,
    value: DailyFlightLogRequest[K],
  ) => {
    setEditData((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async () => {
    try {
      await updateMutation.mutateAsync({
        ...editData,
        standbyCrew: serializeStandbyCrew(editData.standbyCrew),
        dispatcherShifts: serializeDispatcherShifts(shifts),
        flightCrewRoster: serializeFlightCrewRoster(roster),
      });
      toast.success(
        t("schedule.daily-flight-log-overlay.dailyFlightLogSaved"),
      );
    } catch {
      // apiClient 가 toast 처리
    }
  };

  const num = (v?: number) => (v != null ? v : "-");

  return (
    <>
      {/* 액션바 */}
      <div className="flex-none border-b pb-2 pt-2 px-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-sm"
            onClick={handleSave}
            disabled={updateMutation.isPending}
            data-testid="daily-flight-log-overlay-save-button"
          >
            {updateMutation.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1 h-4 w-4" />
            )}
            {t("schedule.daily-flight-log-overlay.save")}
          </Button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-sm gap-1.5"
                disabled={documents.length === 0 && !historyQuery.isPending}
                data-testid="daily-flight-log-overlay-pdf-popover-trigger"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {historyQuery.isPending
                    ? t("schedule.daily-flight-log-overlay.loadingPdfs")
                    : `PDF (${documents.length})`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-2 space-y-1"
              align="end"
              data-testid="daily-flight-log-overlay-pdf-popover-content"
            >
              {historyQuery.isPending ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t(L.loading)}
                </p>
              ) : historyQuery.isError ? (
                <p className="text-xs text-destructive px-2 py-1">
                  {t("schedule.daily-flight-log-overlay.failedToLoadHistory")}
                </p>
              ) : documents.length === 0 ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t("schedule.daily-flight-log-overlay.noAttachedPdfs")}
                </p>
              ) : (
                documents.map((doc) => (
                  <div
                    key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                    className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                    data-testid={`daily-flight-log-file-row-${doc.version ?? doc.id}`}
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
                    <a
                      href={getDocumentFileUrl(
                        "daily-flight-log",
                        log.logDate ?? "",
                        doc.version,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                      title={t(L.download)}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))
              )}
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            size="sm"
            className="h-8 text-sm"
            onClick={() => setPdfOpen(true)}
            data-testid="daily-flight-log-overlay-preview-pdf-button"
          >
            <FileText className="mr-1 h-4 w-4" />
            {t("schedule.daily-flight-log-overlay.previewPdf")}
          </Button>
        </div>
      </div>

      {/* 스크롤 본문 */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-4 p-4">
          {/* 1. 근무자 */}
          <section className="rounded-lg border bg-card p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.dutyPersonnel")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.dutyDispatcher")}
                </Label>
                <Input
                  value={editData.dutyDispatcher ?? ""}
                  onChange={(e) => set("dutyDispatcher", e.target.value)}
                  className="h-9 text-sm"
                  data-testid="daily-flight-log-overlay-duty-dispatcher"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.dutyManager")}
                </Label>
                <Input
                  value={editData.dutyManager ?? ""}
                  onChange={(e) => set("dutyManager", e.target.value)}
                  className="h-9 text-sm"
                  data-testid="daily-flight-log-overlay-duty-manager"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.standbyCrew")}
              </Label>
              <Textarea
                value={editData.standbyCrew ?? ""}
                onChange={(e) => set("standbyCrew", e.target.value)}
                className="text-sm resize-none"
                rows={2}
                data-testid="daily-flight-log-overlay-standby-crew"
              />
            </div>
            <DispatcherShiftsEditor rows={shifts} onChange={setShifts} t={t} />
            <FlightCrewRosterEditor rows={roster} onChange={setRoster} t={t} />
          </section>

          {/* 2. 운항 실적 */}
          <section className="rounded-lg border bg-card p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.flightStatistics")}
            </h4>
            <div className="grid grid-cols-4 gap-2">
              <StatCell label={t("schedule.daily-flight-log-overlay.total")} value={num(log.totalFlights)} />
              <StatCell label={t("schedule.daily-flight-log-overlay.completed")} value={num(log.completedFlights)} />
              <StatCell label={t("schedule.daily-flight-log-overlay.cancelled")} value={num(log.cancelledFlights)} />
              <StatCell label={t("schedule.daily-flight-log-overlay.delayed")} value={num(log.delayedFlights)} />
              <StatCell
                label={t("schedule.daily-flight-log-overlay.flightTime")}
                value={
                  <span>
                    {num(log.totalFlightTime)}
                    {log.totalFlightTime != null && (
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">m</span>
                    )}
                  </span>
                }
              />
              <StatCell label={t("schedule.daily-flight-log-overlay.pax")} value={num(log.totalPassengers)} />
              <StatCell
                label={t("schedule.daily-flight-log-overlay.fuel")}
                value={
                  <span>
                    {num(log.totalFuelConsumed)}
                    {log.totalFuelConsumed != null && (
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">kg</span>
                    )}
                  </span>
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.regularRoutes")}
                </Label>
                <Textarea
                  value={editData.regularRouteNotes ?? ""}
                  onChange={(e) => set("regularRouteNotes", e.target.value)}
                  className="text-sm resize-none"
                  rows={2}
                  data-testid="daily-flight-log-overlay-regular-route-notes"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.trainingCheck")}
                </Label>
                <Textarea
                  value={editData.trainingCheckNotes ?? ""}
                  onChange={(e) => set("trainingCheckNotes", e.target.value)}
                  className="text-sm resize-none"
                  rows={2}
                  data-testid="daily-flight-log-overlay-training-check-notes"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.charter")}
                </Label>
                <Textarea
                  value={editData.charterNotes ?? ""}
                  onChange={(e) => set("charterNotes", e.target.value)}
                  className="text-sm resize-none"
                  rows={2}
                  data-testid="daily-flight-log-overlay-charter-notes"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.otherNotes")}
              </Label>
              <Textarea
                value={editData.issues ?? ""}
                onChange={(e) => set("issues", e.target.value)}
                className="text-sm resize-none"
                rows={3}
                data-testid="daily-flight-log-overlay-issues"
              />
            </div>
          </section>

          {/* 3. 기상 */}
          <section className="rounded-lg border bg-card p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CloudSun className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.weather")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.departure")}
                </Label>
                <Textarea
                  value={editData.departureWeather ?? ""}
                  onChange={(e) => set("departureWeather", e.target.value)}
                  className="text-sm resize-none"
                  rows={4}
                  data-testid="daily-flight-log-overlay-departure-weather"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.enrouteDestination")}
                </Label>
                <Textarea
                  value={editData.enrouteDestWeather ?? ""}
                  onChange={(e) => set("enrouteDestWeather", e.target.value)}
                  className="text-sm resize-none"
                  rows={4}
                  data-testid="daily-flight-log-overlay-enroute-dest-weather"
                />
              </div>
            </div>
          </section>

          {/* 4. NOTAM */}
          <section className="rounded-lg border p-4 space-y-3 bg-card">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-primary" />
              NOTAM
            </h4>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.notamInfo")}
              </Label>
              <Textarea
                value={editData.notamInfo ?? ""}
                onChange={(e) => set("notamInfo", e.target.value)}
                className="text-sm resize-none"
                rows={4}
                data-testid="daily-flight-log-overlay-notam-info"
              />
            </div>
          </section>

          {/* 5. 비고 / 인수인계 */}
          <section className="rounded-lg border bg-card p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.remarksHandover")}
            </h4>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.remarks")}
              </Label>
              <Textarea
                value={editData.remarks ?? ""}
                onChange={(e) => set("remarks", e.target.value)}
                className="text-sm resize-none"
                rows={3}
                data-testid="daily-flight-log-overlay-remarks"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.handoverNotes")}
              </Label>
              <Textarea
                value={editData.handoverNotes ?? ""}
                onChange={(e) => set("handoverNotes", e.target.value)}
                className="text-sm resize-none"
                rows={3}
                data-testid="daily-flight-log-overlay-handover-notes"
              />
            </div>
          </section>
        </div>
      </ScrollArea>

      <PdfPreviewDialog
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={t("schedule.daily-flight-log-overlay.dailyFlightLogPdf")}
        generateBlob={async () => {
          const { generateDailyFlightLogPdfBlob } = await import(
            "@/lib/daily-flight-log-pdf"
          );
          return generateDailyFlightLogPdfBlob({
            log: {
              ...log,
              ...editData,
              dispatcherShifts: serializeDispatcherShifts(shifts),
              flightCrewRoster: serializeFlightCrewRoster(roster),
            },
            version: documents.length + 1,
          });
        }}
        filename={safePdfFilename({
          prefix: "DFL",
          flightDate: log.logDate,
          suffix: documents.length + 1,
        })}
        onUpload={async (file) => {
          await uploadMutation.mutateAsync({ key: log.logDate ?? "", file });
          toast.success(
            t("schedule.daily-flight-log-overlay.pdfUploadedSuccessfully"),
          );
        }}
        uploadPending={uploadMutation.isPending}
        testIdPrefix="daily-flight-log-overlay-pdf"
      />
    </>
  );
}

// ─── Create 폼 ───────────────────────────────────────────────────────────────
function CreateForm({
  date,
  schedules,
  onClose,
  t,
}: {
  date: string | null;
  schedules: Schedule[];
  onClose: () => void;
  t: TFn;
}) {
  const createMutation = useCreateDailyFlightLog();

  const [dutyDispatcher, setDutyDispatcher] = React.useState("");
  const [dutyManager, setDutyManager] = React.useState("");
  const [standbyCrew, setStandbyCrew] = React.useState("");
  const [shifts, setShifts] = React.useState<DispatcherShift[]>([]);
  const [roster, setRoster] = React.useState<FlightCrewRosterEntry[]>([]);
  const [issues, setIssues] = React.useState("");
  const [regularRouteNotes, setRegularRouteNotes] = React.useState("");
  const [trainingCheckNotes, setTrainingCheckNotes] = React.useState("");
  const [charterNotes, setCharterNotes] = React.useState("");
  const [departureWeather, setDepartureWeather] = React.useState("");
  const [enrouteDestWeather, setEnrouteDestWeather] = React.useState("");
  const [notamInfo, setNotamInfo] = React.useState("");
  const [remarks, setRemarks] = React.useState("");
  const [handoverNotes, setHandoverNotes] = React.useState("");

  // date 변경 시 입력 초기화
  React.useEffect(() => {
    setDutyDispatcher("");
    setDutyManager("");
    setStandbyCrew("");
    setShifts([]);
    setRoster([]);
    setIssues("");
    setRegularRouteNotes("");
    setTrainingCheckNotes("");
    setCharterNotes("");
    setDepartureWeather("");
    setEnrouteDestWeather("");
    setNotamInfo("");
    setRemarks("");
    setHandoverNotes("");
  }, [date]);

  const stats = aggregate(schedules);

  const handleCreate = async () => {
    if (!date) return;
    try {
      await createMutation.mutateAsync({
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
        dispatcherShifts: serializeDispatcherShifts(shifts),
        flightCrewRoster: serializeFlightCrewRoster(roster),
        issues: issues || undefined,
        regularRouteNotes: regularRouteNotes || undefined,
        trainingCheckNotes: trainingCheckNotes || undefined,
        charterNotes: charterNotes || undefined,
        departureWeather: departureWeather || undefined,
        enrouteDestWeather: enrouteDestWeather || undefined,
        notamInfo: notamInfo || undefined,
        remarks: remarks || undefined,
        handoverNotes: handoverNotes || undefined,
      });
      toast.success(
        t("schedule.daily-flight-log-overlay.dailyFlightLogCreated"),
      );
      onClose();
    } catch (err) {
      console.error("[createDailyFlightLog] failed", err);
    }
  };

  return (
    <>
      {/* 스크롤 본문 */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-4 p-4">

          {/* 1. 근무자 */}
          <section className="rounded-lg border p-3 space-y-3 bg-card">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.dutyPersonnel")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.dutyDispatcher")}
                </Label>
                <Input
                  value={dutyDispatcher}
                  onChange={(e) => setDutyDispatcher(e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.dutyManager")}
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
                {t("schedule.daily-flight-log-overlay.standbyCrew")}
              </Label>
              <Textarea
                value={standbyCrew}
                onChange={(e) => setStandbyCrew(e.target.value)}
                className="text-sm min-h-[60px] resize-none"
                placeholder={t("schedule.daily-flight-log-overlay.standbyCrewInfoOptional")}
              />
            </div>
            <DispatcherShiftsEditor rows={shifts} onChange={setShifts} t={t} />
            <FlightCrewRosterEditor rows={roster} onChange={setRoster} t={t} />
          </section>

          {/* 2. 운항 실적 */}
          <section className="rounded-lg border p-3 space-y-3 bg-card">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.flightStatistics")}
            </h4>
            <div className="grid grid-cols-4 gap-2">
              <StatCell label={t("schedule.daily-flight-log-overlay.total")} value={stats.total} />
              <StatCell label={t("schedule.daily-flight-log-overlay.completed")} value={stats.completed} />
              <StatCell label={t("schedule.daily-flight-log-overlay.cancelled")} value={stats.cancelled} />
              <StatCell label={t("schedule.daily-flight-log-overlay.delayed")} value={stats.delayed} />
              <StatCell
                label={t("schedule.daily-flight-log-overlay.flightTime")}
                value={
                  <span>
                    {stats.flightTime}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">m</span>
                  </span>
                }
              />
              <StatCell
                label={t("schedule.daily-flight-log-overlay.pax")}
                value={
                  <span>
                    {stats.passengers}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">
                      {t("schedule.daily-flight-log-overlay.pax_2")}
                    </span>
                  </span>
                }
              />
              <StatCell
                label={t("schedule.daily-flight-log-overlay.fuel")}
                value={
                  <span>
                    {stats.fuel}
                    <span className="text-xs font-normal text-muted-foreground ml-0.5">kg</span>
                  </span>
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.regularRoutes")}
                </Label>
                <Textarea
                  value={regularRouteNotes}
                  onChange={(e) => setRegularRouteNotes(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder={t("schedule.daily-flight-log-overlay.eGNormalOptional")}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.trainingCheck")}
                </Label>
                <Textarea
                  value={trainingCheckNotes}
                  onChange={(e) => setTrainingCheckNotes(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder="NIL"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.charter")}
                </Label>
                <Textarea
                  value={charterNotes}
                  onChange={(e) => setCharterNotes(e.target.value)}
                  className="text-sm min-h-[60px] resize-none"
                  placeholder="NIL"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.otherNotes")}
              </Label>
              <Textarea
                value={issues}
                onChange={(e) => setIssues(e.target.value)}
                className="text-sm min-h-[60px] resize-none"
                placeholder={t("schedule.daily-flight-log-overlay.issuesOccurredOptional")}
              />
            </div>
          </section>

          {/* 3. 기상 */}
          <section className="rounded-lg border p-3 space-y-3 bg-card">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CloudSun className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.weather")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.departure")}
                </Label>
                <Textarea
                  value={departureWeather}
                  onChange={(e) => setDepartureWeather(e.target.value)}
                  className="text-sm min-h-[72px] resize-none"
                  placeholder={t("schedule.daily-flight-log-overlay.departureWeatherOptional")}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("schedule.daily-flight-log-overlay.enrouteDestination")}
                </Label>
                <Textarea
                  value={enrouteDestWeather}
                  onChange={(e) => setEnrouteDestWeather(e.target.value)}
                  className="text-sm min-h-[72px] resize-none"
                  placeholder={t("schedule.daily-flight-log-overlay.enrouteDestWeatherOptional")}
                />
              </div>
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
                {t("schedule.daily-flight-log-overlay.notamInfo")}
              </Label>
              <Textarea
                value={notamInfo}
                onChange={(e) => setNotamInfo(e.target.value)}
                className="text-sm min-h-[72px] resize-none"
                placeholder={t("schedule.daily-flight-log-overlay.notamDetailsOptional")}
              />
            </div>
          </section>

          {/* 5. 비고 / 인수인계 */}
          <section className="rounded-lg border p-3 space-y-3 bg-card">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-primary" />
              {t("schedule.daily-flight-log-overlay.remarksHandover")}
            </h4>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.remarks")}
              </Label>
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="text-sm min-h-[60px] resize-none"
                placeholder={t("schedule.daily-flight-log-overlay.remarksOptional")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("schedule.daily-flight-log-overlay.handoverNotes")}
              </Label>
              <Textarea
                value={handoverNotes}
                onChange={(e) => setHandoverNotes(e.target.value)}
                className="text-sm min-h-[60px] resize-none"
                placeholder={t("schedule.daily-flight-log-overlay.handoverNotesOptional")}
              />
            </div>
          </section>

        </div>
      </ScrollArea>

      {/* 하단 푸터 */}
      <div className="flex-none border-t px-4 py-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={createMutation.isPending}
        >
          {t(L.cancel)}
        </Button>
        <Button
          type="button"
          onClick={handleCreate}
          disabled={createMutation.isPending || !date}
          data-testid="daily-flight-log-overlay-create-confirm"
        >
          {createMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t("schedule.daily-flight-log-overlay.creating")}
            </>
          ) : (
            t("schedule.daily-flight-log-overlay.create")
          )}
        </Button>
      </div>
    </>
  );
}
