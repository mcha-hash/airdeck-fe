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
import {
  Loader2,
  X,
  Trash2,
  Save,
  Users,
  Ban,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useDeactivateCrew,
  type Crew,
  type CrewRequest,
} from "@/services/crew";

interface CrewDetailPanelProps {
  crewMember: Crew | null;
  onClose: () => void;
  onSave: (request: CrewRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(c: Crew | null): CrewRequest {
  if (!c) {
    return { employeeNo: "", crewName: "", status: "ACTIVE" };
  }
  return {
    employeeNo: c.employeeNo ?? "",
    crewName: c.crewName ?? "",
    nameEn: c.nameEn,
    crewRole: c.crewRole,
    licenseType: c.licenseType,
    licenseNo: c.licenseNo,
    licenseExpiry: c.licenseExpiry,
    medicalExpiry: c.medicalExpiry,
    phone: c.phone,
    email: c.email,
    birthDate: c.birthDate,
    totalFlightHours: c.totalFlightHours,
    status: c.status ?? "ACTIVE",
    hireDate: c.hireDate,
    weightKg: c.weightKg,
  };
}

export function CrewDetailPanel({
  crewMember,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: CrewDetailPanelProps) {
  const [formData, setFormData] = React.useState<CrewRequest>(() =>
    toRequest(crewMember)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof CrewRequest, string>>
  >({});

  React.useEffect(() => {
    setFormData(toRequest(crewMember));
    setErrors({});
  }, [crewMember]);

  const isCreating = crewMember === null;
  const isBusy = isSaving || isDeleting;
  const deactivate = useDeactivateCrew();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.employeeNo?.trim()) {
      nextErrors.employeeNo = "필수 항목입니다.";
    }
    if (!formData.crewName?.trim()) {
      nextErrors.crewName = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("필수 항목을 입력해주세요.");
      return;
    }

    setErrors({});
    await onSave(formData, crewMember?.id);
  };

  const update = <K extends keyof CrewRequest>(
    field: K,
    value: CrewRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleDeactivate = async () => {
    if (!crewMember?.id) return;
    const reason = prompt("비활성화 사유를 입력하세요.");
    if (reason === null) return;
    try {
      await deactivate.mutateAsync({
        id: crewMember.id,
        reason: reason || undefined,
      });
      toast.success("승무원이 비활성화되었습니다.");
      onClose();
    } catch {
      // noop
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {isCreating ? "New Crew" : "Edit Crew"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "승무원 신규 등록"
              : `Crew ID: ${crewMember?.id ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && crewMember?.id ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy || deactivate.isPending}
                onClick={handleDeactivate}
              >
                {deactivate.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Ban className="h-4 w-4" />
                )}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isBusy}
                onClick={async () => {
                  if (confirm("이 승무원을 삭제하시겠습니까?")) {
                    await onDelete(crewMember.id as string);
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
            </>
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
                <div className="space-y-1.5">
                  <Label
                    htmlFor="employeeNo"
                    className={cn(errors.employeeNo && "text-destructive")}
                  >
                    Employee No *
                  </Label>
                  <Input
                    id="employeeNo"
                    value={formData.employeeNo ?? ""}
                    onChange={(e) => update("employeeNo", e.target.value)}
                    required
                    aria-invalid={!!errors.employeeNo}
                    className={cn(
                      "h-9 text-sm font-mono",
                      errors.employeeNo &&
                        "border-destructive focus-visible:ring-destructive/50"
                    )}
                  />
                  {errors.employeeNo && (
                    <p className="text-destructive text-xs">
                      {errors.employeeNo}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="crewName"
                    className={cn(errors.crewName && "text-destructive")}
                  >
                    Name *
                  </Label>
                  <Input
                    id="crewName"
                    value={formData.crewName ?? ""}
                    onChange={(e) => update("crewName", e.target.value)}
                    required
                    aria-invalid={!!errors.crewName}
                    className={cn(
                      "h-9 text-sm",
                      errors.crewName &&
                        "border-destructive focus-visible:ring-destructive/50"
                    )}
                  />
                  {errors.crewName && (
                    <p className="text-destructive text-xs">
                      {errors.crewName}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="crewRole">Role</Label>
                  <Select
                    value={formData.crewRole ?? ""}
                    onValueChange={(v) => update("crewRole", v)}
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PIC">PIC</SelectItem>
                      <SelectItem value="SIC">SIC</SelectItem>
                      <SelectItem value="CABIN">CABIN</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="licenseType">License Type</Label>
                  <Input
                    id="licenseType"
                    value={formData.licenseType ?? ""}
                    onChange={(e) => update("licenseType", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="licenseNo">License No</Label>
                  <Input
                    id="licenseNo"
                    value={formData.licenseNo ?? ""}
                    onChange={(e) => update("licenseNo", e.target.value)}
                    className="h-9 text-sm font-mono"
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
                Save Crew
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
