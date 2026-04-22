"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Plus,
  Trash2,
  Calendar,
  Save,
  X as CloseIcon,
  CheckCircle2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import {
  useReservationDetail,
  useReservationSchedules,
  useCreateReservation,
  useUpdateReservation,
  useDeleteReservation,
  useConfirmReservation,
  useAddReservationSchedule,
  useDeleteReservationSchedule,
  type ReservationCreateRequest,
  type ReservationUpdateRequest,
  type ReservationScheduleRequest,
} from "@/services/reservation";
import { useHeliportList } from "@/services/heliport";
import { reservationSchema, flattenIssues } from "@/lib/form-validation";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

interface ReservationDetailPanelProps {
  reservationId: string | null;
  isCreating: boolean;
  onSaved: (id: string) => void;
  onClose: () => void;
  onDeleted: () => void;
}

const purposes = [
  "VIP",
  "Medical",
  "Cargo",
  "Survey",
  "Training",
  "Charter",
  "Emergency",
];
const regions = [
  "Seoul Metropolitan",
  "Gyeonggi Province",
  "Busan/Ulsan",
  "Jeju Island",
  "Offshore",
  "Other",
];
const internalExternalOptions = ["internal", "external"];

type FormState = {
  companyId: string;
  startDate: string;
  endDate: string;
  contactPerson: string;
  contactPhone: string;
  contactCategory: string;
  purpose: string;
  region: string;
  internalExternal: string;
  passengerCount: number;
  memo: string;
};

const emptyForm: FormState = {
  companyId: "",
  startDate: "",
  endDate: "",
  contactPerson: "",
  contactPhone: "",
  contactCategory: "",
  purpose: "",
  region: "",
  internalExternal: "external",
  passengerCount: 0,
  memo: "",
};

// 내부 스케줄 폼 상태: preferredEtd/preferredEta를 "HH:mm" string으로 관리
type ScheduleFormState = Omit<
  ReservationScheduleRequest,
  "preferredEtd" | "preferredEta"
> & {
  preferredEtd: string;
  preferredEta: string;
  memo: string;
};

const emptyScheduleForm: ScheduleFormState = {
  scheduleDate: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  preferredEtd: "",
  preferredEta: "",
  memo: "",
};

// "HH:mm" 문자열 → LocalTime 객체 변환 (빈 문자열이면 undefined)
function parseLocalTime(
  value: string
): ReservationScheduleRequest["preferredEtd"] {
  if (!value.trim()) return undefined;
  const [hourStr, minuteStr] = value.split(":");
  const hour = Number.parseInt(hourStr ?? "0", 10);
  const minute = Number.parseInt(minuteStr ?? "0", 10);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return undefined;
  return { hour, minute, second: 0, nano: 0 };
}

// LocalTime 객체 → "HH:mm" 문자열 변환 (표시용)
function formatLocalTime(
  lt: { hour?: number; minute?: number } | undefined
): string {
  if (!lt) return "-";
  const h = String(lt.hour ?? 0).padStart(2, "0");
  const m = String(lt.minute ?? 0).padStart(2, "0");
  return `${h}:${m}`;
}

export function ReservationDetailPanel({
  reservationId,
  isCreating,
  onSaved,
  onClose,
  onDeleted,
}: ReservationDetailPanelProps) {
  const detailQuery = useReservationDetail(isCreating ? null : reservationId);
  const schedulesQuery = useReservationSchedules(
    isCreating ? null : reservationId
  );

  const createMutation = useCreateReservation();
  const updateMutation = useUpdateReservation();
  const deleteMutation = useDeleteReservation();
  const confirmMutation = useConfirmReservation();
  const addScheduleMutation = useAddReservationSchedule(reservationId ?? "");
  const deleteScheduleMutation = useDeleteReservationSchedule(
    reservationId ?? ""
  );

  // Heliport 목록 — Schedule 폼의 Departure/Arrival 선택용
  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { id: string } => typeof h.id === "string"
  );

  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [scheduleForm, setScheduleForm] =
    React.useState<ScheduleFormState>(emptyScheduleForm);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [deleteReservationOpen, setDeleteReservationOpen] = React.useState(false);
  const [deleteCharterOpen, setDeleteCharterOpen] = React.useState<string | null>(null);

  const detail = detailQuery.data;

  React.useEffect(() => {
    if (isCreating) {
      setForm(emptyForm);
      setErrors({});
      return;
    }
    if (detail) {
      setForm({
        companyId: detail.companyId ?? "",
        startDate: detail.startDate ?? "",
        endDate: detail.endDate ?? "",
        contactPerson: detail.contactPerson ?? "",
        contactPhone: detail.contactPhone ?? "",
        contactCategory: detail.contactCategory ?? "",
        purpose: detail.purpose ?? "",
        region: detail.region ?? "",
        internalExternal: detail.internalExternal ?? "external",
        passengerCount: detail.passengerCount ?? 0,
        memo: detail.memo ?? "",
      });
      setErrors({});
    }
  }, [detail, isCreating]);

  const update = (partial: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...partial }));
    setErrors((prev) => {
      const next = { ...prev };
      (Object.keys(partial) as Array<keyof FormState>).forEach((key) => {
        if (key in next) {
          delete next[key as keyof typeof next];
        }
      });
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = reservationSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(flattenIssues(parsed.error.issues));
      toast.error("입력값을 확인해주세요.");
      return;
    }

    setErrors({});

    if (isCreating) {
      const body: ReservationCreateRequest = {
        companyId: form.companyId,
        startDate: form.startDate,
        endDate: form.endDate,
        contactPerson: form.contactPerson || undefined,
        contactPhone: form.contactPhone || undefined,
        contactCategory: form.contactCategory || undefined,
        purpose: form.purpose || undefined,
        region: form.region || undefined,
        internalExternal: form.internalExternal || undefined,
        passengerCount: form.passengerCount || undefined,
        memo: form.memo || undefined,
      };
      const created = await createMutation.mutateAsync(body);
      if (created.id) {
        toast.success("예약이 생성되었습니다.");
        onSaved(created.id);
      }
    } else if (reservationId) {
      const body: ReservationUpdateRequest = {
        companyId: form.companyId || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        contactPerson: form.contactPerson || undefined,
        contactPhone: form.contactPhone || undefined,
        contactCategory: form.contactCategory || undefined,
        purpose: form.purpose || undefined,
        region: form.region || undefined,
        internalExternal: form.internalExternal || undefined,
        passengerCount: form.passengerCount || undefined,
        memo: form.memo || undefined,
      };
      await updateMutation.mutateAsync({ id: reservationId, body });
      toast.success("예약이 수정되었습니다.");
      onSaved(reservationId);
    }
  };

  const handleDelete = () => {
    if (!reservationId) return;
    setDeleteReservationOpen(true);
  };

  const handleConfirm = async () => {
    if (!reservationId) return;
    await confirmMutation.mutateAsync(reservationId);
    toast.success("예약이 확정되었습니다.");
  };

  const handleAddSchedule = async () => {
    if (
      !scheduleForm.scheduleDate ||
      !scheduleForm.departureHeliportId ||
      !scheduleForm.arrivalHeliportId
    ) {
      toast.error("운항일, 출발/도착 헬기장은 필수입니다.");
      return;
    }
    const requestBody: ReservationScheduleRequest = {
      scheduleDate: scheduleForm.scheduleDate,
      departureHeliportId: scheduleForm.departureHeliportId,
      arrivalHeliportId: scheduleForm.arrivalHeliportId,
      passengerCount: scheduleForm.passengerCount,
      preferredEtd: parseLocalTime(scheduleForm.preferredEtd),
      preferredEta: parseLocalTime(scheduleForm.preferredEta),
      memo: scheduleForm.memo || undefined,
    };
    await addScheduleMutation.mutateAsync(requestBody);
    setScheduleForm(emptyScheduleForm);
    toast.success("일정이 추가되었습니다.");
  };

  const handleDeleteSchedule = (scheduleId: string) => {
    setDeleteCharterOpen(scheduleId);
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const schedules = schedulesQuery.data ?? [];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <ConfirmationModal
        open={deleteReservationOpen}
        onOpenChange={setDeleteReservationOpen}
        title="예약 삭제"
        description="이 예약을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다."
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          if (!reservationId) return;
          await deleteMutation.mutateAsync(reservationId);
          toast.success("예약이 삭제되었습니다.");
          onDeleted();
        }}
      />
      <ConfirmationModal
        open={!!deleteCharterOpen}
        onOpenChange={(o) => { if (!o) setDeleteCharterOpen(null); }}
        title="일정 삭제"
        description="이 일정을 삭제하시겠습니까?"
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          if (!deleteCharterOpen) return;
          await deleteScheduleMutation.mutateAsync(deleteCharterOpen);
          toast.success("일정이 삭제되었습니다.");
        }}
      />
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            {isCreating ? "New Reservation" : "Edit Reservation"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "Enter reservation details"
              : detail?.contractNo ?? "-"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && reservationId && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleConfirm}
                disabled={confirmMutation.isPending}
                data-testid="reservation-confirm-button"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Confirm
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                data-testid="reservation-delete-button"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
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
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList
              className={cn(
                "grid w-full",
                isCreating ? "grid-cols-2" : "grid-cols-4"
              )}
            >
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="flight">Flight Details</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="schedules">
                  Schedules ({schedules.length})
                </TabsTrigger>
              ) : null}
              {!isCreating ? (
                <TabsTrigger value="system">System</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">

                {/* ─── Profile 탭 ─── */}
                <TabsContent value="profile" className="space-y-4 mt-0">
                  {/* Reservation Details */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Reservation Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label
                          htmlFor="companyId"
                          className={cn(
                            "text-sm",
                            errors.companyId && "text-destructive"
                          )}
                        >
                          Company ID *
                        </Label>
                        <Input
                          id="companyId"
                          value={form.companyId}
                          onChange={(e) =>
                            update({ companyId: e.target.value })
                          }
                          placeholder="uuid"
                          required
                          aria-invalid={!!errors.companyId}
                          className={cn(
                            "h-9 text-sm font-mono",
                            errors.companyId &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {errors.companyId && (
                          <p className="text-destructive text-xs">
                            {errors.companyId}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="startDate"
                          className={cn(
                            "text-sm",
                            errors.startDate && "text-destructive"
                          )}
                        >
                          Start Date *
                        </Label>
                        <DatePickerHybrid
                          value={form.startDate}
                          onChange={(v) => update({ startDate: v })}
                          className={cn(
                            "h-8 text-sm",
                            errors.startDate &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                          placeholder="YYYY-MM-DD"
                        />
                        {errors.startDate && (
                          <p className="text-destructive text-xs">
                            {errors.startDate}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="endDate"
                          className={cn(
                            "text-sm",
                            errors.endDate && "text-destructive"
                          )}
                        >
                          End Date *
                        </Label>
                        <DatePickerHybrid
                          value={form.endDate}
                          onChange={(v) => update({ endDate: v })}
                          className={cn(
                            "h-8 text-sm",
                            errors.endDate &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                          placeholder="YYYY-MM-DD"
                        />
                        {errors.endDate && (
                          <p className="text-destructive text-xs">
                            {errors.endDate}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Contact */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Contact
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="contactPerson" className="text-sm">
                          Contact Person
                        </Label>
                        <Input
                          id="contactPerson"
                          value={form.contactPerson}
                          onChange={(e) =>
                            update({ contactPerson: e.target.value })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="contactPhone" className="text-sm">
                          Contact Phone
                        </Label>
                        <Input
                          id="contactPhone"
                          value={form.contactPhone}
                          onChange={(e) =>
                            update({ contactPhone: e.target.value })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="contactCategory" className="text-sm">
                          Contact Category
                        </Label>
                        <Input
                          id="contactCategory"
                          value={form.contactCategory}
                          onChange={(e) =>
                            update({ contactCategory: e.target.value })
                          }
                          placeholder="Department or role"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* ─── Flight Details 탭 ─── */}
                <TabsContent value="flight" className="space-y-4 mt-0">
                  {/* Flight Details */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Flight Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="purpose" className="text-sm">
                          Purpose
                        </Label>
                        <Select
                          value={form.purpose}
                          onValueChange={(v) => update({ purpose: v })}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select purpose" />
                          </SelectTrigger>
                          <SelectContent>
                            {purposes.map((p) => (
                              <SelectItem key={p} value={p}>
                                {p}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="internalExternal" className="text-sm">
                          User Type
                        </Label>
                        <Select
                          value={form.internalExternal}
                          onValueChange={(v) =>
                            update({ internalExternal: v })
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {internalExternalOptions.map((o) => (
                              <SelectItem key={o} value={o}>
                                {o}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="region" className="text-sm">
                          Region
                        </Label>
                        <Select
                          value={form.region}
                          onValueChange={(v) => update({ region: v })}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select region" />
                          </SelectTrigger>
                          <SelectContent>
                            {regions.map((r) => (
                              <SelectItem key={r} value={r}>
                                {r}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="passengerCount" className="text-sm">
                          Passenger Count
                        </Label>
                        <Input
                          id="passengerCount"
                          type="number"
                          min={0}
                          value={form.passengerCount}
                          onChange={(e) =>
                            update({
                              passengerCount:
                                Number.parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Memo */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Memo
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <Textarea
                        value={form.memo}
                        onChange={(e) => update({ memo: e.target.value })}
                        rows={4}
                        className="resize-none text-sm col-span-2"
                      />
                    </div>
                  </div>
                </TabsContent>

                {/* ─── Schedules 탭 ─── */}
                {!isCreating ? (
                  <TabsContent value="schedules" className="space-y-3 mt-0">
                    <div className="rounded-lg border p-3 space-y-3 bg-card">
                      <h3 className="text-md font-semibold text-foreground">
                        Add Schedule
                      </h3>
                      <div className="grid gap-2 grid-cols-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm">Schedule Date *</Label>
                          <DatePickerHybrid
                            value={scheduleForm.scheduleDate}
                            onChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                scheduleDate: v,
                              })
                            }
                            className="h-8 text-sm"
                            placeholder="YYYY-MM-DD"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Passenger Count</Label>
                          <Input
                            type="number"
                            min={0}
                            value={scheduleForm.passengerCount ?? 0}
                            onChange={(e) =>
                              setScheduleForm({
                                ...scheduleForm,
                                passengerCount:
                                  Number.parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Departure Heliport *</Label>
                          <Select
                            value={scheduleForm.departureHeliportId ?? ""}
                            onValueChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                departureHeliportId: v,
                              })
                            }
                            disabled={heliportsQuery.isPending}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue
                                placeholder={
                                  heliportsQuery.isPending
                                    ? "Loading..."
                                    : "Select heliport"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {heliports.map((h) => (
                                <SelectItem key={h.id} value={h.id}>
                                  <span className="font-mono">
                                    {h.heliportCode ?? "-"}
                                  </span>
                                  {h.heliportName ? (
                                    <span className="text-muted-foreground ml-2">
                                      {h.heliportName}
                                    </span>
                                  ) : null}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Arrival Heliport *</Label>
                          <Select
                            value={scheduleForm.arrivalHeliportId ?? ""}
                            onValueChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                arrivalHeliportId: v,
                              })
                            }
                            disabled={heliportsQuery.isPending}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue
                                placeholder={
                                  heliportsQuery.isPending
                                    ? "Loading..."
                                    : "Select heliport"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {heliports.map((h) => (
                                <SelectItem key={h.id} value={h.id}>
                                  <span className="font-mono">
                                    {h.heliportCode ?? "-"}
                                  </span>
                                  {h.heliportName ? (
                                    <span className="text-muted-foreground ml-2">
                                      {h.heliportName}
                                    </span>
                                  ) : null}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Preferred ETD</Label>
                          <Input
                            value={scheduleForm.preferredEtd}
                            onChange={(e) =>
                              setScheduleForm({
                                ...scheduleForm,
                                preferredEtd: e.target.value,
                              })
                            }
                            placeholder="HH:mm"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Preferred ETA</Label>
                          <Input
                            value={scheduleForm.preferredEta}
                            onChange={(e) =>
                              setScheduleForm({
                                ...scheduleForm,
                                preferredEta: e.target.value,
                              })
                            }
                            placeholder="HH:mm"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5 col-span-2">
                          <Label className="text-sm">Schedule Memo</Label>
                          <Textarea
                            value={scheduleForm.memo}
                            onChange={(e) =>
                              setScheduleForm({
                                ...scheduleForm,
                                memo: e.target.value,
                              })
                            }
                            rows={2}
                            className="resize-none text-sm"
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        onClick={handleAddSchedule}
                        size="sm"
                        disabled={addScheduleMutation.isPending}
                        data-testid="add-schedule-button"
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Add Schedule
                      </Button>
                    </div>

                    {schedules.length === 0 ? (
                      <div
                        className="rounded-lg border border-dashed p-8 text-center"
                        data-testid="schedules-empty"
                      >
                        <p className="text-md text-muted-foreground">
                          No schedules yet
                        </p>
                      </div>
                    ) : (
                      schedules.map((schedule, index) => (
                        <div
                          key={schedule.id}
                          className="rounded-lg border p-3 space-y-2 bg-card"
                          data-testid={`schedule-row-${schedule.id}`}
                        >
                          <div className="flex items-center justify-between">
                            <Badge variant="outline" className="text-sm">
                              Schedule {index + 1}
                            </Badge>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                schedule.id && handleDeleteSchedule(schedule.id)
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          <div className="text-sm text-muted-foreground space-y-1">
                            <div>
                              <strong>ID:</strong> {schedule.id ?? "-"}
                            </div>
                            <div>
                              <strong>Date:</strong>{" "}
                              {schedule.scheduleDate ?? "-"}
                            </div>
                            <div>
                              <strong>Pax:</strong>{" "}
                              {schedule.passengerCount ?? 0}
                            </div>
                            <div>
                              <strong>Status:</strong> {schedule.status ?? "-"}
                            </div>
                            {schedule.preferredEtd ? (
                              <div>
                                <strong>ETD:</strong>{" "}
                                {formatLocalTime(schedule.preferredEtd)}
                              </div>
                            ) : null}
                            {schedule.preferredEta ? (
                              <div>
                                <strong>ETA:</strong>{" "}
                                {formatLocalTime(schedule.preferredEta)}
                              </div>
                            ) : null}
                            {schedule.memo ? (
                              <div>
                                <strong>Memo:</strong> {schedule.memo}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}
                  </TabsContent>
                ) : null}

                {/* ─── System 탭 ─── */}
                {!isCreating && detail ? (
                  <TabsContent value="system" className="mt-0 space-y-4">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-md font-semibold text-foreground">
                        System Info
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">ID</dt>
                        <dd className="font-mono break-all">{detail.id ?? "-"}</dd>
                        <dt className="text-muted-foreground">Contract No</dt>
                        <dd className="font-mono">{detail.contractNo ?? "-"}</dd>
                        <dt className="text-muted-foreground">Contract Type</dt>
                        <dd>{detail.contractType ?? "-"}</dd>
                        <dt className="text-muted-foreground">Status</dt>
                        <dd>{detail.status ?? "-"}</dd>
                        <dt className="text-muted-foreground">Created By</dt>
                        <dd>{detail.createdBy ?? "-"}</dd>
                        <dt className="text-muted-foreground">Created</dt>
                        <dd className="font-mono">
                          {detail.createdAt
                            ? new Date(detail.createdAt).toLocaleString()
                            : "-"}
                        </dd>
                        <dt className="text-muted-foreground">Updated</dt>
                        <dd className="font-mono">
                          {detail.updatedAt
                            ? new Date(detail.updatedAt).toLocaleString()
                            : "-"}
                        </dd>
                      </dl>
                    </div>
                  </TabsContent>
                ) : null}

              </div>
            </ScrollArea>
          </div>
        </Tabs>

        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            data-testid="reservation-save-button"
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Reservation
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
