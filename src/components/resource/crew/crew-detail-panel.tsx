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
      setErrors(flattenIssues(parsed.error.issues));
      toast.error(t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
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
        title={t({ ko: "승무원 삭제", en: "Delete Crew Member" })}
        description={t({ ko: "이 승무원을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.", en: "Are you sure you want to delete this crew member? This action cannot be undone." })}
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
        title={t({ ko: "승무원 비활성화", en: "Deactivate Crew Member" })}
        description={t({ ko: "비활성화 사유를 입력하세요. (선택)", en: "Enter a reason for deactivation. (optional)" })}
        label={t({ ko: "사유", en: "Reason" })}
        placeholder={t({ ko: "예: 퇴사, 휴직...", en: "e.g., Resigned, On leave..." })}
        inputType="text"
        required={false}
        confirmText={t({ ko: "비활성화", en: "Deactivate" })}
        onConfirm={async (value) => {
          try {
            await deactivate.mutateAsync({
              id: crewMember!.id as string,
              reason: value || undefined,
            });
            toast.success(t({ ko: "승무원이 비활성화되었습니다.", en: "Crew member deactivated." }));
            onClose();
          } catch {
            // apiClient 가 이미 서버 메시지로 toast.error 호출
          }
        }}
      />
      <PromptDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title={t({ ko: "승무원 활성화", en: "Activate Crew Member" })}
        description={t({ ko: "활성화 사유를 입력하세요. (선택)", en: "Enter a reason for activation. (optional)" })}
        label={t({ ko: "사유", en: "Reason" })}
        placeholder={t({ ko: "예: 복직, 재계약...", en: "e.g., Returning, Renewed..." })}
        inputType="text"
        required={false}
        confirmText={t({ ko: "활성화", en: "Activate" })}
        onConfirm={async (value) => {
          try {
            await activate.mutateAsync({
              id: crewMember!.id as string,
              reason: value || undefined,
            });
            toast.success(t({ ko: "승무원이 활성화되었습니다.", en: "Crew member activated." }));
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
                toast.success(t({ ko: "사진이 업로드되었습니다.", en: "Photo uploaded." }));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
            onDelete={async () => {
              if (!crewMember?.id) return;
              try {
                await deletePhotoMutation.mutateAsync(crewMember.id);
                toast.success(t({ ko: "사진이 삭제되었습니다.", en: "Photo removed." }));
              } catch {
                // apiClient 가 toast 처리
              }
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold leading-tight">
                {isCreating
                  ? t({ ko: "신규 승무원", en: "New Crew" })
                  : t({ ko: "승무원 수정", en: "Edit Crew" })}
              </h2>
              {formData.crewRole ? (
                <StatusBadge config={CREW_ROLE} value={formData.crewRole} />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {isCreating
                ? (createTemplate
                    ? t({ ko: "복사된 값이 적용됨 · 신규 등록", en: "Copied values applied · New registration" })
                    : t({ ko: "승무원 신규 등록", en: "Register new crew member" }))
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
                    t({
                      ko: "정보가 복사되었습니다. '새 크루' 등록 시 역할·면허 종류·임무·체중이 자동 입력됩니다.",
                      en: "Copied. Role, license type, missions, and weight will be pre-filled when you add a new crew.",
                    }),
                  );
                }}
                title={t({
                  ko: "이 승무원 정보 복사 (새 크루 등록 시 채워짐)",
                  en: "Copy this crew's info (pre-fills a new crew form)",
                })}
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
                  title={t({ ko: "활성화 (재배정 가능 상태로 전환)", en: "Activate (ready for reassignment)" })}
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
                  title={t({ ko: "비활성화 (비행 이력은 그대로 유지)", en: "Deactivate (flight history retained)" })}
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
                    ? t({ ko: "비행 이력이 있어 삭제할 수 없습니다. 비활성화를 사용하세요.", en: "Cannot delete due to flight history. Use deactivate instead." })
                    : t({ ko: "완전 삭제 (연관 데이터가 있으면 실패할 수 있음)", en: "Hard delete (may fail if related data exists)" })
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
              <TabsTrigger value="profile">{t({ ko: "프로필", en: "Profile" })}</TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="experience">{t({ ko: "경력", en: "Experience" })}</TabsTrigger>
              )}
              {!isCreating && (
                <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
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
                        {t({
                          ko: "비행 이력 있음 — 삭제 불가",
                          en: "Has flight history — cannot delete",
                        })}
                      </p>
                      <p className="mt-0.5">
                        {t({
                          ko: "운용을 중단하려면 상단 ",
                          en: "To stop operation, use the top ",
                        })}
                        <span className="font-semibold">{t({ ko: "비활성화", en: "Deactivate" })}</span>
                        {t({ ko: " 버튼을 사용하세요.", en: " button." })}
                      </p>
                    </div>
                  </div>
                  {/* 4-grid 미니 카드 */}
                  <div className="grid grid-cols-4 gap-2 mt-1">
                    {[
                      { labelKo: "주간", labelEn: "Weekly", value: flightHoursQuery.data?.weeklyHours },
                      { labelKo: "월간", labelEn: "Monthly", value: flightHoursQuery.data?.monthlyHours },
                      { labelKo: "누적", labelEn: "Total", value: flightHoursQuery.data?.totalHours },
                      { labelKo: "공중비행", labelEn: "Airborne", value: airborneQuery.data?.hours },
                    ].map(({ labelKo, labelEn, value }) => (
                      <div
                        key={labelKo}
                        className="rounded-md border border-warning/30 bg-warning/10 p-2 text-center" // 이력 미니카드 — warning 토큰
                      >
                        <p className="text-xs text-warning">
                          {t({ ko: labelKo, en: labelEn })}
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
                  <h3 className="text-sm font-semibold">{t({ ko: "기본 정보", en: "Basic Info" })}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="employeeNo"
                        className={cn("text-xs font-medium text-muted-foreground", errors.employeeNo && "text-destructive")}
                      >
                        {t({ ko: "사번 *", en: "Employee No *" })}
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
                        {t({ ko: "성명 (한글) *", en: "Name (KR) *" })}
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
                      <Label htmlFor="nameEn" className="text-xs font-medium text-muted-foreground">{t({ ko: "성명 (영문)", en: "Name (EN)" })}</Label>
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
                      <Label htmlFor="userId" className="text-xs font-medium text-muted-foreground">{t({ ko: "로그인 ID", en: "User ID" })}</Label>
                      <Input
                        id="userId"
                        value={formData.userId ?? ""}
                        onChange={(e) =>
                          update("userId", e.target.value || undefined)
                        }
                        placeholder={t({ ko: "계정 연결 (선택)", en: "Link account (optional)" })}
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="birthDate" className="text-xs font-medium text-muted-foreground">{t({ ko: "생년월일", en: "Birth Date" })}</Label>
                      <DatePickerHybrid
                        id="birthDate"
                        value={formData.birthDate ?? ""}
                        onChange={(v) => update("birthDate", v || undefined)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="hireDate" className="text-xs font-medium text-muted-foreground">{t({ ko: "입사일", en: "Hire Date" })}</Label>
                      <DatePickerHybrid
                        id="hireDate"
                        value={formData.hireDate ?? ""}
                        onChange={(v) => update("hireDate", v || undefined)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="phone" className="text-xs font-medium text-muted-foreground">{t({ ko: "전화", en: "Phone" })}</Label>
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
                        {t({ ko: "이메일", en: "Email" })}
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
                  <h3 className="text-sm font-semibold">{t({ ko: "역할·면허", en: "Role & License" })}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="crewRole" className="text-xs font-medium text-muted-foreground">{t({ ko: "역할", en: "Role" })}</Label>
                      <Select
                        value={formData.crewRole ?? ""}
                        onValueChange={(v) => update("crewRole", v)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder="Select role" />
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
                      <Label htmlFor="licenseType" className="text-xs font-medium text-muted-foreground">{t({ ko: "면허 종류", en: "License Type" })}</Label>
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
                      <Label htmlFor="licenseNo" className="text-xs font-medium text-muted-foreground">{t({ ko: "면허 번호", en: "License No" })}</Label>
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
                              {t({ ko: "면허 만료일", en: "License Expiry" })}
                            </Label>
                            {isExpired ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/20"> {/* 면허 만료 */}
                                {t({ ko: "만료", en: "Expired" })}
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
                              {t({ ko: "신검 만료일", en: "Medical Expiry" })}
                            </Label>
                            {isExpired ? (
                              <Badge variant="outline" className="text-xs px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/20"> {/* 신검 만료 */}
                                {t({ ko: "만료", en: "Expired" })}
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
                    {t({ ko: "수행 가능 임무", en: "Available Missions" })}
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
                    {t({ ko: "언매칭 승무원 (함께 배정 불가)", en: "Unmatched Crew (cannot be co-assigned)" })}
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
                    placeholder={t({ ko: "승무원 추가", en: "Add crew member" })}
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
                              aria-label={t({ ko: "제거", en: "Remove" })}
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
                  <h3 className="text-sm font-semibold">{t({ ko: "통계", en: "Stats" })}</h3>
                  <p className="text-xs text-muted-foreground -mt-2">
                    {t({
                      ko: "상태 전이는 상단 헤더의 Ban / Activate 버튼으로만 수행합니다.",
                      en: "Status transitions are performed only via the Ban / Activate buttons in the header.",
                    })}
                  </p>
                  {/* BE FlightHoursResponse + 공중비행 KPI 미니 카드 */}
                  {!isCreating && flightHoursQuery.data && (
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { labelKo: "주간", labelEn: "Weekly", value: flightHoursQuery.data.weeklyHours },
                        { labelKo: "월간", labelEn: "Monthly", value: flightHoursQuery.data.monthlyHours },
                        { labelKo: "누적", labelEn: "Total", value: flightHoursQuery.data.totalHours },
                        { labelKo: "공중비행", labelEn: "Airborne", value: airborneQuery.data?.hours },
                      ].map(({ labelKo, labelEn, value }) => (
                        <div key={labelKo} className="rounded-md border bg-muted/40 p-2 text-center">
                          <p className="text-xs text-muted-foreground">{t({ ko: labelKo, en: labelEn })}</p>
                          <p className="text-sm font-semibold font-mono text-foreground">
                            {value != null ? `${value.toFixed(1)}h` : "-"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="totalFlightHours" className="text-xs font-medium text-muted-foreground">{t({ ko: "총 비행시간 (수동)", en: "Total Flight Hours (manual)" })}</Label>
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
                      <Label htmlFor="weightKg" className="text-xs font-medium text-muted-foreground">{t({ ko: "체중 (kg)", en: "Weight (kg)" })}</Label>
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
                    <h3 className="text-sm font-semibold">{t({ ko: "시스템 정보", en: "System Info" })}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t({ ko: "등록일시", en: "Created" })}</dt>
                      <dd className="font-mono">
                        {crewMember.createdAt
                          ? new Date(crewMember.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t({ ko: "수정일시", en: "Updated" })}</dt>
                      <dd className="font-mono">
                        {crewMember.updatedAt
                          ? new Date(crewMember.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                      {crewMember.deletedAt ? (
                        <>
                          <dt className="text-muted-foreground">{t({ ko: "삭제일시", en: "Deleted" })}</dt>
                          <dd className="font-mono">
                            {new Date(crewMember.deletedAt).toLocaleString()}
                          </dd>
                        </>
                      ) : null}
                      {crewMember.deactivateReason ? (
                        <>
                          <dt className="text-muted-foreground">{t({ ko: "비활성화 사유", en: "Deactivate Reason" })}</dt>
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
                {t({ ko: "저장 중…", en: "Saving..." })}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t({ ko: "승무원 저장", en: "Save Crew" })}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
