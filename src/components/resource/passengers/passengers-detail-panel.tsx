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
import { Loader2, X, Trash2, Save, UserCircle } from "lucide-react";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { cn } from "@/lib/utils";
import type { Passenger, PassengerRequest } from "@/services/passenger";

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
    nameEn: p.nameEn,
    birthDate: p.birthDate,
    gender: p.gender,
    nationality: p.nationality,
    idType: p.idType,
    idNumber: p.idNumber,
    phone: p.phone,
    email: p.email,
    weightKg: p.weightKg,
    status: p.status ?? "ACTIVE",
    memo: p.memo,
  };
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
              onClick={async () => {
                if (confirm("이 탑승객을 삭제하시겠습니까?")) {
                  await onDelete(passenger.id as string);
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
                <div className="space-y-1.5">
                  <Label htmlFor="nameEn">Name (EN)</Label>
                  <Input
                    id="nameEn"
                    value={formData.nameEn ?? ""}
                    onChange={(e) => update("nameEn", e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="birthDate">Birth Date</Label>
                  <DatePickerHybrid
                    value={formData.birthDate ?? ""}
                    onChange={(v) => update("birthDate", v)}
                    className="h-9 text-sm"
                    placeholder="YYYY-MM-DD"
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
                  <Label htmlFor="weightKg">Weight (kg)</Label>
                  <Input
                    id="weightKg"
                    type="number"
                    value={formData.weightKg ?? ""}
                    onChange={(e) =>
                      update("weightKg", parseFloat(e.target.value) || undefined)
                    }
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
                Save Passenger
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
