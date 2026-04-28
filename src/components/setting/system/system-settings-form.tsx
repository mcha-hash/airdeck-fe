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
import { SkeletonCard } from "@/components/common/skeleton-card";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { cn } from "@/lib/utils";
import { FolderOpen, SlidersHorizontal } from "lucide-react";
import { useSettingsList, useUpdateSetting } from "@/services/settings";
import type { FrontendSettingResponse } from "@/services/settings";
import {
  SETTING_CATEGORY_ORDER,
  getSettingMeta,
} from "@/lib/system-settings-meta";
import { useLanguage } from "@/components/layout/language-provider";

// BE category 우선, 없으면 FE 메타데이터, 그마저 없으면 "Other"
function resolveGroup(s: FrontendSettingResponse): string {
  if (s.category && s.category.trim()) return s.category;
  const meta = getSettingMeta(s.settingKey);
  if (meta) return meta.category;
  return "Other";
}

function resolveLabel(s: FrontendSettingResponse): string {
  if (s.label && s.label.trim()) return s.label;
  const meta = getSettingMeta(s.settingKey);
  return meta?.label ?? s.settingKey ?? "-";
}

function resolveDescription(s: FrontendSettingResponse): string | undefined {
  if (s.description && s.description.trim()) return s.description;
  return getSettingMeta(s.settingKey)?.description;
}

function isSensitive(s: FrontendSettingResponse): boolean {
  return getSettingMeta(s.settingKey)?.sensitive === true;
}

function groupSettings(
  settings: FrontendSettingResponse[]
): Record<string, FrontendSettingResponse[]> {
  const groups: Record<string, FrontendSettingResponse[]> = {};
  for (const s of settings) {
    const g = resolveGroup(s);
    if (!groups[g]) groups[g] = [];
    groups[g].push(s);
  }
  // 그룹 내부 정렬: sortOrder → settingKey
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

// 카테고리 순서: SETTING_CATEGORY_ORDER 기준, 그 외(unknown)는 뒤에 알파벳 순
function orderCategories(names: string[]): string[] {
  const known = SETTING_CATEGORY_ORDER.filter((c) => names.includes(c));
  const unknown = names
    .filter((n) => !SETTING_CATEGORY_ORDER.includes(n as never))
    .sort((a, b) => a.localeCompare(b));
  return [...known, ...unknown];
}

export function SystemSettingsForm() {
  const { t } = useLanguage();
  const { data, isLoading, isError } = useSettingsList();
  const updateMutation = useUpdateSetting();

  const [original, setOriginal] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState<Record<string, string>>({});
  const [selectedGroup, setSelectedGroup] = React.useState<string | null>(null);
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(28);

  React.useEffect(() => {
    if (!data) return;
    const init: Record<string, string> = {};
    for (const s of data) {
      if (s.settingKey) init[s.settingKey] = s.settingValue ?? "";
    }
    setOriginal(init);
    setDirty(init);
  }, [data]);

  const groups = React.useMemo(
    () => (data ? groupSettings(data) : {}),
    [data]
  );
  const groupNames = React.useMemo(
    () => orderCategories(Object.keys(groups)),
    [groups]
  );

  // 기본 선택: 첫 번째 그룹
  React.useEffect(() => {
    if (!selectedGroup && groupNames.length > 0) {
      setSelectedGroup(groupNames[0]);
    } else if (selectedGroup && !groupNames.includes(selectedGroup)) {
      setSelectedGroup(groupNames[0] ?? null);
    }
  }, [groupNames, selectedGroup]);

  const changedKeys = Object.keys(dirty).filter(
    (k) => dirty[k] !== original[k]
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
          body: { settingKey: key, settingValue: dirty[key] },
        });
        successCount++;
      } catch {
        failCount++;
      }
    }
    if (failCount === 0) {
      toast.success(t({ ko: `${successCount}개 설정이 저장되었습니다.`, en: `${successCount} setting(s) saved.` }));
      setOriginal((prev) => {
        const next = { ...prev };
        for (const key of changedKeys) next[key] = dirty[key];
        return next;
      });
    } else {
      toast.error(t({ ko: `${successCount}개 저장, ${failCount}개 실패`, en: `${successCount} saved, ${failCount} failed.` }));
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
              <p>Failed to load settings</p>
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
              <p>No settings found</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const selectedItems = selectedGroup ? groups[selectedGroup] ?? [] : [];
  const changedInSelected = selectedItems.filter(
    (s) => s.settingKey && dirty[s.settingKey] !== original[s.settingKey]
  ).length;

  const leftPanel = (
    <div className="h-full min-h-0 flex flex-col overflow-hidden bg-card/30 border-r border-border">
      <div className="flex-none px-4 py-3 border-b border-border">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Categories
        </h3>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-2 space-y-1">
          {groupNames.map((name) => {
            const items = groups[name];
            const changed = items.filter(
              (s) => s.settingKey && dirty[s.settingKey] !== original[s.settingKey]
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
                    : "text-foreground hover:bg-accent/50"
                )}
              >
                <FolderOpen className="h-4 w-4 flex-none opacity-70" />
                <span className="flex-1 truncate">{name}</span>
                {changed > 0 && (
                  <Badge
                    variant="outline"
                    className="text-[10px] h-5 bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                  >
                    {changed}
                  </Badge>
                )}
                <Badge variant="secondary" className="text-[10px] h-5">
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
      <div className="flex-none px-4 py-3 border-b border-border flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">
            {selectedGroup ?? "-"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {selectedItems.length}개 설정
            {changedInSelected > 0
              ? ` · ${changedInSelected}건 수정됨`
              : ""}
          </p>
        </div>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-3">
          {selectedItems.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                {t({ ko: "이 카테고리에 설정이 없습니다.", en: "No settings in this category." })}
              </p>
            </div>
          ) : (
            selectedItems.map((s) => {
              const key = s.settingKey ?? "";
              const currentValue = dirty[key] ?? "";
              const type = s.settingType ?? "STRING";
              const labelText = resolveLabel(s);
              const descText = resolveDescription(s);
              const sensitive = isSensitive(s);
              const isChanged = currentValue !== (original[key] ?? "");

              return (
                <div
                  key={key}
                  className={cn(
                    "rounded-lg border p-4 space-y-2 bg-card transition-colors",
                    isChanged && "border-yellow-500/40 bg-yellow-500/5"
                  )}
                >
                  {type === "BOOLEAN" ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <Label htmlFor={key} className="text-sm font-medium">
                          {labelText}
                        </Label>
                        <p className="text-xxs text-muted-foreground font-mono mt-0.5">
                          {key}
                        </p>
                      </div>
                      <Switch
                        id={key}
                        checked={currentValue === "true"}
                        onCheckedChange={(checked) =>
                          handleChange(key, String(checked))
                        }
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <Label htmlFor={key} className="text-sm font-medium">
                          {labelText}
                        </Label>
                        <span className="text-xxs text-muted-foreground font-mono">
                          {key}
                        </span>
                      </div>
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
                        className="h-9 text-sm"
                      />
                    </div>
                  )}
                  {descText && (
                    <p className="text-xs text-muted-foreground">
                      {descText}
                    </p>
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
            ? t({ ko: `${changedKeys.length}개 변경사항`, en: `${changedKeys.length} change(s)` })
            : t({ ko: "변경사항 없음", en: "No changes" })}
        </p>
        <Button
          onClick={handleSave}
          disabled={!isDirty || updateMutation.isPending}
        >
          Save Changes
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
        leftPanel={leftPanel}
        rightPanel={rightPanel}
      />
    </div>
  );
}
