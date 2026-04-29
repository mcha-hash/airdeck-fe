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
  Phone,
  IdCard,
  BadgeCheck,
  AlertTriangle,
  Globe,
  Briefcase,
  Armchair,
  Scale,
  Download,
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
  fetchOperationExport,
  formatLocalTime,
  parseLocalTime,
  type Schedule,
  type ScheduleRequest,
  type CrewAssignRequest,
  type PassengerAddRequest,
} from "@/services/schedule";
import { scheduleSchema, flattenIssues } from "@/lib/form-validation";
import { nextScheduleStatuses } from "@/lib/validation";
import { ScheduleBriefingTab } from "./schedule-briefing-tab";
import { cn } from "@/lib/utils";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { PASSENGER_BOARDING_STATUS } from "@/lib/status";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { useAircraftList, useUpdateAircraft, type AircraftRequest } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useCrewList } from "@/services/crew";
import { usePassengerList } from "@/services/passenger";
import { useLanguage } from "@/components/layout/language-provider";

const CREW_ROLE_OPTIONS = ["PIC", "SIC", "Loadmaster"] as const;
// PIC/SIC 는 한 스케줄당 최대 1명만 배정. Loadmaster 등은 다수 허용.
const SINGLETON_CREW_ROLES = new Set<string>(["PIC", "SIC"]);

interface ScheduleDetailPanelProps {
  scheduleId: string | null;
  /**
   * BE detail 응답에 일부 FK 필드(aircraftId/heliportId 등) 가 누락되는 경우
   * list 에서 받은 같은 schedule 객체를 fallback 으로 받아 누락 필드를 보강.
   */
  fallbackSchedule?: Schedule;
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
  fallbackSchedule,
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
  const updateAircraftMutation = useUpdateAircraft();

  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [atd, setAtd] = React.useState("");
  const { t } = useLanguage();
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
  // 폼 단계에서는 passengerId 가 picker 선택 전까지 비어있을 수 있어 Partial 로 운용,
  // 제출 시점에 passengerId 존재를 검증 (BE 는 passengerId required).
  const [passengerForm, setPassengerForm] = React.useState<
    Partial<PassengerAddRequest>
  >({ passengerName: "" });

  // sync 2026-04-28: ScheduleDetailResponse 가 ScheduleResponse 로 평탄화됨.
  const schedule = detailQuery.data as Schedule | undefined;

  React.useEffect(() => {
    if (isCreating) {
      setForm(emptyForm);
      setAtd("");
      setAta("");
      setNextStatus("PLANNED");
      setCancelReason("");
      return;
    }
    // detail 또는 fallback 중 하나만 있어도 hydrate.
    // - 대시보드 등 외부 진입 시 list 가 다른 필터로 fetch 되어 fallbackSchedule
    //   이 비어있을 수 있고, detail 응답이 늦게 오거나 일부 필드가 비어 오는
    //   경우에도 form 이 emptyForm 그대로 남는 것을 방지.
    const src = schedule ?? fallbackSchedule;
    if (src) {
      const fb = fallbackSchedule;
      setForm({
        aircraftId: schedule?.aircraftId || fb?.aircraftId || "",
        departureHeliportId:
          schedule?.departureHeliportId || fb?.departureHeliportId || "",
        arrivalHeliportId:
          schedule?.arrivalHeliportId || fb?.arrivalHeliportId || "",
        flightDate: schedule?.flightDate || fb?.flightDate || "",
        etd: formatLocalTime(schedule?.etd ?? fb?.etd),
        eta: formatLocalTime(schedule?.eta ?? fb?.eta),
        callsign: schedule?.callsign ?? fb?.callsign ?? "",
        routeDescription:
          schedule?.routeDescription ?? fb?.routeDescription ?? "",
        memo: schedule?.memo ?? fb?.memo ?? "",
        passengerCount: schedule?.passengerCount ?? fb?.passengerCount ?? 0,
      });
      setAtd(formatLocalTime(schedule?.atd ?? fb?.atd));
      setAta(formatLocalTime(schedule?.ata ?? fb?.ata));
      const status = schedule?.status ?? fb?.status;
      const normalizedCurrent = status
        ? status.toUpperCase().replace(/-/g, "_")
        : "PLANNED";
      const allowed = nextScheduleStatuses(status);
      setNextStatus(allowed.length > 0 ? allowed[0] : normalizedCurrent);
      setCancelReason(schedule?.cancelReason ?? fb?.cancelReason ?? "");
    }
  }, [schedule, fallbackSchedule, isCreating]);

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
      toast.error(flat[firstKey] ?? t({ ko: "입력값을 확인해주세요.", en: "Please check your input." }));
      return;
    }

    if (isCreating) {
      const body: ScheduleRequest = {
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
        toast.success(t({ ko: "스케줄이 생성되었습니다.", en: "Schedule created successfully." }));
        onSaved(created.id);
      }
    } else if (scheduleId) {
      const body: ScheduleRequest = {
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
      await updateMutation.mutateAsync({ id: scheduleId, body });
      toast.success(t({ ko: "스케줄이 수정되었습니다.", en: "Schedule updated successfully." }));
      onSaved(scheduleId);
    }
  };

  const handleDelete = () => {
    if (!scheduleId) return;
    setDeleteOpen(true);
  };

  const [isExporting, setIsExporting] = React.useState(false);
  const handleExport = async () => {
    if (!scheduleId) return;
    try {
      setIsExporting(true);
      const data = await fetchOperationExport(scheduleId);
      const filename = `${data.scheduleNo ?? scheduleId}.operation-export.json`;
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        t({
          ko: "운항 문서를 내보냈습니다.",
          en: "Operation document exported.",
        })
      );
    } catch (err) {
      toast.error(
        t({
          ko: "운항 문서 내보내기 실패",
          en: "Failed to export operation document",
        })
      );
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleChangeStatus = async () => {
    if (!scheduleId) return;
    const target = displayedSelectValue;
    await statusMutation.mutateAsync({
      id: scheduleId,
      body: {
        status: target,
        cancelReason: target === "CANCELED" ? cancelReason : undefined,
      },
    });
    toast.success(t({ ko: `상태가 ${target} 로 변경되었습니다.`, en: `Status changed to ${target}.` }));
  };

  const handleRecordTimes = async () => {
    if (!scheduleId) return;

    // 어느 시각이 새로 채워졌는지 detect — 기존 빈값 → 신규 입력만 트리거.
    // typo 정정·retroactive 수정에는 항공기 상태 자동 변경 안 함.
    const oldAtd = formatLocalTime(schedule?.atd);
    const oldAta = formatLocalTime(schedule?.ata);
    const atdJustSet = !oldAtd && Boolean(atd);
    const ataJustSet = !oldAta && Boolean(ata);

    // 항공기 lookup
    const aircraftKey = schedule?.aircraftId;
    const aircraft = aircraftKey
      ? aircrafts.find((a) => a.registrationNo === aircraftKey)
      : undefined;
    const acStatus = (aircraft?.status ?? "").toUpperCase();

    // 사전 가드 — MAINT/GROUNDED 항공기 ATD 거부, ATA 는 IN_FLIGHT 항공기에만 허용.
    // BE 가드가 아직 없어 클라이언트 사이드 임시 보강 (docs/04-backend-todo.md §12 참조).
    if (atdJustSet && acStatus !== "AVAILABLE") {
      toast.error(
        t({
          ko: `항공기가 가용 상태가 아닙니다 (현재: ${acStatus || "—"}). 먼저 AVAILABLE 로 변경해 주세요.`,
          en: `Aircraft is not available (current: ${acStatus || "—"}). Set to AVAILABLE first.`,
        })
      );
      return;
    }
    if (ataJustSet && acStatus !== "IN_FLIGHT") {
      toast.error(
        t({
          ko: `항공기가 운항 중 상태가 아닙니다 (현재: ${acStatus || "—"}). ATD 부터 기록해 주세요.`,
          en: `Aircraft is not in flight (current: ${acStatus || "—"}). Record ATD first.`,
        })
      );
      return;
    }

    // 1단계: 시간 기록
    await timesMutation.mutateAsync({
      id: scheduleId,
      body: {
        atd: parseLocalTime(atd),
        ata: parseLocalTime(ata),
      },
    });

    // 2단계: 항공기 상태 자동 전이 — ATA 우선 (둘 다 신규 입력 시 최종 AVAILABLE).
    let nextAircraftStatus: "AVAILABLE" | "IN_FLIGHT" | null = null;
    if (ataJustSet) nextAircraftStatus = "AVAILABLE";
    else if (atdJustSet) nextAircraftStatus = "IN_FLIGHT";

    if (nextAircraftStatus && aircraft && aircraft.registrationNo) {
      // PUT /aircrafts/{id} 는 full AircraftRequest payload 요구.
      // 응답 전용 필드(id/createdAt/updatedAt) 제외하고 status 만 override.
      const body: AircraftRequest = {
        registrationNo: aircraft.registrationNo,
        aircraftType: aircraft.aircraftType,
        aircraftModel: aircraft.aircraftModel,
        manufacturer: aircraft.manufacturer,
        serialNo: aircraft.serialNo,
        manufactureDate: aircraft.manufactureDate,
        maxPassenger: aircraft.maxPassenger,
        maxWeightKg: aircraft.maxWeightKg,
        emptyWeightKg: aircraft.emptyWeightKg,
        maxZeroFuelWeight: aircraft.maxZeroFuelWeight,
        maxLandingWeight: aircraft.maxLandingWeight,
        fuelCapacityLiter: aircraft.fuelCapacityLiter,
        cruiseSpeedKt: aircraft.cruiseSpeedKt,
        rangeNm: aircraft.rangeNm,
        emptyWeightCg: aircraft.emptyWeightCg,
        cgForwardLimit: aircraft.cgForwardLimit,
        cgAftLimit: aircraft.cgAftLimit,
        totalFlightHours: aircraft.totalFlightHours,
        registrationExpiry: aircraft.registrationExpiry,
        insuranceExpiry: aircraft.insuranceExpiry,
        aocNo: aircraft.aocNo,
        memo: aircraft.memo,
        status: nextAircraftStatus,
      };
      try {
        await updateAircraftMutation.mutateAsync({
          id: aircraft.registrationNo,
          body,
        });
      } catch (err) {
        console.error("aircraft status auto-transition failed", err);
        toast.warning(
          t({
            ko: "운항 시간은 기록됐지만 항공기 상태 자동 갱신에 실패했습니다. Fleet 에서 수동 변경해 주세요.",
            en: "Times recorded but aircraft status auto-update failed. Please update fleet status manually.",
          })
        );
        return;
      }
    }

    toast.success(
      nextAircraftStatus === "IN_FLIGHT"
        ? t({
            ko: "운항 시간이 기록되고 항공기가 운항 중으로 전환되었습니다.",
            en: "Times recorded; aircraft set to IN_FLIGHT.",
          })
        : nextAircraftStatus === "AVAILABLE"
          ? t({
              ko: "운항 시간이 기록되고 항공기가 가용 상태로 복귀했습니다.",
              en: "Times recorded; aircraft set to AVAILABLE.",
            })
          : t({ ko: "운항 시간이 기록되었습니다.", en: "Flight times recorded." })
    );
  };

  const handleAssignCrew = async () => {
    if (!crewForm.crewId || !crewForm.role) {
      toast.error(t({ ko: "Crew ID 와 Role 은 필수입니다.", en: "Crew ID and Role are required." }));
      return;
    }
    if (
      SINGLETON_CREW_ROLES.has(crewForm.role) &&
      (crewsQuery.data ?? []).some((c) => c.role === crewForm.role)
    ) {
      toast.error(t({ ko: `${crewForm.role} 은(는) 이미 배정되어 있습니다.`, en: `${crewForm.role} is already assigned.` }));
      return;
    }
    await assignCrewMutation.mutateAsync(crewForm);
    setCrewForm({ crewId: "", role: "PIC" });
    toast.success(t({ ko: "승무원이 배정되었습니다.", en: "Crew member assigned." }));
  };

  const handleRemoveCrew = (crewId: string) => {
    setUnassignTarget(crewId);
  };

  const handleAddPassenger = async () => {
    if (!passengerForm.passengerName) {
      toast.error(t({ ko: "Passenger Name 은 필수입니다.", en: "Passenger Name is required." }));
      return;
    }
    if (!passengerForm.passengerId) {
      toast.error(t({ ko: "Passenger 를 선택하세요.", en: "Please select a passenger." }));
      return;
    }
    // 중복 추가 방어 — 이미 배정된 탑승객이면 차단 (콤보 필터의 refetch 레이스 보강).
    if (assignedPassengerKeys.has(passengerForm.passengerId)) {
      toast.error(t({ ko: "이미 배정된 탑승객입니다.", en: "Passenger is already assigned." }));
      return;
    }
    await addPassengerMutation.mutateAsync({
      passengerId: passengerForm.passengerId,
      passengerName: passengerForm.passengerName,
      passengerWeight: passengerForm.passengerWeight,
      baggageWeight: passengerForm.baggageWeight,
      seatNo: passengerForm.seatNo,
    });
    setPassengerForm({ passengerName: "" });
    toast.success(t({ ko: "탑승객이 추가되었습니다.", en: "Passenger added." }));
  };

  const handleRemovePassenger = (passengerId: string) => {
    setRemovePassengerTarget(passengerId);
  };

  const aircraftsQuery = useAircraftList({});
  const aircrafts = (aircraftsQuery.data ?? []).filter(
    (a): a is NonNullable<typeof a> & { registrationNo: string } =>
      typeof a.registrationNo === "string" && a.registrationNo.length > 0
  );
  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { heliportCode: string } =>
      typeof h.heliportCode === "string" && h.heliportCode.length > 0
  );
  const crewListQuery = useCrewList({});
  const crewList = (crewListQuery.data ?? []).filter(
    (c): c is NonNullable<typeof c> & { employeeNo: string } =>
      typeof c.employeeNo === "string" && c.employeeNo.length > 0
  );
  const passengerListQuery = usePassengerList({});
  const passengerList = (passengerListQuery.data ?? []).filter(
    (p): p is NonNullable<typeof p> & { id: string } =>
      typeof p.id === "string" && p.id.length > 0
  );

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const crews = crewsQuery.data ?? [];
  const assignedRoles = new Set<string>(
    crews.map((c) => c.role ?? "").filter((r) => r.length > 0)
  );
  const isRoleTaken = (role: string) =>
    SINGLETON_CREW_ROLES.has(role) && assignedRoles.has(role);
  const currentRoleTaken = isRoleTaken(crewForm.role);
  const passengers = passengersQuery.data ?? [];
  // 이미 배정된 탑승객은 후보에서 제외 (중복 추가 방지).
  // schedule passenger row 의 `id` 는 assignment UUID, master(customer-passenger)
  // PK(email) 는 `passengerId` 필드로 내려온다.
  const assignedPassengerKeys = new Set<string>();
  for (const p of passengers) {
    if (typeof p.passengerId === "string" && p.passengerId.length > 0)
      assignedPassengerKeys.add(p.passengerId);
  }
  const availablePassengers = passengerList.filter(
    (p) =>
      !(p.id && assignedPassengerKeys.has(p.id)) &&
      !(p.email && assignedPassengerKeys.has(p.email))
  );
  const allowedNextStatuses = nextScheduleStatuses(schedule?.status);
  const isTerminalStatus = !isCreating && allowedNextStatuses.length === 0;
  const currentNormalizedStatus = schedule?.status
    ? schedule.status.toUpperCase().replace(/-/g, "_")
    : "PLANNED";
  // 이미 CANCELED 인 스케줄의 사유만 갱신하는 케이스: status 는 그대로,
  // PATCH /status 엔드포인트로 cancelReason 만 새로 보낸다.
  const isCancelReasonEditable =
    isTerminalStatus && currentNormalizedStatus === "CANCELED";
  const cancelReasonChanged =
    isCancelReasonEditable && cancelReason !== (schedule?.cancelReason ?? "");
  // useEffect 가 schedule 변경 직후에 nextStatus 를 갱신하기 전 단계에선
  // nextStatus 가 이전 스케줄 값 그대로일 수 있다. 매 렌더에서 현재 상태와 정합되는
  // 안전한 표시 값을 도출 (Select.value 가 항상 매칭 SelectItem 을 가지도록).
  const displayedSelectValue = isTerminalStatus
    ? currentNormalizedStatus
    : allowedNextStatuses.includes(nextStatus)
      ? nextStatus
      : allowedNextStatuses[0] ?? currentNormalizedStatus;

  // Crew master lookup map keyed by employeeNo
  const crewByEmployeeNo = React.useMemo(() => {
    const m = new Map<string, typeof crewList[number]>();
    for (const c of crewList) if (c.employeeNo) m.set(c.employeeNo, c);
    return m;
  }, [crewList]);

  // Passenger master lookup — schedule passenger row 가 phone/nationality/position
  // 등 master 필드를 누락하는 경우가 있어 email/id 키로 fallback.
  const passengerByKey = React.useMemo(() => {
    const m = new Map<string, typeof passengerList[number]>();
    for (const p of passengerList) {
      if (p.id) m.set(p.id, p);
      if (p.email) m.set(p.email, p);
    }
    return m;
  }, [passengerList]);

  // Returns warning tone when a license/medical expiry date is within 30 days or past.
  function checkExpiry(dateStr: string | undefined): { tone: "warn" | "expired"; daysLeft: number } | null {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(dateStr);
    expiry.setHours(0, 0, 0, 0);
    const daysLeft = Math.floor((expiry.getTime() - today.getTime()) / 86_400_000);
    if (daysLeft < 0) return { tone: "expired", daysLeft };
    if (daysLeft <= 30) return { tone: "warn", daysLeft };
    return null;
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t({ ko: "스케줄 삭제", en: "Delete Schedule" })}
        description={t({ ko: "이 스케줄을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.", en: "Are you sure you want to delete this schedule? This action cannot be undone." })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={async () => {
          if (!scheduleId) return;
          await deleteMutation.mutateAsync(scheduleId);
          toast.success(t({ ko: "스케줄이 삭제되었습니다.", en: "Schedule deleted successfully." }));
          onDeleted();
        }}
      />
      <ConfirmationModal
        open={!!unassignTarget}
        onOpenChange={(o) => { if (!o) setUnassignTarget(null); }}
        title={t({ ko: "승무원 배정 해제", en: "Unassign Crew" })}
        description={t({ ko: "이 승무원의 배정을 해제하시겠습니까?", en: "Are you sure you want to unassign this crew member?" })}
        type="warning"
        confirmText={t({ ko: "해제", en: "Unassign" })}
        onConfirm={async () => {
          if (!unassignTarget) return;
          await removeCrewMutation.mutateAsync(unassignTarget);
          toast.success(t({ ko: "승무원이 해제되었습니다.", en: "Crew member unassigned." }));
        }}
      />
      <ConfirmationModal
        open={!!removePassengerTarget}
        onOpenChange={(o) => { if (!o) setRemovePassengerTarget(null); }}
        title={t({ ko: "탑승객 제거", en: "Remove Passenger" })}
        description={t({ ko: "이 탑승객을 제거하시겠습니까?", en: "Are you sure you want to remove this passenger?" })}
        type="warning"
        confirmText={t({ ko: "제거", en: "Remove" })}
        onConfirm={async () => {
          if (!removePassengerTarget) return;
          await removePassengerMutation.mutateAsync(removePassengerTarget);
          toast.success(t({ ko: "탑승객이 제거되었습니다.", en: "Passenger removed." }));
        }}
      />
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary" />
            {isCreating
              ? t({ ko: "신규 스케줄", en: "New Schedule" })
              : t({ ko: "스케줄 수정", en: "Edit Schedule" })}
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
                  { label: "FPL", done: !!detailQuery.data.fplId },
                  { label: "W&B", done: !!detailQuery.data.wbId },
                  { label: "Briefing", done: !!detailQuery.data.briefingId },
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
              variant="outline"
              size="sm"
              onClick={handleExport}
              data-testid="schedule-export-button"
              disabled={isExporting}
              title={t({ ko: "운항 문서 내보내기", en: "Export operation doc" })}
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
            </Button>
          )}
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
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="basic">{t({ ko: "기본", en: "Basic" })}</TabsTrigger>
              <TabsTrigger value="ops">{t({ ko: "운항", en: "Ops" })}</TabsTrigger>
              <TabsTrigger value="crew">{t({ ko: "승무원", en: "Crew" })} ({crews.length})</TabsTrigger>
              <TabsTrigger value="pax">{t({ ko: "승객", en: "PAX" })} ({passengers.length})</TabsTrigger>
              <TabsTrigger value="briefing" disabled={isCreating}>
                {t({ ko: "브리핑", en: "Briefing" })}
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Plane className="h-4 w-4 text-primary" />
                      {t({ ko: "비행 정보", en: "Flight Information" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="aircraftId"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          {t({ ko: "항공기 *", en: "Aircraft *" })}
                        </Label>
                        <Select
                          // master list 가 mount 이후 도착하면 Radix 의 controlled value <-> SelectItem
                          // 매칭이 자동 갱신되지 않는 문제(빈 trigger) 우회 — list 길이 변동 시 re-mount.
                          key={`aircraft-${aircrafts.length}`}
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
                            {aircrafts.map((a) =>
                              a.registrationNo ? (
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
                              ) : null
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="flightDate"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          {t({ ko: "운항일 *", en: "Flight Date *" })}
                        </Label>
                        <DatePickerHybrid
                          value={form.flightDate}
                          onChange={(v) => update({ flightDate: v })}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          {t({ ko: "출발 헬리포트 *", en: "Departure Heliport *" })}
                        </Label>
                        <Select
                          // master list 도착 시 Radix Select 가 매칭을 재평가하도록 re-mount.
                          key={`dep-heliport-${heliports.length}`}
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
                            {heliports.map((h) =>
                              h.heliportCode ? (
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
                              ) : null
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          {t({ ko: "도착 헬리포트 *", en: "Arrival Heliport *" })}
                        </Label>
                        <Select
                          // master list 도착 시 Radix Select 가 매칭을 재평가하도록 re-mount.
                          key={`arr-heliport-${heliports.length}`}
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
                            {heliports.map((h) =>
                              h.heliportCode ? (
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
                              ) : null
                            )}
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
                          {t({ ko: "콜사인", en: "Callsign" })}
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
                          {t({ ko: "탑승객 수", en: "Passenger Count" })}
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
                          {t({ ko: "노선 설명", en: "Route Description" })}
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
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      {t({ ko: "메모", en: "Memo" })}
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
                      {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      {t({ ko: "실제 운항 시간 (ATD/ATA)", en: "Actual Times (ATD/ATA)" })}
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
                      {t({ ko: "시간 기록", en: "Record Times" })}
                    </Button>
                  </div>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Plane className="h-4 w-4 text-primary" />
                      {t({ ko: "상태 변경", en: "Change Status" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t({ ko: "상태", en: "Status" })}</Label>
                        <Select
                          value={displayedSelectValue}
                          onValueChange={setNextStatus}
                          disabled={isTerminalStatus}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {isTerminalStatus ? (
                              <SelectItem
                                value={currentNormalizedStatus}
                                disabled
                              >
                                {currentNormalizedStatus}
                              </SelectItem>
                            ) : (
                              allowedNextStatuses.map((s) =>
                                s ? (
                                  <SelectItem key={s} value={s}>
                                    {s}
                                  </SelectItem>
                                ) : null
                              )
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      {displayedSelectValue === "CANCELED" && (
                        <div className="space-y-1.5">
                          <Label className="text-sm">{t({ ko: "취소 사유", en: "Cancel Reason" })}</Label>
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
                      disabled={
                        statusMutation.isPending ||
                        (isTerminalStatus && !cancelReasonChanged)
                      }
                      data-testid="change-status-button"
                    >
                      {isCancelReasonEditable && cancelReasonChanged
                        ? t({ ko: "사유 업데이트", en: "Update Reason" })
                        : t({ ko: "상태 적용", en: "Apply Status" })}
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
                      {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      {t({ ko: "승무원 배정", en: "Assign Crew" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t({ ko: "승무원 *", en: "Crew *" })}</Label>
                        <SearchableCombobox
                          items={crewList}
                          value={crewForm.crewId}
                          onChange={(employeeNo) =>
                            setCrewForm({
                              ...crewForm,
                              crewId: employeeNo,
                            })
                          }
                          getKey={(c) => c.employeeNo}
                          getSearchText={(c) =>
                            `${c.crewName ?? ""} ${c.employeeNo}`
                          }
                          renderItem={(c) => (
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="truncate font-medium">
                                {c.crewName ?? "-"}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                ({c.employeeNo})
                              </span>
                            </span>
                          )}
                          placeholder={
                            crewListQuery.isPending
                              ? "Loading..."
                              : "승무원 선택"
                          }
                          disabled={crewListQuery.isPending}
                          searchPlaceholder="이름·사번 검색"
                          data-testid="crew-picker"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t({ ko: "역할 *", en: "Role *" })}</Label>
                        <Select
                          value={crewForm.role}
                          onValueChange={(v) =>
                            setCrewForm({ ...crewForm, role: v })
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder={t({ ko: "Role 선택", en: "Select role" })} />
                          </SelectTrigger>
                          <SelectContent>
                            {CREW_ROLE_OPTIONS.map((r) => {
                              const taken = isRoleTaken(r);
                              return (
                                <SelectItem
                                  key={r}
                                  value={r}
                                  disabled={taken}
                                >
                                  {r}
                                  {taken ? (
                                    <span className="text-muted-foreground ml-2 text-xs">
                                      (배정됨)
                                    </span>
                                  ) : null}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAssignCrew}
                      disabled={
                        assignCrewMutation.isPending || currentRoleTaken
                      }
                      data-testid="assign-crew-button"
                    >
                      {t({ ko: "승무원 배정", en: "Assign Crew" })}
                    </Button>
                  </div>

                  {crews.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="crew-empty"
                    >
                      {t({ ko: "배정된 승무원 없음", en: "No crew assigned" })}
                    </div>
                  ) : (
                    crews.map((c) => {
                      const empNo = c.crewId ?? c.employeeNo ?? "";
                      const master = crewByEmployeeNo.get(empNo);
                      const displayName = master?.crewName ?? c.crewName ?? c.employeeNo ?? c.crewId ?? "-";
                      const nameEn = master?.nameEn;
                      const phone = master?.phone;
                      const totalHours = master?.totalFlightHours;
                      const licenseType = master?.licenseType;
                      const licenseNo = master?.licenseNo;
                      const licenseExpiry = master?.licenseExpiry;
                      const medicalExpiry = master?.medicalExpiry;

                      const roleColorClass =
                        c.role === "PIC"
                          ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                          : c.role === "SIC"
                            ? "bg-green-500/10 text-green-600 border-green-500/20"
                            : "bg-gray-500/10 text-gray-600 border-gray-500/20";

                      const licenseWarn = checkExpiry(licenseExpiry);
                      const medicalWarn = checkExpiry(medicalExpiry);

                      return (
                        <div
                          key={c.id}
                          className="rounded-lg border p-3 flex items-start justify-between bg-card"
                          data-testid={`crew-row-${c.id}`}
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            {/* Header line */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-foreground">
                                {displayName}
                              </span>
                              {nameEn && nameEn !== displayName && (
                                <span className="text-xs text-muted-foreground">({nameEn})</span>
                              )}
                              {c.role && (
                                <Badge
                                  variant="outline"
                                  className={cn("text-xs h-5 px-1.5", roleColorClass)}
                                >
                                  {c.role}
                                </Badge>
                              )}
                            </div>
                            {/* Meta line */}
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              {empNo && (
                                <span className="flex items-center gap-1">
                                  <IdCard className="h-3 w-3 shrink-0" />
                                  <span className="font-mono">{empNo}</span>
                                </span>
                              )}
                              {phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="h-3 w-3 shrink-0" />
                                  <span className="font-mono">{phone}</span>
                                </span>
                              )}
                              {typeof totalHours === "number" && totalHours > 0 && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  {totalHours.toLocaleString()} hrs
                                </span>
                              )}
                              {licenseType && licenseNo && (
                                <span className="flex items-center gap-1">
                                  <BadgeCheck className="h-3 w-3 shrink-0" />
                                  {licenseType} {licenseNo}
                                </span>
                              )}
                            </div>
                            {/* Expiry warnings */}
                            {(licenseWarn || medicalWarn) && (
                              <div className="flex flex-wrap gap-1.5">
                                {licenseWarn && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-xs h-5 px-1.5 flex items-center gap-1",
                                      licenseWarn.tone === "expired"
                                        ? "bg-red-500/10 text-red-600 border-red-500/20"
                                        : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                                    )}
                                  >
                                    <AlertTriangle className="h-3 w-3 shrink-0" />
                                    License {licenseWarn.tone === "expired" ? "expired" : `exp. ${licenseWarn.daysLeft}d`}
                                  </Badge>
                                )}
                                {medicalWarn && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-xs h-5 px-1.5 flex items-center gap-1",
                                      medicalWarn.tone === "expired"
                                        ? "bg-red-500/10 text-red-600 border-red-500/20"
                                        : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                                    )}
                                  >
                                    <AlertTriangle className="h-3 w-3 shrink-0" />
                                    Medical {medicalWarn.tone === "expired" ? "expired" : `exp. ${medicalWarn.daysLeft}d`}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="shrink-0 ml-2"
                            onClick={() =>
                              c.crewId && handleRemoveCrew(c.crewId)
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })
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
                      {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
                    </div>
                  ) : (
                    <>
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      {t({ ko: "탑승객 추가", en: "Add Passenger" })}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t({ ko: "탑승객 *", en: "Passenger *" })}</Label>
                        <SearchableCombobox
                          items={availablePassengers}
                          value={passengerForm.passengerId ?? ""}
                          onChange={(_id, p) =>
                            setPassengerForm({
                              ...passengerForm,
                              passengerId: p?.id,
                              passengerName: p?.passengerName ?? "",
                              passengerWeight: p?.weightKg,
                            })
                          }
                          getKey={(p) => p.id}
                          getSearchText={(p) =>
                            `${p.passengerName ?? ""} ${p.nameEn ?? ""} ${
                              p.phone ?? ""
                            }`
                          }
                          renderItem={(p) => (
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="truncate font-medium">
                                {p.passengerName ?? "-"}
                              </span>
                              {p.nameEn ? (
                                <span className="text-xs text-muted-foreground truncate">
                                  ({p.nameEn})
                                </span>
                              ) : null}
                            </span>
                          )}
                          placeholder={
                            passengerListQuery.isPending
                              ? "Loading..."
                              : "탑승객 선택"
                          }
                          disabled={passengerListQuery.isPending}
                          searchPlaceholder="이름·전화번호 검색"
                          data-testid="passenger-picker"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t({ ko: "좌석 번호", en: "Seat No" })}</Label>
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
                      {t({ ko: "탑승객 추가", en: "Add Passenger" })}
                    </Button>
                  </div>

                  {passengers.length === 0 ? (
                    <div
                      className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                      data-testid="passenger-empty"
                    >
                      {t({ ko: "배정된 탑승객 없음", en: "No passengers" })}
                    </div>
                  ) : (
                    passengers.map((p) => {
                      // BE schedule-passenger manifest 응답은 phone/nationality/
                      // position/nameEn/weightKg/internalExternal 등 customer
                      // registry 필드를 enrichment 해주지 않으므로 master 만 사용.
                      const masterKey = p.passengerId ?? "";
                      const master = masterKey ? passengerByKey.get(masterKey) : undefined;
                      const phone = master?.phone;
                      const nationality = master?.nationality;
                      const position = master?.position;
                      const nameEn = master?.nameEn;
                      const weightKg =
                        typeof p.passengerWeight === "number"
                          ? p.passengerWeight
                          : master?.weightKg;
                      const intExt = master?.internalExternal?.toUpperCase();
                      const intExtBadge =
                        intExt === "INTERNAL"
                          ? { label: "Internal", cls: "bg-blue-500/10 text-blue-600 border-blue-500/20" }
                          : intExt === "EXTERNAL"
                            ? { label: "External", cls: "bg-purple-500/10 text-purple-600 border-purple-500/20" }
                            : null;

                      return (
                        <div
                          key={p.id}
                          className="rounded-lg border p-3 flex items-start justify-between bg-card"
                          data-testid={`passenger-row-${p.id}`}
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            {/* Header line */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-foreground">
                                {p.passengerName ?? "-"}
                              </span>
                              {nameEn && (
                                <span className="text-xs text-muted-foreground">({nameEn})</span>
                              )}
                              {intExtBadge && (
                                <Badge
                                  variant="outline"
                                  className={cn("text-xs h-5 px-1.5", intExtBadge.cls)}
                                >
                                  {intExtBadge.label}
                                </Badge>
                              )}
                              {p.boardingStatus && (
                                <StatusBadge
                                  config={PASSENGER_BOARDING_STATUS}
                                  value={p.boardingStatus}
                                />
                              )}
                            </div>
                            {/* Meta line 1 */}
                            {(phone || nationality || position) && (
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {phone && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="h-3 w-3 shrink-0" />
                                    <span className="font-mono">{phone}</span>
                                  </span>
                                )}
                                {nationality && (
                                  <span className="flex items-center gap-1">
                                    <Globe className="h-3 w-3 shrink-0" />
                                    {nationality}
                                  </span>
                                )}
                                {position && (
                                  <span className="flex items-center gap-1">
                                    <Briefcase className="h-3 w-3 shrink-0" />
                                    {position}
                                  </span>
                                )}
                              </div>
                            )}
                            {/* Meta line 2 — flight-specific chips */}
                            {(p.seatNo || typeof weightKg === "number" || typeof p.baggageWeight === "number") && (
                              <div className="flex flex-wrap gap-1.5">
                                {p.seatNo && (
                                  <Badge variant="secondary" className="text-xs h-5 px-1.5 flex items-center gap-1">
                                    <Armchair className="h-3 w-3 shrink-0" />
                                    {p.seatNo}
                                  </Badge>
                                )}
                                {typeof weightKg === "number" && (
                                  <Badge variant="secondary" className="text-xs h-5 px-1.5 flex items-center gap-1">
                                    <Scale className="h-3 w-3 shrink-0" />
                                    {weightKg} kg
                                  </Badge>
                                )}
                                {typeof p.baggageWeight === "number" && (
                                  <Badge variant="secondary" className="text-xs h-5 px-1.5 flex items-center gap-1">
                                    <Briefcase className="h-3 w-3 shrink-0" />
                                    {p.baggageWeight} kg bag
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="shrink-0 ml-2"
                            onClick={() => p.id && handleRemovePassenger(p.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })
                  )}
                    </>
                  )}
                </TabsContent>

                <TabsContent value="briefing" className="mt-0">
                  {scheduleId ? (
                    <ScheduleBriefingTab scheduleId={scheduleId} />
                  ) : (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t({
                        ko: "스케줄 저장 후 브리핑을 작성할 수 있습니다.",
                        en: "Briefing is available after saving the schedule.",
                      })}
                    </p>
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
              {t({ ko: "취소", en: "Cancel" })}
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              data-testid="schedule-save-button"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t({ ko: "저장 중…", en: "Saving..." })}
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  {t({ ko: "저장", en: "Save" })}
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
