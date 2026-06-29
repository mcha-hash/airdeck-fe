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
import { useAircraftList, excludeRetiredAircraft } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useLanguage } from "@/components/layout/language-provider";
import { scheduleSchema, flattenIssues } from "@/lib/form-validation";
import { cn } from "@/lib/utils";
import { FormGrid } from "@/components/common/form-grid";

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
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open) {
      setForm(emptyForm);
      setErrors({});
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

    const parsed = scheduleSchema.safeParse({
      flightDate: form.flightDate,
      departureHeliportId: form.departureHeliportId,
      arrivalHeliportId: form.arrivalHeliportId,
      aircraftId: form.aircraftId,
      etd: form.etd || undefined,
      eta: form.eta || undefined,
      callsign: form.callsign || undefined,
      memo: form.memo || undefined,
    });
    if (!parsed.success) {
      setErrors(flattenIssues(parsed.error.issues));
      toast.error(t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
      return;
    }

    if (reservationRangeStart && form.flightDate < reservationRangeStart) {
      setErrors({ flightDate: t({ ko: "운항일이 전세 운송 시작일 이전입니다.", en: "Flight date is before the charter start date." }) });
      toast.error(t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
      return;
    }
    if (reservationRangeEnd && form.flightDate > reservationRangeEnd) {
      setErrors({ flightDate: t({ ko: "운항일이 전세 운송 종료일 이후입니다.", en: "Flight date is after the charter end date." }) });
      toast.error(t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
      return;
    }

    setErrors({});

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
    setErrors({});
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
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.aircraftId && "text-destructive")}>
                  {t({ ko: "항공기 *", en: "Aircraft *" })}
                </Label>
                <Select
                  value={form.aircraftId}
                  onValueChange={(v) => {
                    setForm((f) => ({ ...f, aircraftId: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.aircraftId; return n; });
                  }}
                  disabled={aircraftsQuery.isPending}
                >
                  <SelectTrigger className={cn("h-9 text-sm", errors.aircraftId && "border-destructive")}>
                    <SelectValue
                      placeholder={
                        aircraftsQuery.isPending
                          ? t({ ko: "불러오는 중...", en: "Loading..." })
                          : t({ ko: "기체 선택", en: "Select aircraft" })
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {/* 퇴역(RETIRED) 기체 제외, 단 이미 배정된 기체는 유지(편집 호환) */}
                    {excludeRetiredAircraft(aircrafts, form.aircraftId).map((a) => (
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
                {errors.aircraftId && (
                  <p className="text-xs text-destructive">{errors.aircraftId}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.flightDate && "text-destructive")}>
                  {t({ ko: "운항일 *", en: "Flight Date *" })}
                </Label>
                <DatePickerHybrid
                  value={form.flightDate}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, flightDate: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.flightDate; return n; });
                  }}
                  className={cn("h-9", errors.flightDate && "border-destructive")}
                  placeholder="YYYY-MM-DD"
                  minDate={reservationRangeStart}
                  maxDate={reservationRangeEnd}
                />
                {errors.flightDate && (
                  <p className="text-xs text-destructive">{errors.flightDate}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.departureHeliportId && "text-destructive")}>
                  {t({ ko: "출발 헬리포트 *", en: "Departure Heliport *" })}
                </Label>
                <Select
                  value={form.departureHeliportId}
                  onValueChange={(v) => {
                    setForm((f) => ({ ...f, departureHeliportId: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.departureHeliportId; return n; });
                  }}
                  disabled={heliportsQuery.isPending}
                >
                  <SelectTrigger className={cn("h-9 text-sm", errors.departureHeliportId && "border-destructive")}>
                    <SelectValue
                      placeholder={
                        heliportsQuery.isPending
                          ? t({ ko: "불러오는 중...", en: "Loading..." })
                          : t({ ko: "헬기장 선택", en: "Select heliport" })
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
                {errors.departureHeliportId && (
                  <p className="text-xs text-destructive">{errors.departureHeliportId}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.arrivalHeliportId && "text-destructive")}>
                  {t({ ko: "도착 헬리포트 *", en: "Arrival Heliport *" })}
                </Label>
                <Select
                  value={form.arrivalHeliportId}
                  onValueChange={(v) => {
                    setForm((f) => ({ ...f, arrivalHeliportId: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.arrivalHeliportId; return n; });
                  }}
                  disabled={heliportsQuery.isPending}
                >
                  <SelectTrigger className={cn("h-9 text-sm", errors.arrivalHeliportId && "border-destructive")}>
                    <SelectValue
                      placeholder={
                        heliportsQuery.isPending
                          ? t({ ko: "불러오는 중...", en: "Loading..." })
                          : t({ ko: "헬기장 선택", en: "Select heliport" })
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
                {errors.arrivalHeliportId && (
                  <p className="text-xs text-destructive">{errors.arrivalHeliportId}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.eta && "text-destructive")}>
                  ETD
                </Label>
                <TimePickerHybrid
                  value={form.etd}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, etd: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.etd; delete n.eta; return n; });
                  }}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label className={cn("text-sm", errors.eta && "text-destructive")}>
                  ETA
                </Label>
                <TimePickerHybrid
                  value={form.eta}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, eta: v }));
                    setErrors((prev) => { const n = { ...prev }; delete n.eta; return n; });
                  }}
                  className={cn("h-9", errors.eta && "border-destructive")}
                />
                {errors.eta && (
                  <p className="text-xs text-destructive">{errors.eta}</p>
                )}
              </div>

              <div className="space-y-1.5 col-span-full">
                <Label className="text-sm">{t({ ko: "콜사인", en: "Callsign" })}</Label>
                <Input
                  value={form.callsign}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, callsign: e.target.value }))
                  }
                  className="h-9 text-sm"
                />
              </div>

              <div className="space-y-1.5 col-span-full">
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
            </FormGrid>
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
