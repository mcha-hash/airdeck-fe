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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import {
  useReservationDetail,
  useCreateReservation,
  useUpdateReservation,
  useDeleteReservation,
  useConfirmReservation,
  type ReservationCreateRequest,
  type ReservationUpdateRequest,
} from "@/services/reservation";
import {
  useScheduleList,
  useCreateSchedule,
  useDeleteSchedule,
  formatLocalTime,
  parseLocalTime,
  type ScheduleCreateRequest,
} from "@/services/schedule";
import { useHeliportList } from "@/services/heliport";
import { useAircraftList } from "@/services/aircraft";
import { reservationSchema, flattenIssues } from "@/lib/form-validation";
import { RESERVATION_STATUS } from "@/lib/status";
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

// operation_schedule 생성 폼: etd/eta를 "HH:mm" 문자열로 관리
type ScheduleFormState = {
  aircraftId: string;
  flightDate: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  etd: string;
  eta: string;
  callsign: string;
  memo: string;
};

const emptyScheduleForm: ScheduleFormState = {
  aircraftId: "",
  flightDate: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  etd: "",
  eta: "",
  callsign: "",
  memo: "",
};

export function ReservationDetailPanel({
  reservationId,
  isCreating,
  onSaved,
  onClose,
  onDeleted,
}: ReservationDetailPanelProps) {
  const detailQuery = useReservationDetail(isCreating ? null : reservationId);

  const createMutation = useCreateReservation();
  const updateMutation = useUpdateReservation();
  const deleteMutation = useDeleteReservation();
  const confirmMutation = useConfirmReservation();

  const detail = detailQuery.data;

  // 예약 기간을 필터로 operation_schedule 목록 조회 (BE contractId 필터 추가 전까지 임시)
  const schedulesQuery = useScheduleList({
    startDate: detail?.startDate,
    endDate: detail?.endDate,
  });
  const createScheduleMutation = useCreateSchedule();
  const deleteScheduleMutation = useDeleteSchedule();

  // 폼 select 소스
  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { id: string } => typeof h.id === "string"
  );
  const aircraftsQuery = useAircraftList({});
  const aircrafts = (aircraftsQuery.data ?? []).filter(
    (a): a is NonNullable<typeof a> & { id: string } => typeof a.id === "string"
  );

  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [scheduleForm, setScheduleForm] =
    React.useState<ScheduleFormState>(emptyScheduleForm);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [deleteReservationOpen, setDeleteReservationOpen] = React.useState(false);
  const [deleteScheduleId, setDeleteScheduleId] = React.useState<string | null>(
    null
  );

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

  const handleStatusChange = async (nextStatus: string) => {
    if (!reservationId || !detail) return;
    const currentStatus = detail.status ?? "DRAFT";
    if (nextStatus === currentStatus) return;

    // BE 는 현재 DRAFT → CONFIRMED 전용 엔드포인트(/confirm)만 지원.
    // 그 외 전이는 ReservationUpdateRequest 에 status 필드가 없어 불가.
    if (currentStatus === "DRAFT" && nextStatus === "CONFIRMED") {
      await confirmMutation.mutateAsync(reservationId);
      toast.success("예약이 확정되었습니다.");
      return;
    }

    toast.info(
      `${currentStatus} → ${nextStatus} 전이는 BE 엔드포인트가 준비되면 지원됩니다.`
    );
  };

  const handleAddSchedule = async () => {
    if (
      !scheduleForm.aircraftId ||
      !scheduleForm.flightDate ||
      !scheduleForm.departureHeliportId ||
      !scheduleForm.arrivalHeliportId
    ) {
      toast.error("기체, 운항일, 출발/도착 헬기장은 필수입니다.");
      return;
    }
    const body: ScheduleCreateRequest = {
      aircraftId: scheduleForm.aircraftId,
      flightDate: scheduleForm.flightDate,
      departureHeliportId: scheduleForm.departureHeliportId,
      arrivalHeliportId: scheduleForm.arrivalHeliportId,
      reservationContractId: reservationId ?? undefined,
      etd: parseLocalTime(scheduleForm.etd),
      eta: parseLocalTime(scheduleForm.eta),
      callsign: scheduleForm.callsign || undefined,
      memo: scheduleForm.memo || undefined,
    };
    await createScheduleMutation.mutateAsync(body);
    setScheduleForm(emptyScheduleForm);
    toast.success("운항 스케줄이 추가되었습니다.");
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  // BE 는 ScheduleListRequest 에 contractId 필터가 아직 없음 → 클라이언트에서 필터링.
  // 기존에 생성한 스케줄은 reservationContractId 가 빈 값일 수 있으므로 날짜 범위 기반 fallback 병행.
  const schedules = React.useMemo(() => {
    const all = schedulesQuery.data ?? [];
    if (!reservationId) return all;
    return all.filter((s) => s.reservationContractId === reservationId);
  }, [schedulesQuery.data, reservationId]);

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
        open={!!deleteScheduleId}
        onOpenChange={(o) => {
          if (!o) setDeleteScheduleId(null);
        }}
        title="스케줄 삭제"
        description="이 운항 스케줄을 삭제하시겠습니까?"
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          if (!deleteScheduleId) return;
          await deleteScheduleMutation.mutateAsync(deleteScheduleId);
          toast.success("운항 스케줄이 삭제되었습니다.");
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
          {!isCreating && reservationId && detail && (
            <>
              <Select
                value={detail.status ?? "DRAFT"}
                onValueChange={handleStatusChange}
                disabled={confirmMutation.isPending}
              >
                <SelectTrigger
                  className="h-9 w-[150px] text-sm"
                  data-testid="reservation-status-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(RESERVATION_STATUS).map((key) => (
                    <SelectItem key={key} value={key}>
                      {key}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                        Add Operation Schedule
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        이 예약 계약에 연결된 운항 스케줄만 표시됩니다 ({detail?.startDate ?? "-"} ~ {detail?.endDate ?? "-"} 범위).
                      </p>
                      <div className="grid gap-2 grid-cols-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm">Aircraft *</Label>
                          <Select
                            value={scheduleForm.aircraftId}
                            onValueChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                aircraftId: v,
                              })
                            }
                            disabled={aircraftsQuery.isPending}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue
                                placeholder={
                                  aircraftsQuery.isPending
                                    ? "Loading..."
                                    : "Select aircraft"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {aircrafts.map((a) => (
                                <SelectItem key={a.id} value={a.id}>
                                  <span className="font-mono">
                                    {a.registrationNo ?? "-"}
                                  </span>
                                  {a.aircraftModel ? (
                                    <span className="text-muted-foreground ml-2">
                                      {a.aircraftModel}
                                    </span>
                                  ) : null}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Flight Date *</Label>
                          <DatePickerHybrid
                            value={scheduleForm.flightDate}
                            onChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                flightDate: v,
                              })
                            }
                            className="h-8 text-sm"
                            placeholder="YYYY-MM-DD"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Departure Heliport *</Label>
                          <Select
                            value={scheduleForm.departureHeliportId}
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
                            value={scheduleForm.arrivalHeliportId}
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
                          <Label className="text-sm">ETD</Label>
                          <TimePickerHybrid
                            value={scheduleForm.etd}
                            onChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                etd: v,
                              })
                            }
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">ETA</Label>
                          <TimePickerHybrid
                            value={scheduleForm.eta}
                            onChange={(v) =>
                              setScheduleForm({
                                ...scheduleForm,
                                eta: v,
                              })
                            }
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5 col-span-2">
                          <Label className="text-sm">Callsign</Label>
                          <Input
                            value={scheduleForm.callsign}
                            onChange={(e) =>
                              setScheduleForm({
                                ...scheduleForm,
                                callsign: e.target.value,
                              })
                            }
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
                        disabled={createScheduleMutation.isPending}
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
                          No schedules in this reservation period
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
                              {schedule.scheduleNo ?? `Schedule ${index + 1}`}
                            </Badge>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                schedule.id &&
                                setDeleteScheduleId(schedule.id)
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
                              {schedule.flightDate ?? "-"}
                            </div>
                            <div>
                              <strong>Route:</strong>{" "}
                              {schedule.departureHeliportCode ?? "-"} →{" "}
                              {schedule.arrivalHeliportCode ?? "-"}
                            </div>
                            <div>
                              <strong>Status:</strong> {schedule.status ?? "-"}
                            </div>
                            {schedule.etd ? (
                              <div>
                                <strong>ETD:</strong>{" "}
                                {formatLocalTime(schedule.etd)}
                              </div>
                            ) : null}
                            {schedule.eta ? (
                              <div>
                                <strong>ETA:</strong>{" "}
                                {formatLocalTime(schedule.eta)}
                              </div>
                            ) : null}
                            {schedule.callsign ? (
                              <div>
                                <strong>Callsign:</strong> {schedule.callsign}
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
