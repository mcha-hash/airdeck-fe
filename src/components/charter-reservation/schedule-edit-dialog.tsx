"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "@/components/ui/custom/time-picker-hybrid";
import {
  useScheduleDetail,
  useUpdateSchedule,
  formatLocalTime,
  parseLocalTime,
  type Schedule,
  type ScheduleRequest,
} from "@/services/schedule";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useLanguage } from "@/components/layout/language-provider";

interface ScheduleEditDialogProps {
  scheduleId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservationRangeStart?: string;
  reservationRangeEnd?: string;
}

type FormState = {
  aircraftId: string;
  flightDate: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  etd: string;
  eta: string;
  callsign: string;
  memo: string;
};

const emptyForm: FormState = {
  aircraftId: "",
  flightDate: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  etd: "",
  eta: "",
  callsign: "",
  memo: "",
};

export function ScheduleEditDialog({
  scheduleId,
  open,
  onOpenChange,
  reservationRangeStart,
  reservationRangeEnd,
}: ScheduleEditDialogProps) {
  const { t } = useLanguage();
  const detailQuery = useScheduleDetail(open ? scheduleId : null);
  const updateMutation = useUpdateSchedule();

  const aircraftsQuery = useAircraftList({});
  const heliportsQuery = useHeliportList({});
  const aircrafts = (aircraftsQuery.data ?? []).filter(
    (a): a is NonNullable<typeof a> & { registrationNo: string } =>
      typeof a.registrationNo === "string" && a.registrationNo.length > 0
  );
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { heliportCode: string } =>
      typeof h.heliportCode === "string" && h.heliportCode.length > 0
  );

  // BE 통합 (sync 2026-04-28): ScheduleDetailResponse 가 ScheduleResponse 로
  // 평탄화되어 detail.schedule nested 필드 제거 — data 자체가 곧 Schedule.
  const schedule = detailQuery.data as Schedule | undefined;
  const [form, setForm] = React.useState<FormState>(emptyForm);

  React.useEffect(() => {
    if (!open) {
      setForm(emptyForm);
      return;
    }
    if (schedule) {
      setForm({
        aircraftId: schedule.aircraftId ?? "",
        flightDate: schedule.flightDate ?? "",
        departureHeliportId: schedule.departureHeliportId ?? "",
        arrivalHeliportId: schedule.arrivalHeliportId ?? "",
        etd: formatLocalTime(schedule.etd),
        eta: formatLocalTime(schedule.eta),
        callsign: schedule.callsign ?? "",
        memo: schedule.memo ?? "",
      });
    }
  }, [schedule, open]);

  const handleSave = async () => {
    if (!scheduleId) return;

    if (
      !form.aircraftId ||
      !form.departureHeliportId ||
      !form.arrivalHeliportId
    ) {
      toast.error(t({ ko: "기체, 출발/도착 헬기장은 필수입니다.", en: "Aircraft and departure/arrival heliports are required." }));
      return;
    }
    if (!form.flightDate) {
      toast.error(t({ ko: "운항일을 입력해 주세요.", en: "Please enter the flight date." }));
      return;
    }
    if (reservationRangeStart && form.flightDate < reservationRangeStart) {
      toast.error(t({ ko: "운항일이 예약 시작일 이전입니다.", en: "Flight date is before the reservation start date." }));
      return;
    }
    if (reservationRangeEnd && form.flightDate > reservationRangeEnd) {
      toast.error(t({ ko: "운항일이 예약 종료일 이후입니다.", en: "Flight date is after the reservation end date." }));
      return;
    }

    const body: ScheduleRequest = {
      aircraftId: form.aircraftId,
      flightDate: form.flightDate,
      departureHeliportId: form.departureHeliportId,
      arrivalHeliportId: form.arrivalHeliportId,
      etd: parseLocalTime(form.etd),
      eta: parseLocalTime(form.eta),
      callsign: form.callsign || undefined,
      memo: form.memo || undefined,
    };

    await updateMutation.mutateAsync({ id: scheduleId, body });
    toast.success(t({ ko: "운항 스케줄이 수정되었습니다.", en: "Flight schedule updated successfully." }));
    onOpenChange(false);
  };

  const isSaving = updateMutation.isPending;
  const isLoading = detailQuery.isPending && open && !!scheduleId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        data-testid="schedule-edit-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t({ ko: "운항 스케줄 수정", en: "Edit Flight Schedule" })}</DialogTitle>
          <DialogDescription className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm">
              {schedule?.scheduleNo ?? "-"}
            </span>
            {schedule?.status ? (
              <Badge variant="outline" className="text-xs">
                {schedule.status}
              </Badge>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="rounded-lg border p-3 bg-card">
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-sm">Aircraft *</Label>
                <Select
                  value={form.aircraftId}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, aircraftId: v }))
                  }
                  disabled={aircraftsQuery.isPending}
                >
                  <SelectTrigger className="h-9 text-sm">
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
                      <SelectItem
                        key={a.registrationNo}
                        value={a.registrationNo}
                      >
                        <span className="font-mono">{a.registrationNo}</span>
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
                  value={form.flightDate}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, flightDate: v }))
                  }
                  className="h-9"
                  placeholder="YYYY-MM-DD"
                  minDate={reservationRangeStart}
                  maxDate={reservationRangeEnd}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm">Departure Heliport *</Label>
                <Select
                  value={form.departureHeliportId}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, departureHeliportId: v }))
                  }
                  disabled={heliportsQuery.isPending}
                >
                  <SelectTrigger className="h-9 text-sm">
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
                      <SelectItem
                        key={h.heliportCode}
                        value={h.heliportCode}
                      >
                        <span className="font-mono">{h.heliportCode}</span>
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
                  value={form.arrivalHeliportId}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, arrivalHeliportId: v }))
                  }
                  disabled={heliportsQuery.isPending}
                >
                  <SelectTrigger className="h-9 text-sm">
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
                      <SelectItem
                        key={h.heliportCode}
                        value={h.heliportCode}
                      >
                        <span className="font-mono">{h.heliportCode}</span>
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
                  value={form.etd}
                  onChange={(v) => setForm((f) => ({ ...f, etd: v }))}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm">ETA</Label>
                <TimePickerHybrid
                  value={form.eta}
                  onChange={(v) => setForm((f) => ({ ...f, eta: v }))}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5 col-span-2">
                <Label className="text-sm">{t({ ko: "콜사인", en: "Callsign" })}</Label>
                <Input
                  value={form.callsign}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, callsign: e.target.value }))
                  }
                  className="h-9 text-sm"
                />
              </div>

              <div className="space-y-1.5 col-span-2">
                <Label className="text-sm">{t({ ko: "스케줄 메모", en: "Schedule Memo" })}</Label>
                <Textarea
                  value={form.memo}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, memo: e.target.value }))
                  }
                  rows={3}
                  className="resize-none text-sm"
                />
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading}
            data-testid="schedule-edit-save-button"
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
