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
  ChevronLeft,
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
  type Schedule,
  type ScheduleRequest,
} from "@/services/schedule";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import { useHeliportList } from "@/services/heliport";
import { useAircraftList, excludeRetiredAircraft } from "@/services/aircraft";
import { useCrewList } from "@/services/crew";
import { reservationSchema, flattenIssues } from "@/lib/form-validation";
import { findCrewBySeat } from "@/lib/crew-seat";
import { RESERVATION_STATUS, RESERVATION_PURPOSE, SCHEDULE_STATUS, MISSION_TYPE, PASSENGER_INTERNAL_EXTERNAL, getStatusConfig } from "@/lib/status";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PromptDialog } from "@/components/common/prompt-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { ScheduleEditDialog } from "./schedule-edit-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { FormGrid } from "@/components/common/form-grid";

interface ReservationDetailPanelProps {
  reservationId: string | null;
  isCreating: boolean;
  onSaved: (id: string) => void;
  onClose: () => void;
  onDeleted: () => void;
}

// purpose 옵션은 RESERVATION_PURPOSE(표시 배지와 동일 출처)에서 파생 — 키는 UPPERCASE.
// 로컬 TitleCase 배열을 두면 표시 상수와 드리프트/케이싱 불일치가 생겨 단일 출처로 통일.
const purposes = Object.keys(RESERVATION_PURPOSE);
const regions = [
  "Seoul Metropolitan",
  "Gyeonggi Province",
  "Busan/Ulsan",
  "Jeju Island",
  "Offshore",
  "Other",
];
// 중앙 상수 단일 출처 — PASSENGER_INTERNAL_EXTERNAL 키(INTERNAL/EXTERNAL)와 동일.
const internalExternalOptions = Object.keys(PASSENGER_INTERNAL_EXTERNAL);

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

// Schedules 탭 컴팩트 테이블용 정규화 행 — draft(생성)·schedule(수정) 양 모드를 단일 구조로.
type ScheduleRow = {
  key: string;
  flightDate?: string;
  label: string;
  depCode: string;
  arrCode: string;
  etdText?: string;
  etaText?: string;
  duration: { hours: number; minutes: number } | null;
  aircraftReg?: string;
  aircraftModel?: string;
  pic?: string;
  picMission?: string | null;
  sic?: string;
  sicMission?: string | null;
  status: string;
  past: boolean;
  scheduleId?: string;
  draftIndex?: number;
};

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

  // 기장/부기장 이름 lookup 용 crew master (employeeNo → crewName). react-query 캐시 공유.
  const crewListQuery = useCrewList({});
  const crewById = new Map<string, string>();
  for (const c of crewListQuery.data ?? []) {
    if (c.employeeNo && c.crewName) crewById.set(c.employeeNo, c.crewName);
  }
  // 스케줄 crew 배열에서 좌석별 이름 추출 — 이름 없으면 crewId(직원번호) fallback.
  const findCrewName = (
    crew: Schedule["crew"],
    role: "C" | "F",
  ): string => {
    const member = findCrewBySeat(crew, role);
    if (!member?.crewId) return "";
    return crewById.get(member.crewId) ?? member.crewId;
  };
  // 스케줄 crew 배열에서 좌석별 mission 추출.
  const findCrewMission = (
    crew: Schedule["crew"],
    role: "C" | "F",
  ): string | null => {
    const member = findCrewBySeat(crew, role);
    return member?.mission ?? null;
  };

  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [scheduleForm, setScheduleForm] =
    React.useState<ScheduleFormState>(emptyScheduleForm);
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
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
                ko: `전세 운송 및 스케줄 ${total}건이 생성되었습니다.`,
                en: `Charter and ${total} schedule(s) created.`,
              }),
            );
          } else if (succeeded > 0) {
            toast.warning(
              t({
                ko: `전세 운송은 생성되었으나 스케줄 ${total}건 중 ${succeeded}건만 생성되었습니다. 상세에서 나머지를 재시도하세요.`,
                en: `Charter created, but only ${succeeded} of ${total} schedule(s) were created. Retry the rest in the detail panel.`,
              }),
            );
          } else {
            toast.error(
              t({
                ko: `전세 운송은 생성되었으나 스케줄 ${total}건이 모두 실패했습니다. 상세에서 재시도하세요.`,
                en: `Charter created, but all ${total} schedule(s) failed. Please retry in the detail panel.`,
              }),
            );
          }
        } else {
          toast.success(
            t({
              ko: "전세 운송이 생성되었습니다.",
              en: "Charter created successfully.",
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
          ko: "전세 운송이 수정되었습니다.",
          en: "Charter updated successfully.",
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
        ko: `전세 운송 상태가 ${target} 로 변경되었습니다.`,
        en: `Charter status changed to ${target}.`,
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
      t({ ko: "전세 운송이 취소되었습니다.", en: "Charter canceled." }),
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
            ko: "전세 운송 기간(Start/End Date)을 먼저 설정해 주세요.",
            en: "Please set the charter period (Start/End Date) first.",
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
            ko: "선택한 요일에 해당하는 날짜가 전세 운송 기간 내에 없습니다.",
            en: "No dates matching the selected weekdays exist within the charter period.",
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
            ko: `스케줄 ${bodies.length}건이 임시 저장되었습니다. 전세 운송 저장 시 함께 생성됩니다.`,
            en: `${bodies.length} schedule(s) staged. They will be created when the charter is saved.`,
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
          ko: "운항일이 전세 운송 시작일 이전입니다.",
          en: "Flight date is before the charter start date.",
        }),
      );
      return;
    }
    if (rangeEnd && scheduleForm.flightDate > rangeEnd) {
      toast.error(
        t({
          ko: "운항일이 전세 운송 종료일 이후입니다.",
          en: "Flight date is after the charter end date.",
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
          ko: "스케줄이 임시 저장되었습니다. 전세 운송 저장 시 함께 생성됩니다.",
          en: "Schedule staged. It will be created when the charter is saved.",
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
  // 스케줄 테이블 페이지네이션 — 15개 단위.
  const [schedulePage, setSchedulePage] = React.useState(1);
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

  // 카드 → 컴팩트 테이블: 두 모드 데이터를 ScheduleRow[] 로 정규화 (행 밀도 ↑, 스크롤 ↓).
  const scheduleRows: ScheduleRow[] = isCreating
    ? visibleSortedDraftViews.map(({ draft, originalIndex }, i) => {
        const aircraft = aircrafts.find(
          (a) => a.registrationNo === draft.aircraftId,
        );
        const etdText = draft.etd ? formatLocalTime(draft.etd) : undefined;
        const etaText = draft.eta ? formatLocalTime(draft.eta) : undefined;
        return {
          key: `draft-${originalIndex}`,
          flightDate: draft.flightDate,
          label: `Schedule ${i + 1}`,
          depCode: draft.departureHeliportId ?? "-",
          arrCode: draft.arrivalHeliportId ?? "-",
          etdText,
          etaText,
          duration: computeFlightDuration(etdText, etaText),
          aircraftReg: aircraft?.registrationNo ?? draft.aircraftId,
          aircraftModel: aircraft?.aircraftModel,
          // draft(생성 중) 는 crew 미배정이 일반적 — PIC/SIC 표시는 저장된 스케줄 대상.
          pic: "",
          sic: "",
          status: "PENDING",
          past: isSchedulePast(draft.flightDate, draft.eta, draft.etd, now),
          draftIndex: originalIndex,
        };
      })
    : visibleSortedSchedules.map((s, i) => {
        const etdText = s.etd ? formatLocalTime(s.etd) : undefined;
        const etaText = s.eta ? formatLocalTime(s.eta) : undefined;
        return {
          key: s.id ?? `sch-${i}`,
          flightDate: s.flightDate,
          label: s.scheduleNo ?? `Schedule ${i + 1}`,
          depCode: s.departureHeliportId ?? "-",
          arrCode: s.arrivalHeliportId ?? "-",
          etdText,
          etaText,
          duration: computeFlightDuration(etdText, etaText),
          aircraftReg: s.aircraftId,
          aircraftModel: aircrafts.find(
            (a) => a.registrationNo === s.aircraftId,
          )?.aircraftModel,
          pic: findCrewName(s.crew, "C"),
          picMission: findCrewMission(s.crew, "C"),
          sic: findCrewName(s.crew, "F"),
          sicMission: findCrewMission(s.crew, "F"),
          status: s.status ?? "PENDING",
          past: isSchedulePast(s.flightDate, s.eta, s.etd, now),
          scheduleId: s.id,
        };
      });

  // 빈 상태 메시지 — 모드별·전부 지난편 케이스 구분 (기존 카드 빈상태 문구 유지).
  const schedulesEmptyMessage = isCreating
    ? draftSchedules.length === 0
      ? t({ ko: "아직 추가된 스케줄이 없습니다", en: "No schedules added yet" })
      : t({
          ko: `모두 지난 스케줄입니다. '표시' 를 눌러 ${pastCount}건을 확인하세요.`,
          en: `All ${pastCount} schedule${pastCount === 1 ? " is" : "s are"} in the past. Click 'Show' to view them.`,
        })
    : sortedSchedules.length === 0
      ? t({
          ko: "해당 전세 운송 기간에 스케줄이 없습니다",
          en: "No schedules in this charter period",
        })
      : t({
          ko: `모두 지난 스케줄입니다. '표시' 를 눌러 ${pastCount}건을 확인하세요.`,
          en: `All ${pastCount} schedule${pastCount === 1 ? " is" : "s are"} in the past. Click 'Show' to view them.`,
        });

  // 15개 단위 페이지 슬라이스. 행 수가 줄어 현재 페이지가 범위를 벗어나면 보정.
  const SCHEDULE_PAGE_SIZE = 15;
  const scheduleTotalPages = Math.max(
    1,
    Math.ceil(scheduleRows.length / SCHEDULE_PAGE_SIZE),
  );
  React.useEffect(() => {
    if (schedulePage > scheduleTotalPages) setSchedulePage(scheduleTotalPages);
  }, [schedulePage, scheduleTotalPages]);
  const pagedScheduleRows = scheduleRows.slice(
    (schedulePage - 1) * SCHEDULE_PAGE_SIZE,
    schedulePage * SCHEDULE_PAGE_SIZE,
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <PromptDialog
        open={cancelReasonOpen}
        onOpenChange={setCancelReasonOpen}
        title={t({ ko: "전세 운송 취소", en: "Cancel Charter" })}
        description={t({
          ko: "취소 사유는 메모에 누적됩니다. 비워두면 사유 없이 취소합니다.",
          en: "The reason is appended to the memo. Leave blank to cancel without a reason.",
        })}
        label={t({ ko: "취소 사유", en: "Cancel reason" })}
        placeholder={t({
          ko: "예) 고객 요청, 기체 정비, 기상 …",
          en: "e.g. customer request, maintenance, weather …",
        })}
        confirmText={t({ ko: "전세 운송 취소", en: "Cancel charter" })}
        cancelText={t({ ko: "닫기", en: "Close" })}
        onConfirm={handleConfirmCancel}
      />
      <ConfirmationModal
        open={deleteReservationOpen}
        onOpenChange={setDeleteReservationOpen}
        title={t({ ko: "전세 운송 삭제", en: "Delete Charter" })}
        description={t({
          ko: "이 전세 운송을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
          en: "Are you sure you want to delete this charter? This action cannot be undone.",
        })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          if (!reservationId) return;
          await deleteMutation.mutateAsync(reservationId);
          toast.success(
            t({
              ko: "전세 운송이 삭제되었습니다.",
              en: "Charter deleted successfully.",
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
              ? t({ ko: "신규 전세 운송", en: "New Charter" })
              : t({ ko: "전세 운송 수정", en: "Edit Charter" })}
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
                disabled={deleteMutation.isPending || !canWrite("reservation")}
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
                      {t({ ko: "전세 운송 정보", en: "Charter Details" })}
                    </h3>
                    <FormGrid cols={2} gap="sm">
                      <div className="space-y-1.5 col-span-full">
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
                    </FormGrid>
                  </div>

                  {/* Contact */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "연락처", en: "Contact" })}
                    </h3>
                    <FormGrid cols={2} gap="sm">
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
                      <div className="space-y-1.5 col-span-full">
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
                    </FormGrid>
                  </div>
                </TabsContent>

                {/* ─── Flight Details 탭 ─── */}
                <TabsContent value="flight" className="space-y-4 mt-0">
                  {/* Flight Details */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "비행 정보", en: "Flight Details" })}
                    </h3>
                    <FormGrid cols={2} gap="sm">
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
                    </FormGrid>
                  </div>

                  {/* Memo */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground">
                      {t({ ko: "메모", en: "Memo" })}
                    </h3>
                    <FormGrid cols={2} gap="sm">
                      <Textarea
                        value={form.memo}
                        onChange={(e) => update({ memo: e.target.value })}
                        rows={4}
                        className="resize-none text-sm col-span-full"
                      />
                    </FormGrid>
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
                              ko: "전세 운송 저장 시 아래 임시 스케줄이 함께 생성됩니다.",
                              en: "The draft schedules below will be created together when the charter is saved.",
                            })}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-2">
                            {t({
                              ko: `이 전세 운송 계약에 연결된 운항 스케줄만 표시됩니다 (${detail?.startDate ?? "-"} ~ ${detail?.endDate ?? "-"} 범위).`,
                              en: `Only flight schedules linked to this charter are shown (${detail?.startDate ?? "-"} ~ ${detail?.endDate ?? "-"} range).`,
                            })}
                          </p>
                        )}
                        <FormGrid cols={2} gap="sm">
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
                                {/* 퇴역(RETIRED) 기체 제외, 단 이미 배정된 기체는 유지(편집 호환) */}
                                {excludeRetiredAircraft(
                                  aircrafts,
                                  scheduleForm.aircraftId,
                                ).map((a) => (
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
                          <div className="space-y-1.5 col-span-full">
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
                          <div className="space-y-1.5 col-span-full">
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
                          <div className="space-y-1.5 col-span-full">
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
                                  ko: `전세 운송 기간 ${scheduleDateMin || "-"} ~ ${scheduleDateMax || "-"} 내 선택 요일의 모든 날짜에 스케줄이 생성됩니다.`,
                                  en: `Schedules will be created for all dates matching the selected weekdays within ${scheduleDateMin || "-"} ~ ${scheduleDateMax || "-"}.`,
                                })}
                              </p>
                            ) : null}
                          </div>
                        </FormGrid>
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

                  {/* 스케줄 목록 — 컴팩트 테이블 (카드 대비 행 밀도 ↑, 스크롤 ↓) */}
                  {scheduleRows.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center"
                      data-testid="schedules-empty"
                    >
                      <p className="text-sm text-muted-foreground">
                        {schedulesEmptyMessage}
                      </p>
                    </div>
                  ) : (
                    <div className="border border-border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 border-b border-border">
                            <tr>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "운항일", en: "Date" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "노선", en: "Route" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "기체", en: "Aircraft" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "기장", en: "PIC" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "부기장", en: "SIC" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "상태", en: "Status" })}
                              </th>
                              <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                                {t({ ko: "액션", en: "Actions" })}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {pagedScheduleRows.map((row) => (
                              <tr
                                key={row.key}
                                role={row.scheduleId ? "button" : undefined}
                                tabIndex={row.scheduleId ? 0 : undefined}
                                className={cn(
                                  "border-b border-border transition-colors",
                                  row.scheduleId &&
                                    "cursor-pointer hover:bg-muted/50",
                                  row.past && "opacity-70 hover:opacity-100",
                                )}
                                onClick={
                                  row.scheduleId
                                    ? () => setEditScheduleId(row.scheduleId!)
                                    : undefined
                                }
                                onKeyDown={
                                  row.scheduleId
                                    ? (e) => {
                                        if (
                                          e.key === "Enter" ||
                                          e.key === " "
                                        ) {
                                          e.preventDefault();
                                          setEditScheduleId(row.scheduleId!);
                                        }
                                      }
                                    : undefined
                                }
                                data-testid={
                                  row.scheduleId
                                    ? `schedule-row-${row.scheduleId}`
                                    : `draft-schedule-row-${row.draftIndex}`
                                }
                              >
                                {/* 운항일 + 식별자 */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle">
                                  <div className="flex flex-col items-center leading-tight">
                                    <span className="text-foreground">
                                      {row.flightDate ?? "-"}
                                    </span>
                                    <span className="text-[11px] font-mono text-muted-foreground">
                                      {row.label}
                                    </span>
                                  </div>
                                </td>
                                {/* 노선: DEP etd → ARR eta · 소요 */}
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5 font-mono text-xs">
                                    <span className="font-semibold text-foreground">
                                      {row.depCode}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {row.etdText ?? "-"}
                                    </span>
                                    <Plane className="h-3 w-3 text-primary shrink-0 rotate-45" />
                                    <span className="font-semibold text-foreground">
                                      {row.arrCode}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {row.etaText ?? "-"}
                                    </span>
                                    {row.duration ? (
                                      <span className="text-muted-foreground">
                                        · {t(durationLangMap(row.duration))}
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                {/* 기체 */}
                                <td className="px-3 py-2 align-middle">
                                  {row.aircraftReg ? (
                                    <div className="flex flex-col items-center leading-tight">
                                      <span className="font-mono text-xs text-foreground">
                                        {row.aircraftReg}
                                      </span>
                                      {row.aircraftModel ? (
                                        <span className="text-[11px] text-muted-foreground">
                                          {row.aircraftModel}
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      -
                                    </span>
                                  )}
                                </td>
                                {/* 기장(PIC) */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle text-center">
                                  {row.pic ? (
                                    <span className="inline-flex items-center gap-1 text-xs text-foreground">
                                      {row.pic}
                                      {row.picMission && (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "px-1.5 font-mono text-xs",
                                            getStatusConfig(MISSION_TYPE, row.picMission).color,
                                          )}
                                        >
                                          {row.picMission}
                                        </Badge>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      -
                                    </span>
                                  )}
                                </td>
                                {/* 부기장(SIC) */}
                                <td className="px-3 py-2 whitespace-nowrap align-middle text-center">
                                  {row.sic ? (
                                    <span className="inline-flex items-center gap-1 text-xs text-foreground">
                                      {row.sic}
                                      {row.sicMission && (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "px-1.5 font-mono text-xs",
                                            getStatusConfig(MISSION_TYPE, row.sicMission).color,
                                          )}
                                        >
                                          {row.sicMission}
                                        </Badge>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      -
                                    </span>
                                  )}
                                </td>
                                {/* 상태 */}
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <StatusBadge
                                      config={SCHEDULE_STATUS}
                                      value={row.status}
                                    />
                                    {row.past ? (
                                      <Badge
                                        variant="outline"
                                        className="bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30 text-[10px] shrink-0"
                                      >
                                        {t({ ko: "지남", en: "Past" })}
                                      </Badge>
                                    ) : null}
                                  </div>
                                </td>
                                {/* 액션 */}
                                <td className="px-3 py-2 whitespace-nowrap text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    {row.scheduleId ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          window.open(
                                            `/schedule?id=${encodeURIComponent(row.scheduleId!)}`,
                                            "_blank",
                                            "noopener,noreferrer",
                                          );
                                        }}
                                        aria-label="Open in Schedule page"
                                        data-testid={`schedule-row-open-${row.scheduleId}`}
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </Button>
                                    ) : null}
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (row.scheduleId) {
                                          setDeleteScheduleId(row.scheduleId);
                                        } else if (
                                          row.draftIndex !== undefined
                                        ) {
                                          setDraftSchedules((prev) =>
                                            prev.filter(
                                              (_, i) => i !== row.draftIndex,
                                            ),
                                          );
                                        }
                                      }}
                                      aria-label={t({ ko: "삭제", en: "Delete" })}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {scheduleTotalPages > 1 ? (
                        <div
                          className="flex items-center justify-center gap-2 border-t border-border p-2"
                          data-testid="schedules-pager"
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={schedulePage === 1}
                            onClick={() =>
                              setSchedulePage((p) => Math.max(1, p - 1))
                            }
                            data-testid="schedules-prev"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <span
                            className="text-xs text-muted-foreground min-w-[60px] text-center"
                            data-testid="schedules-pager-status"
                          >
                            {schedulePage} / {scheduleTotalPages}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={schedulePage === scheduleTotalPages}
                            onClick={() =>
                              setSchedulePage((p) =>
                                Math.min(scheduleTotalPages, p + 1),
                              )
                            }
                            data-testid="schedules-next"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  )}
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
            disabled={isSaving || !canWrite("reservation")}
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
                {t({ ko: "전세 운송 저장", en: "Save Charter" })}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
