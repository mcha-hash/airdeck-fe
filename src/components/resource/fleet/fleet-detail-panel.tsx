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
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, X, Trash2, Save, Plane } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ktToKmh } from "@/lib/units";
import {
  useAircraftPhoto,
  useDeleteAircraftPhoto,
  useUploadAircraftPhoto,
  type Aircraft,
  type AircraftRequest,
} from "@/services/aircraft";
import { AIRCRAFT_TYPE, FLEET_STATUS, getStatusConfig, statusLabel } from "@/lib/status";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PhotoUploader } from "@/components/common/photo-uploader";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { FormGrid } from "@/components/common/form-grid";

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
  "RETIRED",
] as const;

function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function toRequest(aircraft: Aircraft | null): AircraftRequest {
  if (!aircraft) {
    return { registrationNo: "", status: "AVAILABLE" };
  }
  return {
    registrationNo: aircraft.registrationNo ?? "",
    aircraftType: aircraft.aircraftType ?? undefined,
    aircraftModel: aircraft.aircraftModel ?? undefined,
    manufacturer: aircraft.manufacturer ?? undefined,
    serialNo: aircraft.serialNo ?? undefined,
    manufactureDate: aircraft.manufactureDate ?? undefined,
    maxPassenger: aircraft.maxPassenger ?? undefined,
    maxWeightKg: aircraft.maxWeightKg ?? undefined,
    emptyWeightKg: aircraft.emptyWeightKg ?? undefined,
    maxZeroFuelWeight: aircraft.maxZeroFuelWeight ?? undefined,
    maxLandingWeight: aircraft.maxLandingWeight ?? undefined,
    fuelCapacityLiter: aircraft.fuelCapacityLiter ?? undefined,
    cruiseSpeedKt: aircraft.cruiseSpeedKt ?? undefined,
    rangeNm: aircraft.rangeNm ?? undefined,
    emptyWeightCg: aircraft.emptyWeightCg ?? undefined,
    cgForwardLimit: aircraft.cgForwardLimit ?? undefined,
    cgAftLimit: aircraft.cgAftLimit ?? undefined,
    totalFlightHours: aircraft.totalFlightHours ?? undefined,
    registrationExpiry: aircraft.registrationExpiry ?? undefined,
    insuranceExpiry: aircraft.insuranceExpiry ?? undefined,
    aocNo: aircraft.aocNo ?? undefined,
    status: aircraft.status ?? "AVAILABLE",
    memo: aircraft.memo ?? undefined,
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
  // React Compiler(prod 전용, babel-plugin-react-compiler@1.0.0)가 nullable `aircraft` prop 의
  // 옵셔널 체이닝 의존성을 메모 비교 코드에서 bare 접근(`aircraft.registrationNo`)으로 생성 →
  // 신규 등록(aircraft=null) 시 "Cannot read properties of null" 로 크래시한다. 이 폼은 hot path
  // 가 아니므로 컴파일러 opt-out 으로 회귀 없이 해결한다. eslint-plugin(19.1.0-rc.2)은 babel-plugin
  // 과 버전 차로 이 directive 를 "unused" 로 오탐하므로 해당 룰만 억제한다(빌드가 authoritative).
  // eslint-disable-next-line react-compiler/react-compiler
  "use no memo";

  const [formData, setFormData] = React.useState<AircraftRequest>(() =>
    toRequest(aircraft)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof AircraftRequest, string>>
  >({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  React.useEffect(() => {
    setFormData(toRequest(aircraft));
    setErrors({});
  }, [aircraft]);

  const isCreating = aircraft === null;
  const isBusy = isSaving || isDeleting;

  // 사진 (registrationNo PK)
  const photoQuery = useAircraftPhoto(aircraft?.registrationNo);
  const uploadPhotoMutation = useUploadAircraftPhoto();
  const deletePhotoMutation = useDeleteAircraftPhoto();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.registrationNo?.trim()) {
      nextErrors.registrationNo = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t({ ko: "필수 항목을 입력해주세요.", en: "Please fill required fields." }));
      return;
    }

    setErrors({});
    await onSave(formData, aircraft?.registrationNo);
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
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t({ ko: "항공기 삭제", en: "Delete Aircraft" })}
        description={t({ ko: "이 항공기를 삭제하시겠습니까?", en: "Are you sure you want to delete this aircraft?" })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          await onDelete(aircraft!.registrationNo as string);
          onClose();
        }}
      />

      {/* 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div className="flex items-center gap-3 min-w-0">
          <PhotoUploader
            blob={photoQuery.data}
            name={aircraft?.registrationNo}
            fallbackIcon={Plane}
            size={60}
            isLoading={
              uploadPhotoMutation.isPending ||
              deletePhotoMutation.isPending ||
              (photoQuery.isFetching && !photoQuery.data)
            }
            disabled={isCreating || !aircraft?.registrationNo}
            onUpload={async (file) => {
              if (!aircraft?.registrationNo) return;
              try {
                await uploadPhotoMutation.mutateAsync({
                  id: aircraft.registrationNo,
                  file,
                });
                toast.success(t({ ko: "사진이 업로드되었습니다.", en: "Photo uploaded." }));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
            onDelete={async () => {
              if (!aircraft?.registrationNo) return;
              try {
                await deletePhotoMutation.mutateAsync(aircraft.registrationNo);
                toast.success(t({ ko: "사진이 삭제되었습니다.", en: "Photo removed." }));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
          />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground leading-tight">
              {isCreating
                ? t({ ko: "신규 항공기", en: "New Aircraft" })
                : t({ ko: "항공기 수정", en: "Edit Aircraft" })}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {isCreating
                ? t({ ko: "새 항공기를 기체 목록에 등록합니다", en: "Register a new aircraft to the fleet" })
                : t({ ko: `등록번호: ${aircraft?.registrationNo ?? "-"}`, en: `Registration: ${aircraft?.registrationNo ?? "-"}` })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && aircraft?.registrationNo ? (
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
          {/* TabsList */}
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-3" : "md:grid md:grid-cols-4",
              )}
            >
              <TabsTrigger value="profile">{t({ ko: "프로필", en: "Profile" })}</TabsTrigger>
              <TabsTrigger value="specs">{t({ ko: "제원", en: "Specs" })}</TabsTrigger>
              <TabsTrigger value="certifications">{t({ ko: "인증", en: "Certifications" })}</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">
              {/* Profile 탭 */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t({ ko: "항공기 프로필", en: "Aircraft Profile" })}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* registrationNo */}
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="registrationNo"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.registrationNo && "text-destructive"
                        )}
                      >
                        {t({ ko: "등록번호", en: "Registration No" })} *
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

                    {/* aircraftType */}
                    <div className="space-y-1.5">
                      <Label htmlFor="aircraftType" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "기종", en: "Aircraft Type" })}
                      </Label>
                      {/* BE enum 확정 전 기본값 */}
                      <Select
                        value={formData.aircraftType ?? ""}
                        onValueChange={(v) => updateField("aircraftType", v || undefined)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder={t({ ko: "선택", en: "Select" })} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(AIRCRAFT_TYPE).map((k) => (
                            <SelectItem key={k} value={k}>
                              {statusLabel(t, AIRCRAFT_TYPE[k].label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* aircraftModel */}
                    <div className="space-y-1.5">
                      <Label htmlFor="aircraftModel" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "모델", en: "Aircraft Model" })}
                      </Label>
                      <Input
                        id="aircraftModel"
                        value={formData.aircraftModel ?? ""}
                        onChange={(e) =>
                          updateField("aircraftModel", e.target.value || undefined)
                        }
                        placeholder="e.g. AW139"
                        className="h-9 text-sm"
                      />
                    </div>

                    {/* manufacturer */}
                    <div className="space-y-1.5">
                      <Label htmlFor="manufacturer" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "제조사", en: "Manufacturer" })}
                      </Label>
                      <Input
                        id="manufacturer"
                        value={formData.manufacturer ?? ""}
                        onChange={(e) =>
                          updateField("manufacturer", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>

                    {/* serialNo */}
                    <div className="space-y-1.5">
                      <Label htmlFor="serialNo" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "제조번호", en: "Serial No" })}
                      </Label>
                      <Input
                        id="serialNo"
                        value={formData.serialNo ?? ""}
                        onChange={(e) =>
                          updateField("serialNo", e.target.value || undefined)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* manufactureDate */}
                    <div className="space-y-1.5">
                      <Label htmlFor="manufactureDate" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "제조일", en: "Manufacture Date" })}
                      </Label>
                      <DatePickerHybrid
                        id="manufactureDate"
                        value={formData.manufactureDate ?? ""}
                        onChange={(v) => updateField("manufactureDate", v || undefined)}
                        className="h-9"
                      />
                    </div>

                    {/* status */}
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="status" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "상태", en: "Status" })}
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
                                  "border-none px-2 py-0 h-5 text-xs uppercase"
                                )}
                              >
                                {statusLabel(t, currentInfo.label)}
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
                                      "border-none px-2 py-0 h-5 text-xs uppercase"
                                    )}
                                  >
                                    {statusLabel(t, info.label)}
                                  </Badge>
                                </div>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                  </FormGrid>
                </div>
              </TabsContent>

              {/* Specs 탭 */}
              <TabsContent value="specs" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t({ ko: "제원", en: "Specifications" })}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* maxPassenger */}
                    <div className="space-y-1.5">
                      <Label htmlFor="maxPassenger" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "최대 승객", en: "Max Passenger" })}
                      </Label>
                      <Input
                        id="maxPassenger"
                        type="number"
                        min={0}
                        step="1"
                        value={formData.maxPassenger ?? ""}
                        onChange={(e) =>
                          updateField("maxPassenger", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* maxWeightKg */}
                    <div className="space-y-1.5">
                      <Label htmlFor="maxWeightKg" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "최대 중량 (kg)", en: "Max Weight (kg)" })}
                      </Label>
                      <Input
                        id="maxWeightKg"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.maxWeightKg ?? ""}
                        onChange={(e) =>
                          updateField("maxWeightKg", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* emptyWeightKg */}
                    <div className="space-y-1.5">
                      <Label htmlFor="emptyWeightKg" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "자중 (kg)", en: "Empty Weight (kg)" })}
                      </Label>
                      <Input
                        id="emptyWeightKg"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.emptyWeightKg ?? ""}
                        onChange={(e) =>
                          updateField("emptyWeightKg", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* maxZeroFuelWeight */}
                    <div className="space-y-1.5">
                      <Label htmlFor="maxZeroFuelWeight" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "최대 무연료 중량 (kg)", en: "Max Zero Fuel Weight (kg)" })}
                      </Label>
                      <Input
                        id="maxZeroFuelWeight"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.maxZeroFuelWeight ?? ""}
                        onChange={(e) =>
                          updateField("maxZeroFuelWeight", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* maxLandingWeight */}
                    <div className="space-y-1.5">
                      <Label htmlFor="maxLandingWeight" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "최대 착륙 중량 (kg)", en: "Max Landing Weight (kg)" })}
                      </Label>
                      <Input
                        id="maxLandingWeight"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.maxLandingWeight ?? ""}
                        onChange={(e) =>
                          updateField("maxLandingWeight", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* fuelCapacityLiter */}
                    <div className="space-y-1.5">
                      <Label htmlFor="fuelCapacityLiter" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "연료 용량 (L)", en: "Fuel Capacity (L)" })}
                      </Label>
                      <Input
                        id="fuelCapacityLiter"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.fuelCapacityLiter ?? ""}
                        onChange={(e) =>
                          updateField("fuelCapacityLiter", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* cruiseSpeedKt */}
                    <div className="space-y-1.5">
                      <Label htmlFor="cruiseSpeedKt" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "순항 속도 (kt)", en: "Cruise Speed (kt)" })}
                      </Label>
                      <Input
                        id="cruiseSpeedKt"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.cruiseSpeedKt ?? ""}
                        onChange={(e) =>
                          updateField("cruiseSpeedKt", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                      {typeof formData.cruiseSpeedKt === "number" &&
                        formData.cruiseSpeedKt > 0 && (
                          <p className="text-[11px] text-muted-foreground font-mono">
                            ≈ {ktToKmh(formData.cruiseSpeedKt)} km/h
                          </p>
                        )}
                    </div>

                    {/* rangeNm */}
                    <div className="space-y-1.5">
                      <Label htmlFor="rangeNm" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "항속거리 (NM)", en: "Range (NM)" })}
                      </Label>
                      <Input
                        id="rangeNm"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.rangeNm ?? ""}
                        onChange={(e) =>
                          updateField("rangeNm", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* emptyWeightCg */}
                    <div className="space-y-1.5">
                      <Label htmlFor="emptyWeightCg" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "자중 무게중심", en: "Empty Weight CG" })}
                      </Label>
                      <Input
                        id="emptyWeightCg"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.emptyWeightCg ?? ""}
                        onChange={(e) =>
                          updateField("emptyWeightCg", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* cgForwardLimit */}
                    <div className="space-y-1.5">
                      <Label htmlFor="cgForwardLimit" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "무게중심 전방 한계", en: "CG Forward Limit" })}
                      </Label>
                      <Input
                        id="cgForwardLimit"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.cgForwardLimit ?? ""}
                        onChange={(e) =>
                          updateField("cgForwardLimit", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* cgAftLimit */}
                    <div className="space-y-1.5">
                      <Label htmlFor="cgAftLimit" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "무게중심 후방 한계", en: "CG Aft Limit" })}
                      </Label>
                      <Input
                        id="cgAftLimit"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.cgAftLimit ?? ""}
                        onChange={(e) =>
                          updateField("cgAftLimit", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* totalFlightHours */}
                    <div className="space-y-1.5">
                      <Label htmlFor="totalFlightHours" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "총 비행시간", en: "Total Flight Hours" })}
                      </Label>
                      <Input
                        id="totalFlightHours"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.totalFlightHours ?? ""}
                        onChange={(e) =>
                          updateField("totalFlightHours", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                  </FormGrid>
                </div>
              </TabsContent>

              {/* Certifications 탭 */}
              <TabsContent value="certifications" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t({ ko: "인증·자격", en: "Certifications" })}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* registrationExpiry */}
                    <div className="space-y-1.5">
                      <Label htmlFor="registrationExpiry" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "등록 만료", en: "Registration Expiry" })}
                      </Label>
                      <DatePickerHybrid
                        id="registrationExpiry"
                        value={formData.registrationExpiry ?? ""}
                        onChange={(v) => updateField("registrationExpiry", v || undefined)}
                        className="h-9"
                      />
                    </div>

                    {/* insuranceExpiry */}
                    <div className="space-y-1.5">
                      <Label htmlFor="insuranceExpiry" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "보험 만료", en: "Insurance Expiry" })}
                      </Label>
                      <DatePickerHybrid
                        id="insuranceExpiry"
                        value={formData.insuranceExpiry ?? ""}
                        onChange={(v) => updateField("insuranceExpiry", v || undefined)}
                        className="h-9"
                      />
                    </div>

                    {/* aocNo */}
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="aocNo" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "AOC 번호", en: "AOC No" })}
                      </Label>
                      <Input
                        id="aocNo"
                        value={formData.aocNo ?? ""}
                        onChange={(e) =>
                          updateField("aocNo", e.target.value || undefined)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>

                    {/* memo */}
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="memo" className="text-xs font-medium text-muted-foreground">
                        {t({ ko: "메모", en: "Memo" })}
                      </Label>
                      <Textarea
                        id="memo"
                        rows={4}
                        value={formData.memo ?? ""}
                        onChange={(e) =>
                          updateField("memo", e.target.value || undefined)
                        }
                        className="text-sm resize-none"
                      />
                    </div>
                  </FormGrid>
                </div>
              </TabsContent>

              {/* System 탭 — 신규 생성 시 숨김 */}
              {!isCreating && aircraft ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">{t({ ko: "시스템 정보", en: "System Info" })}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t({ ko: "등록일시", en: "Created" })}</dt>
                      <dd className="font-mono">
                        {aircraft.createdAt
                          ? new Date(aircraft.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t({ ko: "수정일시", en: "Updated" })}</dt>
                      <dd className="font-mono">
                        {aircraft.updatedAt
                          ? new Date(aircraft.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}
            </div>
          </ScrollArea>
        </Tabs>

        {/* 하단 고정 버튼 */}
        <div className="border-t border-border p-4 bg-background flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            {t({ ko: "취소", en: "Cancel" })}
          </Button>
          <Button type="submit" disabled={isBusy || !canWrite("resource")}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t({ ko: "저장 중…", en: "Saving..." })}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t({ ko: "항공기 저장", en: "Save Aircraft" })}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
