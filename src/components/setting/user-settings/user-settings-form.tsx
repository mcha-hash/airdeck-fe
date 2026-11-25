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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { cn } from "@/lib/utils";
import { FolderOpen, UserCog, KeyRound } from "lucide-react";
import { PasswordChangeSection } from "./password-change-section";
import {
  useUserSetting,
  useUpdateUserSetting,
  type UserSettingResponse,
  type UserSettingUpdateRequest,
} from "@/services/user-settings";
import {
  USER_SETTING_META,
  USER_SETTING_CATEGORY_ORDER,
  USER_SETTING_CATEGORY_LABELS,
  FONT_SIZE_PRESETS,
  groupFieldsByCategory,
  type UserSettingCategory,
  type UserSettingField,
} from "@/lib/user-settings-meta";
import { useLanguage } from "@/components/layout/language-provider";

// 비밀번호 변경은 설정 필드가 없는 특수 카테고리 — 좌측 네비에만 추가하고
// 우측은 전용 PasswordChangeSection 으로 분기한다.
const SECURITY = "Security" as const;
const SECURITY_LABEL = { key: "setting.user-settings.user-settings-form.securityLabel" } as const;

type SelectedGroup = UserSettingCategory | typeof SECURITY;

// UserSettingResponse 에서 editable 필드만 추출 (userId/createdAt/updatedAt 제외)
type EditableFields = Omit<
  UserSettingResponse,
  "userId" | "createdAt" | "updatedAt"
>;

function toEditable(s: UserSettingResponse | undefined): EditableFields {
  if (!s) return {};
  const {
    userId: _u,
    createdAt: _c,
    updatedAt: _up,
    ...editable
  } = s;
  void _u;
  void _c;
  void _up;
  return editable;
}

function fieldValue(
  data: EditableFields | undefined,
  field: UserSettingField
): string | number | boolean | undefined {
  if (!data) return undefined;
  return (data as Record<string, unknown>)[field] as
    | string
    | number
    | boolean
    | undefined;
}

export function UserSettingsForm() {
  const { t } = useLanguage();
  const { data, isLoading, isError } = useUserSetting();
  const updateMutation = useUpdateUserSetting();

  const [original, setOriginal] = React.useState<EditableFields>({});
  const [dirty, setDirty] = React.useState<EditableFields>({});
  const [selectedGroup, setSelectedGroup] =
    React.useState<SelectedGroup | null>(null);
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(28);

  React.useEffect(() => {
    if (!data) return;
    const init = toEditable(data);
    setOriginal(init);
    setDirty(init);
  }, [data]);

  const groupedFields = groupFieldsByCategory();

  React.useEffect(() => {
    if (!selectedGroup) {
      setSelectedGroup(USER_SETTING_CATEGORY_ORDER[0]);
    }
  }, [selectedGroup]);

  const changedFields: UserSettingField[] = [];
  for (const field of Object.keys(USER_SETTING_META) as UserSettingField[]) {
    const a = (original as Record<string, unknown>)[field];
    const b = (dirty as Record<string, unknown>)[field];
    if (a !== b) changedFields.push(field);
  }

  const isDirty = changedFields.length > 0;

  const handleChange = (
    field: UserSettingField,
    value: string | number | boolean | undefined
  ) => {
    setDirty((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    // partial update: 변경된 필드만 전송
    const body: UserSettingUpdateRequest = {};
    for (const field of changedFields) {
      (body as Record<string, unknown>)[field] = (
        dirty as Record<string, unknown>
      )[field];
    }
    try {
      await updateMutation.mutateAsync(body);
      toast.success(t("setting.user-settings.user-settings-form.changedfieldscountSettingSSaved", { changedFieldsCount: changedFields.length }));
      setOriginal((prev) => ({ ...prev, ...body }));
    } catch {
      // apiClient toast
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
              <p>{t("setting.user-settings.user-settings-form.failedToLoadUser")}</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const isSecurity = selectedGroup === SECURITY;
  const selectedFields =
    selectedGroup && !isSecurity ? groupedFields[selectedGroup] : [];
  const changedInSelected = selectedFields.filter((f) =>
    changedFields.includes(f)
  ).length;

  const leftPanel = (
    <div className="h-full min-h-0 flex flex-col overflow-hidden bg-card/30 border-r border-border">
      <div className="flex-none px-4 py-3 border-b border-border">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <UserCog className="h-3.5 w-3.5" />
          {t("setting.user-settings.user-settings-form.categories")}
        </h3>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-2 space-y-1">
          {USER_SETTING_CATEGORY_ORDER.map((name) => {
            const fields = groupedFields[name];
            const changed = fields.filter((f) =>
              changedFields.includes(f)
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
                data-testid={`user-settings-category-${name}`}
              >
                <FolderOpen className="h-4 w-4 flex-none opacity-70" />
                <span className="flex-1 truncate">
                  {t(USER_SETTING_CATEGORY_LABELS[name])}
                </span>
                {changed > 0 && (
                  <Badge
                    variant="outline"
                    className="text-xs h-5 bg-warning/10 text-warning border-warning/20" // 수정된 항목 수 배지 — warning 토큰
                  >
                    {changed}
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs h-5">
                  {fields.length}
                </Badge>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSelectedGroup(SECURITY)}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors text-left",
              isSecurity
                ? "bg-primary/10 text-primary font-semibold dark:bg-primary/30 dark:text-primary-foreground"
                : "text-foreground hover:bg-accent/50"
            )}
            data-testid="user-settings-category-Security"
          >
            <KeyRound className="h-4 w-4 flex-none opacity-70" />
            <span className="flex-1 truncate">{t(SECURITY_LABEL)}</span>
          </button>
        </div>
      </ScrollArea>
    </div>
  );

  const rightPanel = (
    <div className="h-full min-h-0 flex flex-col overflow-hidden">
      <div className="flex-none px-4 py-3 border-b border-border flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">
            {isSecurity
              ? t(SECURITY_LABEL)
              : selectedGroup
                ? t(USER_SETTING_CATEGORY_LABELS[selectedGroup])
                : "-"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isSecurity
              ? t("setting.user-settings.user-settings-form.changePassword")
              : t("setting.user-settings.user-settings-form.selectedfieldscountSettingS", { selectedFieldsCount: selectedFields.length })}
            {!isSecurity && changedInSelected > 0
              ? t("setting.user-settings.user-settings-form.changedinselectedChanged", { changedInSelected })
              : ""}
          </p>
        </div>
      </div>
      {isSecurity ? (
        <PasswordChangeSection />
      ) : (
        <>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-3">
          {selectedFields.map((field) => {
            const meta = USER_SETTING_META[field];
            const current = fieldValue(dirty, field);
            const orig = fieldValue(original, field);
            const isChanged = current !== orig;

            return (
              <div
                key={field}
                className={cn(
                  "rounded-lg border p-4 space-y-2 bg-card transition-colors",
                  isChanged && "border-warning/40 bg-warning/5 dark:bg-warning/15" // 수정 카드 강조 — warning 토큰
                )}
                data-testid={`user-setting-row-${field}`}
              >
                {field === "dashboardFontSizePx" ? (
                  <div className="space-y-1.5">
                    <Label className="text-sm font-medium">
                      {t(meta.label)}
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {FONT_SIZE_PRESETS.map((preset) => {
                        const isActive = current === preset.px;
                        return (
                          <button
                            key={preset.px}
                            type="button"
                            onClick={() => handleChange(field, preset.px)}
                            data-testid={`font-size-preset-${preset.px}`}
                            className={cn(
                              "flex-1 min-w-[5rem] rounded-md border px-3 py-2 transition-colors text-center",
                              isActive
                                ? "border-primary bg-primary/10 text-primary font-semibold dark:bg-primary/25 dark:text-primary-foreground"
                                : "border-border text-foreground hover:bg-accent/50"
                            )}
                          >
                            <span className="block" style={{ fontSize: preset.px }}>
                              {t(preset.label)}
                            </span>
                            <span className="block text-xs text-muted-foreground mt-0.5">
                              {preset.px}px
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : meta.type === "boolean" ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <Label htmlFor={field} className="text-sm font-medium">
                        {t(meta.label)}
                      </Label>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">
                        {field}
                      </p>
                    </div>
                    <Switch
                      id={field}
                      checked={current === true}
                      onCheckedChange={(checked) =>
                        handleChange(field, Boolean(checked))
                      }
                    />
                  </div>
                ) : meta.type === "select" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Label htmlFor={field} className="text-sm font-medium">
                        {t(meta.label)}
                      </Label>
                      <span className="text-xs text-muted-foreground font-mono">
                        {field}
                      </span>
                    </div>
                    <Select
                      value={(current as string | undefined) ?? ""}
                      onValueChange={(v) => handleChange(field, v)}
                    >
                      <SelectTrigger id={field} className="h-9 text-sm">
                        <SelectValue placeholder={t("setting.user-settings.user-settings-form.select")} />
                      </SelectTrigger>
                      <SelectContent>
                        {meta.options.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : meta.type === "number" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Label htmlFor={field} className="text-sm font-medium">
                        {t(meta.label)}
                        {meta.unit && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({meta.unit})
                          </span>
                        )}
                      </Label>
                      <span className="text-xs text-muted-foreground font-mono">
                        {field}
                      </span>
                    </div>
                    <Input
                      id={field}
                      type="number"
                      min={meta.min}
                      max={meta.max}
                      step={meta.step}
                      value={
                        current === undefined || current === null
                          ? ""
                          : String(current)
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "") {
                          handleChange(field, undefined);
                        } else {
                          const n = Number(v);
                          handleChange(field, Number.isFinite(n) ? n : undefined);
                        }
                      }}
                      className="h-9 text-sm"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Label htmlFor={field} className="text-sm font-medium">
                        {t(meta.label)}
                      </Label>
                      <span className="text-xs text-muted-foreground font-mono">
                        {field}
                      </span>
                    </div>
                    <Input
                      id={field}
                      type="text"
                      value={(current as string | undefined) ?? ""}
                      onChange={(e) => handleChange(field, e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                )}
                {meta.description && (
                  <p className="text-xs text-muted-foreground">
                    {t(meta.description)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
      <div className="flex-none border-t border-border bg-background p-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground min-w-0 flex-1 truncate">
          {isDirty
            ? t("setting.user-settings.user-settings-form.changedfieldscountUnsavedChangeS", { changedFieldsCount: changedFields.length })
            : t("setting.user-settings.user-settings-form.noChanges")}
        </p>
        <Button
          onClick={handleSave}
          disabled={!isDirty || updateMutation.isPending}
          data-testid="user-settings-save"
          className="flex-none"
        >
          {t("setting.user-settings.user-settings-form.saveChanges")}
        </Button>
      </div>
        </>
      )}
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
