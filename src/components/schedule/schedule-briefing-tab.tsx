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
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import {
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
  fetchAipNotam,
  ENROUTE_WEATHER_STATIONS,
} from "@/services/weather";
import {
  inForceNotams,
  isNotamActive,
  notamActiveWindow,
  summarizeAipNotam,
} from "@/lib/notam-geo";
import { buildIcaoFplMessage } from "@/lib/flightplan-icao";
import { safePdfFilename } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import {
  RISK_LEVEL,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";

type LangMap = { ko: string; en: string };

interface Props {
  scheduleId: string;
}

// BE BriefingSheetRequest.riskLevel enum = LOW/MEDIUM/HIGH (CRITICAL 미지원).
// RISK_LEVEL 상수엔 CRITICAL 도 있으나 배지 표시용 — 입력 드롭다운은 BE 가 받는 3종으로 제한.
const BRIEFING_RISK_LEVELS = ["LOW", "MEDIUM", "HIGH"] as const;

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
  const { t } = useLanguage();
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
            className="max-h-40 w-full rounded object-contain"
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-1 top-1 h-6 w-6"
            onClick={onClear}
            disabled={disabled}
            aria-label={t({ ko: "차트 삭제", en: "Remove chart" })}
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
          className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:bg-muted/40 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
  const confirmMutation = useConfirmBriefing(scheduleId);

  // Briefing 데이터 버전 이력 — 헤더 버전 Select(데이터 수) source (FPL/W&B 컨벤션).
  const versionsQuery = useBriefingVersions(scheduleId);
  // Briefing PDF 문서 이력 — 헤더 PDF popover(PDF 수) source.
  const historyQuery = useDocumentList("briefing-sheet", scheduleId);

  // FPL 요약 + ATS FPL 전문 — PDF §1 운항 정보 섹션용 (내부 도메인)
  const fplQuery = useFlightplan(scheduleId);
  // 항공기 마스터 — ICAO Item 9 기종(aircraftModel) lookup
  const aircraftQuery = useAircraftDetail(scheduleDetail.data?.aircraftId);

  // PDF 미리보기·업로드 — /documents/briefing-sheet (scheduleId key)
  const uploadMutation = useUploadDocument("briefing-sheet");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  // 업로드 파일명 suffix — 기존 문서 수 + 1
  const nextPdfIndex = (historyQuery.data?.length ?? 0) + 1;

  // 헤더 버전 Select 에서 선택한 version (없으면 latest fallback)
  const [selectedVersion, setSelectedVersion] = React.useState<
    number | undefined
  >(undefined);

  // BE 가 version DESC 정렬을 보장하지만 안전망 차원에서 클라이언트에서도 정렬.
  // version 이 0/undefined 면 배열 순서(BE 최신순) 기반으로 재부여 (FPL/W&B 동일 패턴).
  const sortedVersions = React.useMemo(() => {
    const arr = versionsQuery.data ?? [];
    if (arr.length === 0) return [];
    const allValid = arr.every(
      (r) => typeof r.version === "number" && r.version > 0,
    );
    if (allValid) {
      return [...arr].sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    }
    return arr.map((r, i) => ({ ...r, version: arr.length - i }));
  }, [versionsQuery.data]);

  const latestVersion = sortedVersions[0]?.version;
  const validSelected =
    typeof selectedVersion === "number" && selectedVersion > 0
      ? selectedVersion
      : undefined;
  const effectiveVersion = validSelected ?? latestVersion;

  // 선택된 (또는 latest) 브리핑 row — 폼 hydrate + 메타/PDF source.
  const existing = React.useMemo(
    () =>
      effectiveVersion !== undefined
        ? sortedVersions.find((r) => r.version === effectiveVersion)
        : undefined,
    [sortedVersions, effectiveVersion],
  );

  // briefing-sheets 리소스는 전부 scheduleId 키 (PUT /briefing-sheets/{scheduleId}).
  // 존재(versions 비어있지 않음)하면 PUT, 아니면 POST. 이전 briefingSheetId(FK) PUT 은 404 원인.
  const existingBriefingId = sortedVersions.length > 0 ? scheduleId : undefined;
  const upsertMutation = useUpsertBriefing(scheduleId, existingBriefingId);

  const [form, setForm] = React.useState<BriefingCreateRequest>({});
  // 사용자가 폼을 편집 중인지 — true 면 BE refetch 가 form 을 덮지 않음.
  const [dirty, setDirty] = React.useState(false);
  // BE hydration 완료 여부 — true 가 된 후에만 폼 섹션 마운트(Radix Select race 방지).
  const [formHydrated, setFormHydrated] = React.useState(false);
  // 명시적 version 전환 플래그 — dirty 가드 우회용 (FPL 패턴).
  const versionSwitchRef = React.useRef<number | null>(null);

  // 첨부 차트 — PDF 임베드 전용(BE 미저장). 수동 캡처 이미지 data URL.
  const [charts, setCharts] = React.useState<ChartImages>({
    sigwx: "",
    windTemp: "",
    notam: "",
  });

  // scheduleId 변경 시 폼·상태 즉시 리셋 — 이전 스케줄 데이터 누수 방지.
  React.useEffect(() => {
    setForm({});
    setDirty(false);
    setFormHydrated(false);
    setSelectedVersion(undefined);
    versionSwitchRef.current = null;
  }, [scheduleId]);

  // 선택 version 의 브리핑으로 폼 hydrate. 편집 중(dirty)이면 덮지 않음 — 명시적 version 전환은 우회.
  React.useEffect(() => {
    if (versionsQuery.isPending) return;
    const isVersionSwitch = versionSwitchRef.current !== null;
    if (dirty && !isVersionSwitch) return;
    if (existing) {
      setForm({
        riskAssessment: existing.riskAssessment,
        crewBriefing: existing.crewBriefing,
        passengerBriefing: existing.passengerBriefing,
        specialInstructions: existing.specialInstructions,
        riskLevel: existing.riskLevel,
      });
    } else {
      setForm({});
    }
    versionSwitchRef.current = null;
    setFormHydrated(true);
  }, [
    versionsQuery.dataUpdatedAt,
    versionsQuery.isPending,
    existing,
    dirty,
    scheduleId,
  ]);

  // Save 후 새 버전 생기면 latest 로 자동 전환 (W&B 패턴).
  const prevLatestRef = React.useRef<number | undefined>(latestVersion);
  React.useEffect(() => {
    if (latestVersion === undefined) return;
    const prev = prevLatestRef.current;
    if (prev !== undefined && latestVersion > prev) {
      setSelectedVersion(latestVersion);
    }
    prevLatestRef.current = latestVersion;
  }, [latestVersion]);

  const update = <K extends keyof BriefingCreateRequest>(
    key: K,
    value: BriefingCreateRequest[K]
  ) => {
    setDirty(true);
    setForm((prev: BriefingCreateRequest) => ({ ...prev, [key]: value }));
  };

  // 이력 Select 에서 version 선택 — 해당 version 으로 폼 재-hydrate (편집 중이면 경고).
  function handleVersionClick(targetVersion: number) {
    if (effectiveVersion === targetVersion) return;
    if (dirty) {
      toast.warning(
        t({
          ko: "편집 중인 내용이 있어 다른 버전을 볼 수 없습니다. 저장하거나 변경을 취소하세요.",
          en: "You have unsaved changes. Save or discard before switching versions.",
        }),
      );
      return;
    }
    versionSwitchRef.current = targetVersion;
    setSelectedVersion(targetVersion);
    setFormHydrated(false);
  }

  const handleSave = async () => {
    try {
      await upsertMutation.mutateAsync(form);
      setDirty(false);
      // 저장 후 latest 추적 — versions refetch 로 새 latest 가 잡히면 prevLatestRef effect 가 전환.
      setSelectedVersion(undefined);
      versionSwitchRef.current = -1;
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
    // confirm-pic — 현재 보고 있는 version 을 확정.
    // version 미지정 시 BE 가 최신을 확정하므로, 옛 버전을 보는 중이면 effectiveVersion 필수.
    if (!existing?.id) return;
    try {
      await confirmMutation.mutateAsync(effectiveVersion);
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

  const isExisting = !!existing?.id;
  // picConfirmed — PIC 확정 여부. 표시 전용(상태 배지 + Confirm 버튼 노출 제어)이며
  // 폼 편집·저장은 막지 않는다. 확정 후 수정 시 저장하면 새 unconfirmed 버전이 생성된다.
  const isApproved = !!existing?.picConfirmed;
  const documents = historyQuery.data ?? [];

  return (
    <div className="relative" data-testid="schedule-briefing-tab">
      {/* 상단 sticky 액션 헤더 — FPL/W&B 탭 컨벤션 그대로 적용 */}
      <div
        className={cn(
          "sticky top-0 z-20 flex items-center justify-between gap-2 flex-wrap",
          "py-3 px-1 border-b border-border",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        )}
        data-testid="briefing-action-bar"
      >
        {/* 좌측: 버전 Select + Save + 확정 — 편집 흐름의 primary 액션 */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Briefing 데이터 버전 선택 — useBriefingVersions 결과 사용 */}
          <Select
            value={
              effectiveVersion !== undefined
                ? String(effectiveVersion)
                : "__none__"
            }
            onValueChange={(v) => {
              if (v === "__none__") return;
              handleVersionClick(Number(v));
            }}
            disabled={
              versionsQuery.isPending ||
              versionsQuery.isError ||
              !versionsQuery.data ||
              versionsQuery.data.length === 0
            }
          >
            <SelectTrigger
              className="h-8 text-sm w-auto min-w-[180px] max-w-[260px]"
              data-testid="briefing-version-select-trigger"
            >
              <History className="mr-1.5 h-3.5 w-3.5 text-muted-foreground flex-none" />
              <SelectValue
                placeholder={
                  versionsQuery.isPending
                    ? t({ ko: "불러오는 중...", en: "Loading..." })
                    : versionsQuery.isError
                      ? t({ ko: "이력 오류", en: "Error" })
                      : !versionsQuery.data || versionsQuery.data.length === 0
                        ? t({ ko: "이력 없음", en: "No history" })
                        : t({ ko: "버전 선택", en: "Select version" })
                }
              >
                {(() => {
                  if (effectiveVersion === undefined) return null;
                  const row = sortedVersions.find(
                    (r) => r.version === effectiveVersion,
                  );
                  if (!row) {
                    return (
                      <span className="truncate">rev {effectiveVersion}</span>
                    );
                  }
                  return (
                    <span className="truncate">
                      rev {row.version}
                      {row.createdAt ? ` · ${row.createdAt.slice(0, 10)}` : ""}
                      {row.briefedBy ? ` · ${row.briefedBy}` : ""}
                    </span>
                  );
                })()}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {sortedVersions.map((row) => (
                <SelectItem
                  key={`${row.id ?? ""}-${row.version ?? 0}`}
                  value={row.version != null ? String(row.version) : "__none__"}
                  disabled={row.version == null}
                  data-testid={`briefing-version-row-${row.version}`}
                >
                  <span className="flex items-center gap-2">
                    {row.picConfirmed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success flex-none" /> // 확정 → success
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-warning flex-none" /> // 초안 → warning
                    )}
                    <span className="font-mono text-xs">
                      rev {row.version ?? "-"}
                    </span>
                    {row.createdAt && (
                      <span className="text-muted-foreground text-xs">
                        {row.createdAt.slice(0, 10)}
                      </span>
                    )}
                    {row.briefedBy && (
                      <span className="text-muted-foreground text-xs truncate">
                        · {row.briefedBy}
                      </span>
                    )}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Save — 버전 Select 옆 좌측 그룹 (FPL 컨벤션 동일) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSave}
            disabled={upsertMutation.isPending}
            data-testid="briefing-save-button"
          >
            {upsertMutation.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1 h-4 w-4" />
            )}
            {t({ ko: "저장", en: "Save" })}
          </Button>

          {/* 확정 — 기존 브리핑이 있고 아직 PIC 미확정일 때만 */}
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
              {t({ ko: "브리핑 확정", en: "Confirm" })}
            </Button>
          )}
        </div>

        {/* 우측: PDF popover + Preview PDF — 출력 액션 그룹 (FPL/W&B 컨벤션 동일) */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* PDF 첨부 파일 목록 Popover — useDocumentList("briefing-sheet", scheduleId) 사용 */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-sm gap-1.5"
                disabled={documents.length === 0 && !historyQuery.isPending}
                data-testid="briefing-pdf-popover-trigger"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {historyQuery.isPending
                    ? t({ ko: "PDF 불러오는 중...", en: "Loading PDFs..." })
                    : `PDF (${documents.length})`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-2 space-y-1"
              align="end"
              data-testid="briefing-pdf-popover-content"
            >
              {historyQuery.isPending ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t({ ko: "불러오는 중...", en: "Loading..." })}
                </p>
              ) : historyQuery.isError ? (
                <p className="text-xs text-destructive px-2 py-1">
                  {t({
                    ko: "이력을 불러오지 못했습니다.",
                    en: "Failed to load history.",
                  })}
                </p>
              ) : documents.length === 0 ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t({ ko: "첨부된 PDF가 없습니다.", en: "No attached PDFs." })}
                </p>
              ) : (
                documents.map((doc) => (
                  <div
                    key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                    className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                    data-testid={`briefing-file-row-${doc.version ?? doc.id}`}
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
                        "briefing-sheet",
                        scheduleId,
                        doc.version,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                      title={t({ ko: "다운로드", en: "Download" })}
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
            onClick={() => setPreviewOpen(true)}
            data-testid="briefing-preview-pdf-button"
            title={t({
              ko: "브리핑 시트 PDF 미리보기 (다운로드·업로드 가능)",
              en: "Preview Briefing PDF (download / upload)",
            })}
          >
            <FileText className="mr-1 h-4 w-4" />
            {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
          </Button>
        </div>
      </div>

      {/* sticky 헤더 아래 스크롤 영역 */}
      <div className="space-y-4 pt-4 pb-4">
        {versionsQuery.isPending ? (
          <div className="space-y-4" data-testid="briefing-loading">
            <Skeleton className="h-12 rounded-md" />
            <div className="rounded-lg border p-4 space-y-3">
              <Skeleton className="h-4 w-32" />
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
              </div>
            </div>
            <div className="rounded-lg border p-4 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        ) : (
          <>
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
                      className="border-success/20 bg-success/10 text-success" // 확정 → success
                    >
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      {t({ ko: "PIC 확정", en: "PIC Confirmed" })}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-warning/20 bg-warning/10 text-warning" // 초안/미확정 → warning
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
                      {statusLabel(t, RISK_LEVEL[existing.riskLevel]?.label ?? existing.riskLevel)}
                    </Badge>
                  )}
                </div>
                {existing?.picId && isApproved && (
                  <p className="text-muted-foreground">
                    {t({ ko: "PIC 확인", en: "PIC" })}: {existing.picId}
                  </p>
                )}
              </div>
            )}

            {/* 빈 브리핑 안내 배너 — 저장된 브리핑이 없을 때 */}
            {!isExisting && formHydrated && (
              <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                <Info className="h-4 w-4 flex-none" />
                {t({
                  ko: "저장된 브리핑이 없습니다. 내용을 입력하고 저장하세요.",
                  en: "No briefing saved yet. Fill in the form and save.",
                })}
              </div>
            )}

            {/* 폼 — RiskLevel + 차트 + 위험평가/브리핑.
              key={scheduleId} 로 스케줄 전환 시 재마운트 → Radix Select 내부 state 초기화. */}
            {formHydrated && (
              <div key={`briefing-form-${scheduleId}`} className="space-y-4">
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
                      onClear={() => setCharts((prev) => ({ ...prev, sigwx: "" }))}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                    <ChartUploadSlot
                      label={t({ ko: "한반도 바람·기온", en: "Wind / Temp" })}
                      href="https://global.amo.go.kr/weatherMap/detail-wind-temp.do"
                      value={charts.windTemp}
                      onChange={(dataUrl) =>
                        setCharts((prev) => ({ ...prev, windTemp: dataUrl }))
                      }
                      onClear={() => setCharts((prev) => ({ ...prev, windTemp: "" }))}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                    <ChartUploadSlot
                      label={t({ ko: "NOTAM 지도", en: "NOTAM Map" })}
                      href="https://aim.koca.go.kr/xNotam/index.do?type=map&language=ko_KR"
                      value={charts.notam}
                      onChange={(dataUrl) =>
                        setCharts((prev) => ({ ...prev, notam: dataUrl }))
                      }
                      onClear={() => setCharts((prev) => ({ ...prev, notam: "" }))}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                  </div>
                </div>

                {/* 위험 평가 카드 — 위험 등급 + 위험 평가 텍스트 */}
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-primary" />
                    {t({ ko: "위험 평가", en: "Risk Assessment" })}
                  </h3>
                  <BriefingField
                    label={{ ko: "위험 등급", en: "Risk Level" }}
                    options={BRIEFING_RISK_LEVELS}
                    value={form.riskLevel ?? ""}
                    onChange={(v) => update("riskLevel", v || undefined)}
                  />
                  <BriefingTextarea
                    label={{ ko: "위험 평가 내용", en: "Risk Assessment" }}
                    placeholder={
                      !form.riskLevel
                        ? { ko: "위험 등급 선택 후 입력 가능", en: "Select a risk level first" }
                        : { ko: "기상/지형/장비/인적 요인 등", en: "Weather, terrain, equipment, human factors..." }
                    }
                    rows={3}
                    value={form.riskAssessment ?? ""}
                    onChange={(v) => update("riskAssessment", v)}
                    disabled={!form.riskLevel}
                  />
                </div>

                {/* 브리핑 카드 — 승무원/승객/특이사항 */}
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    {t({ ko: "브리핑", en: "Briefing" })}
                  </h3>
                  <BriefingTextarea
                    label={{ ko: "승무원 브리핑", en: "Crew Briefing" }}
                    rows={3}
                    value={form.crewBriefing ?? ""}
                    onChange={(v) => update("crewBriefing", v)}
                  />
                  <BriefingTextarea
                    label={{ ko: "승객 브리핑", en: "Passenger Briefing" }}
                    rows={3}
                    value={form.passengerBriefing ?? ""}
                    onChange={(v) => update("passengerBriefing", v)}
                  />
                  <BriefingTextarea
                    label={{ ko: "특이사항", en: "Special Instructions" }}
                    rows={2}
                    value={form.specialInstructions ?? ""}
                    onChange={(v) => update("specialInstructions", v)}
                  />
                </div>
              </div>
            )}

            {/* 시스템 / 메타 카드 — briefedBy/briefedAt/approvedBy/weatherCacheId */}
            {isExisting && (existing?.briefedBy || existing?.approvedBy || existing?.weatherCacheId) && (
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
          </>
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
          // NOTAM 은 화면(/notam, 노선 지도)과 동일하게 AIP NOTAM(/aip/notam) 을 출발·도착·
          // 항로 공항 전체 조회(공항별 라벨 부착)한 뒤 화면과 같은 필터를 적용한다.
          const [weather, notamGroups] = await Promise.all([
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
            Promise.all(
              wxStations.map(async (s) => ({
                icao: s.icao,
                label: s.label,
                list: await fetchAipNotam({ location: s.icao }).catch(() => null),
              })),
            ),
          ]);

          // 화면과 동일한 필터 파이프라인 — 취소·교체된 원본 제거 → 운항구간(etd~eta)
          // 유효분만 → 표시용 요약. 구간을 못 만들면(flightDate 없음) 화면과 동일하게
          // 필터 없이 in-force 전체를 표시한다.
          const notamWindow = notamActiveWindow(sched?.flightDate, sched?.etd, sched?.eta);
          const notams = notamGroups.flatMap(({ icao, label, list }) => {
            const inForce = inForceNotams(list ?? []);
            const active = notamWindow
              ? inForce.filter((n) =>
                  isNotamActive(n.fullText ?? "", notamWindow.fromMs, notamWindow.toMs),
                )
              : inForce;
            return active.map((n) => ({
              icaoCode: icao,
              label,
              ...summarizeAipNotam(n),
            }));
          });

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

          const { generateBriefingPdfBlob } = await import(
            "@/lib/briefing-pdf"
          );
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
          {/* Radix ItemText 자동 추출이 Badge children 에서 실패 → 선택값 배지를 명시 렌더 */}
          <SelectValue placeholder="-">
            {value ? <StatusBadge config={RISK_LEVEL} value={value} /> : null}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              <StatusBadge config={RISK_LEVEL} value={o} />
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
