"use client";

import * as React from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { useSettingsList, useUpdateSetting } from "@/services/settings";
import type { AppSettingResponse } from "@/services/settings";

function groupByCategory(
  settings: AppSettingResponse[]
): Record<string, AppSettingResponse[]> {
  const groups: Record<string, AppSettingResponse[]> = {};
  for (const s of settings) {
    const cat = s.category ?? "General";
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(s);
  }
  // 각 그룹 내 sortOrder 오름차순, 없으면 settingKey 알파벳 순
  for (const cat of Object.keys(groups)) {
    groups[cat].sort((a, b) => {
      const aOrder = a.sortOrder ?? Infinity;
      const bOrder = b.sortOrder ?? Infinity;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a.settingKey ?? "").localeCompare(b.settingKey ?? "");
    });
  }
  return groups;
}

export function SystemSettingsForm() {
  const { data, isLoading, isError } = useSettingsList();
  const updateMutation = useUpdateSetting();

  // 원본값 (settingKey → settingValue)
  const [original, setOriginal] = React.useState<Record<string, string>>({});
  // dirty 값 (변경된 내용)
  const [dirty, setDirty] = React.useState<Record<string, string>>({});

  // 데이터 로드 시 초기화 (이미 초기화된 경우 덮어쓰지 않음)
  React.useEffect(() => {
    if (!data) return;
    const init: Record<string, string> = {};
    for (const s of data) {
      if (s.settingKey) {
        init[s.settingKey] = s.settingValue ?? "";
      }
    }
    setOriginal(init);
    setDirty(init);
  }, [data]);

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
      toast.success(`${successCount}개 설정이 저장되었습니다.`);
      // 원본 동기화
      setOriginal((prev) => {
        const next = { ...prev };
        for (const key of changedKeys) next[key] = dirty[key];
        return next;
      });
    } else {
      toast.error(`${successCount}개 저장, ${failCount}개 실패`);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <SkeletonCard count={3} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <Card className="p-8">
          <div className="text-center text-destructive">
            <p>Failed to load settings</p>
          </div>
        </Card>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="p-6">
        <Card className="p-8">
          <div className="text-center text-muted-foreground">
            <p>No settings found</p>
          </div>
        </Card>
      </div>
    );
  }

  const groups = groupByCategory(data);

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-4">
          {Object.entries(groups).map(([category, settings]) => (
            <div
              key={category}
              className="rounded-lg border p-4 space-y-3 bg-card"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {category}
              </h3>
              {settings.map((s) => {
                const key = s.settingKey ?? "";
                const currentValue = dirty[key] ?? "";
                const type = s.settingType ?? "STRING";
                const labelText = s.label ?? key;

                return (
                  <div key={key} className="space-y-1">
                    {type === "BOOLEAN" ? (
                      <div className="flex items-center justify-between">
                        <Label htmlFor={key} className="text-sm">
                          {labelText}
                        </Label>
                        <Switch
                          id={key}
                          checked={currentValue === "true"}
                          onCheckedChange={(checked) =>
                            handleChange(key, String(checked))
                          }
                        />
                      </div>
                    ) : (
                      <>
                        <Label htmlFor={key} className="text-sm">
                          {labelText}
                        </Label>
                        <Input
                          id={key}
                          type={
                            type === "INTEGER" || type === "NUMBER"
                              ? "number"
                              : "text"
                          }
                          value={currentValue}
                          onChange={(e) => handleChange(key, e.target.value)}
                        />
                      </>
                    )}
                    {s.description && (
                      <p className="text-xs text-muted-foreground lowercase">
                        {s.description}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </ScrollArea>
      <div className="border-t p-4 flex justify-end">
        <Button
          onClick={handleSave}
          disabled={!isDirty || updateMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
}
