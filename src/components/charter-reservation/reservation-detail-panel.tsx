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
import { CompanyCombobox } from "@/components/common/domain-comboboxes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Plus,
  Trash2,
  Calendar,
  Save,
  X as CloseIcon,
  Plane,
  ExternalLink,
  EyeOff,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { ComboboxHybrid } from "../ui/custom/combobox-hybrid";
import {
  useReservationDetail,
  useCreateReservation,
  useUpdateReservation,
  useDeleteReservation,
  useSetReservationStatus,
  type ReservationRequest,
  type ReservationStatus,
} from "@/services/reservation";
import {
  useScheduleList,
  useCreateSchedule,
  useDeleteSchedule,
  createSchedule,
  scheduleKeys,
  formatLocalTime,
  parseLocalTime,
  type ScheduleRequest,
} from "@/services/schedule";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import { useHeliportList } from "@/services/heliport";
import { useAircraftList } from "@/services/aircraft";
import { reservationSchema, flattenIssues } from "@/lib/form-validation";
import { RESERVATION_STATUS, SCHEDULE_STATUS } from "@/lib/status";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PromptDialog } from "@/components/common/prompt-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { ScheduleEditDialog } from "./schedule-edit-dialog";
import { useLanguage } from "@/components/layout/language-provider";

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
const internalExternalOptions = ["INTERNAL", "EXTERNAL"];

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
  internalExternal: "EXTERNAL",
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

// TimePickerHybrid 가 value="" 일 때 "00:00" 으로 fallback 표기하지만 onChange 를 발화하지 않아
// 화면에는 00:00 인데 state 는 ""인 디스플레이/스테이트 불일치가 발생한다.
// 사용자가 "ETD 를 00:00 그대로 두고 ETA 만 02:00 으로 바꾸면 생성 실패" 하는 원인이므로
// 초기값을 명시적으로 "00:00" 으로 둬서 화면 = state 를 일치시킨다.
const emptyScheduleForm: ScheduleFormState = {
  aircraftId: "",
  flightDate: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  etd: "00:00",
  eta: "00:00",
  callsign: "",
  memo: "",
};

// 0=Sun … 6=Sat (JS Date.getDay 기준). UI는 Mon 시작 순서.
const WEEKDAYS: Array<{ day: number; label: string }> = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

// 현재 시각 기준 스케줄이 "지났는지" 판정.
// 우선순위: ETA(도착 — 운항 종료) > ETD(출발) > flightDate(날짜 단위).
// BE 가 LocalTime 을 "HH:mm:ss" 로 직렬화 (5자리 "HH:mm" 도 허용 — TimePickerHybrid 입력 케이스).
function isSchedulePast(
  flightDate: string | undefined,
  eta: string | undefined,
  etd: string | undefined,
  now: Date,
): boolean {
  if (!flightDate) return false;
  const time = eta ?? etd;
  if (time) {
    const normalized = time.length === 5 ? `${time}:00` : time;
    const dt = new Date(`${flightDate}T${normalized}`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.getTime() < now.getTime();
    }
  }
  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(now.getDate()).padStart(2, "0")}`;
  return flightDate < todayYmd;
}

function compareScheduleAsc(
  a: { flightDate?: string; etd?: string },
  b: { flightDate?: string; etd?: string },
): number {
  const da = a.flightDate ?? "9999-99-99";
  const db = b.flightDate ?? "9999-99-99";
  if (da !== db) return da.localeCompare(db);
  const ta = a.etd ?? "99:99:99";
  const tb = b.etd ?? "99:99:99";
  return ta.localeCompare(tb);
}

// ETD/ETA(HH:MM 또는 HH:MM:SS) 차이로 비행 시간을 계산. 자정 wrap 은 +24h 보정.
function computeFlightDuration(
  etd: string | undefined,
  eta: string | undefined,
): { hours: number; minutes: number } | null {
  if (!etd || !eta) return null;
  const parse = (s: string): number | null => {
    const m = s.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
  };
  const startMin = parse(etd);
  const endMin = parse(eta);
  if (startMin === null || endMin === null) return null;
  let diff = endMin - startMin;
  if (diff < 0) diff += 24 * 60;
  if (diff === 0) return null;
  return { hours: Math.floor(diff / 60), minutes: diff % 60 };
}

function durationLangMap(d: { hours: number; minutes: number }): {
  ko: string;
  en: string;
} {
  if (d.hours > 0 && d.minutes > 0) {
    return {
      ko: `${d.hours}시간 ${d.minutes}분`,
      en: `${d.hours}h ${d.minutes}m`,
    };
  }
  if (d.hours > 0) {
    return { ko: `${d.hours}시간`, en: `${d.hours}h` };
  }
  return { ko: `${d.minutes}분`, en: `${d.minutes}m` };
}

function enumerateRecurringDates(
  startDate: string,
  endDate: string,
  weekdays: number[],
): string[] {
  if (!startDate || !endDate || weekdays.length === 0) return [];
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  if (start > end) return [];
  const set = new Set(weekdays);
  const out: string[] = [];
  const pad = (n: number) => String(n).padStart(2, "0");
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (set.has(d.getDay())) {
      out.push(
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      );
    }
  }
  return out;
}

export function ReservationDetailPanel({
  reservationId,
  isCreating,
  onSaved,
  onClose,
  onDeleted,
}: ReservationDetailPanelProps) {
  const detailQuery = useReservationDetail(isCreating ? null : reservationId);

  const queryClient = useQueryClient();
  const createMutation = useCreateReservation();
  const updateMutation = useUpdateReservation();
  const deleteMutation = useDeleteReservation();
  const statusMutation = useSetReservationStatus();

  const detail = detailQuery.data;

  // 서버 필터로 이 예약 계약에 연결된 스케줄만 조회 (BE `reservationContractId` 쿼리 파라미터 활용).
  // startDate/endDate 는 적용하지 않음 — 계약 기간 밖에 생성된 schedule 도 list segs 카운트와
  // 일치하게 노출되어야 함. 안내문에 표기된 "계약 기간" 은 단순 정보로만 유지.
  const schedulesQuery = useScheduleList({
    reservationContractId: reservationId ?? undefined,
  });
  const createScheduleMutation = useCreateSchedule();
  const deleteScheduleMutation = useDeleteSchedule();

  // 폼 select 소스
  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { heliportCode: string } =>
      typeof h.heliportCode === "string" && h.heliportCode.length > 0,
  );
  const aircraftsQuery = useAircraftList({});
  const aircrafts = (aircraftsQuery.data ?? []).filter(
    (a): a is NonNullable<typeof a> & { registrationNo: string } =>
      typeof a.registrationNo === "string" && a.registrationNo.length > 0,
  );
  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [scheduleForm, setScheduleForm] =
    React.useState<ScheduleFormState>(emptyScheduleForm);
  const { t } = useLanguage();
  const [recurWeekdays, setRecurWeekdays] = React.useState<number[]>([]);
  const [draftSchedules, setDraftSchedules] = React.useState<ScheduleRequest[]>(
    [],
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [deleteReservationOpen, setDeleteReservationOpen] =
    React.useState(false);
  const [deleteScheduleId, setDeleteScheduleId] = React.useState<string | null>(
    null,
  );
  const [editScheduleId, setEditScheduleId] = React.useState<string | null>(
    null,
  );
  // CANCELED 전이 시 사유 입력 다이얼로그. BE 가 ?reason 으로 받아 memo 에 누적.
  const [cancelReasonOpen, setCancelReasonOpen] = React.useState(false);
  // 변경할 상태 — Select 로 고른 뒤 "상태 적용" 버튼 클릭 시 반영 (schedule 패널과 동일 컨벤션).
  const [nextStatus, setNextStatus] = React.useState("DRAFT");
  // 정기편 대량 생성(직렬 루프) 로딩 상태 + 진행률(n/total). raw createSchedule 호출이라
  // mutation.isPending 으로는 추적 안 됨 → 로컬 state 로 버튼 스피너/진행 카운트 제공.
  const [addingSchedule, setAddingSchedule] = React.useState(false);
  const [addProgress, setAddProgress] = React.useState<{
    current: number;
    total: number;
  } | null>(null);

  React.useEffect(() => {
    if (isCreating) {
      setForm(emptyForm);
      setErrors({});
      setDraftSchedules([]);
      setRecurWeekdays([]);
      setNextStatus("DRAFT");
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
        internalExternal: detail.internalExternal ?? "EXTERNAL",
        passengerCount: detail.passengerCount ?? 0,
        memo: detail.memo ?? "",
      });
      setErrors({});
      // 초기값은 현재 상태 — 사용자가 Select 에서 자유롭게 변경 가능.
      setNextStatus(detail.status ?? "DRAFT");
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
      toast.error(
        t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }),
      );
      return;
    }

    setErrors({});

    if (isCreating) {
      const body: ReservationRequest = {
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
        if (draftSchedules.length > 0) {
          const results = await Promise.allSettled(
            draftSchedules.map((draft) =>
              createScheduleMutation.mutateAsync({
                ...draft,
                reservationContractId: created.id,
              }),
            ),
          );
          const succeeded = results.filter(
            (r) => r.status === "fulfilled",
          ).length;
          const total = draftSchedules.length;
          if (succeeded === total) {
            toast.success(
              t({
                ko: `예약 및 스케줄 ${total}건이 생성되었습니다.`,
                en: `Reservation and ${total} schedule(s) created.`,
              }),
            );
          } else if (succeeded > 0) {
            toast.warning(
              t({
                ko: `예약은 생성되었으나 스케줄 ${total}건 중 ${succeeded}건만 생성되었습니다. 상세에서 나머지를 재시도하세요.`,
                en: `Reservation created, but only ${succeeded} of ${total} schedule(s) were created. Retry the rest in the detail panel.`,
              }),
            );
          } else {
            toast.error(
              t({
                ko: `예약은 생성되었으나 스케줄 ${total}건이 모두 실패했습니다. 상세에서 재시도하세요.`,
                en: `Reservation created, but all ${total} schedule(s) failed. Please retry in the detail panel.`,
              }),
            );
          }
        } else {
          toast.success(
            t({
              ko: "예약이 생성되었습니다.",
              en: "Reservation created successfully.",
            }),
          );
        }
        onSaved(created.id);
      }
    } else if (reservationId) {
      const body: ReservationRequest = {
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
      await updateMutation.mutateAsync({ id: reservationId, body });
      toast.success(
        t({
          ko: "예약이 수정되었습니다.",
          en: "Reservation updated successfully.",
        }),
      );
      onSaved(reservationId);
    }
  };

  const handleDelete = () => {
    if (!reservationId) return;
    setDeleteReservationOpen(true);
  };

  // 현재 상태(badge) → Select → "상태 적용" 버튼 (schedule 패널과 동일 컨벤션).
  const currentStatus = detail?.status ?? "DRAFT";
  const reservationStatusKeys = Object.keys(RESERVATION_STATUS);
  const displayedSelectValue = reservationStatusKeys.includes(nextStatus)
    ? nextStatus
    : currentStatus;

  const handleApplyStatus = async () => {
    if (!reservationId || !detail) return;
    const target = displayedSelectValue;

    // BE sync 2026-05-15 (2차): 상태별 전용 endpoint 5종 통일 (/status/{draft|confirmed|executing|completed|canceled}).
    // CANCELED 만 사유(?reason) 입력 다이얼로그를 경유. BE 가 memo 에 누적함.
    // 그 외 전이는 단일 mutation 즉시 호출. 전이 제약은 BE 가 강제 (FE 사전 가드 없음).
    if (target === "CANCELED") {
      setCancelReasonOpen(true);
      return;
    }
    await statusMutation.mutateAsync({
      id: reservationId,
      target: target as ReservationStatus,
    });
    toast.success(
      t({
        ko: `예약 상태가 ${target} 로 변경되었습니다.`,
        en: `Reservation status changed to ${target}.`,
      }),
    );
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!reservationId) return;
    const trimmed = reason.trim();
    await statusMutation.mutateAsync({
      id: reservationId,
      target: "CANCELED",
      reason: trimmed.length > 0 ? trimmed : undefined,
    });
    toast.success(
      t({ ko: "예약이 취소되었습니다.", en: "Reservation canceled." }),
    );
  };

  const handleAddSchedule = async () => {
    if (addingSchedule) return; // 진행 중 중복 제출 방지
    if (
      !scheduleForm.aircraftId ||
      !scheduleForm.departureHeliportId ||
      !scheduleForm.arrivalHeliportId
    ) {
      toast.error(
        t({
          ko: "기체, 출발/도착 헬기장은 필수입니다.",
          en: "Aircraft and departure/arrival heliports are required.",
        }),
      );
      return;
    }

    const baseBody = {
      aircraftId: scheduleForm.aircraftId,
      departureHeliportId: scheduleForm.departureHeliportId,
      arrivalHeliportId: scheduleForm.arrivalHeliportId,
      reservationContractId: reservationId ?? undefined,
      etd: parseLocalTime(scheduleForm.etd),
      eta: parseLocalTime(scheduleForm.eta),
      callsign: scheduleForm.callsign || undefined,
      memo: scheduleForm.memo || undefined,
    } satisfies Omit<ScheduleRequest, "flightDate">;

    const rangeStart = isCreating ? form.startDate : (detail?.startDate ?? "");
    const rangeEnd = isCreating ? form.endDate : (detail?.endDate ?? "");

    const useRecurrence = recurWeekdays.length > 0;

    if (useRecurrence) {
      if (!rangeStart || !rangeEnd) {
        toast.error(
          t({
            ko: "예약 기간(Start/End Date)을 먼저 설정해 주세요.",
            en: "Please set the reservation period (Start/End Date) first.",
          }),
        );
        return;
      }
      const dates = enumerateRecurringDates(
        rangeStart,
        rangeEnd,
        recurWeekdays,
      );
      if (dates.length === 0) {
        toast.error(
          t({
            ko: "선택한 요일에 해당하는 날짜가 예약 기간 내에 없습니다.",
            en: "No dates matching the selected weekdays exist within the reservation period.",
          }),
        );
        return;
      }
      const bodies: ScheduleRequest[] = dates.map((d) => ({
        ...baseBody,
        flightDate: d,
      }));

      if (isCreating) {
        setDraftSchedules((prev) => [...prev, ...bodies]);
        setScheduleForm(emptyScheduleForm);
        setRecurWeekdays([]);
        toast.success(
          t({
            ko: `스케줄 ${bodies.length}건이 임시 저장되었습니다. 예약 저장 시 함께 생성됩니다.`,
            en: `${bodies.length} schedule(s) staged. They will be created when the reservation is saved.`,
          }),
        );
        return;
      }

      const failures: Array<{
        index: number;
        body: ScheduleRequest;
        jsonSent: string;
        error: unknown;
        errorBody?: unknown;
      }> = [];
      let succeeded = 0;
      // 직렬 생성 진행 인디케이터 — 성공·실패 모두 "처리 완료"로 카운트해 total 까지 도달.
      setAddingSchedule(true);
      setAddProgress({ current: 0, total: bodies.length });
      try {
        for (let i = 0; i < bodies.length; i++) {
          const jsonSent = JSON.stringify(bodies[i]);
          try {
            await createSchedule(bodies[i], { skipErrorToast: true });
            succeeded++;
          } catch (err) {
            failures.push({
              index: i,
              body: bodies[i],
              jsonSent,
              error: err,
              errorBody: err instanceof ApiError ? err.body : undefined,
            });
            if (i === 0) {
              console.error("[Recurring schedules] first failure detail:", {
                jsonSent,
                status: err instanceof ApiError ? err.status : undefined,
                errorBody: err instanceof ApiError ? err.body : undefined,
                error: err,
              });
            }
          }
          setAddProgress({ current: i + 1, total: bodies.length });
        }
      } finally {
        setAddingSchedule(false);
        setAddProgress(null);
      }
      queryClient.invalidateQueries({ queryKey: scheduleKeys.lists() });
      setScheduleForm(emptyScheduleForm);
      setRecurWeekdays([]);
      if (failures.length > 0) {
        console.error("[Recurring schedules] failures:", failures);
      }
      if (succeeded === bodies.length) {
        toast.success(
          t({
            ko: `운항 스케줄 ${succeeded}건이 추가되었습니다.`,
            en: `${succeeded} flight schedule(s) added.`,
          }),
        );
      } else {
        const first = failures[0]?.error;
        const reason =
          first instanceof ApiError
            ? `${first.message} (status ${first.status})`
            : first instanceof Error
              ? first.message
              : t({ ko: "알 수 없는 오류", en: "Unknown error" });
        toast.error(
          t({
            ko: `${bodies.length}건 중 ${succeeded}건 추가됨. 첫 실패 사유: ${reason}`,
            en: `${succeeded} of ${bodies.length} added. First failure: ${reason}`,
          }),
        );
      }
      return;
    }

    if (!scheduleForm.flightDate) {
      toast.error(
        t({
          ko: "운항일을 입력하거나 반복 요일을 선택해 주세요.",
          en: "Please enter a flight date or select recurring weekdays.",
        }),
      );
      return;
    }
    if (rangeStart && scheduleForm.flightDate < rangeStart) {
      toast.error(
        t({
          ko: "운항일이 예약 시작일 이전입니다.",
          en: "Flight date is before the reservation start date.",
        }),
      );
      return;
    }
    if (rangeEnd && scheduleForm.flightDate > rangeEnd) {
      toast.error(
        t({
          ko: "운항일이 예약 종료일 이후입니다.",
          en: "Flight date is after the reservation end date.",
        }),
      );
      return;
    }

    const body: ScheduleRequest = {
      ...baseBody,
      flightDate: scheduleForm.flightDate,
    };

    if (isCreating) {
      setDraftSchedules((prev) => [...prev, body]);
      setScheduleForm(emptyScheduleForm);
      toast.success(
        t({
          ko: "스케줄이 임시 저장되었습니다. 예약 저장 시 함께 생성됩니다.",
          en: "Schedule staged. It will be created when the reservation is saved.",
        }),
      );
      return;
    }

    await createScheduleMutation.mutateAsync(body);
    setScheduleForm(emptyScheduleForm);
    toast.success(
      t({ ko: "운항 스케줄이 추가되었습니다.", en: "Flight schedule added." }),
    );
  };

  const isSaving =
    createMutation.isPending ||
    updateMutation.isPending ||
    createScheduleMutation.isPending;
  // 스케줄 추가 버튼 로딩 — 단건(mutation.isPending) + 정기편 직렬 루프(로컬 state) 모두 커버.
  const isAddingSchedule = addingSchedule || createScheduleMutation.isPending;
  const scheduleDateMin = isCreating
    ? form.startDate
    : (detail?.startDate ?? "");
  const scheduleDateMax = isCreating ? form.endDate : (detail?.endDate ?? "");

  // 현재 시각은 렌더 시점 캡처 — React Compiler 자동 메모이제이션.
  const now = new Date();

  // 지난 스케줄 표시 토글. 기본 OFF — 화면을 깔끔하게 유지.
  const [showPast, setShowPast] = React.useState(false);
  // "운항 스케줄 추가" 카드 본문 접기/펴기. 기본 펼침 (기존 동작 유지).
  const [isAddFormOpen, setIsAddFormOpen] = React.useState(false);

  // 과거 → 미래 ASC 정렬 (flightDate, etd tiebreak)
  const sortedSchedules = [...(schedulesQuery.data ?? [])].sort(compareScheduleAsc);
  const schedules = sortedSchedules;

  // draft 는 정렬 후에도 원본 인덱스를 보존해야 삭제 핸들러가 정확히 동작.
  const sortedDraftViews = draftSchedules
    .map((draft, originalIndex) => ({ draft, originalIndex }))
    .sort((a, b) => compareScheduleAsc(a.draft, b.draft));

  // 토글 OFF 시 보일 항목만 추린 view.
  const visibleSortedSchedules = showPast
    ? sortedSchedules
    : sortedSchedules.filter((s) => !isSchedulePast(s.flightDate, s.eta, s.etd, now));
  const visibleSortedDraftViews = showPast
    ? sortedDraftViews
    : sortedDraftViews.filter(({ draft }) => !isSchedulePast(draft.flightDate, draft.eta, draft.etd, now));

  // 지난 항목 카운트 — 토글 노출 여부와 안내 텍스트에 사용.
  const inSchedulesPast = sortedSchedules.reduce(
    (n, s) => n + (isSchedulePast(s.flightDate, s.eta, s.etd, now) ? 1 : 0),
    0,
  );
  const inDraftsPast = sortedDraftViews.reduce(
    (n, { draft }) => n + (isSchedulePast(draft.flightDate, draft.eta, draft.etd, now) ? 1 : 0),
    0,
  );
  const pastCount = isCreating ? inDraftsPast : inSchedulesPast;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <PromptDialog
        open={cancelReasonOpen}
        onOpenChange={setCancelReasonOpen}
        title={t({ ko: "예약 취소", en: "Cancel Reservation" })}
        description={t({
          ko: "취소 사유는 메모에 누적됩니다. 비워두면 사유 없이 취소합니다.",
          en: "The reason is appended to the memo. Leave blank to cancel without a reason.",
        })}
        label={t({ ko: "취소 사유", en: "Cancel reason" })}
        placeholder={t({
          ko: "예) 고객 요청, 기체 정비, 기상 …",
          en: "e.g. customer request, maintenance, weather …",
        })}
        confirmText={t({ ko: "예약 취소", en: "Cancel reservation" })}
        cancelText={t({ ko: "닫기", en: "Close" })}
        onConfirm={handleConfirmCancel}
      />
      <ConfirmationModal
        open={deleteReservationOpen}
        onOpenChange={setDeleteReservationOpen}
        title={t({ ko: "예약 삭제", en: "Delete Reservation" })}
        description={t({
          ko: "이 예약을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
          en: "Are you sure you want to delete this reservation? This action cannot be undone.",
        })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          if (!reservationId) return;
          await deleteMutation.mutateAsync(reservationId);
          toast.success(
            t({
              ko: "예약이 삭제되었습니다.",
              en: "Reservation deleted successfully.",
            }),
          );
          onDeleted();
        }}
      />
      <ConfirmationModal
        open={!!deleteScheduleId}
        onOpenChange={(o) => {
          if (!o) setDeleteScheduleId(null);
        }}
        title={t({ ko: "스케줄 삭제", en: "Delete Schedule" })}
        description={t({
          ko: "이 운항 스케줄을 삭제하시겠습니까?",
          en: "Are you sure you want to delete this flight schedule?",
        })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          if (!deleteScheduleId) return;
          await deleteScheduleMutation.mutateAsync(deleteScheduleId);
          toast.success(
            t({
              ko: "운항 스케줄이 삭제되었습니다.",
              en: "Flight schedule deleted successfully.",
            }),
          );
        }}
      />
      <ScheduleEditDialog
        scheduleId={editScheduleId}
        open={!!editScheduleId}
        onOpenChange={(o) => {
          if (!o) setEditScheduleId(null);
        }}
        reservationRangeStart={scheduleDateMin || undefined}
        reservationRangeEnd={scheduleDateMax || undefined}
      />
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            {isCreating
              ? t({ ko: "신규 예약", en: "New Reservation" })
              : t({ ko: "예약 수정", en: "Edit Reservation" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "Enter reservation details"
              : (detail?.contractNo ?? "-")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && reservationId && detail && (
            <>
              {/* 상태 변경 — 현재 상태 → Select → (CANCELED 시 사유 다이얼로그) → 적용 버튼. schedule 패널과 동일 컨벤션. */}
              <div className="flex items-center gap-2 min-w-0">
                <StatusBadge config={RESERVATION_STATUS} value={currentStatus} />
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-none" />
                <Select value={displayedSelectValue} onValueChange={setNextStatus}>
                  <SelectTrigger
                    className="h-9 w-[130px] text-sm"
                    data-testid="reservation-status-select"
                  >
                    <StatusBadge
                      config={RESERVATION_STATUS}
                      value={displayedSelectValue}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {reservationStatusKeys.map((key) => (
                      <SelectItem key={key} value={key}>
                        <StatusBadge config={RESERVATION_STATUS} value={key} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleApplyStatus}
                  disabled={statusMutation.isPending}
                  data-testid="reservation-change-status-button"
                  title={
                    statusMutation.isPending
                      ? t({ ko: "처리 중…", en: "Processing…" })
                      : undefined
                  }
                >
                  {t({ ko: "상태 적용", en: "Apply Status" })}
                </Button>
              </div>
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
                isCreating ? "grid-cols-3" : "grid-cols-4",
              )}
            >
              <TabsTrigger value="profile">
                {t({ ko: "프로필", en: "Profile" })}
              </TabsTrigger>
              <TabsTrigger value="flight">
                {t({ ko: "비행 정보", en: "Flight Details" })}
              </TabsTrigger>
              <TabsTrigger value="schedules">
                {t({ ko: "스케줄", en: "Schedules" })} (
                {isCreating
                  ? draftSchedules.length
                  : draftSchedules.length + schedules.length}
                )
              </TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">
                  {t({ ko: "시스템", en: "System" })}
                </TabsTrigger>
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
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "예약 정보", en: "Reservation Details" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label
                          className={cn(
                            "text-sm",
                            errors.companyId && "text-destructive",
                          )}
                        >
                          {t({ ko: "회사 *", en: "Company *" })}
                        </Label>
                        <CompanyCombobox
                          value={form.companyId}
                          onChange={(key) => update({ companyId: key })}
                          error={!!errors.companyId}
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
                            errors.startDate && "text-destructive",
                          )}
                        >
                          {t({ ko: "시작일 *", en: "Start Date *" })}
                        </Label>
                        <DatePickerHybrid
                          value={form.startDate}
                          onChange={(v) => update({ startDate: v })}
                          className={cn(
                            "h-8 text-sm",
                            errors.startDate &&
                              "border-destructive focus-visible:ring-destructive/50",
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
                            errors.endDate && "text-destructive",
                          )}
                        >
                          {t({ ko: "종료일 *", en: "End Date *" })}
                        </Label>
                        <DatePickerHybrid
                          value={form.endDate}
                          onChange={(v) => update({ endDate: v })}
                          className={cn(
                            "h-8 text-sm",
                            errors.endDate &&
                              "border-destructive focus-visible:ring-destructive/50",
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
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "연락처", en: "Contact" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="contactPerson" className="text-sm">
                          {t({ ko: "담당자", en: "Contact Person" })}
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
                          {t({ ko: "담당 전화", en: "Contact Phone" })}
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
                          {t({ ko: "연락 구분", en: "Contact Category" })}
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
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "비행 정보", en: "Flight Details" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="purpose" className="text-sm">
                          {t({ ko: "목적", en: "Purpose" })}
                        </Label>
                        <ComboboxHybrid
                          id="purpose"
                          value={form.purpose}
                          onChange={(v) => update({ purpose: v })}
                          options={purposes}
                          placeholder={t({
                            ko: "선택 또는 입력",
                            en: "Select or enter",
                          })}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="internalExternal" className="text-sm">
                          {t({ ko: "사용자 구분", en: "User Type" })}
                        </Label>
                        <Select
                          value={form.internalExternal}
                          onValueChange={(v) => update({ internalExternal: v })}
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
                          {t({ ko: "지역", en: "Region" })}
                        </Label>
                        <ComboboxHybrid
                          id="region"
                          value={form.region}
                          onChange={(v) => update({ region: v })}
                          options={regions}
                          placeholder={t({
                            ko: "선택 또는 입력",
                            en: "Select or enter",
                          })}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="passengerCount" className="text-sm">
                          {t({ ko: "탑승객 수", en: "Passenger Count" })}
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
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "메모", en: "Memo" })}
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
                <TabsContent value="schedules" className="space-y-3 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <button
                      type="button"
                      onClick={() => setIsAddFormOpen((v) => !v)}
                      className="flex items-center gap-2 w-full text-left -m-1 p-1 rounded-md hover:bg-accent/40 transition-colors"
                      aria-expanded={isAddFormOpen}
                      aria-controls="add-schedule-form-body"
                      data-testid="toggle-add-schedule-form"
                    >
                      <ChevronRight
                        className={cn(
                          "h-4 w-4 text-muted-foreground transition-transform",
                          isAddFormOpen && "rotate-90",
                        )}
                      />
                      <h3 className="text-sm font-semibold text-foreground">
                        {t({
                          ko: "운항 스케줄 추가",
                          en: "Add Operation Schedule",
                        })}
                      </h3>
                    </button>
                    {isAddFormOpen ? (
                      <div id="add-schedule-form-body" className="space-y-3">
                        {isCreating ? (
                          <p className="text-xs text-muted-foreground mt-2">
                            {t({
                              ko: "예약 저장 시 아래 임시 스케줄이 함께 생성됩니다.",
                              en: "The draft schedules below will be created together when the reservation is saved.",
                            })}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-2">
                            {t({
                              ko: `이 예약 계약에 연결된 운항 스케줄만 표시됩니다 (${detail?.startDate ?? "-"} ~ ${detail?.endDate ?? "-"} 범위).`,
                              en: `Only flight schedules linked to this reservation are shown (${detail?.startDate ?? "-"} ~ ${detail?.endDate ?? "-"} range).`,
                            })}
                          </p>
                        )}
                        <div className="grid gap-2 grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-sm">
                              {t({ ko: "항공기 *", en: "Aircraft *" })}
                            </Label>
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
                            <Label className="text-sm">
                              {t({
                                ko: `운항일${recurWeekdays.length === 0 ? " *" : ""}`,
                                en: `Flight Date${recurWeekdays.length === 0 ? " *" : ""}`,
                              })}
                            </Label>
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
                              minDate={scheduleDateMin || undefined}
                              maxDate={scheduleDateMax || undefined}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">
                              {t({
                                ko: "출발 헬리포트 *",
                                en: "Departure Heliport *",
                              })}
                            </Label>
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
                            <Label className="text-sm">
                              {t({
                                ko: "도착 헬리포트 *",
                                en: "Arrival Heliport *",
                              })}
                            </Label>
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
                            <Label className="text-sm">
                              {t({ ko: "콜사인", en: "Callsign" })}
                            </Label>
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
                            <Label className="text-sm">
                              {t({ ko: "스케줄 메모", en: "Schedule Memo" })}
                            </Label>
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
                          <div className="space-y-1.5 col-span-2">
                            <Label className="text-sm">
                              {t({ ko: "반복", en: "Recurrence" })}{" "}
                              <span className="text-muted-foreground text-xs font-normal">
                                (정기편: 선택 시 Flight Date 무시)
                              </span>
                            </Label>
                            <div className="flex gap-3 flex-wrap">
                              {WEEKDAYS.map((w) => {
                                const checked = recurWeekdays.includes(w.day);
                                return (
                                  <label
                                    key={w.day}
                                    className="flex items-center gap-1.5 text-sm cursor-pointer select-none"
                                  >
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={(v) => {
                                        setRecurWeekdays((prev) =>
                                          v === true
                                            ? [...prev, w.day]
                                            : prev.filter((d) => d !== w.day),
                                        );
                                      }}
                                      data-testid={`recur-weekday-${w.day}`}
                                    />
                                    {w.label}
                                  </label>
                                );
                              })}
                            </div>
                            {recurWeekdays.length > 0 ? (
                              <p className="text-xs text-muted-foreground">
                                {t({
                                  ko: `예약 기간 ${scheduleDateMin || "-"} ~ ${scheduleDateMax || "-"} 내 선택 요일의 모든 날짜에 스케줄이 생성됩니다.`,
                                  en: `Schedules will be created for all dates matching the selected weekdays within ${scheduleDateMin || "-"} ~ ${scheduleDateMax || "-"}.`,
                                })}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <Button
                          type="button"
                          onClick={handleAddSchedule}
                          size="sm"
                          disabled={isAddingSchedule}
                          aria-busy={isAddingSchedule}
                          data-testid="add-schedule-button"
                        >
                          {isAddingSchedule ? (
                            <>
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              {addProgress
                                ? t({
                                    ko: `생성 중… ${addProgress.current}/${addProgress.total}`,
                                    en: `Creating… ${addProgress.current}/${addProgress.total}`,
                                  })
                                : t({ ko: "생성 중…", en: "Creating…" })}
                            </>
                          ) : (
                            <>
                              <Plus className="mr-1.5 h-3.5 w-3.5" />
                              {recurWeekdays.length > 0
                                ? t({
                                    ko: "정기편 스케줄 추가",
                                    en: "Add Recurring Schedules",
                                  })
                                : t({ ko: "스케줄 추가", en: "Add Schedule" })}
                            </>
                          )}
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {/* 지난 스케줄 표시 토글 — 지난 항목이 1건 이상일 때만 노출 */}
                  {pastCount > 0 ? (
                    showPast ? (
                      /* 펼침 상태: 우측 끝 작은 숨기기 버튼 */
                      <div className="flex items-center justify-end gap-2 px-0.5">
                        <span className="text-xs text-muted-foreground">
                          {t({
                            ko: `지난 스케줄 ${pastCount}건 표시 중`,
                            en: `Showing ${pastCount} past schedule${pastCount === 1 ? "" : "s"}`,
                          })}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => setShowPast((v) => !v)}
                          data-testid="toggle-past-schedules"
                          aria-pressed={showPast}
                        >
                          <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                          {t({ ko: "숨기기", en: "Hide" })}
                        </Button>
                      </div>
                    ) : (
                      /* 접힘 상태: 풀-너비 amber 정보 배너 */
                      <button
                        type="button"
                        onClick={() => setShowPast((v) => !v)}
                        data-testid="toggle-past-schedules"
                        aria-pressed={showPast}
                        className={cn(
                          "w-full flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                          "bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/15 dark:bg-amber-500/20 dark:border-amber-500/30",
                        )}
                      >
                        <EyeOff className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="flex-1 text-xs font-medium text-amber-700 dark:text-amber-500">
                          {t({
                            ko: `지난 스케줄 ${pastCount}건이 숨겨져 있습니다`,
                            en: `${pastCount} past schedule${pastCount === 1 ? "" : "s"} hidden`,
                          })}
                        </span>
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-500 shrink-0 underline underline-offset-2">
                          {t({ ko: "모두 보기", en: "Show all" })}
                        </span>
                      </button>
                    )
                  ) : null}

                  {/* 생성 모드: draft 스케줄 목록 */}
                  {isCreating && visibleSortedDraftViews.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center"
                      data-testid="schedules-empty"
                    >
                      <p className="text-sm text-muted-foreground">
                        {draftSchedules.length === 0
                          ? t({
                              ko: "아직 추가된 스케줄이 없습니다",
                              en: "No schedules added yet",
                            })
                          : t({
                              ko: `모두 지난 스케줄입니다. '표시' 를 눌러 ${pastCount}건을 확인하세요.`,
                              en: `All ${pastCount} schedule${pastCount === 1 ? " is" : "s are"} in the past. Click 'Show' to view them.`,
                            })}
                      </p>
                    </div>
                  ) : null}
                  {isCreating
                    ? visibleSortedDraftViews.map(
                        ({ draft, originalIndex }, displayIndex) => {
                          const depHeliport = heliports.find(
                            (h) => h.heliportCode === draft.departureHeliportId,
                          );
                          const arrHeliport = heliports.find(
                            (h) => h.heliportCode === draft.arrivalHeliportId,
                          );
                          const aircraft = aircrafts.find(
                            (a) => a.registrationNo === draft.aircraftId,
                          );
                          const depCode =
                            depHeliport?.heliportCode ??
                            draft.departureHeliportId ??
                            "-";
                          const arrCode =
                            arrHeliport?.heliportCode ??
                            draft.arrivalHeliportId ??
                            "-";
                          const past = isSchedulePast(
                            draft.flightDate,
                            draft.eta,
                            draft.etd,
                            now,
                          );
                          return (
                            <div
                              key={originalIndex}
                              className={cn(
                                "rounded-lg border p-3 space-y-2",
                                past ? "bg-muted/30 opacity-70" : "bg-card",
                              )}
                              data-testid={`draft-schedule-row-${originalIndex}`}
                            >
                              {/* 헤더: 식별자 + 상태 + 삭제 */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Badge
                                    variant="outline"
                                    className="text-xs font-medium shrink-0"
                                  >
                                    Schedule {displayIndex + 1}
                                  </Badge>
                                  <StatusBadge
                                    config={SCHEDULE_STATUS}
                                    value="PENDING"
                                  />
                                  {past && (
                                    <Badge
                                      variant="outline"
                                      className="bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30 text-xs shrink-0"
                                    >
                                      {t({ ko: "지남", en: "Past" })}
                                    </Badge>
                                  )}
                                  {draft.flightDate && (
                                    <span className="text-xs text-muted-foreground">
                                      {draft.flightDate}
                                    </span>
                                  )}
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 shrink-0"
                                  onClick={() =>
                                    setDraftSchedules((prev) =>
                                      prev.filter(
                                        (_, i) => i !== originalIndex,
                                      ),
                                    )
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                              {/* 본문: Journey + 기체 */}
                              <div className="space-y-1.5">
                                {/* Journey Line */}
                                <div className="flex items-center gap-1.5">
                                  {/* 출발 */}
                                  <div className="flex flex-col items-center min-w-13 rounded-md border bg-muted/40 px-2 py-1">
                                    <span className="font-mono font-semibold text-sm text-foreground leading-tight">
                                      {depCode}
                                    </span>
                                    <span className="font-mono text-xs text-foreground leading-tight">
                                      {draft.etd
                                        ? formatLocalTime(draft.etd)
                                        : "-"}
                                    </span>
                                    <span className="text-xs text-muted-foreground uppercase leading-tight">
                                      ETD
                                    </span>
                                  </div>
                                  {/* 연결선 + 중앙 아이콘 + 비행시간 */}
                                  {(() => {
                                    const duration = computeFlightDuration(
                                      draft.etd
                                        ? formatLocalTime(draft.etd)
                                        : undefined,
                                      draft.eta
                                        ? formatLocalTime(draft.eta)
                                        : undefined,
                                    );
                                    return (
                                      <div className="flex-1 flex flex-col items-center justify-center gap-1">
                                        <div className="w-full flex items-center">
                                          <div className="flex-1 border-t border-dashed border-border" />
                                          <Plane className="h-4 w-4 text-primary shrink-0 mx-1 rotate-45" />
                                          <div className="flex-1 border-t border-dashed border-border" />
                                        </div>
                                        {duration ? (
                                          <span className="rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xs font-mono leading-none text-foreground">
                                            {t(durationLangMap(duration))}
                                          </span>
                                        ) : null}
                                      </div>
                                    );
                                  })()}
                                  {/* 도착 */}
                                  <div className="flex flex-col items-center min-w-13 rounded-md border bg-muted/40 px-2 py-1">
                                    <span className="font-mono font-semibold text-sm text-foreground leading-tight">
                                      {arrCode}
                                    </span>
                                    <span className="font-mono text-xs text-foreground leading-tight">
                                      {draft.eta
                                        ? formatLocalTime(draft.eta)
                                        : "-"}
                                    </span>
                                    <span className="text-xs text-muted-foreground uppercase leading-tight">
                                      ETA
                                    </span>
                                  </div>
                                </div>
                                {/* 기체 정보 */}
                                {(aircraft?.registrationNo ??
                                  draft.aircraftId) && (
                                  <div className="flex items-center gap-1.5">
                                    <Plane className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span className="font-mono text-xs text-foreground">
                                      {aircraft?.registrationNo ??
                                        draft.aircraftId}
                                    </span>
                                    {aircraft?.aircraftModel && (
                                      <span className="text-xs text-muted-foreground">
                                        · {aircraft.aircraftModel}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              {/* 하단: callsign */}
                              {draft.callsign && (
                                <div className="pt-1 border-t border-border">
                                  <span className="text-xs text-muted-foreground">
                                    Callsign:{" "}
                                    <span className="font-mono text-foreground">
                                      {draft.callsign}
                                    </span>
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        },
                      )
                    : null}

                  {/* 수정 모드: 기존 스케줄 목록 */}
                  {!isCreating && visibleSortedSchedules.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center"
                      data-testid="schedules-empty"
                    >
                      <p className="text-sm text-muted-foreground">
                        {sortedSchedules.length === 0
                          ? t({
                              ko: "해당 예약 기간에 스케줄이 없습니다",
                              en: "No schedules in this reservation period",
                            })
                          : t({
                              ko: `모두 지난 스케줄입니다. '표시' 를 눌러 ${pastCount}건을 확인하세요.`,
                              en: `All ${pastCount} schedule${pastCount === 1 ? " is" : "s are"} in the past. Click 'Show' to view them.`,
                            })}
                      </p>
                    </div>
                  ) : null}
                  {!isCreating
                    ? visibleSortedSchedules.map((schedule, index) => {
                        const aircraftReg = schedule.aircraftId;
                        const aircraftModel = aircrafts.find(
                          (a) => a.registrationNo === schedule.aircraftId,
                        )?.aircraftModel;
                        const depCode = schedule.departureHeliportId ?? "-";
                        const arrCode = schedule.arrivalHeliportId ?? "-";
                        const past = isSchedulePast(
                          schedule.flightDate,
                          schedule.eta,
                          schedule.etd,
                          now,
                        );
                        return (
                          <div
                            key={schedule.id}
                            role="button"
                            tabIndex={0}
                            className={cn(
                              "rounded-lg border p-3 cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm space-y-2",
                              past
                                ? "bg-muted/30 opacity-70 hover:opacity-100"
                                : "bg-card",
                            )}
                            data-testid={`schedule-row-${schedule.id}`}
                            onClick={() =>
                              schedule.id && setEditScheduleId(schedule.id)
                            }
                            onKeyDown={(e) => {
                              if (
                                schedule.id &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                setEditScheduleId(schedule.id);
                              }
                            }}
                          >
                            {/* 헤더: 식별자 + 상태 + 삭제 */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Badge
                                  variant="outline"
                                  className="text-xs font-medium shrink-0"
                                >
                                  {schedule.scheduleNo ??
                                    `Schedule ${index + 1}`}
                                </Badge>
                                <StatusBadge
                                  config={SCHEDULE_STATUS}
                                  value={schedule.status}
                                />
                                {past && (
                                  <Badge
                                    variant="outline"
                                    className="bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30 text-xs shrink-0"
                                  >
                                    {t({ ko: "지남", en: "Past" })}
                                  </Badge>
                                )}
                                {schedule.flightDate && (
                                  <span className="text-xs text-muted-foreground">
                                    {schedule.flightDate}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (schedule.id) {
                                      window.open(
                                        `/schedule?id=${encodeURIComponent(schedule.id)}`,
                                        "_blank",
                                        "noopener,noreferrer",
                                      );
                                    }
                                  }}
                                  aria-label="Open in Schedule page"
                                  data-testid={`schedule-row-open-${schedule.id}`}
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (schedule.id) {
                                      setDeleteScheduleId(schedule.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                            {/* 본문: Journey + 기체 */}
                            <div className="space-y-1.5">
                              {/* Journey Line */}
                              <div className="flex items-center gap-1.5">
                                {/* 출발 */}
                                <div className="flex flex-col items-center min-w-13 rounded-md border bg-muted/40 px-2 py-1">
                                  <span className="font-mono font-semibold text-sm text-foreground leading-tight">
                                    {depCode}
                                  </span>
                                  <span className="font-mono text-xs text-foreground leading-tight">
                                    {schedule.etd
                                      ? formatLocalTime(schedule.etd)
                                      : "-"}
                                  </span>
                                  <span className="text-xs text-muted-foreground uppercase leading-tight">
                                    ETD
                                  </span>
                                </div>
                                {/* 연결선 + 중앙 아이콘 + 비행시간 */}
                                {(() => {
                                  const duration = computeFlightDuration(
                                    schedule.etd
                                      ? formatLocalTime(schedule.etd)
                                      : undefined,
                                    schedule.eta
                                      ? formatLocalTime(schedule.eta)
                                      : undefined,
                                  );
                                  return (
                                    <div className="flex-1 flex flex-col items-center justify-center gap-1">
                                      <div className="w-full flex items-center">
                                        <div className="flex-1 border-t border-dashed border-border" />
                                        <Plane className="h-4 w-4 text-primary shrink-0 mx-1 rotate-45" />
                                        <div className="flex-1 border-t border-dashed border-border" />
                                      </div>
                                      {duration ? (
                                        <span className="rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xs font-mono leading-none text-foreground">
                                          {t(durationLangMap(duration))}
                                        </span>
                                      ) : null}
                                    </div>
                                  );
                                })()}
                                {/* 도착 */}
                                <div className="flex flex-col items-center min-w-13 rounded-md border bg-muted/40 px-2 py-1">
                                  <span className="font-mono font-semibold text-sm text-foreground leading-tight">
                                    {arrCode}
                                  </span>
                                  <span className="font-mono text-xs text-foreground leading-tight">
                                    {schedule.eta
                                      ? formatLocalTime(schedule.eta)
                                      : "-"}
                                  </span>
                                  <span className="text-xs text-muted-foreground uppercase leading-tight">
                                    ETA
                                  </span>
                                </div>
                              </div>
                              {/* 기체 정보 */}
                              {aircraftReg && (
                                <div className="flex items-center gap-1.5">
                                  <Plane className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="font-mono text-xs text-foreground">
                                    {aircraftReg}
                                  </span>
                                  {aircraftModel && (
                                    <span className="text-xs text-muted-foreground">
                                      · {aircraftModel}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            {/* 하단: callsign + 시스템 ID(메타) */}
                            {(schedule.callsign || schedule.id) && (
                              <div className="pt-1 border-t border-border flex items-center justify-between gap-2">
                                {schedule.callsign ? (
                                  <span className="text-xs text-muted-foreground">
                                    Callsign:{" "}
                                    <span className="font-mono text-foreground">
                                      {schedule.callsign}
                                    </span>
                                  </span>
                                ) : (
                                  <span />
                                )}
                                {schedule.id && (
                                  <span className="text-xs font-mono text-muted-foreground/60 truncate">
                                    {schedule.id}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    : null}
                </TabsContent>

                {/* ─── System 탭 ─── */}
                {!isCreating && detail ? (
                  <TabsContent value="system" className="mt-0 space-y-4">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground">
                        {t({ ko: "시스템 정보", en: "System Info" })}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">
                          {t({ ko: "ID", en: "ID" })}
                        </dt>
                        <dd className="font-mono break-all">
                          {detail.id ?? "-"}
                        </dd>
                        <dt className="text-muted-foreground">
                          {t({ ko: "계약 번호", en: "Contract No" })}
                        </dt>
                        <dd className="font-mono">
                          {detail.contractNo ?? "-"}
                        </dd>
                        <dt className="text-muted-foreground">
                          {t({ ko: "계약 유형", en: "Contract Type" })}
                        </dt>
                        <dd>{detail.contractType ?? "-"}</dd>
                        <dt className="text-muted-foreground">
                          {t({ ko: "등록자", en: "Created By" })}
                        </dt>
                        <dd>{detail.createdBy ?? "-"}</dd>
                        <dt className="text-muted-foreground">
                          {t({ ko: "등록일시", en: "Created" })}
                        </dt>
                        <dd className="font-mono">
                          {detail.createdAt
                            ? new Date(detail.createdAt).toLocaleString()
                            : "-"}
                        </dd>
                        <dt className="text-muted-foreground">
                          {t({ ko: "수정일시", en: "Updated" })}
                        </dt>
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
            {t({ ko: "취소", en: "Cancel" })}
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            data-testid="reservation-save-button"
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t({ ko: "저장 중…", en: "Saving..." })}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t({ ko: "예약 저장", en: "Save Reservation" })}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
