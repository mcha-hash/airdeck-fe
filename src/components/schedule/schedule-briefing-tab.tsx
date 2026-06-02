"use client";

import * as React from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  AlertTriangle,
  History,
  Download,
  Info,
  Image as ImageIcon,
  X,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useBriefing,
  useScheduleDetail,
  useUpsertBriefing,
  useConfirmBriefing,
  useBriefingVersions,
  type BriefingCreateRequest,
} from "@/services/schedule";
import {
  useDocumentList,
  getDocumentFileUrl,
  useUploadDocument,
} from "@/services/documents";
import { useFlightplan } from "@/services/flightplan";
import { useAircraftDetail } from "@/services/aircraft";
import {
  fetchAirportWeather,
  fetchNotam,
  ENROUTE_WEATHER_STATIONS,
} from "@/services/weather";
import { buildIcaoFplMessage } from "@/lib/flightplan-icao";
import { generateBriefingPdfBlob } from "@/lib/briefing-pdf";
import { safePdfFilename } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import {
  RISK_LEVEL,
  FLEET_STATUS,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";

type LangMap = { ko: string; en: string };

// aircraftStatus 는 FLEET_STATUS 재사용. IN_FLIGHT 포함 4개 옵션 — 브리핑 시점에는 운항 중 케이스도 노출.
const AIRCRAFT_STATUS_KEYS = Object.keys(FLEET_STATUS);

interface Props {
  scheduleId: string;
}

// 신규 필드 3종은 BriefingSheetRequest 에 미포함 (Response 전용).
// BE 스키마 업데이트 이후 BriefingCreateRequest 에 추가 필요 — 현재 UI 표시만 구현.
type ExtraFields = {
  fuelAvailability: boolean;
  aircraftStatus: string;
  heliportStatusSnapshot: string;
};

// 첨부 차트 3종 — 정부 항공기상·NOTAM 사이트에서 수동 캡처한 이미지(data URL).
// BE 미저장(PDF 생성 시에만 사용) → 로컬 state 만 보유.
type ChartImages = {
  sigwx: string;
  windTemp: string;
  notam: string;
};

/** 차트 이미지 업로드 슬롯 — 파일 선택 또는 클립보드 붙여넣기(캡처) → data URL. */
function ChartUploadSlot({
  label,
  href,
  value,
  onChange,
  onClear,
  disabled,
  pasteHint,
}: {
  label: string;
  /** 캡처 출처 사이트 — 라벨 클릭 시 새 탭으로 열림 */
  href: string;
  value: string;
  onChange: (dataUrl: string) => void;
  onClear: () => void;
  disabled?: boolean;
  pasteHint: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const readFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onChange(reader.result);
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="space-y-1.5">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary hover:underline"
      >
        {label}
        <ExternalLink className="h-3 w-3" />
      </a>
      {value ? (
        <div className="relative rounded-md border bg-muted/30 p-1">
          {/* 미리보기 — 캡처 이미지라 next/image 대신 native img */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label}
            className="max-h-32 w-full rounded object-contain"
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-1 top-1 h-6 w-6"
            onClick={onClear}
            disabled={disabled}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onPaste={(e) => {
            const item = Array.from(e.clipboardData.items).find((it) =>
              it.type.startsWith("image/")
            );
            if (item) {
              readFile(item.getAsFile());
              e.preventDefault();
            }
          }}
          disabled={disabled}
          className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:bg-muted/40 disabled:opacity-50"
        >
          <ImageIcon className="h-5 w-5" />
          <span className="text-xs">{pasteHint}</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          readFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function ScheduleBriefingTab({ scheduleId }: Props) {
  const { t } = useLanguage();
  const scheduleDetail = useScheduleDetail(scheduleId);
  const briefingSheetId = scheduleDetail.data?.briefingSheetId;
  const briefingQuery = useBriefing(scheduleId);
  const upsertMutation = useUpsertBriefing(scheduleId, briefingSheetId);
  const confirmMutation = useConfirmBriefing(scheduleId);

  // Briefing 문서 이력 — /documents/briefing-sheet/{scheduleId}/list (revision DESC).
  const historyQuery = useDocumentList("briefing-sheet", scheduleId);
  // Briefing 버전 이력 — GET /api/v1/briefing-sheets/{scheduleId}/versions (최신순)
  const versionsQuery = useBriefingVersions(scheduleId);

  // FPL 요약 + ATS FPL 전문 — PDF §1 운항 정보 섹션용 (내부 도메인)
  const fplQuery = useFlightplan(scheduleId);
  // 항공기 마스터 — ICAO Item 9 기종(aircraftModel) lookup
  const aircraftQuery = useAircraftDetail(scheduleDetail.data?.aircraftId);

  // PDF 미리보기·업로드 — /documents/briefing-sheet (scheduleId key)
  const uploadMutation = useUploadDocument("briefing-sheet");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  // 업로드 파일명 suffix — 기존 문서 수 + 1
  const nextPdfIndex = (historyQuery.data?.length ?? 0) + 1;

  const [form, setForm] = React.useState<BriefingCreateRequest>({});
  const [hydrated, setHydrated] = React.useState(false);

  // 신규 필드 로컬 상태 — BriefingSheetRequest 업데이트 전까지 저장 API 미연동.
  const [extra, setExtra] = React.useState<ExtraFields>({
    fuelAvailability: false,
    aircraftStatus: "",
    heliportStatusSnapshot: "",
  });

  // 첨부 차트 — PDF 임베드 전용(BE 미저장). 수동 캡처 이미지 data URL.
  const [charts, setCharts] = React.useState<ChartImages>({
    sigwx: "",
    windTemp: "",
    notam: "",
  });

  // 기존 브리핑 응답으로 폼 초기화 (1회만 — 사용자 편집 덮어쓰기 방지).
  React.useEffect(() => {
    if (briefingQuery.data && !hydrated) {
      const b = briefingQuery.data;
      setForm({
        riskAssessment: b.riskAssessment,
        crewBriefing: b.crewBriefing,
        passengerBriefing: b.passengerBriefing,
        specialInstructions: b.specialInstructions,
        riskLevel: b.riskLevel,
      });
      // Response 필드에서 신규 필드 초기화.
      setExtra({
        fuelAvailability: b.fuelAvailability ?? false,
        aircraftStatus: b.aircraftStatus ?? "",
        heliportStatusSnapshot: b.heliportStatusSnapshot ?? "",
      });
      setHydrated(true);
    }
  }, [briefingQuery.data, hydrated]);

  const update = <K extends keyof BriefingCreateRequest>(
    key: K,
    value: BriefingCreateRequest[K]
  ) => {
    setForm((prev: BriefingCreateRequest) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      await upsertMutation.mutateAsync(form);
      toast.success(
        t({ ko: "브리핑이 저장되었습니다.", en: "Briefing saved." })
      );
    } catch (err) {
      toast.error(
        t({ ko: "브리핑 저장 실패", en: "Failed to save briefing" })
      );
      console.error(err);
    }
  };

  const handleConfirm = async () => {
    const briefingId = briefingQuery.data?.id;
    if (!briefingId) return;
    try {
      await confirmMutation.mutateAsync(briefingId);
      toast.success(
        t({ ko: "브리핑이 확정되었습니다.", en: "Briefing confirmed." })
      );
    } catch (err) {
      toast.error(
        t({ ko: "브리핑 확정 실패", en: "Failed to confirm briefing" })
      );
      console.error(err);
    }
  };

  if (briefingQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const existing = briefingQuery.data;
  const isExisting = !!existing?.id;
  // picConfirmed=true 면 PIC 확정 완료 (BE: confirm-pic endpoint 기준)
  const isApproved = !!existing?.picConfirmed;

  return (
    <div className="space-y-4" data-testid="schedule-briefing-tab">
      {/* 메타 카드 — 기존 브리핑이 있을 때만 */}
      {isExisting && (
        <div className="space-y-1.5 rounded-md border border-border bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-foreground">
              {existing?.briefingNo ?? "-"}
            </span>
            {isApproved ? (
              <Badge
                variant="outline"
                className="border-green-500/20 bg-green-500/10 text-green-600 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
              >
                <CheckCircle2 className="mr-1 h-3 w-3" />
                {t({ ko: "PIC 확정", en: "PIC Confirmed" })}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-yellow-500/20 bg-yellow-500/10 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
              >
                <AlertTriangle className="mr-1 h-3 w-3" />
                {t({ ko: "초안", en: "Draft" })}
              </Badge>
            )}
            {existing?.riskLevel && (
              <Badge
                variant="outline"
                className={cn(
                  "font-mono",
                  getStatusConfig(RISK_LEVEL, existing.riskLevel).color,
                )}
              >
                {existing.riskLevel}
              </Badge>
            )}
          </div>
          {existing?.briefedBy && (
            <p className="text-muted-foreground">
              {t({ ko: "작성자", en: "Briefed by" })}: {existing.briefedBy}
              {existing.briefedAt && ` · ${existing.briefedAt}`}
            </p>
          )}
          {existing?.picId && isApproved && (
            <p className="text-muted-foreground">
              {t({ ko: "PIC 확인", en: "PIC" })}: {existing.picId}
            </p>
          )}
        </div>
      )}

      {/* 폼 — briefingType 필드는 BE 스키마에서 제거됨(2026-05-18 sync). RiskLevel 만 잔존. */}
      <BriefingField
        label={{ ko: "위험 등급", en: "Risk Level" }}
        options={Object.keys(RISK_LEVEL)}
        value={form.riskLevel ?? ""}
        onChange={(v) => update("riskLevel", v || undefined)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "위험 평가", en: "Risk Assessment" }}
        placeholder={{
          ko: "기상/지형/장비/인적 요인 등",
          en: "Weather, terrain, equipment, human factors...",
        }}
        rows={3}
        value={form.riskAssessment ?? ""}
        onChange={(v) => update("riskAssessment", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "승무원 브리핑", en: "Crew Briefing" }}
        rows={3}
        value={form.crewBriefing ?? ""}
        onChange={(v) => update("crewBriefing", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "승객 브리핑", en: "Passenger Briefing" }}
        rows={3}
        value={form.passengerBriefing ?? ""}
        onChange={(v) => update("passengerBriefing", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "특이사항", en: "Special Instructions" }}
        rows={2}
        value={form.specialInstructions ?? ""}
        onChange={(v) => update("specialInstructions", v)}
        disabled={isApproved}
      />

      {/* 신규 필드 — 운항 상태 (BriefingSheetRequest 미포함, BE 업데이트 대기 중) */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-ops-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          {t({ ko: "운항 상태", en: "Operational Status" })}
          <Badge variant="outline" className="text-xs font-mono text-muted-foreground">
            {t({ ko: "저장 예정", en: "pending BE" })}
          </Badge>
        </h3>
        {/* 연료 가용성 — boolean → Checkbox */}
        <div className="flex items-center gap-2">
          <Checkbox
            id="briefing-fuel-availability"
            checked={extra.fuelAvailability}
            onCheckedChange={(checked) =>
              setExtra((prev) => ({ ...prev, fuelAvailability: checked === true }))
            }
            disabled={isApproved}
          />
          <Label
            htmlFor="briefing-fuel-availability"
            className="text-xs font-medium text-foreground cursor-pointer"
          >
            {t({ ko: "연료 가용", en: "Fuel Available" })}
          </Label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {/* 항공기 상태 — enum → Select */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "항공기 상태", en: "Aircraft Status" })}
            </Label>
            <Select
              value={extra.aircraftStatus}
              onValueChange={(v) =>
                setExtra((prev) => ({ ...prev, aircraftStatus: v }))
              }
              disabled={isApproved}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder={t({ ko: "선택", en: "Select" })} />
              </SelectTrigger>
              <SelectContent>
                {AIRCRAFT_STATUS_KEYS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {statusLabel(t, FLEET_STATUS[k].label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* 헬리포트 상태 — 자유 텍스트 → Input */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "헬리포트 상태", en: "Heliport Status" })}
            </Label>
            <Input
              value={extra.heliportStatusSnapshot}
              onChange={(e) =>
                setExtra((prev) => ({
                  ...prev,
                  heliportStatusSnapshot: e.target.value,
                }))
              }
              placeholder={t({
                ko: "예: 정상 운영 / 야간 조명 점검 중",
                en: "e.g. Normal / Night lighting under maintenance",
              })}
              disabled={isApproved}
              className="h-9 text-sm"
            />
          </div>
        </div>
      </div>

      {/* 첨부 차트 — SIGWX/wind·temp/NOTAM 수동 캡처 이미지 (PDF 임베드 전용) */}
      <div
        className="rounded-lg border bg-card p-4 space-y-3"
        data-testid="briefing-charts-section"
      >
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-primary" />
          {t({ ko: "차트 첨부", en: "Chart Attachments" })}
          <Badge
            variant="outline"
            className="text-xs font-mono text-muted-foreground"
          >
            {t({ ko: "PDF 임베드", en: "PDF embed" })}
          </Badge>
        </h3>
        <p className="text-xs text-muted-foreground">
          {t({
            ko: "정부 항공기상·NOTAM 사이트에서 캡처한 이미지를 첨부하면 PDF에 포함됩니다. 저장되지 않고 PDF 생성 시에만 사용됩니다.",
            en: "Capture charts from government weather/NOTAM sites and attach them here to embed in the PDF. Not stored — used only when generating the PDF.",
          })}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ChartUploadSlot
            label={t({ ko: "저고도 SIGWX 예보", en: "Low-Level SIGWX" })}
            href="https://global.amo.go.kr/forecast/sigwx-altitude.do"
            value={charts.sigwx}
            onChange={(dataUrl) =>
              setCharts((prev) => ({ ...prev, sigwx: dataUrl }))
            }
            onClear={() => setCharts((prev) => ({ ...prev, sigwx: "" }))}
            disabled={isApproved}
            pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
          />
          <ChartUploadSlot
            label={t({ ko: "한반도 바람·기온", en: "Wind / Temp" })}
            href="https://global.amo.go.kr/weatherMap/detail-wind-temp.do"
            value={charts.windTemp}
            onChange={(dataUrl) =>
              setCharts((prev) => ({ ...prev, windTemp: dataUrl }))
            }
            onClear={() => setCharts((prev) => ({ ...prev, windTemp: "" }))}
            disabled={isApproved}
            pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
          />
          <ChartUploadSlot
            label={t({ ko: "NOTAM 지도", en: "NOTAM Map" })}
            href="https://aim.koca.go.kr/xNotam/index.do?type=map&language=ko_KR"
            value={charts.notam}
            onChange={(dataUrl) =>
              setCharts((prev) => ({ ...prev, notam: dataUrl }))
            }
            onClear={() => setCharts((prev) => ({ ...prev, notam: "" }))}
            disabled={isApproved}
            pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
          />
        </div>
      </div>

      {/* 액션 */}
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPreviewOpen(true)}
          data-testid="briefing-preview-button"
        >
          <FileText className="mr-1 h-4 w-4" />
          {t({ ko: "PDF 미리보기", en: "PDF Preview" })}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSave}
          disabled={upsertMutation.isPending || isApproved}
          data-testid="briefing-save-button"
        >
          {upsertMutation.isPending ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-1 h-4 w-4" />
          )}
          {t({ ko: "브리핑 저장", en: "Save Briefing" })}
        </Button>
        {isExisting && !isApproved && (
          <Button
            type="button"
            size="sm"
            onClick={handleConfirm}
            disabled={confirmMutation.isPending}
            data-testid="briefing-confirm-button"
          >
            {confirmMutation.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-1 h-4 w-4" />
            )}
            {t({ ko: "브리핑 확정", en: "Confirm Briefing" })}
          </Button>
        )}
      </div>

      {/* 시스템 / 메타 카드 — briefedBy/briefedAt/approvedBy/weatherCacheId */}
      {isExisting && (
        <div className="rounded-lg border bg-card p-4 space-y-2" data-testid="briefing-meta-card">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Info className="h-4 w-4 text-muted-foreground" />
            {t({ ko: "시스템 정보", en: "System Info" })}
          </h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {existing?.briefedBy && (
              <>
                <dt className="text-muted-foreground">
                  {t({ ko: "브리핑 실시자", en: "Briefed By" })}
                </dt>
                <dd className="text-foreground">
                  {existing.briefedBy}
                  {existing.briefedAt && (
                    <span className="text-muted-foreground ml-1 font-mono">
                      · {existing.briefedAt}
                    </span>
                  )}
                </dd>
              </>
            )}
            {existing?.approvedBy && (
              <>
                <dt className="text-muted-foreground">
                  {t({ ko: "승인자", en: "Approved By" })}
                </dt>
                <dd className="text-foreground">{existing.approvedBy}</dd>
              </>
            )}
            {existing?.weatherCacheId && (
              <>
                <dt className="text-muted-foreground">
                  {t({ ko: "기상 캐시 ID", en: "Weather Cache ID" })}
                </dt>
                <dd className="font-mono text-xs text-muted-foreground truncate">
                  {existing.weatherCacheId}
                </dd>
              </>
            )}
          </dl>
        </div>
      )}

      {/* Briefing 문서 이력 — /documents/briefing-sheet/{scheduleId}/list */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-history-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          {t({ ko: "이력", en: "Revision History" })}
          {historyQuery.data && historyQuery.data.length > 0 && (
            <Badge variant="outline" className="text-xs font-mono">
              {historyQuery.data.length}
            </Badge>
          )}
        </h3>
        {historyQuery.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : historyQuery.isError ? (
          <p className="text-xs text-destructive">
            {t({ ko: "이력을 불러오지 못했습니다.", en: "Failed to load history." })}
          </p>
        ) : !historyQuery.data || historyQuery.data.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t({ ko: "이력이 없습니다.", en: "No history." })}
          </p>
        ) : (
          <div className="space-y-1.5">
            {historyQuery.data.map((doc) => (
              <div
                key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                data-testid={`briefing-history-row-${doc.version ?? doc.id}`}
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
                  href={getDocumentFileUrl("briefing-sheet", scheduleId, doc.version)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                  title={t({ ko: "다운로드", en: "Download" })}
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Briefing 버전 이력 — GET /api/v1/briefing-sheets/{scheduleId}/versions */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-versions-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          {t({ ko: "이력 (Revision History)", en: "Revision History" })}
          {versionsQuery.data && versionsQuery.data.length > 0 && (
            <Badge variant="outline" className="text-xs font-mono">
              {versionsQuery.data.length}
            </Badge>
          )}
        </h3>
        {versionsQuery.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : !versionsQuery.data || versionsQuery.data.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t({ ko: "이력이 없습니다.", en: "No history." })}
          </p>
        ) : (
          <div className="space-y-1.5">
            {versionsQuery.data.map((b) => (
              <div
                key={`${b.id ?? ""}-${b.createdAt ?? 0}`}
                className="flex items-center gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                data-testid={`briefing-version-row-${b.id}`}
              >
                {/* PIC 확정 여부 아이콘 */}
                {b.picConfirmed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 flex-none" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-yellow-500 dark:text-yellow-400 flex-none" />
                )}
                <span className="text-muted-foreground flex-1 min-w-0 truncate">
                  {b.briefedBy ?? "-"}
                </span>
                {/* 위험등급 배지 */}
                {b.riskLevel && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-xs flex-none",
                      getStatusConfig(RISK_LEVEL, b.riskLevel).color,
                    )}
                  >
                    {b.riskLevel}
                  </Badge>
                )}
                <span className="font-mono text-muted-foreground flex-none">
                  {b.createdAt ? b.createdAt.slice(0, 10) : "-"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 브리핑 시트 PDF 미리보기 통합 다이얼로그 — 공용 PdfPreviewDialog 사용 */}
      <PdfPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t({ ko: "브리핑 시트 PDF 미리보기", en: "Briefing Sheet PDF Preview" })}
        description={t({
          ko: "현재 브리핑 내용으로 자동 생성된 PDF 입니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
          en: "Auto-generated from current briefing. Preview, then download or upload directly to BE.",
        })}
        generateBlob={async () => {
          const sched = scheduleDetail.data;
          const fpl = fplQuery.data;
          const depHeli = sched?.departureHeliportId;
          const arrHeli = sched?.arrivalHeliportId;

          // 기상 조회 대상 — 출발 · 도착 · 항로 고정 공항(서로 중복 제외).
          const wxStations: { icao: string; label?: string }[] = [];
          const pushStation = (
            icao: string | null | undefined,
            label?: string,
          ) => {
            if (!icao || wxStations.some((s) => s.icao === icao)) return;
            wxStations.push({ icao, label });
          };
          pushStation(depHeli);
          pushStation(arrHeli);
          for (const s of ENROUTE_WEATHER_STATIONS) pushStation(s.icao, s.label);

          // 기상(METAR/TAF)·NOTAM 외부 API 병렬 조회 — 실패해도 PDF 는 "-" 로 생성.
          const [weather, notamRes] = await Promise.all([
            Promise.all(
              wxStations.map(async (s) => {
                const [metar, taf] = await Promise.all([
                  fetchAirportWeather(s.icao, "METAR").catch(() => null),
                  fetchAirportWeather(s.icao, "TAF").catch(() => null),
                ]);
                return {
                  icaoCode: s.icao,
                  label: s.label,
                  metar: metar?.rawText,
                  taf: taf?.rawText,
                };
              }),
            ),
            depHeli ? fetchNotam(depHeli).catch(() => null) : null,
          ]);

          const notams = (notamRes?.notams ?? [])
            .filter((n): n is NonNullable<typeof n> => Boolean(n))
            .map((n) => ({
              notamId: n.notamId,
              text: n.text,
              effectiveFrom: n.effectiveFrom,
              effectiveTo: n.effectiveTo,
            }));

          // ATS FPL 전문(raw ICAO Doc4444) — FPL 데이터 + schedule + 항공기 모델 조립
          const fplMessage = buildIcaoFplMessage({
            callsign: sched?.callsign,
            flightRules: fpl?.flightRules,
            flightType: fpl?.flightType,
            aircraftModel: aircraftQuery.data?.aircraftModel,
            departureAerodrome: fpl?.departureAerodrome ?? depHeli,
            departureTime: fpl?.departureTime,
            cruisingSpeed: fpl?.cruisingSpeed,
            cruisingLevel: fpl?.cruisingLevel,
            route: fpl?.route,
            destinationAerodrome: fpl?.destinationAerodrome ?? arrHeli,
            totalEet: fpl?.totalEet,
            alternateAerodrome: fpl?.alternateAerodrome,
            secondAlternate: fpl?.secondAlternate,
            dof: fpl?.dof ?? sched?.flightDate,
            operator: fpl?.operator,
            regMark: fpl?.regMark ?? sched?.aircraftId,
            selcalCode: fpl?.selcalCode,
            departureAlternate: fpl?.departureAlternate,
            otherInfo: fpl?.otherInfo,
            endurance: fpl?.endurance,
            personsOnBoard: fpl?.personsOnBoard,
            emergencyEquipment: fpl?.emergencyEquipment,
            pilotInCommand: fpl?.pilotInCommand,
            supplementaryInfo: fpl?.supplementaryInfo,
          });
          const fplTitle =
            [sched?.callsign, sched?.routeDescription]
              .filter(Boolean)
              .join(" ") || undefined;

          // 첨부 차트 — 업로드된 것만 (라벨 + data URL)
          const chartList = [
            {
              label: t({ ko: "저고도 SIGWX 예보", en: "Low-Level SIGWX" }),
              dataUrl: charts.sigwx,
            },
            {
              label: t({ ko: "한반도 바람·기온", en: "Wind / Temp" }),
              dataUrl: charts.windTemp,
            },
            {
              label: t({ ko: "NOTAM 지도", en: "NOTAM Map" }),
              dataUrl: charts.notam,
            },
          ].filter((c) => c.dataUrl);

          return generateBriefingPdfBlob({
            schedule: {
              scheduleNo: sched?.scheduleNo,
              flightDate: sched?.flightDate,
              aircraftId: sched?.aircraftId,
              departureHeliportId: depHeli,
              arrivalHeliportId: arrHeli,
            },
            briefing: {
              briefingNo: existing?.briefingNo,
              riskLevel: form.riskLevel,
              riskAssessment: form.riskAssessment,
              crewBriefing: form.crewBriefing,
              passengerBriefing: form.passengerBriefing,
              specialInstructions: form.specialInstructions,
              weatherInfo: existing?.weatherInfo,
              notamInfo: existing?.notamInfo,
              routeInfo: existing?.routeInfo,
              fuelAvailability: extra.fuelAvailability,
              aircraftStatus: extra.aircraftStatus,
              heliportStatusSnapshot: extra.heliportStatusSnapshot,
              briefedBy: existing?.briefedBy,
              briefedAt: existing?.briefedAt,
              picId: existing?.picId,
              picConfirmed: existing?.picConfirmed,
              approvedBy: existing?.approvedBy,
            },
            fpl: {
              callsign: sched?.callsign,
              flightRules: fpl?.flightRules,
              route: fpl?.route,
              cruisingSpeed: fpl?.cruisingSpeed,
              cruisingLevel: fpl?.cruisingLevel,
              departureTime: fpl?.departureTime,
              totalEet: fpl?.totalEet,
              pic: fpl?.pilotInCommand,
              personsOnBoard: fpl?.personsOnBoard,
            },
            weather,
            notams,
            charts: chartList,
            fplMessage,
            fplTitle,
          });
        }}
        filename={safePdfFilename({
          prefix: "BRIEFING",
          scheduleNo: scheduleDetail.data?.scheduleNo,
          flightDate: scheduleDetail.data?.flightDate ?? "",
          suffix: nextPdfIndex,
        })}
        onUpload={async (file) => {
          try {
            await uploadMutation.mutateAsync({ key: scheduleId, file });
            toast.success(
              t({ ko: `${file.name} 업로드 완료`, en: `Uploaded ${file.name}` })
            );
            setPreviewOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" })
            );
            console.error(err);
          }
        }}
        uploadPending={uploadMutation.isPending}
        canUpload={!!scheduleId}
        uploadDisabledTitle={t({
          ko: "스케줄 저장 후 업로드 가능",
          en: "Save schedule before uploading",
        })}
        testIdPrefix="briefing-preview"
      />
    </div>
  );
}

function BriefingField({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: LangMap;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="h-9 text-sm">
          <SelectValue placeholder="-" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function BriefingTextarea({
  label,
  placeholder,
  rows,
  value,
  onChange,
  disabled,
}: {
  label: LangMap;
  placeholder?: LangMap;
  rows: number;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <Textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ? t(placeholder) : undefined}
        disabled={disabled}
        className="text-sm"
      />
    </div>
  );
}
