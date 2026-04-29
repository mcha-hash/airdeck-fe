"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, X, Trash2, Save, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import type { Waypoint, WaypointRequest } from "@/services/waypoint";

interface WaypointsDetailPanelProps {
  waypoint: Waypoint | null;
  onClose: () => void;
  onSave: (request: WaypointRequest, code?: string) => Promise<void> | void;
  onDelete: (code: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(w: Waypoint | null): WaypointRequest {
  if (!w) {
    return {
      waypointCode: "",
      waypointName: "",
    };
  }
  return {
    waypointCode: w.waypointCode ?? "",
    waypointName: w.waypointName ?? "",
    latitude: w.latitude,
    longitude: w.longitude,
  };
}

function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

type FormErrors = Partial<{
  waypointCode: string;
  waypointName: string;
  latitude: string;
  longitude: string;
}>;

export function WaypointsDetailPanel({
  waypoint,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: WaypointsDetailPanelProps) {
  const { t } = useLanguage();
  const [formData, setFormData] = React.useState<WaypointRequest>(() =>
    toRequest(waypoint)
  );
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    setFormData(toRequest(waypoint));
    setErrors({});
  }, [waypoint]);

  const isCreating = waypoint === null;
  const isBusy = isSaving || isDeleting;

  const update = <K extends keyof WaypointRequest>(
    field: K,
    value: WaypointRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: FormErrors = {};
    if (!formData.waypointCode?.trim()) {
      nextErrors.waypointCode = t({ ko: "필수 항목입니다.", en: "This field is required." });
    }
    if (!formData.waypointName?.trim()) {
      nextErrors.waypointName = t({ ko: "필수 항목입니다.", en: "This field is required." });
    }
    if (
      typeof formData.latitude === "number" &&
      (formData.latitude < -90 || formData.latitude > 90)
    ) {
      nextErrors.latitude = t({ ko: "위도는 -90~90 범위여야 합니다.", en: "Latitude must be between -90 and 90." });
    }
    if (
      typeof formData.longitude === "number" &&
      (formData.longitude < -180 || formData.longitude > 180)
    ) {
      nextErrors.longitude = t({ ko: "경도는 -180~180 범위여야 합니다.", en: "Longitude must be between -180 and 180." });
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t({ ko: "필수 항목을 입력해주세요.", en: "Please fill required fields." }));
      return;
    }

    setErrors({});
    await onSave(formData, waypoint?.waypointCode);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t({ ko: "웨이포인트 삭제", en: "Delete Waypoint" })}
        description={t({
          ko: "이 웨이포인트를 삭제하시겠습니까?",
          en: "Are you sure you want to delete this waypoint?",
        })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          await onDelete(waypoint!.waypointCode as string);
          onClose();
        }}
      />

      {/* 헤더 */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            {isCreating
              ? t({ ko: "신규 웨이포인트", en: "New Waypoint" })
              : t({ ko: "웨이포인트 수정", en: "Edit Waypoint" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t({ ko: "웨이포인트 신규 등록", en: "Register new waypoint" })
              : `Code: ${waypoint?.waypointCode ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && waypoint?.waypointCode ? (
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
          defaultValue="info"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "grid w-full",
                isCreating ? "grid-cols-1" : "grid-cols-2"
              )}
            >
              <TabsTrigger value="info">
                {t({ ko: "기본 정보", en: "Info" })}
              </TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">
                  {t({ ko: "시스템", en: "System" })}
                </TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">

              {/* ── Info 탭 ── */}
              <TabsContent value="info" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t({ ko: "식별 정보", en: "Identification" })}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    {/* waypointCode — 신규: 입력 가능 / 수정: disabled */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="waypointCode"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.waypointCode && "text-destructive"
                        )}
                      >
                        {t({ ko: "웨이포인트 코드 *", en: "Waypoint Code *" })}
                      </Label>
                      <Input
                        id="waypointCode"
                        value={formData.waypointCode ?? ""}
                        onChange={(e) => update("waypointCode", e.target.value)}
                        disabled={!isCreating}
                        required
                        aria-invalid={!!errors.waypointCode}
                        className={cn(
                          "h-9 text-sm font-mono",
                          !isCreating && "bg-muted text-muted-foreground cursor-not-allowed",
                          errors.waypointCode &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder="e.g. WP-001"
                      />
                      {errors.waypointCode ? (
                        <p className="text-destructive text-xs">
                          {errors.waypointCode}
                        </p>
                      ) : null}
                    </div>

                    {/* waypointName */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="waypointName"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.waypointName && "text-destructive"
                        )}
                      >
                        {t({ ko: "웨이포인트 이름 *", en: "Waypoint Name *" })}
                      </Label>
                      <Input
                        id="waypointName"
                        value={formData.waypointName ?? ""}
                        onChange={(e) => update("waypointName", e.target.value)}
                        required
                        aria-invalid={!!errors.waypointName}
                        className={cn(
                          "h-9 text-sm",
                          errors.waypointName &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder="e.g. AGUDA"
                      />
                      {errors.waypointName ? (
                        <p className="text-destructive text-xs">
                          {errors.waypointName}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* 좌표 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t({ ko: "좌표 (선택)", en: "Coordinates (optional)" })}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="latitude"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.latitude && "text-destructive"
                        )}
                      >
                        {t({ ko: "위도 (−90 ~ 90)", en: "Latitude (−90 ~ 90)" })}
                      </Label>
                      <Input
                        id="latitude"
                        type="number"
                        step="0.000001"
                        min={-90}
                        max={90}
                        value={
                          typeof formData.latitude === "number"
                            ? formData.latitude
                            : ""
                        }
                        onChange={(e) =>
                          update("latitude", numberValue(e.target.value))
                        }
                        aria-invalid={!!errors.latitude}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.latitude &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder="e.g. 37.5535"
                      />
                      {errors.latitude ? (
                        <p className="text-destructive text-xs">
                          {errors.latitude}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="longitude"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.longitude && "text-destructive"
                        )}
                      >
                        {t({ ko: "경도 (−180 ~ 180)", en: "Longitude (−180 ~ 180)" })}
                      </Label>
                      <Input
                        id="longitude"
                        type="number"
                        step="0.000001"
                        min={-180}
                        max={180}
                        value={
                          typeof formData.longitude === "number"
                            ? formData.longitude
                            : ""
                        }
                        onChange={(e) =>
                          update("longitude", numberValue(e.target.value))
                        }
                        aria-invalid={!!errors.longitude}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.longitude &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder="e.g. 126.7969"
                      />
                      {errors.longitude ? (
                        <p className="text-destructive text-xs">
                          {errors.longitude}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ── System 탭 ── */}
              {!isCreating && waypoint ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">
                      {t({ ko: "시스템 정보", en: "System Info" })}
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">
                        {t({ ko: "등록일시", en: "Created" })}
                      </dt>
                      <dd className="font-mono">
                        {waypoint.createdAt
                          ? new Date(waypoint.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t({ ko: "수정일시", en: "Updated" })}
                      </dt>
                      <dd className="font-mono">
                        {waypoint.updatedAt
                          ? new Date(waypoint.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}

            </div>
          </ScrollArea>
        </Tabs>

        {/* Footer */}
        <div className="border-t border-border p-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            {t({ ko: "취소", en: "Cancel" })}
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t({ ko: "저장 중…", en: "Saving..." })}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t({ ko: "웨이포인트 저장", en: "Save Waypoint" })}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
