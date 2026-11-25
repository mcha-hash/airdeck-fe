"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { Loader2, X, Trash2, Save, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useDeletePassengerPhoto,
  usePassengerPhoto,
  useUploadPassengerPhoto,
  type Passenger,
  type PassengerRequest,
} from "@/services/passenger";
import { useCompanyList } from "@/services/company";
import { useVipTypeList } from "@/services/vip-type";
import { passengerSchema, flattenIssues } from "@/lib/form-validation";
import {
  displayPassengerEmail,
  synthesizePassengerEmail,
} from "@/lib/passenger-email";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PhotoUploader } from "@/components/common/photo-uploader";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { FormGrid } from "@/components/common/form-grid";
import {
  PASSENGER_GENDER,
  PASSENGER_INTERNAL_EXTERNAL,
  PASSENGER_ID_TYPE,
  statusLabel,
} from "@/lib/status";
import { L } from "@/lib/i18n/common";

interface PassengersDetailPanelProps {
  passenger: Passenger | null;
  onClose: () => void;
  onSave: (request: PassengerRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

// BE 가 enum 필드(gender/internalExternal/idType/privacyConsent)를 swagger 에 enum
// 으로 못박지 않고 string 으로 두어 케이스가 일정하지 않을 수 있다. 화면 enum key
// (PASSENGER_GENDER 등)는 모두 대문자 컨벤션이라, 받은 값을 대문자로 정규화해
// Select 매칭이 안 되어 placeholder 만 보이는 케이스를 방지한다.
function normalizeEnum(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed.toUpperCase() : undefined;
}

function toRequest(p: Passenger | null): PassengerRequest {
  if (!p) {
    return { passengerName: "", email: "" };
  }
  return {
    passengerName: p.passengerName ?? "",
    nameEn: p.nameEn ?? undefined,
    birthDate: p.birthDate ?? undefined,
    gender: normalizeEnum(p.gender),
    nationality: p.nationality ?? undefined,
    // 이전엔 undefined 로 하드코딩되어 회사 선택이 매번 비워졌음 — p.companyId 사용.
    companyId: p.companyId ?? undefined,
    // vipType 은 vip_type.code FK (마스터 참조). enum 아니라 정규화 없이 코드 그대로.
    vipType: p.vipType ?? undefined,
    internalExternal: normalizeEnum(p.internalExternal),
    position: p.position ?? undefined,
    weightKg: p.weightKg ?? undefined,
    phone: p.phone ?? undefined,
    // 합성 식별자는 사용자에게 노출하지 않는다 — 빈 칸으로 두어 실제 주소를 입력할 수 있게 한다.
    email: displayPassengerEmail(p.email),
    address: p.address ?? undefined,
    emergencyContact: p.emergencyContact ?? undefined,
    emergencyPhone: p.emergencyPhone ?? undefined,
    idType: normalizeEnum(p.idType),
    idNumber: p.idNumber ?? undefined,
    privacyConsent: normalizeEnum(p.privacyConsent),
    privacyExpiryDate: p.privacyExpiryDate ?? undefined,
    memo: p.memo ?? undefined,
  };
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
    Record<string, string>
  >({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const companiesQuery = useCompanyList({});
  const companies = (companiesQuery.data ?? []).filter(
    (c): c is NonNullable<typeof c> & { id: string } => typeof c.id === "string"
  );

  // VIP 타입 마스터 — vip_type.code FK 참조. 소수 카테고리 + "해제(일반)" 선택 필요라 Select 사용.
  const vipTypesQuery = useVipTypeList();
  const vipTypes = (vipTypesQuery.data ?? []).filter(
    (v): v is NonNullable<typeof v> & { code: string } =>
      typeof v.code === "string" && v.code.length > 0
  );
  // shadcn Select 는 value="" 를 placeholder 로 취급하므로 "해제" 는 sentinel 로 구분.
  const VIP_NONE = "__none__";

  React.useEffect(() => {
    setFormData(toRequest(passenger));
    setErrors({});
  }, [passenger]);

  const isCreating = passenger === null;
  const isBusy = isSaving || isDeleting;

  // 사진 (email PK = id shim)
  const photoQuery = usePassengerPhoto(passenger?.id);
  const uploadPhotoMutation = useUploadPassengerPhoto();
  const deletePhotoMutation = useDeletePassengerPhoto();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = passengerSchema.safeParse(formData);
    if (!parsed.success) {
      setErrors(flattenIssues(parsed.error.issues, t));
      toast.error(t("resource.passengers.passengers-detail-panel.pleaseCheckYourInput"));
      return;
    }

    setErrors({});
    // 이메일은 선택 항목이지만 PK 자리는 비울 수 없다.
    // 미입력 신규 → 합성 식별자 발급 / 미입력 수정 → 기존 PK 유지(PK 변경 금지).
    const email = (formData.email ?? "").trim();
    await onSave(
      {
        ...formData,
        email: email || passenger?.email || synthesizePassengerEmail(),
      },
      passenger?.id,
    );
  };

  const update = <K extends keyof PassengerRequest>(
    field: K,
    value: PassengerRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.passengers.passengers-detail-panel.deletePassenger")}
        description={t("resource.passengers.passengers-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          if (!passenger?.id) return;
          await onDelete(passenger.id);
          onClose();
        }}
      />
      {/* 상단 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div className="flex items-center gap-3 min-w-0">
          <PhotoUploader
            blob={photoQuery.data}
            name={passenger?.passengerName}
            fallbackIcon={UserCircle}
            size={60}
            isLoading={
              uploadPhotoMutation.isPending ||
              deletePhotoMutation.isPending ||
              (photoQuery.isFetching && !photoQuery.data)
            }
            disabled={isCreating || !passenger?.id}
            onUpload={async (file) => {
              if (!passenger?.id) return;
              try {
                await uploadPhotoMutation.mutateAsync({
                  id: passenger.id,
                  file,
                });
                toast.success(t("resource.passengers.passengers-detail-panel.photoUploaded"));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
            onDelete={async () => {
              if (!passenger?.id) return;
              try {
                await deletePhotoMutation.mutateAsync(passenger.id);
                toast.success(t("resource.passengers.passengers-detail-panel.photoRemoved"));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
          />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-tight">
              {isCreating
                ? t("resource.passengers.passengers-detail-panel.newPassenger")
                : t("resource.passengers.passengers-detail-panel.editPassenger")}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {isCreating
                ? t("resource.passengers.passengers-detail-panel.registerNewPassenger")
                : t("resource.passengers.passengers-detail-panel.passengerIdP", { p: displayPassengerEmail(passenger?.id) || "-" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && passenger?.id ? (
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
              <TabsTrigger value="profile">{t("resource.passengers.passengers-detail-panel.profile")}</TabsTrigger>
              <TabsTrigger value="contact">{t("resource.passengers.passengers-detail-panel.contact")}</TabsTrigger>
              <TabsTrigger value="identification">{t("resource.passengers.passengers-detail-panel.idPrivacy")}</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">{t("resource.passengers.passengers-detail-panel.system")}</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">
              {/* Profile 탭 */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.passengers.passengers-detail-panel.basicInfo")}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* passengerName */}
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="passengerName"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.passengerName && "text-destructive"
                        )}
                      >
                        {t("resource.passengers.passengers-detail-panel.passengerName")} *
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
                      <Label
                        htmlFor="nameEn"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.nameEn")}
                      </Label>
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
                      <Label
                        htmlFor="birthDate"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.birthDate")}
                      </Label>
                      <DatePickerHybrid
                        id="birthDate"
                        value={formData.birthDate ?? undefined}
                        onChange={(v) =>
                          update("birthDate", v || undefined)
                        }
                        className="h-9"
                      />
                    </div>
                    {/* gender */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="gender"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.gender")}
                      </Label>
                      <Select
                        value={formData.gender ?? ""}
                        onValueChange={(v) => update("gender", v || undefined)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.passengers.passengers-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(PASSENGER_GENDER).map((k) => (
                            <SelectItem key={k} value={k}>
                              {statusLabel(t, PASSENGER_GENDER[k].label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* nationality */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="nationality"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.nationality")}
                      </Label>
                      <Input
                        id="nationality"
                        value={formData.nationality ?? ""}
                        onChange={(e) =>
                          update("nationality", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* companyId — 거래처 마스터 PK 참조: SearchableCombobox 의무 적용 */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {t("resource.passengers.passengers-detail-panel.company")}
                      </Label>
                      <SearchableCombobox
                        items={companies}
                        value={formData.companyId ?? ""}
                        onChange={(v) => update("companyId", v || undefined)}
                        getKey={(c) => c.id}
                        getSearchText={(c) => c.companyName ?? ""}
                        renderItem={(c) => (
                          <span className="min-w-0 truncate">{c.companyName ?? "-"}</span>
                        )}
                        placeholder={
                          companiesQuery.isPending
                            ? t("resource.passengers.passengers-detail-panel.loading")
                            : t("resource.passengers.passengers-detail-panel.selectCompany")
                        }
                        searchPlaceholder={t("resource.passengers.passengers-detail-panel.searchCompany")}
                        disabled={companiesQuery.isPending}
                      />
                    </div>
                    {/* internalExternal */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="internalExternal"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.internalExternal")}
                      </Label>
                      <Select
                        value={formData.internalExternal ?? ""}
                        onValueChange={(v) =>
                          update("internalExternal", v || undefined)
                        }
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.passengers.passengers-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(PASSENGER_INTERNAL_EXTERNAL).map((k) => (
                            <SelectItem key={k} value={k}>
                              {statusLabel(t, PASSENGER_INTERNAL_EXTERNAL[k].label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* vipType — vip_type.code FK (마스터 참조). "일반 승객" = 해제(""). */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="vipType"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.vipType")}
                      </Label>
                      <Select
                        value={formData.vipType ? formData.vipType : VIP_NONE}
                        onValueChange={(v) =>
                          update("vipType", v === VIP_NONE ? "" : v)
                        }
                        disabled={vipTypesQuery.isPending}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue
                            placeholder={
                              vipTypesQuery.isPending
                                ? t("resource.passengers.passengers-detail-panel.loading")
                                : t("resource.passengers.passengers-detail-panel.select")
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={VIP_NONE}>
                            {t("resource.passengers.passengers-detail-panel.noneRegular")}
                          </SelectItem>
                          {vipTypes.map((vt) => (
                            <SelectItem key={vt.code} value={vt.code}>
                              {vt.name ? `${vt.name} (${vt.code})` : vt.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* position */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="position"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.position")}
                      </Label>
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
                      <Label
                        htmlFor="weightKg"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.weightKg")}
                      </Label>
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
                  </FormGrid>
                </div>
              </TabsContent>

              {/* Contact 탭 */}
              <TabsContent value="contact" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.passengers.passengers-detail-panel.contact")}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* phone */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="phone"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.phone")}
                      </Label>
                      <Input
                        id="phone"
                        value={formData.phone ?? ""}
                        onChange={(e) =>
                          update("phone", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    {/* email (PK — #8 비즈니스 키 전환). 입력은 선택 — 미입력 시 합성 식별자 발급. */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="email"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.email && "text-destructive"
                        )}
                      >
                        {t("resource.passengers.passengers-detail-panel.email")}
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
                        <p className="text-destructive text-xs">
                          {errors.email}
                        </p>
                      )}
                    </div>
                    {/* address */}
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="address"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.address")}
                      </Label>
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
                      <Label
                        htmlFor="emergencyContact"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.emergencyContact")}
                      </Label>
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
                      <Label
                        htmlFor="emergencyPhone"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.emergencyPhone")}
                      </Label>
                      <Input
                        id="emergencyPhone"
                        value={formData.emergencyPhone ?? ""}
                        onChange={(e) =>
                          update("emergencyPhone", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                  </FormGrid>
                </div>
              </TabsContent>

              {/* Identification & Privacy 탭 */}
              <TabsContent value="identification" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.passengers.passengers-detail-panel.identificationPrivacy")}</h3>
                  <FormGrid cols={2} gap="sm">
                    {/* idType */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="idType"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.idType")}
                      </Label>
                      <Select
                        value={formData.idType ?? ""}
                        onValueChange={(v) => update("idType", v || undefined)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.passengers.passengers-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(PASSENGER_ID_TYPE).map((k) => (
                            <SelectItem key={k} value={k}>
                              {statusLabel(t, PASSENGER_ID_TYPE[k].label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* idNumber */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="idNumber"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.idNumber")}
                      </Label>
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
                    <div className="space-y-1.5 col-span-full">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="privacyConsent"
                          checked={formData.privacyConsent === "AGREED"}
                          onCheckedChange={(checked) =>
                            update(
                              "privacyConsent",
                              checked === true ? "AGREED" : undefined
                            )
                          }
                        />
                        <Label htmlFor="privacyConsent" className="cursor-pointer">
                          {t("resource.passengers.passengers-detail-panel.privacyConsent")}
                        </Label>
                      </div>
                    </div>
                    {/* privacyExpiryDate */}
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="privacyExpiryDate"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.privacyExpiryDate")}
                      </Label>
                      <DatePickerHybrid
                        id="privacyExpiryDate"
                        value={formData.privacyExpiryDate ?? undefined}
                        onChange={(v) =>
                          update("privacyExpiryDate", v || undefined)
                        }
                        className="h-9"
                      />
                    </div>
                    {/* memo */}
                    <div className="space-y-1.5 col-span-full">
                      <Label
                        htmlFor="memo"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.passengers.passengers-detail-panel.memo")}
                      </Label>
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
                  </FormGrid>
                </div>
              </TabsContent>

              {/* System 탭 — 신규 생성 시 숨김 */}
              {!isCreating && passenger ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">{t("resource.passengers.passengers-detail-panel.systemInfo")}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                      <dd className="font-mono">
                        {passenger.createdAt
                          ? new Date(passenger.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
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
                {t("resource.passengers.passengers-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.passengers.passengers-detail-panel.savePassenger")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
