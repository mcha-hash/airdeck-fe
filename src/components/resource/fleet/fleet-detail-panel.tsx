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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  X,
  Trash2,
  Save,
  Plane,
  Tag,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { Aircraft, AircraftRequest } from "@/services/aircraft";
import { FLEET_STATUS, getStatusConfig } from "@/lib/status";

interface FleetDetailPanelProps {
  aircraft: Aircraft | null;
  onClose: () => void;
  onSave: (request: AircraftRequest, id?: string) => Promise<void> | void;
  onDelete: (aircraftId: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

const aircraftStatuses = [
  "AVAILABLE",
  "IN_FLIGHT",
  "MAINTENANCE",
  "GROUNDED",
] as const;

function toRequest(aircraft: Aircraft | null): AircraftRequest {
  if (!aircraft) {
    return { registrationNo: "", status: "AVAILABLE" };
  }
  return {
    registrationNo: aircraft.registrationNo ?? "",
    aircraftType: aircraft.aircraftType,
    aircraftModel: aircraft.aircraftModel,
    manufacturer: aircraft.manufacturer,
    serialNo: aircraft.serialNo,
    manufactureDate: aircraft.manufactureDate,
    maxPassenger: aircraft.maxPassenger,
    status: aircraft.status,
    memo: aircraft.memo,
  };
}

export function FleetDetailPanel({
  aircraft,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: FleetDetailPanelProps) {
  const [formData, setFormData] = React.useState<AircraftRequest>(() =>
    toRequest(aircraft)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof AircraftRequest, string>>
  >({});

  React.useEffect(() => {
    setFormData(toRequest(aircraft));
    setErrors({});
  }, [aircraft]);

  const isCreating = aircraft === null;
  const isBusy = isSaving || isDeleting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.registrationNo?.trim()) {
      nextErrors.registrationNo = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("필수 항목을 입력해주세요.");
      return;
    }

    setErrors({});
    await onSave(formData, aircraft?.id);
  };

  const updateField = <K extends keyof AircraftRequest>(
    field: K,
    value: AircraftRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const currentStatus = (formData.status ?? "AVAILABLE").toUpperCase();
  const currentInfo = getStatusConfig(FLEET_STATUS, currentStatus);
  const CurrentIcon = currentInfo.icon ?? Plane;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary" />
            {isCreating ? "New Aircraft" : "Edit Aircraft"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "Register a new aircraft to the fleet"
              : `Aircraft ID: ${aircraft?.id ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && aircraft?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy}
              onClick={async () => {
                if (confirm("Are you sure you want to delete this aircraft?")) {
                  await onDelete(aircraft.id as string);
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
        <Tabs
          defaultValue="basic"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="status">Operations</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Tag className="h-4 w-4 text-primary" />
                      Identification
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label
                          htmlFor="registrationNo"
                          className={cn(
                            "text-sm",
                            errors.registrationNo && "text-destructive"
                          )}
                        >
                          Registration No *
                        </Label>
                        <Input
                          id="registrationNo"
                          value={formData.registrationNo ?? ""}
                          onChange={(e) =>
                            updateField("registrationNo", e.target.value)
                          }
                          placeholder="e.g. HL-9201"
                          required
                          aria-invalid={!!errors.registrationNo}
                          className={cn(
                            "h-9 text-sm font-mono",
                            errors.registrationNo &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {errors.registrationNo && (
                          <p className="text-destructive text-xs">
                            {errors.registrationNo}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="aircraftType" className="text-sm">
                          Aircraft Type
                        </Label>
                        <Input
                          id="aircraftType"
                          value={formData.aircraftType ?? ""}
                          onChange={(e) =>
                            updateField("aircraftType", e.target.value)
                          }
                          placeholder="e.g. Helicopter"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="aircraftModel" className="text-sm">
                          Aircraft Model
                        </Label>
                        <Input
                          id="aircraftModel"
                          value={formData.aircraftModel ?? ""}
                          onChange={(e) =>
                            updateField("aircraftModel", e.target.value)
                          }
                          placeholder="e.g. AW139"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="manufacturer" className="text-sm">
                          Manufacturer
                        </Label>
                        <Input
                          id="manufacturer"
                          value={formData.manufacturer ?? ""}
                          onChange={(e) =>
                            updateField("manufacturer", e.target.value)
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="serialNo" className="text-sm">
                          Serial No
                        </Label>
                        <Input
                          id="serialNo"
                          value={formData.serialNo ?? ""}
                          onChange={(e) =>
                            updateField("serialNo", e.target.value)
                          }
                          className="h-9 text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="status" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Operational Status
                    </h3>
                    <div className="space-y-1.5">
                      <Label htmlFor="status" className="text-sm">
                        Current Status
                      </Label>
                      <Select
                        value={currentStatus}
                        onValueChange={(value) => updateField("status", value)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue>
                            <div className="flex items-center gap-2">
                              <CurrentIcon className="h-4 w-4" />
                              <Badge
                                variant="outline"
                                className={cn(
                                  currentInfo.color,
                                  "border-none px-2 py-0 h-5 text-[10px] uppercase"
                                )}
                              >
                                {currentStatus}
                              </Badge>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {aircraftStatuses.map((status) => {
                            const info = getStatusConfig(FLEET_STATUS, status);
                            const Icon = info.icon ?? Plane;
                            return (
                              <SelectItem key={status} value={status}>
                                <div className="flex items-center gap-2">
                                  <Icon className="h-4 w-4" />
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      info.color,
                                      "border-none px-2 py-0 h-5 text-[10px] uppercase"
                                    )}
                                  >
                                    {status}
                                  </Badge>
                                </div>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="memo" className="text-sm">
                        Memo
                      </Label>
                      <Input
                        id="memo"
                        value={formData.memo ?? ""}
                        onChange={(e) => updateField("memo", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                </TabsContent>
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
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
                Save Aircraft
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
