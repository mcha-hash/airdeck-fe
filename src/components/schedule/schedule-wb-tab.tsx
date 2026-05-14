"use client";

import * as React from "react";
import {
  History,
  FileText,
  ChevronDown,
  Download,
  Trash2,
  Save,
  Printer,
  Upload,
  Loader2,
  Scale,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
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
  getFileDownloadUrl,
} from "@/services/file-metadata";
import {
  WbManifestCalculator,
  type WbCalculatorActions,
} from "@/components/documentation/wb/wb-manifest-calculator";

// W&B 문서 entityType 상수 — FPL 탭의 FPL_FILE_ENTITY_TYPE 패턴 그대로
const WB_FILE_ENTITY_TYPE = "WB";

interface Props {
  scheduleId: string;
  // 페이지 단독 사용 (documentation/wb) 시 readOnly. 기본은 schedule-detail-panel 안에서 편집 가능.
  readOnly?: boolean;
}

export function ScheduleWbTab({ scheduleId, readOnly = false }: Props) {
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
        {/* 좌측: 버전 Select + PDF 첨부 Popover */}
        <div className="flex items-center gap-2 flex-wrap">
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
              align="start"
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
        </div>

        {/* 우측: 액션 버튼들 (readOnly 시 숨김) — FPL 탭과 동일 위치/패턴.
            계산기 내부 상태(scheduleId/result/isSaving 등)는 onActionsChange 로 emit 받음. */}
        {!readOnly && wbActions && (
          <div className="flex items-center gap-2 flex-wrap">
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    type="button"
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
                <TooltipContent>
                  <p className="text-xs">
                    {t({
                      ko: "스케줄을 선택해야 저장할 수 있습니다",
                      en: "Select a schedule to save",
                    })}
                  </p>
                </TooltipContent>
              )}
            </Tooltip>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={wbActions.onPrint}
              disabled={!wbActions.canPrint}
              data-testid="wb-make-pdf-button"
            >
              <Printer className="mr-1 h-4 w-4" />
              {t({ ko: "인쇄 / PDF", en: "Print / PDF" })}
            </Button>

            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={wbActions.onUpload}
                    disabled={!wbActions.canUpload}
                    data-testid="wb-upload-pdf-button"
                  >
                    {wbActions.isUploading ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="mr-1 h-4 w-4" />
                    )}
                    {t({ ko: "PDF 업로드", en: "Upload PDF" })}
                  </Button>
                </span>
              </TooltipTrigger>
              {!wbActions.hasSchedule && (
                <TooltipContent>
                  <p className="text-xs">
                    {t({
                      ko: "스케줄을 선택해야 PDF를 업로드할 수 있습니다",
                      en: "Select a schedule to upload PDF",
                    })}
                  </p>
                </TooltipContent>
              )}
            </Tooltip>
          </div>
        )}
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
            key={selectedWb?.id ?? `new-${scheduleId}`}
            initialScheduleId={scheduleId}
            selectedWb={selectedWb}
            onActionsChange={readOnly ? undefined : setWbActions}
          />
        )}
      </div>
    </div>
  );
}
