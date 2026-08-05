"use client";

import * as React from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { cn } from "@/lib/utils";
import {
  FolderOpen,
  SlidersHorizontal,
  RotateCcw,
  Download,
  Upload,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import {
  useSettings,
  useUpdateSettingScoped,
  useResetSingleSetting,
  useResetAllSettings,
  useRestartPending,
  exportSettings,
  type SettingResponse,
  type SettingScope,
} from "@/services/settings";
import {
  SETTING_CATEGORY_ORDER,
  SETTING_CATEGORY_LABEL,
  getSettingMeta,
  type SettingCategory,
  type LangMap,
} from "@/lib/system-settings-meta";
import { useLanguage } from "@/components/layout/language-provider";
import { SettingsImportDialog } from "./settings-import-dialog";

// BE category 우선, 없으면 FE 메타데이터, 그마저 없으면 "Other"
function resolveGroup(s: SettingResponse): string {
  if (s.category && s.category.trim()) return s.category;
  const meta = getSettingMeta(s.settingKey);
  if (meta) return meta.category;
  return "Other";
}

// BE 는 category 를 대문자 snake(AUTH/DATABASE 등)로 내려주고, FE 메타는 TitleCase(Auth/Database) 다.
// 대소문자 무관 비교로 SettingCategory 를 찾는다 — 라벨 표시(resolveCategoryLabel)와
// 좌측 정렬(orderCategories) 양쪽이 이 매칭 로직을 공유한다.
function matchCategory(name: string): SettingCategory | undefined {
  return (Object.keys(SETTING_CATEGORY_LABEL) as SettingCategory[]).find(
    (c) => c.toUpperCase() === name.toUpperCase(),
  );
}

function resolveCategoryLabel(name: string, t: (m: LangMap) => string): string {
  const match = matchCategory(name);
  return match ? t(SETTING_CATEGORY_LABEL[match]) : name;
}

function resolveLabel(s: SettingResponse, t: (m: LangMap) => string): string {
  const meta = getSettingMeta(s.settingKey);
  if (meta?.label) return t(meta.label);
  // FE 메타가 없으면 settingKey 의 snake_case → 공백 변환 (예: clearance_alert_days → clearance alert days).
  // 원본 settingKey 는 같은 row 에 mono 폰트로 별도 표시되어 디버그 식별 가능.
  return (s.settingKey ?? "-").replace(/_/g, " ");
}

function resolveDescription(s: SettingResponse): string | undefined {
  if (s.description && s.description.trim()) return s.description;
  return getSettingMeta(s.settingKey)?.description;
}

function isSensitive(s: SettingResponse): boolean {
  return getSettingMeta(s.settingKey)?.sensitive === true;
}

function groupSettings(
  settings: SettingResponse[],
): Record<string, SettingResponse[]> {
  const groups: Record<string, SettingResponse[]> = {};
  for (const s of settings) {
    const g = resolveGroup(s);
    if (!groups[g]) groups[g] = [];
    groups[g].push(s);
  }
  for (const k of Object.keys(groups)) {
    groups[k].sort((a, b) => {
      const aOrder = a.sortOrder ?? Infinity;
      const bOrder = b.sortOrder ?? Infinity;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a.settingKey ?? "").localeCompare(b.settingKey ?? "");
    });
  }
  return groups;
}

function orderCategories(names: string[]): string[] {
  // SETTING_CATEGORY_ORDER 순서대로 매칭되는 원본 문자열(BE 원문 그대로)을 배치.
  // matchCategory 로 대소문자 무관 비교하므로 BE 의 대문자 category("GENERAL" 등)도 정렬에 반영된다.
  const matched = new Set<string>();
  const known: string[] = [];
  for (const cat of SETTING_CATEGORY_ORDER) {
    const found = names.find((n) => matchCategory(n) === cat);
    if (found) {
      known.push(found);
      matched.add(found);
    }
  }
  const unknown = names
    .filter((n) => !matched.has(n))
    .sort((a, b) => a.localeCompare(b));
  return [...known, ...unknown];
}

// ─── scope 별 본문 패널 ────────────────────────────────────────────────────────

interface ScopePanelProps {
  scope: SettingScope;
}

function ScopePanel({ scope }: ScopePanelProps) {
  const { t } = useLanguage();
  const { data, isLoading, isError } = useSettings(scope);
  const updateMutation = useUpdateSettingScoped(scope);
  const resetSingleMutation = useResetSingleSetting(scope);

  const [original, setOriginal] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState<Record<string, string>>({});
  const [selectedGroup, setSelectedGroup] = React.useState<string | null>(null);
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(28);

  // scope 변경 시 로컬 dirty 상태 리셋 — 다른 scope 의 미저장 변경이 새 scope 로 누수 방지
  React.useEffect(() => {
    setOriginal({});
    setDirty({});
    setSelectedGroup(null);
  }, [scope]);

  React.useEffect(() => {
    if (!data) return;
    const init: Record<string, string> = {};
    for (const s of data) {
      if (s.settingKey) init[s.settingKey] = s.settingValue ?? "";
    }
    setOriginal(init);
    setDirty(init);
  }, [data]);

  const groups = data ? groupSettings(data) : {};
  const groupNames = orderCategories(Object.keys(groups));

  React.useEffect(() => {
    if (!selectedGroup && groupNames.length > 0) {
      setSelectedGroup(groupNames[0]);
    } else if (selectedGroup && !groupNames.includes(selectedGroup)) {
      setSelectedGroup(groupNames[0] ?? null);
    }
  }, [groupNames, selectedGroup]);

  const changedKeys = Object.keys(dirty).filter(
    (k) => dirty[k] !== original[k],
  );
  const isDirty = changedKeys.length > 0;

  const handleChange = (key: string, value: string) => {
    setDirty((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    let successCount = 0;
    let failCount = 0;
    for (const key of changedKeys) {
      try {
        await updateMutation.mutateAsync({
          key,
          body: { settingValue: dirty[key] },
        });
        successCount++;
      } catch {
        failCount++;
      }
    }
    if (failCount === 0) {
      toast.success(
        t({
          ko: `${successCount}개 설정이 저장되었습니다.`,
          en: `${successCount} setting(s) saved.`,
        }),
      );
      setOriginal((prev) => {
        const next = { ...prev };
        for (const key of changedKeys) next[key] = dirty[key];
        return next;
      });
    } else {
      toast.error(
        t({
          ko: `${successCount}개 저장, ${failCount}개 실패`,
          en: `${successCount} saved, ${failCount} failed.`,
        }),
      );
    }
  };

  const handleResetKey = async (key: string) => {
    try {
      const updated = await resetSingleMutation.mutateAsync(key);
      const newValue = updated.settingValue ?? "";
      setOriginal((prev) => ({ ...prev, [key]: newValue }));
      setDirty((prev) => ({ ...prev, [key]: newValue }));
      toast.success(
        t({ ko: `${key} 기본값으로 복원`, en: `${key} reset to default` }),
      );
    } catch {
      toast.error(t({ ko: "기본값 복원 실패", en: "Failed to reset" }));
    }
  };

  if (isLoading) {
    return (
      <div className="h-full min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 p-4">
          <SkeletonCard count={3} />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="h-full min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 p-4">
          <Card className="p-8">
            <div className="text-center text-destructive">
              <p>{t({ ko: "설정을 불러오지 못했습니다.", en: "Failed to load settings" })}</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="h-full min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 p-4">
          <Card className="p-8">
            <div className="text-center text-muted-foreground">
              <p>{t({ ko: "설정이 없습니다.", en: "No settings found" })}</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const selectedItems = selectedGroup ? (groups[selectedGroup] ?? []) : [];
  const changedInSelected = selectedItems.filter(
    (s) => s.settingKey && dirty[s.settingKey] !== original[s.settingKey],
  ).length;

  const leftPanel = (
    <div className="h-full min-h-0 flex flex-col overflow-hidden bg-card/30 border-r border-border">
      <div className="flex-none px-4 py-3 border-b border-border">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {t({ ko: "카테고리", en: "Categories" })}
        </h3>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-2 space-y-1">
          {groupNames.map((name) => {
            const items = groups[name];
            const changed = items.filter(
              (s) =>
                s.settingKey && dirty[s.settingKey] !== original[s.settingKey],
            ).length;
            const isSelected = selectedGroup === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedGroup(name)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors text-left",
                  isSelected
                    ? "bg-primary/10 text-primary font-semibold dark:bg-primary/30 dark:text-primary-foreground"
                    : "text-foreground hover:bg-accent/50",
                )}
              >
                <FolderOpen className="h-4 w-4 flex-none opacity-70" />
                <span className="flex-1 truncate">{resolveCategoryLabel(name, t)}</span>
                {changed > 0 && (
                  <Badge
                    variant="outline"
                    className="text-xs h-5 bg-warning/10 text-warning border-warning/20" // 수정된 항목 수 배지 — warning 토큰
                  >
                    {changed}
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs h-5">
                  {items.length}
                </Badge>
              </button>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );

  const rightPanel = (
    <div className="h-full min-h-0 flex flex-col overflow-hidden">
      <div className="flex-none px-4 py-3 border-b border-border flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold tracking-tight text-foreground truncate">
              {selectedGroup ? resolveCategoryLabel(selectedGroup, t) : "-"}
            </h2>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[10px] h-5 px-1.5",
                scope === "SERVER"
                  ? "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
                  : "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
              )}
            >
              {scope}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {selectedItems.length} {t({ ko: "개 설정", en: "settings" })}
            {changedInSelected > 0
              ? ` · ${changedInSelected} ${t({ ko: "건 수정됨", en: "changed" })}`
              : ""}
          </p>
        </div>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-3">
          {selectedItems.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                {t({
                  ko: "이 카테고리에 설정이 없습니다.",
                  en: "No settings in this category.",
                })}
              </p>
            </div>
          ) : (
            selectedItems.map((s) => {
              const key = s.settingKey ?? "";
              const currentValue = dirty[key] ?? "";
              const type = s.settingType ?? "STRING";
              const labelText = resolveLabel(s, t);
              const descText = resolveDescription(s);
              const sensitive = isSensitive(s);
              const isChanged = currentValue !== (original[key] ?? "");

              return (
                <div
                  key={key}
                  className={cn(
                    "rounded-lg border p-4 space-y-2 bg-card transition-colors",
                    isChanged &&
                      "border-warning/40 bg-warning/5 dark:bg-warning/15", // 수정 카드 강조 — warning 토큰
                  )}
                >
                  {type === "BOOLEAN" ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <Label htmlFor={key} className="text-sm font-medium">
                          {labelText}
                        </Label>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">
                          {key}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-none">
                        <Switch
                          id={key}
                          checked={currentValue === "true"}
                          onCheckedChange={(checked) =>
                            handleChange(key, String(checked))
                          }
                        />
                        <ResetKeyButton
                          onReset={() => handleResetKey(key)}
                          isPending={
                            resetSingleMutation.isPending &&
                            resetSingleMutation.variables === key
                          }
                          t={t}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <Label htmlFor={key} className="text-sm font-medium">
                          {labelText}
                        </Label>
                        <span className="text-xs text-muted-foreground font-mono">
                          {key}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          id={key}
                          type={
                            sensitive
                              ? "password"
                              : type === "INTEGER" || type === "NUMBER"
                                ? "number"
                                : "text"
                          }
                          value={currentValue}
                          onChange={(e) => handleChange(key, e.target.value)}
                          placeholder={
                            sensitive
                              ? t({
                                  ko: "(마스킹 — 새 값 입력 시 저장)",
                                  en: "(masked — enter a new value to save)",
                                })
                              : undefined
                          }
                          className="h-9 text-sm flex-1"
                        />
                        <ResetKeyButton
                          onReset={() => handleResetKey(key)}
                          isPending={
                            resetSingleMutation.isPending &&
                            resetSingleMutation.variables === key
                          }
                          t={t}
                        />
                      </div>
                    </div>
                  )}
                  {descText && (
                    <p className="text-xs text-muted-foreground">{descText}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
      <div className="flex-none border-t border-border bg-background p-4 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {isDirty
            ? t({
                ko: `${changedKeys.length}개 변경사항`,
                en: `${changedKeys.length} change(s)`,
              })
            : t({ ko: "변경사항 없음", en: "No changes" })}
        </p>
        <Button
          onClick={handleSave}
          disabled={!isDirty || updateMutation.isPending}
        >
          {t({ ko: "변경사항 저장", en: "Save Changes" })}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="h-full w-full overflow-hidden">
      <ResizablePanel
        leftPanelWidth={leftPanelWidth}
        onResize={setLeftPanelWidth}
        minWidth={20}
        maxWidth={40}
        mobileShow={selectedGroup !== null ? "right" : "left"}
        leftPanel={leftPanel}
        rightPanel={rightPanel}
      />
    </div>
  );
}

// ─── 개별 키 ↻ 버튼 ───────────────────────────────────────────────────────────

function ResetKeyButton({
  onReset,
  isPending,
  t,
}: {
  onReset: () => void;
  isPending: boolean;
  t: (m: { ko: string; en: string }) => string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground flex-none"
          onClick={onReset}
          disabled={isPending}
          aria-label={t({ ko: "기본값으로 복원", en: "Reset to default" })}
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" hideArrow className="bg-popover text-popover-foreground border border-border shadow-md">
        {t({ ko: "기본값으로 복원", en: "Reset to default" })}
      </TooltipContent>
    </Tooltip>
  );
}

// ─── 메인 컨테이너: scope 탭 + 액션 헤더 + 본문 ────────────────────────────────

export function SystemSettingsForm() {
  const { t } = useLanguage();
  const [scope, setScope] = React.useState<SettingScope>("SERVER");

  const restartQuery = useRestartPending(scope);
  const resetAllMutation = useResetAllSettings(scope);

  const [resetAllOpen, setResetAllOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);

  const handleExport = async () => {
    try {
      const data = await exportSettings(scope);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const today = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const stamp = `${today.getFullYear()}${pad(today.getMonth() + 1)}${pad(today.getDate())}`;
      a.download = `settings-${scope.toLowerCase()}-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(
        t({ ko: "설정을 내보냈습니다.", en: "Settings exported." }),
      );
    } catch (err) {
      toast.error(t({ ko: "내보내기 실패", en: "Export failed" }));
      console.error(err);
    }
  };

  const handleResetAllConfirm = async () => {
    try {
      await resetAllMutation.mutateAsync();
      toast.success(
        t({
          ko: `${scope} 설정 전체를 기본값으로 복원했습니다.`,
          en: `All ${scope} settings reset to defaults.`,
        }),
      );
    } catch {
      toast.error(t({ ko: "초기화 실패", en: "Reset failed" }));
    }
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <ConfirmationModal
        open={resetAllOpen}
        onOpenChange={setResetAllOpen}
        title={t({
          ko: `${scope} 설정 전체 초기화`,
          en: `Reset all ${scope} settings`,
        })}
        description={t({
          ko: `${scope} scope 의 모든 설정을 기본값으로 되돌립니다. 진행하시겠습니까?`,
          en: `All ${scope}-scoped settings will be reset to their defaults. Continue?`,
        })}
        type="warning"
        confirmText={t({ ko: "초기화", en: "Reset" })}
        onConfirm={handleResetAllConfirm}
      />

      <SettingsImportDialog
        scope={scope}
        open={importOpen}
        onOpenChange={setImportOpen}
      />

      {/* 헤더 — scope 탭 + 액션 버튼 */}
      <div className="flex-none border-b border-border bg-background px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <Tabs value={scope} onValueChange={(v) => setScope(v as SettingScope)}>
          <TabsList>
            <TabsTrigger value="SERVER">
              {t({ ko: "서버", en: "Server" })}
            </TabsTrigger>
            <TabsTrigger value="FRONT">
              {t({ ko: "프론트엔드", en: "Frontend" })}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {t({ ko: "가져오기", en: "Import" })}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            {t({ ko: "내보내기", en: "Export" })}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setResetAllOpen(true)}
            disabled={resetAllMutation.isPending}
          >
            {resetAllMutation.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            )}
            {t({ ko: "전체 초기화", en: "Reset All" })}
          </Button>
        </div>
      </div>

      {/* Restart-pending 배너 */}
      {/* 재시작 필요 배너 — warning 토큰 */}
      {restartQuery.data === true && (
        <div className="flex-none border-b border-warning/30 bg-warning/10 dark:bg-warning/15 px-4 py-2 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning flex-none" />
          <p className="text-xs text-warning flex-1">
            {t({
              ko: `${scope} 설정 변경이 반영되려면 서버 재시작이 필요합니다.`,
              en: `Server restart required to apply ${scope} setting changes.`,
            })}
          </p>
        </div>
      )}

      {/* 본문 — scope 별 ResizablePanel */}
      <div className="flex-1 min-h-0">
        <ScopePanel scope={scope} />
      </div>
    </div>
  );
}
