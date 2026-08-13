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
      setCodeError(t({ ko: "필수 항목입니다.", en: "Required." }));
      hasError = true;
    } else if (!/^[A-Z0-9]+$/.test(code.trim())) {
      setCodeError(t({ ko: "대문자 영숫자만 입력 가능합니다.", en: "Uppercase letters and digits only." }));
      hasError = true;
    }
    if (!name.trim()) {
      setNameError(t({ ko: "필수 항목입니다.", en: "Required." }));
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
        title={t({ ko: "VIP 유형 삭제", en: "Delete VIP Type" })}
        description={t({
          ko: "이 VIP 유형을 삭제하시겠습니까? 연결된 승객 데이터에 영향이 있을 수 있습니다.",
          en: "Are you sure you want to delete this VIP type? This may affect linked passenger data.",
        })}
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
              ? t({ ko: "신규 VIP 유형", en: "New VIP Type" })
              : t({ ko: "VIP 유형 설정", en: "VIP Type Settings" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t({ ko: "새 VIP 유형 코드 등록", en: "Register a new VIP type code" })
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
              <TabsTrigger value="profile">{t({ ko: "기본 정보", en: "Basic Info" })}</TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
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
                        {t({ ko: "코드 (PK) *", en: "Code (PK) *" })}
                      </Label>
                      <Input
                        id="vipTypeCode"
                        value={code}
                        onChange={(e) => {
                          setCode(e.target.value.toUpperCase());
                          if (codeError) setCodeError(undefined);
                        }}
                        placeholder="예: KIP"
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
                          {t({ ko: "코드는 생성 후 변경 불가입니다.", en: "Code cannot be changed after creation." })}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {t({ ko: "대문자 영숫자만 허용 (예: KIP, SIP)", en: "Uppercase letters and digits only (e.g. KIP, SIP)" })}
                        </p>
                      )}
                    </div>

                    {/* Name */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="vipTypeName"
                        className={cn("text-sm", nameError && "text-destructive")}
                      >
                        {t({ ko: "표시명 *", en: "Display Name *" })}
                      </Label>
                      <Input
                        id="vipTypeName"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (nameError) setNameError(undefined);
                        }}
                        placeholder={t({ ko: "예: KE VIP", en: "e.g. KE VIP" })}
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
                        {t({ ko: "설명", en: "Description" })}
                      </Label>
                      <Textarea
                        id="vipTypeDesc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={t({ ko: "예: 대한항공 VIP 승객", en: "e.g. Korean Air VIP passenger" })}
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
                        {t({ ko: "시스템 정보", en: "System Info" })}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">{t({ ko: "코드", en: "Code" })}</dt>
                        <dd className="font-mono break-all">{vipType.code}</dd>
                        {vipType.createdAt && (
                          <>
                            <dt className="text-muted-foreground">{t({ ko: "생성일시", en: "Created At" })}</dt>
                            <dd className="font-mono">{vipType.createdAt}</dd>
                          </>
                        )}
                        {vipType.updatedAt && (
                          <>
                            <dt className="text-muted-foreground">{t({ ko: "수정일시", en: "Updated At" })}</dt>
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
            {t({ ko: "저장", en: "Save" })}
          </Button>
        </div>
      </form>
    </div>
  );
}
