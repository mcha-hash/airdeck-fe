"use client";

import * as React from "react";
import {
  History,
  FileText,
  ChevronDown,
  Download,
  Trash2,
  Save,
  Loader2,
  Scale,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { computeWbTiming, type WbTimingStatus } from "@/lib/wb-timing";
import { Button } from "@/components/ui/button";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/components/layout/language-provider";
import { useWeightBalanceVersions } from "@/services/weight-balance";
import {
  useFileMetadataByEntity,
  useDeleteFileMetadata,
  useUploadFileMetadata,
  getFileDownloadUrl,
} from "@/services/file-metadata";
import {
  WbManifestCalculator,
  type WbCalculatorActions,
  type WbPreviewData,
} from "@/components/documentation/wb/wb-manifest-calculator";
import { generateWbManifestPdfBlob } from "@/lib/wb-manifest-pdf";
import { safePdfFilename } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";

// W&B 문서 entityType 상수 — FPL 탭의 FPL_FILE_ENTITY_TYPE 패턴 그대로
const WB_FILE_ENTITY_TYPE = "WB";

interface Props {
  scheduleId: string;
  // 페이지 단독 사용 (documentation/wb) 시 readOnly. 기본은 schedule-detail-panel 안에서 편집 가능.
  readOnly?: boolean;
  /** 작성 타이밍 advisory 용 — 예정 출발(yyyy-MM-dd + HH:mm). 없으면 배지 미표시. */
  flightDate?: string;
  etd?: string;
}

export function ScheduleWbTab({
  scheduleId,
  readOnly = false,
  flightDate,
  etd,
}: Props) {
  const { t } = useLanguage();

  // 버전 콤보박스 표시값 — 사용자가 명시적으로 선택한 version
  const [selectedVersion, setSelectedVersion] = React.useState<
    number | undefined
  >(undefined);

  // W&B 버전 이력 — 헤더 버전 콤보박스용
  const versionsQuery = useWeightBalanceVersions(scheduleId);

  const sortedVersions = React.useMemo(() => {
    const arr = versionsQuery.data ?? [];
    if (arr.length === 0) return [];

    const allValid = arr.every(
      (r) => typeof r.version === "number" && r.version > 0,
    );

    if (allValid) {
      return [...arr].sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    }

    // BE 가 version 을 0 또는 undefined 로 반환 — 배열 순서(BE 최신순) 신뢰
    return arr.map((r, i) => ({
      ...r,
      version: arr.length - i,
    }));
  }, [versionsQuery.data]);

  const latestVersion = sortedVersions[0]?.version;
  const validSelected =
    typeof selectedVersion === "number" && selectedVersion > 0
      ? selectedVersion
      : undefined;
  const effectiveVersion = validSelected ?? latestVersion;

  // 현재 콤보박스에서 선택된 (또는 latest 로 fallback 된) wb 객체 — calculator hydrate 용
  const selectedWb = React.useMemo(
    () =>
      effectiveVersion !== undefined
        ? sortedVersions.find((r) => r.version === effectiveVersion)
        : undefined,
    [sortedVersions, effectiveVersion],
  );

  // scheduleId 변경 시 selectedVersion 리셋
  React.useEffect(() => {
    setSelectedVersion(undefined);
  }, [scheduleId]);

  // Save 후 새 버전이 생기면 (latest 증가 감지) selectedVersion 을 latest 로 자동 전환.
  // 사용자가 명시적으로 옛 버전 선택 중이어도 새로 저장하면 그 결과로 이동하는 게 더 자연스러움.
  const prevLatestRef = React.useRef<number | undefined>(latestVersion);
  React.useEffect(() => {
    if (latestVersion === undefined) return;
    const prev = prevLatestRef.current;
    if (prev !== undefined && latestVersion > prev) {
      setSelectedVersion(latestVersion);
    }
    prevLatestRef.current = latestVersion;
  }, [latestVersion]);

  // PDF 첨부 파일 관련 훅 — entityType="WB"
  const filesQuery = useFileMetadataByEntity(WB_FILE_ENTITY_TYPE, scheduleId);
  const deleteFileMutation = useDeleteFileMetadata(
    WB_FILE_ENTITY_TYPE,
    scheduleId,
  );

  const files = filesQuery.data ?? [];

  // PDF 업로드 mutation — Calculator 에서 떨어진 책임을 부모 탭에서 호스팅.
  const uploadFileMutation = useUploadFileMetadata(
    WB_FILE_ENTITY_TYPE,
    scheduleId,
  );

  // PDF 미리보기 통합 다이얼로그 — open 만 부모가 추적.
  const [previewOpen, setPreviewOpen] = React.useState(false);

  // Calculator 가 emit 한 미리보기 데이터 (variant/result/flightDate/scheduleNo)
  const [previewData, setPreviewData] = React.useState<WbPreviewData | null>(
    null,
  );

  // 사용자가 "새로 생성" 버튼을 누르면 calculator 강제 표시 (EmptyState 우회).
  const [creating, setCreating] = React.useState(false);
  // scheduleId 변경 시 creating 리셋
  React.useEffect(() => {
    setCreating(false);
  }, [scheduleId]);

  // EmptyState — FPL 탭과 동일 패턴.
  // versions + files 둘 다 비어있고 로딩 끝났고 사용자가 아직 "생성" 누르지 않은 상태.
  const isEmptyState =
    !versionsQuery.isPending &&
    !filesQuery.isPending &&
    sortedVersions.length === 0 &&
    files.length === 0 &&
    !creating;

  // WbManifestCalculator 가 emit 하는 액션/상태 — sticky 헤더 우측 버튼 렌더에 사용.
  // FPL 탭의 [Save | Make PDF | Upload PDF] 와 동일한 위치/패턴.
  const [wbActions, setWbActions] = React.useState<WbCalculatorActions | null>(
    null,
  );

  // PDF 파일명의 N (= 동일 schedule 의 다음 PDF 인덱스)
  const nextPdfIndex = (filesQuery.data?.length ?? 0) + 1;

  const handleDeleteFile = async (_id: string, name?: string) => {
    try {
      await deleteFileMutation.mutateAsync(_id);
      toast.success(
        t({
          ko: `${name ?? "파일"} 삭제 완료`,
          en: `Deleted ${name ?? "file"}`,
        }),
      );
    } catch (err) {
      toast.error(t({ ko: "파일 삭제 실패", en: "Failed to delete file" }));
      console.error(err);
    }
  };

  return (
    <div className="relative" data-testid="schedule-wb-tab">
      {/* 상단 sticky 액션 헤더 — FPL 탭 패턴 그대로 W&B 에 적용 */}
      <div
        className={cn(
          "sticky top-0 z-20 flex items-center justify-between gap-2 flex-wrap",
          "py-3 px-1 border-b border-border",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        )}
        data-testid="wb-action-bar"
      >
        {/* 좌측: 버전 Select + Save — 편집 흐름의 primary 액션을 좌측에 정렬 */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* 작성 타이밍 advisory — 예정 출발 2h~1.5h 전 권장 (차단 아님) */}
          <WbTimingBadge flightDate={flightDate} etd={etd} />
          {/* W&B 버전 정보 표시 — useWeightBalanceVersions 결과 사용 */}
          <Select
            value={
              effectiveVersion !== undefined
                ? String(effectiveVersion)
                : "__none__"
            }
            onValueChange={(v) => {
              if (v === "__none__") return;
              setSelectedVersion(Number(v));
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
              data-testid="wb-version-select-trigger"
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
                      {row.calculatedBy ? ` · ${row.calculatedBy}` : ""}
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
                  data-testid={`wb-version-row-${row.version}`}
                >
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-xs">
                      rev {row.version ?? "-"}
                    </span>
                    {row.createdAt && (
                      <span className="text-muted-foreground text-xs">
                        {row.createdAt.slice(0, 10)}
                      </span>
                    )}
                    {row.calculatedBy && (
                      <span className="text-muted-foreground text-xs truncate">
                        · {row.calculatedBy}
                      </span>
                    )}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Save — 버전 Select 옆 좌측 그룹 (FPL 컨벤션 동일) */}
          {!readOnly && wbActions && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={wbActions.onSave}
                    disabled={!wbActions.canSave}
                    data-testid="wb-save-button"
                  >
                    {wbActions.isSaving ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-1 h-4 w-4" />
                    )}
                    {t({ ko: "저장", en: "Save" })}
                  </Button>
                </span>
              </TooltipTrigger>
              {!wbActions.hasSchedule && (
                <TooltipContent side="top" hideArrow className="bg-popover text-popover-foreground border border-border shadow-md">
                  <p className="text-xs">
                    {t({
                      ko: "스케줄을 선택해야 저장할 수 있습니다",
                      en: "Select a schedule to save",
                    })}
                  </p>
                </TooltipContent>
              )}
            </Tooltip>
          )}
        </div>

        {/* 우측: PDF popover + Preview PDF (primary) — 출력 액션 그룹 (FPL 컨벤션 동일). */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* PDF 첨부 파일 목록 Popover — useFileMetadataByEntity("WB", scheduleId) 사용 */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-sm gap-1.5"
                disabled={files.length === 0 && !filesQuery.isPending}
                data-testid="wb-pdf-popover-trigger"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {filesQuery.isPending
                    ? t({ ko: "PDF 불러오는 중...", en: "Loading PDFs..." })
                    : `PDF (${files.length})`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-2 space-y-1"
              align="end"
              data-testid="wb-pdf-popover-content"
            >
              {filesQuery.isPending ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t({ ko: "불러오는 중...", en: "Loading..." })}
                </p>
              ) : files.length === 0 ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t({
                    ko: "첨부된 PDF가 없습니다.",
                    en: "No attached PDFs.",
                  })}
                </p>
              ) : (
                files.map((f) => (
                  <div
                    key={f.id ?? f.originalFilename}
                    className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                    data-testid={`wb-file-row-${f.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {f.originalFilename ?? "-"}
                      </p>
                      <p className="text-muted-foreground font-mono text-xs">
                        {f.createdAt ?? "-"}
                        {typeof f.fileSize === "number"
                          ? ` · ${f.fileSize.toLocaleString()} bytes`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-none">
                      {f.id && (
                        <a
                          href={getFileDownloadUrl(scheduleId, WB_FILE_ENTITY_TYPE)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground"
                          title={t({ ko: "다운로드", en: "Download" })}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {f.id && !readOnly && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            handleDeleteFile(f.id!, f.originalFilename)
                          }
                          disabled={deleteFileMutation.isPending}
                          title={t({ ko: "삭제", en: "Delete" })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </PopoverContent>
          </Popover>

          {!readOnly && wbActions && (
            <Button
              type="button"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              disabled={!wbActions.canPreview}
              data-testid="wb-preview-pdf-button"
              title={t({
                ko: "W&B PDF 미리보기 (다운로드·업로드 가능)",
                en: "Preview W&B PDF (download / upload)",
              })}
            >
              <FileText className="mr-1 h-4 w-4" />
              {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
            </Button>
          )}
        </div>
      </div>

      {/* 본문 — W&B 계산기 (입력·계산·저장 일체). 기존 form/메타/이력 카드 영역을 대체.
          액션 버튼은 위 sticky 헤더로 위임 (onActionsChange). readOnly 시 미위임 → 계산기 내부 헤더 표시. */}
      <div className="pt-4">
        {isEmptyState ? (
          // FPL 탭과 동일한 EmptyState 패턴 — Scale 아이콘 + 안내 + "새로 생성" 버튼
          <div
            className="rounded-lg border bg-background/50 p-8"
            data-testid="wb-empty-state"
          >
            <div className="text-center text-muted-foreground">
              <Scale className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium">
                {t({
                  ko: "이 스케줄에 대한 W&B가 아직 생성되지 않았습니다.",
                  en: "No W&B has been created for this schedule yet.",
                })}
              </p>
              <p className="text-xs mt-1">
                {t({
                  ko: "W&B 명세서를 새로 생성하시겠습니까?",
                  en: "Would you like to create a new W&B manifest?",
                })}
              </p>
              {!readOnly && (
                <Button
                  type="button"
                  size="sm"
                  className="mt-4"
                  onClick={() => setCreating(true)}
                  data-testid="wb-create-button"
                >
                  <Scale className="mr-1 h-4 w-4" />
                  {t({ ko: "W&B 생성", en: "Create W&B" })}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <WbManifestCalculator
            initialScheduleId={scheduleId}
            selectedWb={selectedWb}
            onActionsChange={readOnly ? undefined : setWbActions}
            onPreviewDataChange={readOnly ? undefined : setPreviewData}
          />
        )}
      </div>

      {/* W&B PDF 미리보기 통합 다이얼로그 — 공용 PdfPreviewDialog 사용 */}
      <PdfPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t({ ko: "W&B PDF 미리보기", en: "W&B PDF Preview" })}
        description={t({
          ko: "현재 W&B 계산 결과로 자동 생성된 PDF 입니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
          en: "Auto-generated from current W&B calculation. Preview, then download or upload directly to BE.",
        })}
        generateBlob={() => {
          if (!previewData) {
            return Promise.reject(
              new Error(
                "W&B 데이터가 준비되지 않았습니다. variant + result 가 필요합니다.",
              ),
            );
          }
          return generateWbManifestPdfBlob(previewData);
        }}
        filename={safePdfFilename({
          prefix: "WB",
          scheduleNo: previewData?.scheduleNo,
          flightDate: previewData?.flightDate ?? "",
          suffix: nextPdfIndex,
        })}
        onUpload={async (file) => {
          try {
            await uploadFileMutation.mutateAsync(file);
            toast.success(
              t({
                ko: `${file.name} 업로드 완료`,
                en: `Uploaded ${file.name}`,
              }),
            );
            setPreviewOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }),
            );
            console.error(err);
          }
        }}
        uploadPending={uploadFileMutation.isPending}
        canUpload={!!scheduleId}
        uploadDisabledTitle={t({
          ko: "스케줄 저장 후 업로드 가능",
          en: "Save schedule before uploading",
        })}
        testIdPrefix="wb-preview"
      />
    </div>
  );
}

// 작성 타이밍 advisory 배지 — 예정 출발 2h~1.5h 전 권장. 차단이 아니라 안내.
const WB_TIMING_BADGE: Record<
  Exclude<WbTimingStatus, "unknown">,
  { color: string; label: { ko: string; en: string } }
> = {
  recommended: {
    color:
      "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
    label: { ko: "권장 작성 시점", en: "Recommended now" },
  },
  "too-early": {
    color:
      "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
    label: { ko: "이른 작성", en: "Early" },
  },
  "past-window": {
    color:
      "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
    label: { ko: "권장 시점 지남", en: "Past window" },
  },
  imminent: {
    color:
      "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
    label: { ko: "출발 임박", en: "Imminent" },
  },
  departed: {
    color:
      "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
    label: { ko: "출발 지남", en: "Departed" },
  },
};

/** 남은 분 → "2h 5m" / "45m" / "지남". */
function formatUntil(min: number): string {
  if (min < 0) return "";
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

function WbTimingBadge({
  flightDate,
  etd,
}: {
  flightDate?: string;
  etd?: string;
}) {
  const { t } = useLanguage();
  // 1분 주기 갱신 — 남은 시간/상태가 시간 경과로 바뀜.
  const [now, setNow] = React.useState<Date>(() => new Date());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const { status, minutesUntil } = computeWbTiming(flightDate, etd, now);
  if (status === "unknown") return null;

  const cfg = WB_TIMING_BADGE[status];
  const untilText =
    minutesUntil != null && minutesUntil >= 0 ? formatUntil(minutesUntil) : "";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="outline"
          className={cn("gap-1 text-xs", cfg.color)}
          data-testid="wb-timing-badge"
        >
          {t(cfg.label)}
          {untilText && (
            <span className="font-mono opacity-80">· {untilText}</span>
          )}
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="bottom" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
        <p className="text-xs leading-relaxed">
          {t({
            ko: "W&B 는 예정 출발 2시간~1시간 30분 전 작성을 권장합니다. (안내일 뿐 작성은 항상 가능)",
            en: "W&B is recommended 2h–1.5h before departure. (Advisory only — you can always edit.)",
          })}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
