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
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, X, Trash2, Save, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Passenger, PassengerRequest } from "@/services/passenger";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

interface PassengersDetailPanelProps {
  passenger: Passenger | null;
  onClose: () => void;
  onSave: (request: PassengerRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(p: Passenger | null): PassengerRequest {
  if (!p) {
    return { passengerName: "", status: "ACTIVE" };
  }
  return {
    passengerName: p.passengerName ?? "",
    nameEn: p.nameEn ?? undefined,
    birthDate: p.birthDate ?? undefined,
    gender: p.gender ?? undefined,
    nationality: p.nationality ?? undefined,
    companyId: undefined,
    internalExternal: p.internalExternal ?? undefined,
    position: p.position ?? undefined,
    weightKg: p.weightKg ?? undefined,
    status: p.status ?? "ACTIVE",
    phone: p.phone ?? undefined,
    email: p.email ?? undefined,
    address: p.address ?? undefined,
    emergencyContact: p.emergencyContact ?? undefined,
    emergencyPhone: p.emergencyPhone ?? undefined,
    idType: p.idType ?? undefined,
    idNumber: p.idNumber ?? undefined,
    privacyConsent: p.privacyConsent ?? false,
    privacyExpiryDate: p.privacyExpiryDate ?? undefined,
    memo: p.memo ?? undefined,
  };
}

// input[type=date] 값 — ISO datetime 이 내려오는 경우에도 앞 10자만 사용
function dateValue(v: string | null | undefined): string {
  if (!v) return "";
  return v.length >= 10 ? v.slice(0, 10) : v;
}

// number input → number | undefined (빈 문자열/NaN 방어)
function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function PassengersDetailPanel({
  passenger,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: PassengersDetailPanelProps) {
  const [formData, setFormData] = React.useState<PassengerRequest>(() =>
    toRequest(passenger)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof PassengerRequest, string>>
  >({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    setFormData(toRequest(passenger));
    setErrors({});
  }, [passenger]);

  const isCreating = passenger === null;
  const isBusy = isSaving || isDeleting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.passengerName?.trim()) {
      nextErrors.passengerName = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("필수 항목을 입력해주세요.");
      return;
    }

    setErrors({});
    await onSave(formData, passenger?.id);
  };

  const update = <K extends keyof PassengerRequest>(
    field: K,
    value: PassengerRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="탑승객 삭제"
        description="이 탑승객을 삭제하시겠습니까?"
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          await onDelete(passenger!.id as string);
          onClose();
        }}
      />
      {/* 상단 헤더 */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <UserCircle className="h-5 w-5 text-primary" />
            {isCreating ? "New Passenger" : "Edit Passenger"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "탑승객 신규 등록"
              : `Passenger ID: ${passenger?.id ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && passenger?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy}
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
          {/* TabsList */}
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "grid w-full",
                isCreating ? "grid-cols-3" : "grid-cols-4"
              )}
            >
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="contact">Contact</TabsTrigger>
              <TabsTrigger value="identification">ID & Privacy</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">System</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">
              {/* Profile 탭 */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <div className="grid gap-3 grid-cols-2">
                    {/* passengerName */}
                    <div className="space-y-1.5 col-span-2">
                      <Label
                        htmlFor="passengerName"
                        className={cn(errors.passengerName && "text-destructive")}
                      >
                        Passenger Name *
                      </Label>
                      <Input
                        id="passengerName"
                        value={formData.passengerName ?? ""}
                        onChange={(e) => update("passengerName", e.target.value)}
                        required
                        aria-invalid={!!errors.passengerName}
                        className={cn(
                          "h-9 text-sm",
                          errors.passengerName &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                      />
                      {errors.passengerName && (
                        <p className="text-destructive text-xs">
                          {errors.passengerName}
                        </p>
                      )}
                    </div>
                    {/* nameEn */}
                    <div className="space-y-1.5">
                      <Label htmlFor="nameEn">Name (EN)</Label>
                      <Input
                        id="nameEn"
                        value={formData.nameEn ?? ""}
                        onChange={(e) =>
                          update("nameEn", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* birthDate */}
                    <div className="space-y-1.5">
                      <Label htmlFor="birthDate">Birth Date</Label>
                      <Input
                        id="birthDate"
                        type="date"
                        value={dateValue(formData.birthDate)}
                        onChange={(e) =>
                          update("birthDate", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* gender */}
                    <div className="space-y-1.5">
                      <Label htmlFor="gender">Gender</Label>
                      <Input
                        id="gender"
                        value={formData.gender ?? ""}
                        onChange={(e) =>
                          update("gender", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* nationality */}
                    <div className="space-y-1.5">
                      <Label htmlFor="nationality">Nationality</Label>
                      <Input
                        id="nationality"
                        value={formData.nationality ?? ""}
                        onChange={(e) =>
                          update("nationality", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* companyId */}
                    <div className="space-y-1.5">
                      <Label htmlFor="companyId">Company ID</Label>
                      <Input
                        id="companyId"
                        value={formData.companyId ?? ""}
                        onChange={(e) =>
                          update("companyId", e.target.value || undefined)
                        }
                        placeholder="Company UUID"
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    {/* internalExternal */}
                    <div className="space-y-1.5">
                      <Label htmlFor="internalExternal">Internal / External</Label>
                      <Input
                        id="internalExternal"
                        value={formData.internalExternal ?? ""}
                        onChange={(e) =>
                          update("internalExternal", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* position */}
                    <div className="space-y-1.5">
                      <Label htmlFor="position">Position</Label>
                      <Input
                        id="position"
                        value={formData.position ?? ""}
                        onChange={(e) =>
                          update("position", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* weightKg */}
                    <div className="space-y-1.5">
                      <Label htmlFor="weightKg">Weight (kg)</Label>
                      <Input
                        id="weightKg"
                        type="number"
                        step="0.1"
                        value={formData.weightKg ?? ""}
                        onChange={(e) =>
                          update("weightKg", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    {/* status */}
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
              </TabsContent>

              {/* Contact 탭 */}
              <TabsContent value="contact" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <div className="grid gap-3 grid-cols-2">
                    {/* phone */}
                    <div className="space-y-1.5">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        value={formData.phone ?? ""}
                        onChange={(e) =>
                          update("phone", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* email */}
                    <div className="space-y-1.5">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email ?? ""}
                        onChange={(e) =>
                          update("email", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* address */}
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Input
                        id="address"
                        value={formData.address ?? ""}
                        onChange={(e) =>
                          update("address", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* emergencyContact */}
                    <div className="space-y-1.5">
                      <Label htmlFor="emergencyContact">Emergency Contact</Label>
                      <Input
                        id="emergencyContact"
                        value={formData.emergencyContact ?? ""}
                        onChange={(e) =>
                          update("emergencyContact", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* emergencyPhone */}
                    <div className="space-y-1.5">
                      <Label htmlFor="emergencyPhone">Emergency Phone</Label>
                      <Input
                        id="emergencyPhone"
                        value={formData.emergencyPhone ?? ""}
                        onChange={(e) =>
                          update("emergencyPhone", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Identification & Privacy 탭 */}
              <TabsContent value="identification" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <div className="grid gap-3 grid-cols-2">
                    {/* idType */}
                    <div className="space-y-1.5">
                      <Label htmlFor="idType">ID Type</Label>
                      <Input
                        id="idType"
                        value={formData.idType ?? ""}
                        onChange={(e) =>
                          update("idType", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* idNumber */}
                    <div className="space-y-1.5">
                      <Label htmlFor="idNumber">ID Number</Label>
                      <Input
                        id="idNumber"
                        value={formData.idNumber ?? ""}
                        onChange={(e) =>
                          update("idNumber", e.target.value || undefined)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    {/* privacyConsent */}
                    <div className="space-y-1.5 col-span-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="privacyConsent"
                          checked={formData.privacyConsent ?? false}
                          onCheckedChange={(checked) =>
                            update("privacyConsent", checked === true)
                          }
                        />
                        <Label htmlFor="privacyConsent" className="cursor-pointer">
                          개인정보 수집 동의
                        </Label>
                      </div>
                    </div>
                    {/* privacyExpiryDate */}
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="privacyExpiryDate">Privacy Expiry Date</Label>
                      <Input
                        id="privacyExpiryDate"
                        type="date"
                        value={dateValue(formData.privacyExpiryDate)}
                        onChange={(e) =>
                          update("privacyExpiryDate", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* memo */}
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="memo">Memo</Label>
                      <Textarea
                        id="memo"
                        rows={4}
                        value={formData.memo ?? ""}
                        onChange={(e) =>
                          update("memo", e.target.value || undefined)
                        }
                        className="text-sm resize-none"
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* System 탭 — 신규 생성 시 숨김 */}
              {!isCreating && passenger ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-md font-semibold">System Info</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">Created</dt>
                      <dd className="font-mono">
                        {passenger.createdAt
                          ? new Date(passenger.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">Updated</dt>
                      <dd className="font-mono">
                        {passenger.updatedAt
                          ? new Date(passenger.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}
            </div>
          </ScrollArea>
        </Tabs>

        {/* 하단 버튼 */}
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
                Save Passenger
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
