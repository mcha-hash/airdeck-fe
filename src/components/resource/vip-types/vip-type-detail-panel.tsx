"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, X, Trash2, Save, Crown, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VipTypeResponse, VipTypeRequest } from "@/services/vip-type";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { L } from "@/lib/i18n/common";

interface VipTypeDetailPanelProps {
  vipType: VipTypeResponse | null;
  onClose: () => void;
  onSave: (data: VipTypeRequest, isCreating: boolean) => void;
  onDelete: (code: string) => void;
  isSaving?: boolean;
}

export function VipTypeDetailPanel({
  vipType,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
}: VipTypeDetailPanelProps) {
  const isCreating = vipType === null;
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | undefined>();
  const [nameError, setNameError] = React.useState<string | undefined>();

  React.useEffect(() => {
    if (vipType) {
      setCode(vipType.code);
      setName(vipType.name ?? "");
      setDescription(vipType.description ?? "");
    } else {
      setCode("");
      setName("");
      setDescription("");
    }
    setCodeError(undefined);
    setNameError(undefined);
  }, [vipType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let hasError = false;
    if (!code.trim()) {
      setCodeError(t("resource.vip-types.vip-type-detail-panel.required"));
      hasError = true;
    } else if (!/^[A-Z0-9]+$/.test(code.trim())) {
      setCodeError(t("resource.vip-types.vip-type-detail-panel.uppercaseLettersAndDigits"));
      hasError = true;
    }
    if (!name.trim()) {
      setNameError(t("resource.vip-types.vip-type-detail-panel.required"));
      hasError = true;
    }
    if (hasError) return;

    onSave(
      { code: code.trim(), name: name.trim(), description: description.trim() || undefined },
      isCreating
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.vip-types.vip-type-detail-panel.deleteVipType")}
        description={t("resource.vip-types.vip-type-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={() => {
          if (vipType?.code) onDelete(vipType.code);
        }}
      />

      {/* Header */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Crown className="h-5 w-5 text-amber-500" />
            {isCreating
              ? t("resource.vip-types.vip-type-detail-panel.newVipType")
              : t("resource.vip-types.vip-type-detail-panel.vipTypeSettings")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.vip-types.vip-type-detail-panel.registerANewVip")
              : `Code: ${vipType?.code}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!canWrite("resource")}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Tabs
          defaultValue="profile"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="profile">{t("resource.vip-types.vip-type-detail-panel.basicInfo")}</TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="system">{t("resource.vip-types.vip-type-detail-panel.system")}</TabsTrigger>
              )}
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4 space-y-4">
                <TabsContent value="profile" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    {/* Code */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="vipTypeCode"
                        className={cn("text-sm", codeError && "text-destructive")}
                      >
                        {t("resource.vip-types.vip-type-detail-panel.codePk")}
                      </Label>
                      <Input
                        id="vipTypeCode"
                        value={code}
                        onChange={(e) => {
                          setCode(e.target.value.toUpperCase());
                          if (codeError) setCodeError(undefined);
                        }}
                        placeholder={t("resource.vip-types.vip-type-detail-panel.eGKip")}
                        required
                        disabled={!isCreating}
                        aria-invalid={!!codeError}
                        className={cn(
                          "h-9 text-sm font-mono uppercase",
                          codeError && "border-destructive focus-visible:ring-destructive/50"
                        )}
                        data-testid="vip-type-code-input"
                      />
                      {codeError ? (
                        <p className="text-destructive text-xs">{codeError}</p>
                      ) : !isCreating ? (
                        <p className="text-xs text-muted-foreground">
                          {t("resource.vip-types.vip-type-detail-panel.codeCannotBeChanged")}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {t("resource.vip-types.vip-type-detail-panel.uppercaseLettersAndDigits_2")}
                        </p>
                      )}
                    </div>

                    {/* Name */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="vipTypeName"
                        className={cn("text-sm", nameError && "text-destructive")}
                      >
                        {t("resource.vip-types.vip-type-detail-panel.displayName")}
                      </Label>
                      <Input
                        id="vipTypeName"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (nameError) setNameError(undefined);
                        }}
                        placeholder={t("resource.vip-types.vip-type-detail-panel.eGKeVip")}
                        required
                        aria-invalid={!!nameError}
                        className={cn(
                          "h-9 text-sm",
                          nameError && "border-destructive focus-visible:ring-destructive/50"
                        )}
                        data-testid="vip-type-name-input"
                      />
                      {nameError && (
                        <p className="text-destructive text-xs">{nameError}</p>
                      )}
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                      <Label htmlFor="vipTypeDesc" className="text-sm">
                        {t("resource.vip-types.vip-type-detail-panel.description")}
                      </Label>
                      <Textarea
                        id="vipTypeDesc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={t("resource.vip-types.vip-type-detail-panel.eGKoreanAir")}
                        className="resize-none text-sm"
                        rows={2}
                        data-testid="vip-type-description-input"
                      />
                    </div>
                  </div>
                </TabsContent>

                {!isCreating && vipType ? (
                  <TabsContent value="system" className="space-y-4 mt-0">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Settings className="h-4 w-4 text-primary" />
                        {t("resource.vip-types.vip-type-detail-panel.systemInfo")}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">{t("resource.vip-types.vip-type-detail-panel.code")}</dt>
                        <dd className="font-mono break-all">{vipType.code}</dd>
                        {vipType.createdAt && (
                          <>
                            <dt className="text-muted-foreground">{t("resource.vip-types.vip-type-detail-panel.createdAt")}</dt>
                            <dd className="font-mono">{vipType.createdAt}</dd>
                          </>
                        )}
                        {vipType.updatedAt && (
                          <>
                            <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
                            <dd className="font-mono">{vipType.updatedAt}</dd>
                          </>
                        )}
                      </dl>
                    </div>
                  </TabsContent>
                ) : null}
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        {/* Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isSaving || !canWrite("resource")}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {t("resource.vip-types.vip-type-detail-panel.save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
