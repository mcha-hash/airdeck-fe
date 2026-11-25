"use client";

import * as React from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import {
  Loader2,
  X,
  Trash2,
  Save,
  Users,
  Ban,
  CheckCircle2,
  AlertTriangle,
  Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useActivateCrew,
  useAirborneFlightTime,
  useCrewCurrency,
  useCrewList,
  useCrewPhoto,
  useDeactivateCrew,
  useDeleteCrewPhoto,
  useFlightHours,
  useUploadCrewPhoto,
  type Crew,
  type CrewRequest,
} from "@/services/crew";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { crewSchema, flattenIssues } from "@/lib/form-validation";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PromptDialog } from "@/components/common/prompt-dialog";
import { PhotoUploader } from "@/components/common/photo-uploader";
import { CrewExperienceSection } from "@/components/resource/crew/crew-experience-section";
import { CrewCurrencySection } from "@/components/resource/crew/crew-currency-section";
import { buildRecencyEvents } from "@/lib/crew-currency";
import { useScheduleList } from "@/services/schedule";
import { todayInTz } from "@/lib/tz";
import { StatusBadge } from "@/components/common/status-badge";
import { useLanguage } from "@/components/layout/language-provider";
import { CREW_ROLE, MISSION_TYPE, statusLabel } from "@/lib/status";
import { usePermissions } from "@/hooks/use-permissions";
import { CrewCombobox } from "@/components/common/domain-comboboxes";
import { FormGrid } from "@/components/common/form-grid";
import { L } from "@/lib/i18n/common";

interface CrewDetailPanelProps {
  crewMember: Crew | null;
  onClose: () => void;
  onSave: (request: CrewRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
  onCopyTemplate?: (template: Partial<CrewRequest>) => void;
  createTemplate?: Partial<CrewRequest> | null;
}

function toRequest(c: Crew | null): CrewRequest {
  if (!c) {
    return { employeeNo: "", crewName: "", email: "", status: "ACTIVE" };
  }
  return {
    employeeNo: c.employeeNo ?? "",
    crewName: c.crewName ?? "",
    nameEn: c.nameEn,
    crewRole: c.crewRole,
    availableMission: c.availableMission ?? [],
    hatecrew: c.hatecrew ?? [],
    licenseType: c.licenseType,
    licenseNo: c.licenseNo,
    licenseExpiry: c.licenseExpiry,
    medicalExpiry: c.medicalExpiry,
    phone: c.phone,
    email: c.email ?? "",
    birthDate: c.birthDate,
    totalFlightHours: c.totalFlightHours,
    status: c.status ?? "ACTIVE",
    userId: c.userId,
    hireDate: c.hireDate,
    weightKg: c.weightKg,
  };
}

// 만료까지 D-N 계산 유틸
function daysUntilExpiry(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.floor((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

// YYYY-MM-DD 에서 n일 전 문자열 — 자격유지 창 만큼만 스케줄을 조회하기 위한 범위 계산
function daysBefore(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() - days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// number input → number | undefined (빈 문자열/NaN 방어)
function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

// 복사 템플릿 — 개인 식별 필드 제외, 재사용 가능한 역할/자격 필드만
function toCopyTemplate(c: CrewRequest): Partial<CrewRequest> {
  return {
    crewRole: c.crewRole,
    licenseType: c.licenseType,
    availableMission: c.availableMission ? [...c.availableMission] : undefined,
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
  onCopyTemplate,
  createTemplate,
}: CrewDetailPanelProps) {
  const [formData, setFormData] = React.useState<CrewRequest>(() =>
    toRequest(crewMember)
  );
  const createTemplateRef = React.useRef(createTemplate);
  React.useEffect(() => {
    createTemplateRef.current = createTemplate;
  }, [createTemplate]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [hatecrewPicker, setHatecrewPicker] = React.useState("");
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [activateOpen, setActivateOpen] = React.useState(false);

  // hatecrew 이름 조회용 — 전체 목록 (필터 없음)
  const crewListQuery = useCrewList({});

  React.useEffect(() => {
    if (crewMember === null) {
      const tpl = createTemplateRef.current;
      setFormData(tpl ? { ...toRequest(null), ...tpl } : toRequest(null));
    } else {
      setFormData(toRequest(crewMember));
    }
    setErrors({});
    setHatecrewPicker("");
  }, [crewMember]);

  const isCreating = crewMember === null;
  const isBusy = isSaving || isDeleting;
  const deactivate = useDeactivateCrew();
  const activate = useActivateCrew();
  const isInactive = (crewMember?.status ?? "").toUpperCase() === "INACTIVE";

  // 비행 이력 조회 — 이력이 있으면 삭제 불가
  const flightHoursQuery = useFlightHours(crewMember?.id);
  const airborneQuery = useAirborneFlightTime(crewMember?.id);
  const currencyQuery = useCrewCurrency(crewMember?.id);
  const loggedHours = flightHoursQuery.data?.totalHours ?? 0;
  const hasFlightHistory = loggedHours > 0;

  // 자격유지 카드의 근거 목록 — 이 패널은 스케줄을 갖고 있지 않아 창 길이만큼 직접 조회한다.
  // (승무원 스케줄 화면은 이미 보유한 assignedSchedules 를 재사용)
  const recencyWindowDays = currencyQuery.data?.recentFlight.windowDays ?? 90;
  const recencyEndDate = todayInTz();
  const recencySchedulesQuery = useScheduleList(
    {
      startDate: daysBefore(recencyEndDate, recencyWindowDays),
      endDate: recencyEndDate,
    },
    { enabled: !!crewMember?.id },
  );
  const recencyEvents = buildRecencyEvents(
    recencySchedulesQuery.data ?? [],
    crewMember?.id ?? "",
    recencyWindowDays,
  );

  // 사진 (employeeNo = id shim)
  const photoQuery = useCrewPhoto(crewMember?.id);
  const uploadPhotoMutation = useUploadCrewPhoto();
  const deletePhotoMutation = useDeleteCrewPhoto();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = crewSchema.safeParse(formData);
    if (!parsed.success) {
      setErrors(flattenIssues(parsed.error.issues, t));
      toast.error(t("resource.crew.crew-detail-panel.pleaseCheckYourInput"));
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
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const handleDeactivate = () => {
    if (!crewMember?.id) return;
    setDeactivateOpen(true);
  };

  const handleActivate = () => {
    if (!crewMember?.id) return;
    setActivateOpen(true);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.crew.crew-detail-panel.deleteCrewMember")}
        description={t("resource.crew.crew-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          await onDelete(crewMember!.id as string);
          onClose();
        }}
      />
      <PromptDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title={t("resource.crew.crew-detail-panel.deactivateCrewMember")}
        description={t("resource.crew.crew-detail-panel.enterAReasonFor")}
        label={t("resource.crew.crew-detail-panel.reason")}
        placeholder={t("resource.crew.crew-detail-panel.eGResignedOn")}
        inputType="text"
        required={false}
        confirmText={t("resource.crew.crew-detail-panel.deactivate")}
        onConfirm={async (value) => {
          try {
            await deactivate.mutateAsync({
              id: crewMember!.id as string,
              reason: value || undefined,
            });
            toast.success(t("resource.crew.crew-detail-panel.crewMemberDeactivated"));
            onClose();
          } catch {
            // apiClient 가 이미 서버 메시지로 toast.error 호출
          }
        }}
      />
      <PromptDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title={t("resource.crew.crew-detail-panel.activateCrewMember")}
        description={t("resource.crew.crew-detail-panel.enterAReasonFor_2")}
        label={t("resource.crew.crew-detail-panel.reason")}
        placeholder={t("resource.crew.crew-detail-panel.eGReturningRenewed")}
        inputType="text"
        required={false}
        confirmText={t("resource.crew.crew-detail-panel.activate")}
        onConfirm={async (value) => {
          try {
            await activate.mutateAsync({
              id: crewMember!.id as string,
              reason: value || undefined,
            });
            toast.success(t("resource.crew.crew-detail-panel.crewMemberActivated"));
          } catch {
            // apiClient 가 이미 서버 메시지로 toast.error 호출
          }
        }}
      />
      {/* 상단 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div className="flex items-center gap-3 min-w-0">
          <PhotoUploader
            blob={photoQuery.data}
            name={crewMember?.crewName}
            fallbackIcon={Users}
            size={60}
            isLoading={
              uploadPhotoMutation.isPending ||
              deletePhotoMutation.isPending ||
              (photoQuery.isFetching && !photoQuery.data)
            }
            disabled={isCreating || !crewMember?.id}
            onUpload={async (file) => {
              if (!crewMember?.id) return;
              try {
                await uploadPhotoMutation.mutateAsync({
                  id: crewMember.id,
                  file,
                });
                toast.success(t("resource.crew.crew-detail-panel.photoUploaded"));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
            onDelete={async () => {
              if (!crewMember?.id) return;
              try {
                await deletePhotoMutation.mutateAsync(crewMember.id);
                toast.success(t("resource.crew.crew-detail-panel.photoRemoved"));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold leading-tight">
                {isCreating
                  ? t("resource.crew.crew-detail-panel.newCrew")
                  : t("resource.crew.crew-detail-panel.editCrew")}
              </h2>
              {formData.crewRole ? (
                <StatusBadge config={CREW_ROLE} value={formData.crewRole} />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {isCreating
                ? (createTemplate
                    ? t("resource.crew.crew-detail-panel.copiedValuesAppliedNew")
                    : t("resource.crew.crew-detail-panel.registerNewCrewMember"))
                : `Crew ID: ${crewMember?.id ?? "-"}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && crewMember?.id ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-10 max-md:w-10"
                disabled={isBusy || !canWrite("resource")}
                onClick={() => {
                  onCopyTemplate?.(toCopyTemplate(formData));
                  toast.success(
                    t("resource.crew.crew-detail-panel.copiedRoleLicenseType"),
                  );
                }}
                title={t("resource.crew.crew-detail-panel.copyThisCrewS")}
                data-testid="crew-copy-button"
              >
                <Copy className="h-4 w-4" />
              </Button>
              {isInactive ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-md:h-10 max-md:w-10"
                  disabled={isBusy || activate.isPending}
                  onClick={handleActivate}
                  title={t("resource.crew.crew-detail-panel.activateReadyForReassignment")}
                  data-testid="crew-activate-button"
                >
                  {activate.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-md:h-10 max-md:w-10"
                  disabled={isBusy || deactivate.isPending}
                  onClick={handleDeactivate}
                  title={t("resource.crew.crew-detail-panel.deactivateFlightHistoryRetained")}
                  data-testid="crew-deactivate-button"
                >
                  {deactivate.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Ban className="h-4 w-4" />
                  )}
                </Button>
              )}
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="max-md:h-10 max-md:w-10"
                disabled={isBusy || hasFlightHistory || !canWrite("resource")}
                onClick={() => setDeleteOpen(true)}
                title={
                  hasFlightHistory
                    ? t("resource.crew.crew-detail-panel.cannotDeleteDueTo")
                    : t("resource.crew.crew-detail-panel.hardDeleteMayFail")
                }
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </Button>
            </>
          ) : null}
          <Button type="button" variant="ghost" size="sm" className="max-md:h-10 max-md:w-10" onClick={onClose}>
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
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-3",
              )}
            >
              <TabsTrigger value="profile">{t("resource.crew.crew-detail-panel.profile")}</TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="experience">{t("resource.crew.crew-detail-panel.experience")}</TabsTrigger>
              )}
              {!isCreating && (
                <TabsTrigger value="system">{t("resource.crew.crew-detail-panel.system")}</TabsTrigger>
              )}
            </TabsList>
          </div>

          {/* 스크롤 영역 — 경고 배너 포함 */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">
              {/* 비행 이력 경고 — 모든 탭에서 항상 보임 */}
              {/* 비행 이력 경고 배너 — warning 토큰 */}
              {hasFlightHistory ? (
                <div className="rounded-md border border-warning/30 bg-warning/10 p-3 text-warning">
                  <div className="flex items-start gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 flex-none" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-medium">
                        {t("resource.crew.crew-detail-panel.hasFlightHistoryCannot")}
                      </p>
                      <p className="mt-0.5">
                        {t("resource.crew.crew-detail-panel.toStopOperationUse")}
                        <span className="font-semibold">{t("resource.crew.crew-detail-panel.deactivate")}</span>
                        {t("resource.crew.crew-detail-panel.button")}
                      </p>
                    </div>
                  </div>
                  {/* 4-grid 미니 카드 */}
                  <div className="grid grid-cols-4 gap-2 mt-1">
                    {[
                      { label: "resource.crew.crew-detail-panel.weekly" as const, value: flightHoursQuery.data?.weeklyHours },
                      { label: "resource.crew.crew-detail-panel.monthly" as const, value: flightHoursQuery.data?.monthlyHours },
                      { label: "resource.crew.crew-detail-panel.total" as const, value: flightHoursQuery.data?.totalHours },
                      { label: "resource.crew.crew-detail-panel.airborne" as const, value: airborneQuery.data?.hours },
                    ].map(({ label, value }) => (
                      <div
                        key={label}
                        className="rounded-md border border-warning/30 bg-warning/10 p-2 text-center" // 이력 미니카드 — warning 토큰
                      >
                        <p className="text-xs text-warning">
                          {t(label)}
                        </p>
                        <p className="text-sm font-semibold font-mono text-warning">
                          {value != null ? `${value.toFixed(1)}h` : "-"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Profile 탭 */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                {/* Basic Info */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.crew.crew-detail-panel.basicInfo")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="employeeNo"
                        className={cn("text-xs font-medium text-muted-foreground", errors.employeeNo && "text-destructive")}
                      >
                        {t("resource.crew.crew-detail-panel.employeeNo")}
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
                        className={cn("text-xs font-medium text-muted-foreground", errors.crewName && "text-destructive")}
                      >
                        {t("resource.crew.crew-detail-panel.nameKr")}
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
                      <Label htmlFor="nameEn" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.nameEn")}</Label>
                      <Input
                        id="nameEn"
                        value={formData.nameEn ?? ""}
                        onChange={(e) =>
                          update("nameEn", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="userId" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.userId")}</Label>
                      <Input
                        id="userId"
                        value={formData.userId ?? ""}
                        onChange={(e) =>
                          update("userId", e.target.value || undefined)
                        }
                        placeholder={t("resource.crew.crew-detail-panel.linkAccountOptional")}
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="birthDate" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.birthDate")}</Label>
                      <DatePickerHybrid
                        id="birthDate"
                        value={formData.birthDate ?? ""}
                        onChange={(v) => update("birthDate", v || undefined)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="hireDate" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.hireDate")}</Label>
                      <DatePickerHybrid
                        id="hireDate"
                        value={formData.hireDate ?? ""}
                        onChange={(v) => update("hireDate", v || undefined)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="phone" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.phone")}</Label>
                      <Input
                        id="phone"
                        value={formData.phone ?? ""}
                        onChange={(e) =>
                          update("phone", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="email"
                        className={cn("text-xs font-medium text-muted-foreground", errors.email && "text-destructive")}
                      >
                        {t("resource.crew.crew-detail-panel.email")}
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
                        <p className="text-destructive text-xs">{errors.email}</p>
                      )}
                    </div>
                  </FormGrid>
                </div>

                {/* Role & License */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.crew.crew-detail-panel.roleLicense")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="crewRole" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.role")}</Label>
                      <Select
                        value={formData.crewRole ?? ""}
                        onValueChange={(v) => update("crewRole", v)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.crew.crew-detail-panel.selectRole")} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.keys(CREW_ROLE).map((k) => (
                            <SelectItem key={k} value={k}>
                              <span className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "px-1.5 font-mono text-xs",
                                    CREW_ROLE[k].color,
                                  )}
                                >
                                  {k}
                                </Badge>
                                {statusLabel(t, CREW_ROLE[k].label)}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="licenseType" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.licenseType")}</Label>
                      <Input
                        id="licenseType"
                        value={formData.licenseType ?? ""}
                        onChange={(e) =>
                          update("licenseType", e.target.value || undefined)
                        }
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="licenseNo" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.licenseNo")}</Label>
                      <Input
                        id="licenseNo"
                        value={formData.licenseNo ?? ""}
                        onChange={(e) =>
                          update("licenseNo", e.target.value || undefined)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      {/* 면허 만료일 — D-N 배지 */}
                      {(() => {
                        const days = daysUntilExpiry(formData.licenseExpiry);
                        const beFlag = crewMember?.licenseExpiringSoon;
                        const isExpired = days !== null && days < 0;
                        const isSoon = beFlag === true || (beFlag === undefined && days !== null && days <= 30);
                        return (
                          <div className="flex items-center gap-2">
                            <Label htmlFor="licenseExpiry" className="text-xs font-medium text-muted-foreground">
                              {t("resource.crew.crew-detail-panel.licenseExpiry")}
                            </Label>
                            {isExpired ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/20"> {/* 면허 만료 */}
                                {t("resource.crew.crew-detail-panel.expired")}
                              </Badge>
                            ) : isSoon && days !== null ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-warning/10 text-warning border-warning/20"> {/* 면허 임박 */}
                                D-{days}
                              </Badge>
                            ) : null}
                          </div>
                        );
                      })()}
                      <DatePickerHybrid
                        value={formData.licenseExpiry ?? ""}
                        onChange={(v) => update("licenseExpiry", v || undefined)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      {/* 신검 만료일 — D-N 배지 */}
                      {(() => {
                        const days = daysUntilExpiry(formData.medicalExpiry);
                        const beFlag = crewMember?.medicalExpiringSoon;
                        const isExpired = days !== null && days < 0;
                        const isSoon = beFlag === true || (beFlag === undefined && days !== null && days <= 30);
                        return (
                          <div className="flex items-center gap-2">
                            <Label htmlFor="medicalExpiry" className="text-xs font-medium text-muted-foreground">
                              {t("resource.crew.crew-detail-panel.medicalExpiry")}
                            </Label>
                            {isExpired ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/20"> {/* 신검 만료 */}
                                {t("resource.crew.crew-detail-panel.expired")}
                              </Badge>
                            ) : isSoon && days !== null ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-warning/10 text-warning border-warning/20"> {/* 신검 임박 */}
                                D-{days}
                              </Badge>
                            ) : null}
                          </div>
                        );
                      })()}
                      <DatePickerHybrid
                        value={formData.medicalExpiry ?? ""}
                        onChange={(v) => update("medicalExpiry", v || undefined)}
                        className="h-9"
                      />
                    </div>
                  </FormGrid>
                </div>

                {/* Available Missions — 수행 가능 임무 토글 칩 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.crew.crew-detail-panel.availableMissions")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {Object.keys(MISSION_TYPE).map((code) => {
                      const selected = (formData.availableMission ?? []).includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            const current = formData.availableMission ?? [];
                            update(
                              "availableMission",
                              selected
                                ? current.filter((m) => m !== code)
                                : [...current, code],
                            );
                          }}
                          className={cn(
                            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                            selected
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted/40 text-muted-foreground border-border hover:bg-muted",
                          )}
                        >
                          {code} · {statusLabel(t, MISSION_TYPE[code].label)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hatecrew — 언매칭 승무원 picker */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.crew.crew-detail-panel.unmatchedCrewCannotBe")}
                  </h3>
                  <CrewCombobox
                    value={hatecrewPicker}
                    onChange={(empNo) => {
                      if (!empNo) return;
                      update("hatecrew", [...(formData.hatecrew ?? []), empNo]);
                      setHatecrewPicker("");
                    }}
                    excludeEmployeeNos={[
                      ...(formData.employeeNo ? [formData.employeeNo] : []),
                      ...(formData.hatecrew ?? []),
                    ]}
                    placeholder={t("resource.crew.crew-detail-panel.addCrewMember")}
                  />
                  {(formData.hatecrew ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(formData.hatecrew ?? []).map((empNo) => {
                        const found = (crewListQuery.data ?? []).find(
                          (c) => c.employeeNo === empNo,
                        );
                        const label = found?.crewName ?? empNo;
                        return (
                          <span
                            key={empNo}
                            className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs text-foreground"
                          >
                            {label}
                            <button
                              type="button"
                              onClick={() =>
                                update(
                                  "hatecrew",
                                  (formData.hatecrew ?? []).filter((e) => e !== empNo),
                                )
                              }
                              className="ml-0.5 rounded-full text-muted-foreground hover:text-foreground"
                              aria-label={t("resource.crew.crew-detail-panel.remove")}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Currency — 법정 자격유지 3요건. GET /crew-members/{id}/currency 연동. */}
                {!isCreating && (
                  <CrewCurrencySection
                    data={currencyQuery.data}
                    loading={currencyQuery.isLoading}
                    events={recencyEvents}
                    employeeNo={crewMember?.id}
                  />
                )}

                {/* Stats */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.crew.crew-detail-panel.stats")}</h3>
                  <p className="text-xs text-muted-foreground -mt-2">
                    {t("resource.crew.crew-detail-panel.statusTransitionsArePerformed")}
                  </p>
                  {/* BE FlightHoursResponse + 공중비행 KPI 미니 카드 */}
                  {!isCreating && flightHoursQuery.data && (
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "resource.crew.crew-detail-panel.weekly" as const, value: flightHoursQuery.data.weeklyHours },
                        { label: "resource.crew.crew-detail-panel.monthly" as const, value: flightHoursQuery.data.monthlyHours },
                        { label: "resource.crew.crew-detail-panel.total" as const, value: flightHoursQuery.data.totalHours },
                        { label: "resource.crew.crew-detail-panel.airborne" as const, value: airborneQuery.data?.hours },
                      ].map(({ label, value }) => (
                        <div key={label} className="rounded-md border bg-muted/40 p-2 text-center">
                          <p className="text-xs text-muted-foreground">{t(label)}</p>
                          <p className="text-sm font-semibold font-mono text-foreground">
                            {value != null ? `${value.toFixed(1)}h` : "-"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="totalFlightHours" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.totalFlightHoursManual")}</Label>
                      <Input
                        id="totalFlightHours"
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.totalFlightHours ?? ""}
                        onChange={(e) =>
                          update("totalFlightHours", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="weightKg" className="text-xs font-medium text-muted-foreground">{t("resource.crew.crew-detail-panel.weightKg")}</Label>
                      <Input
                        id="weightKg"
                        type="number"
                        min={0}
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

              {/* Experience 탭 — 신규 생성 시 숨김 */}
              {!isCreating && (
                <TabsContent value="experience" className="mt-0 space-y-4">
                  <CrewExperienceSection crewId={crewMember.id as string} />
                </TabsContent>
              )}

              {/* System 탭 — 신규 생성 시 숨김 */}
              {!isCreating && crewMember && (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">{t("resource.crew.crew-detail-panel.systemInfo")}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                      <dd className="font-mono">
                        {crewMember.createdAt
                          ? new Date(crewMember.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
                      <dd className="font-mono">
                        {crewMember.updatedAt
                          ? new Date(crewMember.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                      {crewMember.deletedAt ? (
                        <>
                          <dt className="text-muted-foreground">{t("resource.crew.crew-detail-panel.deleted")}</dt>
                          <dd className="font-mono">
                            {new Date(crewMember.deletedAt).toLocaleString()}
                          </dd>
                        </>
                      ) : null}
                      {crewMember.deactivateReason ? (
                        <>
                          <dt className="text-muted-foreground">{t("resource.crew.crew-detail-panel.deactivateReason")}</dt>
                          <dd className="break-words">
                            {crewMember.deactivateReason}
                          </dd>
                        </>
                      ) : null}
                    </dl>
                  </div>
                </TabsContent>
              )}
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
                {t("resource.crew.crew-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.crew.crew-detail-panel.saveCrew")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
