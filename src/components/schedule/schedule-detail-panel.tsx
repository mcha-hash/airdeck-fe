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
  Trash2,
  Save,
  X as CloseIcon,
  Plane,
  Clock,
  Users,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import {
  useScheduleDetail,
  useScheduleCrews,
  useSchedulePassengers,
  useCreateSchedule,
  useUpdateSchedule,
  useDeleteSchedule,
  useChangeScheduleStatus,
  useRecordActualTimes,
  useAssignCrew,
  useRemoveCrew,
  useAddSchedulePassenger,
  useRemoveSchedulePassenger,
  formatLocalTime,
  parseLocalTime,
  type Schedule,
  type ScheduleCreateRequest,
  type ScheduleUpdateRequest,
  type CrewAssignRequest,
  type PassengerAddRequest,
} from "@/services/schedule";
import { scheduleSchema, flattenIssues } from "@/lib/form-validation";
import { nextScheduleStatuses } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";

interface ScheduleDetailPanelProps {
  scheduleId: string | null;
  isCreating: boolean;
  onSaved: (id: string) => void;
  onClose: () => void;
  onDeleted: () => void;
}

type FormState = {
  aircraftId: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  flightDate: string;
  etd: string;
  eta: string;
  callsign: string;
  routeDescription: string;
  memo: string;
  passengerCount: number;
};

const emptyForm: FormState = {
  aircraftId: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  flightDate: "",
  etd: "",
  eta: "",
  callsign: "",
  routeDescription: "",
  memo: "",
  passengerCount: 0,
};

export function ScheduleDetailPanel({
  scheduleId,
  isCreating,
  onSaved,
  onClose,
  onDeleted,
}: ScheduleDetailPanelProps) {
  const detailQuery = useScheduleDetail(isCreating ? null : scheduleId);
  const crewsQuery = useScheduleCrews(isCreating ? null : scheduleId);
  const passengersQuery = useSchedulePassengers(
    isCreating ? null : scheduleId
  );

  const createMutation = useCreateSchedule();
  const updateMutation = useUpdateSchedule();
  const deleteMutation = useDeleteSchedule();
  const statusMutation = useChangeScheduleStatus();
  const timesMutation = useRecordActualTimes();
  const assignCrewMutation = useAssignCrew(scheduleId ?? "");
  const removeCrewMutation = useRemoveCrew(scheduleId ?? "");
  const addPassengerMutation = useAddSchedulePassenger(scheduleId ?? "");
  const removePassengerMutation = useRemoveSchedulePassenger(
    scheduleId ?? ""
  );

  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [atd, setAtd] = React.useState("");
  const [ata, setAta] = React.useState("");
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [unassignTarget, setUnassignTarget] = React.useState<string | null>(null);
  const [removePassengerTarget, setRemovePassengerTarget] = React.useState<string | null>(null);
  const [nextStatus, setNextStatus] = React.useState("PLANNED");
  const [cancelReason, setCancelReason] = React.useState("");
  const [crewForm, setCrewForm] = React.useState<CrewAssignRequest>({
    crewId: "",
    role: "PIC",
  });
  const [passengerForm, setPassengerForm] = React.useState<PassengerAddRequest>(
    { passengerName: "" }
  );

  const schedule = detailQuery.data?.schedule as Schedule | undefined;

  React.useEffect(() => {
    if (isCreating) {
      setForm(emptyForm);
      setAtd("");
      setAta("");
      setNextStatus("PLANNED");
      return;
    }
    if (schedule) {
      setForm({
        aircraftId: schedule.aircraftId ?? "",
        departureHeliportId: schedule.departureHeliportId ?? "",
        arrivalHeliportId: schedule.arrivalHeliportId ?? "",
        flightDate: schedule.flightDate ?? "",
        etd: formatLocalTime(schedule.etd),
        eta: formatLocalTime(schedule.eta),
        callsign: schedule.callsign ?? "",
        routeDescription: schedule.routeDescription ?? "",
        memo: schedule.memo ?? "",
        passengerCount: schedule.passengerCount ?? 0,
      });
      setAtd(formatLocalTime(schedule.atd));
      setAta(formatLocalTime(schedule.ata));
      setNextStatus(
        schedule.status
          ? schedule.status.toUpperCase().replace(/-/g, "_")
          : "PLANNED"
      );
    }
  }, [schedule, isCreating]);

  const update = (partial: Partial<FormState>) =>
    setForm((prev) => ({ ...prev, ...partial }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = scheduleSchema.safeParse({
      flightDate: form.flightDate,
      departureHeliportId: form.departureHeliportId,
      arrivalHeliportId: form.arrivalHeliportId,
      aircraftId: form.aircraftId,
      etd: form.etd,
      eta: form.eta,
      callsign: form.callsign,
      routeDescription: form.routeDescription,
      memo: form.memo,
      passengerCount: form.passengerCount,
    });
    if (!parsed.success) {
      const flat = flattenIssues(parsed.error.issues);
      const firstKey = Object.keys(flat)[0];
      toast.error(flat[firstKey] ?? "입력값을 확인해주세요.");
      return;
    }

    if (isCreating) {
      const body: ScheduleCreateRequest = {
        aircraftId: form.aircraftId,
        departureHeliportId: form.departureHeliportId,
        arrivalHeliportId: form.arrivalHeliportId,
        flightDate: form.flightDate,
        etd: parseLocalTime(form.etd),
        eta: parseLocalTime(form.eta),
        callsign: form.callsign || undefined,
        routeDescription: form.routeDescription || undefined,
        memo: form.memo || undefined,
      };
      const created = await createMutation.mutateAsync(body);
      if (created.id) {
        toast.success("스케줄이 생성되었습니다.");
        onSaved(created.id);
      }
    } else if (scheduleId) {
      const body: ScheduleUpdateRequest = {
        aircraftId: form.aircraftId || undefined,
        departureHeliportId: form.departureHeliportId || undefined,
        arrivalHeliportId: form.arrivalHeliportId || undefined,
        flightDate: form.flightDate || undefined,
        etd: parseLocalTime(form.etd),
        eta: parseLocalTime(form.eta),
        callsign: form.callsign || undefined,
        routeDescription: form.routeDescription || undefined,
        memo: form.memo || undefined,
      };
      await updateMutation.mutateAsync({ id: scheduleId, body });
      toast.success("스케줄이 수정되었습니다.");
      onSaved(scheduleId);
    }
  };

  const handleDelete = () => {
    if (!scheduleId) return;
    setDeleteOpen(true);
  };

  const handleChangeStatus = async () => {
    if (!scheduleId) return;
    await statusMutation.mutateAsync({
      id: scheduleId,
      body: {
        status: nextStatus,
        cancelReason: nextStatus === "CANCELED" ? cancelReason : undefined,
      },
    });
    toast.success(`상태가 ${nextStatus} 로 변경되었습니다.`);
  };

  const handleRecordTimes = async () => {
    if (!scheduleId) return;
    await timesMutation.mutateAsync({
      id: scheduleId,
      body: {
        atd: parseLocalTime(atd),
        ata: parseLocalTime(ata),
      },
    });
    toast.success("운항 시간이 기록되었습니다.");
  };

  const handleAssignCrew = async () => {
    if (!crewForm.crewId || !crewForm.role) {
      toast.error("Crew ID 와 Role 은 필수입니다.");
      return;
    }
    await assignCrewMutation.mutateAsync(crewForm);
    setCrewForm({ crewId: "", role: "PIC" });
    toast.success("승무원이 배정되었습니다.");
  };

  const handleRemoveCrew = (crewId: string) => {
    setUnassignTarget(crewId);
  };

  const handleAddPassenger = async () => {
    if (!passengerForm.passengerName) {
      toast.error("Passenger Name 은 필수입니다.");
      return;
    }
    await addPassengerMutation.mutateAsync(passengerForm);
    setPassengerForm({ passengerName: "" });
    toast.success("탑승객이 추가되었습니다.");
  };

  const handleRemovePassenger = (passengerId: string) => {
    setRemovePassengerTarget(passengerId);
  };

  const aircraftsQuery = useAircraftList({});
  const aircrafts = (aircraftsQuery.data ?? []).filter(
    (a): a is NonNullable<typeof a> & { registrationNo: string } =>
      typeof a.registrationNo === "string"
  );
  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { heliportCode: string } =>
      typeof h.heliportCode === "string"
  );

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const crews = crewsQuery.data ?? [];
  const passengers = passengersQuery.data ?? [];
  const allowedNextStatuses = nextScheduleStatuses(schedule?.status);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="스케줄 삭제"
        description="이 스케줄을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다."
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          if (!scheduleId) return;
          await deleteMutation.mutateAsync(scheduleId);
          toast.success("스케줄이 삭제되었습니다.");
          onDeleted();
        }}
      />
      <ConfirmationModal
        open={!!unassignTarget}
        onOpenChange={(o) => { if (!o) setUnassignTarget(null); }}
        title="승무원 배정 해제"
        description="이 승무원의 배정을 해제하시겠습니까?"
        type="warning"
        confirmText="해제"
        onConfirm={async () => {
          if (!unassignTarget) return;
          await removeCrewMutation.mutateAsync(unassignTarget);
          toast.success("승무원이 해제되었습니다.");
        }}
      />
      <ConfirmationModal
        open={!!removePassengerTarget}
        onOpenChange={(o) => { if (!o) setRemovePassengerTarget(null); }}
        title="탑승객 제거"
        description="이 탑승객을 제거하시겠습니까?"
        type="warning"
        confirmText="제거"
        onConfirm={async () => {
          if (!removePassengerTarget) return;
          await removePassengerMutation.mutateAsync(removePassengerTarget);
          toast.success("탑승객이 제거되었습니다.");
        }}
      />
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary" />
            {isCreating ? "New Schedule" : "Edit Schedule"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "Create a new flight schedule"
              : schedule?.scheduleNo ?? "-"}
          </p>
          {!isCreating && detailQuery.data ? (
            <div
              className="flex items-center gap-1.5 mt-1.5"
              data-testid="schedule-doc-status"
            >
              {(
                [
                  { label: "FPL", done: detailQuery.data.hasFpl },
                  { label: "W&B", done: detailQuery.data.hasWb },
                  { label: "Briefing", done: detailQuery.data.hasBriefing },
                ] as const
              ).map((d) => (
                <Badge
                  key={d.label}
                  variant="outline"
                  className={cn(
                    "text-xs h-5",
                    d.done
                      ? "bg-green-500/10 text-green-600 border-green-500/20"
                      : "bg-muted text-muted-foreground border-border"
                  )}
                  title={d.done ? `${d.label} 준비 완료` : `${d.label} 미준비`}
                >
                  {d.label}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && scheduleId && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              data-testid="schedule-delete-button"
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="basic"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="ops">Ops</TabsTrigger>
              <TabsTrigger value="crew">Crew ({crews.length})</TabsTrigger>
              <TabsTrigger value="pax">Pax ({passengers.length})</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Plane className="h-4 w-4 text-primary" />
                      Flight Information
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="aircraftId"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Aircraft *
                        </Label>
                        <Select
                          value={form.aircraftId}
                          onValueChange={(v) => update({ aircraftId: v })}
                          disabled={aircraftsQuery.isPending}
                        >
                          <SelectTrigger
                            id="aircraftId"
                            className="h-9 text-sm"
                          >
                            <SelectValue
                              placeholder={
                                aircraftsQuery.isPending
                                  ? "Loading..."
                                  : "기체 선택"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {aircrafts.map((a) => (
                              <SelectItem
                                key={a.registrationNo}
                                value={a.registrationNo}
                              >
                                <span className="font-mono">
                                  {a.registrationNo}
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
                        <Label
                          htmlFor="flightDate"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Flight Date *
                        </Label>
                        <DatePickerHybrid
                          value={form.flightDate}
                          onChange={(v) => update({ flightDate: v })}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Departure Heliport *
                        </Label>
                        <Select
                          value={form.departureHeliportId}
                          onValueChange={(v) =>
                            update({ departureHeliportId: v })
                          }
                          disabled={heliportsQuery.isPending}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue
                              placeholder={
                                heliportsQuery.isPending
                                  ? "Loading..."
                                  : "헬기장 선택"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {heliports.map((h) => (
                              <SelectItem
                                key={h.heliportCode}
                                value={h.heliportCode}
                              >
                                <span className="font-mono">
                                  {h.heliportCode}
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
                        <Label className="text-xs font-medium text-muted-foreground">
                          Arrival Heliport *
                        </Label>
                        <Select
                          value={form.arrivalHeliportId}
                          onValueChange={(v) =>
                            update({ arrivalHeliportId: v })
                          }
                          disabled={heliportsQuery.isPending}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue
                              placeholder={
                                heliportsQuery.isPending
                                  ? "Loading..."
                                  : "헬기장 선택"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {heliports.map((h) => (
                              <SelectItem
                                key={h.heliportCode}
                                value={h.heliportCode}
                              >
                                <span className="font-mono">
                                  {h.heliportCode}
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
                        <Label className="text-xs font-medium text-muted-foreground">
                          ETD
                        </Label>
                        <TimePickerHybrid
                          value={form.etd}
                          onChange={(v) => update({ etd: v })}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          ETA
                        </Label>
                        <TimePickerHybrid
                          value={form.eta}
                          onChange={(v) => update({ eta: v })}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Callsign
                        </Label>
                        <Input
                          value={form.callsign}
                          onChange={(e) =>
                            update({ callsign: e.target.value })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Passenger Count
                        </Label>
                        <Input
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
                      <div className="space-y-1.5 col-span-2">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Route Description
                        </Label>
                        <Input
                          value={form.routeDescription}
                          onChange={(e) =>
                            update({ routeDescription: e.target.value })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Memo
                    </h3>
                    <Textarea
                      value={form.memo}
                      onChange={(e) => update({ memo: e.target.value })}
                      rows={4}
                      className="resize-none text-sm"
                    />
                  </div>
                </TabsContent>

                <TabsContent value="ops" className="space-y-4 mt-0">
                  {isCreating ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="schedule-ops-pending-create"
                    >
                      스케줄을 먼저 저장해 주세요.
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      Actual Times (ATD/ATA)
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">ATD</Label>
                        <TimePickerHybrid
                          value={atd}
                          onChange={setAtd}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">ATA</Label>
                        <TimePickerHybrid
                          value={ata}
                          onChange={setAta}
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleRecordTimes}
                      disabled={timesMutation.isPending}
                      data-testid="record-times-button"
                    >
                      Record Times
                    </Button>
                  </div>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Plane className="h-4 w-4 text-primary" />
                      Change Status
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">Status</Label>
                        <Select
                          value={nextStatus}
                          onValueChange={setNextStatus}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {allowedNextStatuses.length === 0 ? (
                              <SelectItem value={nextStatus} disabled>
                                {nextStatus} (terminal)
                              </SelectItem>
                            ) : (
                              allowedNextStatuses.map((s) => (
                                <SelectItem key={s} value={s}>
                                  {s}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      {nextStatus === "CANCELED" && (
                        <div className="space-y-1.5">
                          <Label className="text-sm">Cancel Reason</Label>
                          <Input
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            className="h-9 text-sm"
                          />
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleChangeStatus}
                      disabled={statusMutation.isPending}
                      data-testid="change-status-button"
                    >
                      Apply Status
                    </Button>
                  </div>
                    </>
                  )}
                </TabsContent>

                <TabsContent value="crew" className="space-y-3 mt-0">
                  {isCreating ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="schedule-crew-pending-create"
                    >
                      스케줄을 먼저 저장해 주세요.
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      Assign Crew
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">Employee No *</Label>
                        <Input
                          value={crewForm.crewId}
                          onChange={(e) =>
                            setCrewForm({
                              ...crewForm,
                              crewId: e.target.value,
                            })
                          }
                          placeholder="예: T-4vakh3"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Role *</Label>
                        <Input
                          value={crewForm.role}
                          onChange={(e) =>
                            setCrewForm({ ...crewForm, role: e.target.value })
                          }
                          placeholder="PIC / SIC / Loadmaster"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAssignCrew}
                      disabled={assignCrewMutation.isPending}
                      data-testid="assign-crew-button"
                    >
                      Assign Crew
                    </Button>
                  </div>

                  {crews.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="crew-empty"
                    >
                      No crew assigned
                    </div>
                  ) : (
                    crews.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border p-3 flex items-center justify-between bg-card"
                        data-testid={`crew-row-${c.id}`}
                      >
                        <div className="text-sm">
                          <div className="font-semibold">
                            {c.crewName ?? c.employeeNo ?? c.crewId}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {c.role} · {c.employeeNo ?? "-"}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => c.crewId && handleRemoveCrew(c.crewId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                    </>
                  )}
                </TabsContent>

                <TabsContent value="pax" className="space-y-3 mt-0">
                  {isCreating ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="schedule-pax-pending-create"
                    >
                      스케줄을 먼저 저장해 주세요.
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      Add Passenger
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">Passenger Name *</Label>
                        <Input
                          value={passengerForm.passengerName}
                          onChange={(e) =>
                            setPassengerForm({
                              ...passengerForm,
                              passengerName: e.target.value,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Seat No</Label>
                        <Input
                          value={passengerForm.seatNo ?? ""}
                          onChange={(e) =>
                            setPassengerForm({
                              ...passengerForm,
                              seatNo: e.target.value,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAddPassenger}
                      disabled={addPassengerMutation.isPending}
                      data-testid="add-passenger-button"
                    >
                      Add Passenger
                    </Button>
                  </div>

                  {passengers.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="passenger-empty"
                    >
                      No passengers
                    </div>
                  ) : (
                    passengers.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-lg border p-3 flex items-center justify-between bg-card"
                        data-testid={`passenger-row-${p.id}`}
                      >
                        <div className="text-sm">
                          <div className="font-semibold">
                            {p.passengerName ?? "-"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {p.nameEn ?? ""}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => p.id && handleRemovePassenger(p.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                    </>
                  )}
                </TabsContent>
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        <div className="border-t border-border p-4 bg-background flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {schedule?.status && (
              <Badge variant="outline">{schedule.status}</Badge>
            )}
            {schedule?.delayYn && (
              <span className="text-yellow-600">
                Delayed {schedule.delayMinutes ?? 0}m
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Separator orientation="vertical" className="h-6" />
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
              data-testid="schedule-save-button"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
