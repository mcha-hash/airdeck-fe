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
import { Loader2, X, Trash2, Save, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Company, CompanyRequest } from "@/services/company";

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
    return { companyName: "", status: "ACTIVE" };
  }
  return {
    companyName: c.companyName ?? "",
    businessNo: c.businessNo,
    ceoName: c.ceoName,
    address: c.address,
    phone: c.phone,
    email: c.email,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.companyName?.trim()) {
      nextErrors.companyName = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("필수 항목을 입력해주세요.");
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
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {isCreating ? "New Client" : "Edit Client"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "거래처 신규 등록"
              : `Client ID: ${client?.id ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && client?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy}
              onClick={async () => {
                if (confirm("이 거래처를 삭제하시겠습니까?")) {
                  await onDelete(client.id as string);
                  onClose();
                }
              }}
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
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-4 space-y-4">
            <div className="rounded-lg border p-3 space-y-3 bg-card">
              <h3 className="text-md font-semibold">Basic Info</h3>
              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5 col-span-2">
                  <Label
                    htmlFor="companyName"
                    className={cn(errors.companyName && "text-destructive")}
                  >
                    Company Name *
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
                  <Label htmlFor="businessNo">Business No</Label>
                  <Input
                    id="businessNo"
                    value={formData.businessNo ?? ""}
                    onChange={(e) => update("businessNo", e.target.value)}
                    className="h-9 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ceoName">CEO Name</Label>
                  <Input
                    id="ceoName"
                    value={formData.ceoName ?? ""}
                    onChange={(e) => update("ceoName", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={formData.phone ?? ""}
                    onChange={(e) => update("phone", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email ?? ""}
                    onChange={(e) => update("email", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contactPerson">Contact Person</Label>
                  <Input
                    id="contactPerson"
                    value={formData.contactPerson ?? ""}
                    onChange={(e) => update("contactPerson", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contactPhone">Contact Phone</Label>
                  <Input
                    id="contactPhone"
                    value={formData.contactPhone ?? ""}
                    onChange={(e) => update("contactPhone", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address ?? ""}
                    onChange={(e) => update("address", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={formData.category ?? ""}
                    onChange={(e) => update("category", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={formData.status ?? "ACTIVE"}
                    onValueChange={(v) => update("status", v)}
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                      <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="border-t border-border p-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Client
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
