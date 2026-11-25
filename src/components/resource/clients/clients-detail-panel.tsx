"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ComboboxHybrid } from "@/components/ui/custom/combobox-hybrid";
import { Loader2, X, Trash2, Save, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Company, CompanyRequest } from "@/services/company";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { COMPANY_CATEGORY, COMPANY_STATUS, statusLabel } from "@/lib/status";
import { usePermissions } from "@/hooks/use-permissions";
import { FormGrid } from "@/components/common/form-grid";
import { L } from "@/lib/i18n/common";

interface ClientsDetailPanelProps {
  client: Company | null;
  onClose: () => void;
  onSave: (request: CompanyRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(c: Company | null): CompanyRequest {
  if (!c) {
    return { companyName: "", businessNo: "", email: "", status: "ACTIVE" };
  }
  return {
    companyName: c.companyName ?? "",
    businessNo: c.businessNo,
    ceoName: c.ceoName,
    address: c.address,
    phone: c.phone,
    email: c.email ?? "",
    contactPerson: c.contactPerson,
    contactPhone: c.contactPhone,
    category: c.category,
    status: c.status ?? "ACTIVE",
    memo: c.memo,
  };
}

export function ClientsDetailPanel({
  client,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: ClientsDetailPanelProps) {
  const [formData, setFormData] = React.useState<CompanyRequest>(() =>
    toRequest(client)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof CompanyRequest, string>>
  >({});

  React.useEffect(() => {
    setFormData(toRequest(client));
    setErrors({});
  }, [client]);

  const isCreating = client === null;
  const isBusy = isSaving || isDeleting;
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.companyName?.trim()) {
      nextErrors.companyName = t("resource.clients.clients-detail-panel.required");
    }
    if (!formData.businessNo?.trim()) {
      nextErrors.businessNo = t("resource.clients.clients-detail-panel.required");
    }
    // 이메일은 선택 항목이나 입력 시 형식 검증 (BE 400 대신 FE 에서 필드 단위로 안내).
    const email = formData.email?.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = t("resource.clients.clients-detail-panel.invalidEmailFormat");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t("resource.clients.clients-detail-panel.pleaseCheckYourInput"));
      return;
    }

    setErrors({});
    await onSave(formData, client?.id);
  };

  const update = <K extends keyof CompanyRequest>(
    field: K,
    value: CompanyRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {isCreating
              ? t("resource.clients.clients-detail-panel.newClient")
              : t("resource.clients.clients-detail-panel.editClient")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.clients.clients-detail-panel.registerNewClient")
              : t("resource.clients.clients-detail-panel.clientIdValue", { id: client?.id ?? "-" })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && client?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy || !canWrite("resource")}
              onClick={() => setDeleteOpen(true)}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="profile"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="profile">{t("resource.clients.clients-detail-panel.profile")}</TabsTrigger>
              {!isCreating ? <TabsTrigger value="system">{t("resource.clients.clients-detail-panel.system")}</TabsTrigger> : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">
              <TabsContent value="profile" className="mt-0 space-y-4">
                {/* Basic Info */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.clients.clients-detail-panel.basicInfo")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="companyName"
                        className={cn("text-xs font-medium text-muted-foreground", errors.companyName && "text-destructive")}
                      >
                        {t("resource.clients.clients-detail-panel.companyName")}
                      </Label>
                      <Input
                        id="companyName"
                        value={formData.companyName ?? ""}
                        onChange={(e) => update("companyName", e.target.value)}
                        required
                        aria-invalid={!!errors.companyName}
                        className={cn(
                          "h-9 text-sm",
                          errors.companyName &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                      />
                      {errors.companyName && (
                        <p className="text-destructive text-xs">
                          {errors.companyName}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="businessNo"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.businessNo && "text-destructive"
                        )}
                      >
                        {t("resource.clients.clients-detail-panel.businessNo")}
                      </Label>
                      <Input
                        id="businessNo"
                        value={formData.businessNo ?? ""}
                        onChange={(e) => update("businessNo", e.target.value)}
                        aria-invalid={!!errors.businessNo}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.businessNo &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                      />
                      {errors.businessNo && (
                        <p className="text-xs text-destructive">{errors.businessNo}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ceoName" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.ceoName")}</Label>
                      <Input
                        id="ceoName"
                        value={formData.ceoName ?? ""}
                        onChange={(e) => update("ceoName", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="category" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.category")}</Label>
                      {/* BE enum 확정 전 기본값 — ComboboxHybrid 로 enum 선택 + 자유 입력 허용 */}
                      <ComboboxHybrid
                        id="category"
                        value={formData.category ?? ""}
                        onChange={(v) => update("category", v || undefined)}
                        options={Object.keys(COMPANY_CATEGORY)}
                        placeholder={t("resource.clients.clients-detail-panel.select")}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status" className="text-xs font-medium text-muted-foreground">{t(L.status)}</Label>
                      <Select
                        value={formData.status ?? "ACTIVE"}
                        onValueChange={(v) => update("status", v)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(COMPANY_STATUS).map((k) => (
                            <SelectItem key={k} value={k}>
                              {statusLabel(t, COMPANY_STATUS[k].label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </FormGrid>
                </div>

                {/* Contact Info */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.clients.clients-detail-panel.contactInfo")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="phone" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.phone")}</Label>
                      <Input
                        id="phone"
                        value={formData.phone ?? ""}
                        onChange={(e) => update("phone", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="email"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.email && "text-destructive"
                        )}
                      >
                        {t("resource.clients.clients-detail-panel.email")}
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email ?? ""}
                        onChange={(e) => update("email", e.target.value)}
                        aria-invalid={!!errors.email}
                        className={cn(
                          "h-9 text-sm",
                          errors.email &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                      />
                      {errors.email && (
                        <p className="text-xs text-destructive">{errors.email}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contactPerson" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.contactPerson")}</Label>
                      <Input
                        id="contactPerson"
                        value={formData.contactPerson ?? ""}
                        onChange={(e) => update("contactPerson", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contactPhone" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.contactPhone")}</Label>
                      <Input
                        id="contactPhone"
                        value={formData.contactPhone ?? ""}
                        onChange={(e) => update("contactPhone", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="address" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.address")}</Label>
                      <Input
                        id="address"
                        value={formData.address ?? ""}
                        onChange={(e) => update("address", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </FormGrid>
                </div>

                {/* Memo */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.clients.clients-detail-panel.memo")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="memo" className="text-xs font-medium text-muted-foreground">{t("resource.clients.clients-detail-panel.memo_2")}</Label>
                      <Textarea
                        id="memo"
                        rows={4}
                        value={formData.memo ?? ""}
                        onChange={(e) => update("memo", e.target.value)}
                        className="text-sm resize-none"
                      />
                    </div>
                  </FormGrid>
                </div>
              </TabsContent>

              {!isCreating && client ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">{t("resource.clients.clients-detail-panel.systemInfo")}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                      <dd className="font-mono">
                        {client.createdAt
                          ? new Date(client.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
                      <dd className="font-mono">
                        {client.updatedAt
                          ? new Date(client.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}
            </div>
          </ScrollArea>
        </Tabs>

        <div className="border-t border-border p-4 flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isBusy || !canWrite("resource")}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("resource.clients.clients-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.clients.clients-detail-panel.saveClient")}
              </>
            )}
          </Button>
        </div>
      </form>

      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        type="danger"
        title={t("resource.clients.clients-detail-panel.deleteClient")}
        description={t("resource.clients.clients-detail-panel.areYouSureYou")}
        confirmText={t(L.delete)}
        cancelText={t(L.cancel)}
        onConfirm={async () => {
          if (!client?.id) return;
          await onDelete(client.id);
          onClose();
        }}
      />
    </div>
  );
}
