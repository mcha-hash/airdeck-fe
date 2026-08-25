"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import {
  Loader2,
  Trash2,
  Save,
  X as CloseIcon,
  Plane,
  Download,
  ArrowRight,
  FileText,
  BarChartHorizontal,
  AlertTriangle,
  Navigation,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useScheduleDetail,
  useScheduleList,
  useScheduleCrews,
  useSchedulePassengers,
  useCreateSchedule,
  useUpdateSchedule,
  useDeleteSchedule,
  useChangeScheduleStatus,
  useRecordActualTimes,
  useUpdateDelayReason,
  useDivertSchedule,
  useUpdateFuel,
  useSetDispatchApproval,
  useRecordOperation,
  useFlightDurations,
  useAssignCrew,
  useRemoveCrew,
  useAddSchedulePassenger,
  useRemoveSchedulePassenger,
  useBriefingVersions,
  fetchOperationExport,
  assignCrew,
  removeCrew,
  scheduleKeys,
  formatLocalTime,
  parseLocalTime,
  type Schedule,
  type ScheduleRequest,
  type CrewAssignRequest,
  type PassengerAddRequest,
  type OperationPatchRequest,
} from "@/services/schedule";
import { scheduleSchema, flattenIssues } from "@/lib/form-validation";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api/types";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { PromptDialog } from "@/components/common/prompt-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useAircraftList, excludeRetiredAircraft } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useCrewList } from "@/services/crew";
import { usePassengerList } from "@/services/passenger";
import { useFlightplanVersions } from "@/services/flightplan";
import { useWeightBalanceVersions } from "@/services/weight-balance";
import { useRouteSegmentDefaultLookup } from "@/services/route-segment-default";
import { useFileMetadataByEntity } from "@/services/file-metadata";
import { useDocumentList } from "@/services/documents";
import { collectTripLegs } from "@/lib/trip-legs";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  computeDelay,
  isOnTime,
  isDepartureOverdue,
  isArrivalOverdue,
  ON_TIME_THRESHOLD_MIN,
} from "@/lib/schedule-delay";
import { useNow } from "@/hooks/use-now";
import {
  timeToMinutes,
  minutesToTimeStr,
} from "@/components/common/timeline-primitives";

// Basic/Ops/Crew/Pax 4개 탭은 detail-panel 스크롤 영역에 조건 없이 나란히 렌더되고
// 각자 내부에서 <TabsContent> 로 감싼다. 이들을 dynamic 화하면 로딩 스켈레톤이
// TabsContent 밖에 위치해 패널 오픈 시 4개 스켈레톤이 동시에 깜빡이므로 정적 import 유지.
// (무거운 RouteMap 은 이미 schedule-basic-tab 내부에서 dynamic 처리됨)
import { ScheduleBasicTab } from "./schedule-basic-tab";
import { ScheduleOpsTab } from "./schedule-ops-tab";
import { ScheduleCrewTab } from "./schedule-crew-tab";
import { SchedulePaxTab } from "./schedule-pax-tab";
import { L } from "@/lib/i18n/common";

// Fpl/Wb/Briefing 3개 탭만 지연 로딩 — detail-panel 이 외부에서 <TabsContent> 로 감싸
// "활성 탭에서만" 마운트되므로 로딩 스켈레톤이 해당 탭 영역에만 뜬다(깔끔한 코드분할).
// recharts(Wb)·PDF 미리보기 등 무거운 코드를 /schedule 초기 청크에서 분리한다.
const ScheduleFplTab = dynamic(
  () => import("./schedule-fpl-tab").then((m) => m.ScheduleFplTab),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md border border-border bg-muted/20" /> },
);
const ScheduleOfpTab = dynamic(
  () => import("./schedule-ofp-tab").then((m) => m.ScheduleOfpTab),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md border border-border bg-muted/20" /> },
);
const ScheduleWbTab = dynamic(
  () => import("./schedule-wb-tab").then((m) => m.ScheduleWbTab),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md border border-border bg-muted/20" /> },
);
const ScheduleBriefingTab = dynamic(
  () => import("./schedule-briefing-tab").then((m) => m.ScheduleBriefingTab),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-md border border-border bg-muted/20" /> },
);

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
  flightRule: string;
  routeDescription: string;
  memo: string;
  passengerCount: number;
  delayReason: string;
  // 연료 (kg, 소수 2자리). BE 스펙: example 출발 850 / 도착 300 / 소비 550.
  // 0 = 미입력 의미 — PUT body 에서 falsy 시 undefined 로 변환해 부분 갱신 보장.
  departureFuel: number;
  arrivalFuel: number;
  fuelConsumed: number;
  // 회항 — PATCH /schedules/{id}/divert. arrivalHeliportId + divertReason 모두 필수.
  divertArrivalHeliportId: string;
  divertReason: string;
  // 이착륙 수행자·횟수 — PATCH /operational-schedules/{id}/operation. "" = 미지정/미입력.
  takeoffBy: string;
  takeoffCount: string;
  landingBy: string;
  landingCount: string;
};

const emptyForm: FormState = {
  aircraftId: "",
  departureHeliportId: "",
  arrivalHeliportId: "",
  flightDate: "",
  etd: "",
  eta: "",
  callsign: "",
  flightRule: "",
  routeDescription: "",
  memo: "",
  passengerCount: 0,
  delayReason: "",
  departureFuel: 0,
  arrivalFuel: 0,
  fuelConsumed: 0,
  divertArrivalHeliportId: "",
  divertReason: "",
  takeoffBy: "",
  takeoffCount: "",
  landingBy: "",
  landingCount: "",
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
  // FPL 탭 제목 카운트용 — react-query 캐시가 ScheduleFplTab 의 동일 호출과 공유되어 추가 fetch 없음.
  const fplVersionsQuery = useFlightplanVersions(isCreating ? null : scheduleId);
  const fplFilesQuery = useFileMetadataByEntity(
    "FPL",
    isCreating ? null : scheduleId
  );
  // W&B 탭 제목 카운트용 — 동일 패턴. ScheduleWbTab 의 useWeightBalanceVersions/useFileMetadataByEntity 와 캐시 공유.
  const wbVersionsQuery = useWeightBalanceVersions(isCreating ? null : scheduleId);
  const wbFilesQuery = useFileMetadataByEntity(
    "WB",
    isCreating ? null : scheduleId
  );
  // 브리핑 탭 제목 카운트용 — 동일 패턴. ScheduleBriefingTab 의 useBriefingVersions/useDocumentList 와 캐시 공유.
  // 단, 브리핑 문서는 연결편이면 1편째(legSequence=1) 스케줄 1건에만 저장되므로(ScheduleBriefingTab 앵커)
  // 카운트·경고도 같은 앵커 키로 봐야 탭 본문과 어긋나지 않는다. 레그 목록도 탭과 동일 쿼리라 캐시 공유.
  const briefingTripQuery = useScheduleList(
    detailQuery.data?.tripId && detailQuery.data?.flightDate
      ? {
          startDate: detailQuery.data.flightDate,
          endDate: detailQuery.data.flightDate,
          aircraftId: detailQuery.data.aircraftId,
        }
      : {},
    {
      enabled: Boolean(
        detailQuery.data?.tripId && detailQuery.data?.flightDate
      ),
    }
  );
  // 앵커 미확정(상세·목록 로딩/실패) 구간에는 키를 주지 않는다 — 잘못된 키의 카운트를 막는다.
  const briefingTripPending =
    Boolean(detailQuery.data?.tripId && detailQuery.data?.flightDate) &&
    (briefingTripQuery.isPending ||
      briefingTripQuery.isPlaceholderData ||
      briefingTripQuery.isError);
  const briefingAnchor = briefingTripPending
    ? undefined
    : collectTripLegs(briefingTripQuery.data ?? [], detailQuery.data)[0];
  const briefingKey =
    isCreating || detailQuery.isPending || briefingTripPending
      ? null
      : (briefingAnchor?.id ?? scheduleId);
  const briefingVersionsQuery = useBriefingVersions(briefingKey);
  const briefingDocsQuery = useDocumentList("briefing-sheet", briefingKey);

  const createMutation = useCreateSchedule();
  const updateMutation = useUpdateSchedule();
  const deleteMutation = useDeleteSchedule();
  const statusMutation = useChangeScheduleStatus();
  // ATD/ATA 단독 clear 전용 — actual-times endpoint 유지(다른 화면 재사용 대비).
  const timesMutation = useRecordActualTimes();
  // 운항 실적 통합 기록 — "시간 기록"·"엔진시각 기록" 버튼은 각각 독립된 pending 상태를 가져야 하므로
  // 훅을 두 번 호출해 인스턴스를 분리한다.
  const recordTimesMutation = useRecordOperation();
  const recordEngineMutation = useRecordOperation();
  const dispatchApprovalMutation = useSetDispatchApproval();
  const durationsQuery = useFlightDurations(isCreating ? null : scheduleId);
  const delayReasonMutation = useUpdateDelayReason();
  const divertMutation = useDivertSchedule();
  const fuelMutation = useUpdateFuel();
  const assignCrewMutation = useAssignCrew(scheduleId ?? "");
  const removeCrewMutation = useRemoveCrew(scheduleId ?? "");
  // 연결편 일괄 배정·해제 시 나머지 레그 캐시를 직접 무효화(mutation 훅은 현재 편만 커버).
  const qc = useQueryClient();
  const addPassengerMutation = useAddSchedulePassenger(scheduleId ?? "");
  const removePassengerMutation = useRemoveSchedulePassenger(
    scheduleId ?? ""
  );

  const [form, setForm] = React.useState<FormState>(emptyForm);

  // 노선 기본 연료 prefill — (출발, 도착) 페어당 1회만 적용하기 위한 ref.
  // 값 형식: "${departureHeliportId}__${arrivalHeliportId}" (이미 적용된 페어 기록).
  // scheduleId 가 바뀌면 null 로 리셋해 새 스케줄에서 다시 동작하게 한다.
  const appliedRouteRef = React.useRef<string | null>(null);
  const prevScheduleIdRef = React.useRef<string | null | undefined>(scheduleId);

  // scheduleId 전환 감지 → ref 리셋 (새 스케줄 진입 시 재적용 허용)
  if (prevScheduleIdRef.current !== scheduleId) {
    prevScheduleIdRef.current = scheduleId;
    appliedRouteRef.current = null;
  }

  // 노선 기본 연료 lookup — 출발·도착이 모두 채워졌을 때만 enabled (훅 내부 조건).
  const routeDefaultQuery = useRouteSegmentDefaultLookup(
    form.departureHeliportId,
    form.arrivalHeliportId,
  );

  // 노선 기본 연료 auto-fill effect
  // 가드:
  //   1. defaultFuelKg 가 양수일 때만 적용 (0 이나 미정의는 무시)
  //   2. form.departureFuel 이 0(미입력)일 때만 채움 — 이미 값이 있으면 절대 덮어쓰지 않음
  //   3. 같은 (출발, 도착) 페어는 1회만 적용 — 사용자가 0으로 지워도 재채움하지 않음 (의도 존중)
  //   4. 페어가 바뀌면 새로 적용 허용 (appliedRouteRef 키 불일치 → 재적용)
  React.useEffect(() => {
    const dep = form.departureHeliportId;
    const arr = form.arrivalHeliportId;
    const defaultFuel = routeDefaultQuery.data?.defaultFuelKg;

    if (!dep || !arr) return;
    if (typeof defaultFuel !== "number" || defaultFuel <= 0) return;

    const pairKey = `${dep}__${arr}`;
    if (appliedRouteRef.current === pairKey) return; // 이미 이 페어에 적용했음
    if (form.departureFuel !== 0) {
      // 값이 있는 경우: 적용 시도 자체를 기록해 이후 덮어쓰기 시도 차단
      appliedRouteRef.current = pairKey;
      return;
    }

    appliedRouteRef.current = pairKey;
    setForm((prev) => ({ ...prev, departureFuel: defaultFuel }));
  }, [
    form.departureHeliportId,
    form.arrivalHeliportId,
    form.departureFuel,
    routeDefaultQuery.data,
  ]);

  const [atd, setAtd] = React.useState("");
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const [ata, setAta] = React.useState("");
  const [engineOn, setEngineOn] = React.useState("");
  const [engineOff, setEngineOff] = React.useState("");
  const [dutyReportTime, setDutyReportTime] = React.useState("");
  const [briefingTime, setBriefingTime] = React.useState("");
  const dutyReportTouchedRef = React.useRef(false);
  const briefingTouchedRef = React.useRef(false);
  // 이착륙 수행자는 기장을 기본값으로 미리 채워 보여주되, 사용자가 직접 손댄 경우에만
  // 저장한다 — 확인 없이 들어간 기본값이 서버에 기록되지 않도록. (출두·브리핑과 동일 패턴)
  const takeoffByTouchedRef = React.useRef(false);
  const landingByTouchedRef = React.useRef(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [nextStatus, setNextStatus] = React.useState("PLANNED");
  const [cancelReason, setCancelReason] = React.useState("");
  // CANCELED 전이 시 사유 입력 다이얼로그. 기존 cancelReason 을 defaultValue 로 prefill.
  const [cancelReasonOpen, setCancelReasonOpen] = React.useState(false);
  // ATD/ATA 기록 직후 자동 status 전이 컨펌용. 사용자 OK 시 statusMutation 호출.
  // - ATA 신규 입력 → FINISHED (운항 종료)
  // - ATD 신규 입력 only → IN_FLIGHT (운항 시작)
  const [pendingStatusTransition, setPendingStatusTransition] = React.useState<{
    from: string;
    target: "IN_FLIGHT" | "FINISHED";
    trigger: "ATD" | "ATA" | "ATD/ATA";
  } | null>(null);

  const [activeTab, setActiveTab] = React.useState("basic");
  const tabsListRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const activeBtn = tabsListRef.current?.querySelector<HTMLElement>(
      '[data-state="active"]',
    );
    activeBtn?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [activeTab]);

  // sync 2026-04-28: ScheduleDetailResponse 가 ScheduleResponse 로 평탄화됨.
  const schedule = detailQuery.data as Schedule | undefined;

  React.useEffect(() => {
    if (isCreating) {
      setForm(emptyForm);
      setFormErrors({});
      setAtd("");
      setAta("");
      setEngineOn("");
      setEngineOff("");
      setDutyReportTime("");
      setBriefingTime("");
      dutyReportTouchedRef.current = false;
      takeoffByTouchedRef.current = false;
      landingByTouchedRef.current = false;
      briefingTouchedRef.current = false;
      setNextStatus("PLANNED");
      setCancelReason("");
      return;
    }
    // detail 또는 fallback 중 하나만 있어도 hydrate.
    const src = schedule ?? fallbackSchedule;
    if (src) {
      setFormErrors({});
      const fb = fallbackSchedule;
      // 이 편의 기장(role=C) 사번 — 이착륙 수행자 기본값으로 쓴다.
      const picEmployeeNo =
        (schedule?.crew ?? fb?.crew ?? []).find(
          (c) => (c.role ?? "").toUpperCase() === "C",
        )?.crewId ?? "";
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
        flightRule: schedule?.flightRule ?? fb?.flightRule ?? "",
        routeDescription:
          schedule?.routeDescription ?? fb?.routeDescription ?? "",
        memo: schedule?.memo ?? fb?.memo ?? "",
        passengerCount: schedule?.passengerCount ?? fb?.passengerCount ?? 0,
        delayReason: schedule?.delayReason ?? fb?.delayReason ?? "",
        departureFuel: schedule?.departureFuel ?? fb?.departureFuel ?? 0,
        arrivalFuel: schedule?.arrivalFuel ?? fb?.arrivalFuel ?? 0,
        fuelConsumed: schedule?.fuelConsumed ?? fb?.fuelConsumed ?? 0,
        // 기존 회항 값으로 prefill — divertedYn=true 인 스케줄 재편집 시 기존 값을 기본으로.
        divertArrivalHeliportId:
          (schedule?.divertedYn ? schedule.arrivalHeliportId : "") ??
          (fb?.divertedYn ? fb.arrivalHeliportId : "") ??
          "",
        divertReason: schedule?.divertReason ?? fb?.divertReason ?? "",
        // 이착륙 수행자 미기록이면 기장(role=C)을 기본값으로 채운다 — 대부분 기장이
        // 수행하므로 입력 부담을 줄인다. 저장된 값이 있으면 그것이 우선.
        takeoffBy: schedule?.takeoffBy ?? fb?.takeoffBy ?? picEmployeeNo,
        takeoffCount:
          (schedule?.takeoffCount ?? fb?.takeoffCount) != null
            ? String(schedule?.takeoffCount ?? fb?.takeoffCount)
            : "",
        landingBy: schedule?.landingBy ?? fb?.landingBy ?? picEmployeeNo,
        landingCount:
          (schedule?.landingCount ?? fb?.landingCount) != null
            ? String(schedule?.landingCount ?? fb?.landingCount)
            : "",
      });
      setAtd(formatLocalTime(schedule?.atd ?? fb?.atd));
      setAta(formatLocalTime(schedule?.ata ?? fb?.ata));
      setEngineOn(formatLocalTime(schedule?.engineOn ?? fb?.engineOn));
      setEngineOff(formatLocalTime(schedule?.engineOff ?? fb?.engineOff));
      dutyReportTouchedRef.current = false;
      takeoffByTouchedRef.current = false;
      landingByTouchedRef.current = false;
      briefingTouchedRef.current = false;
      const status = schedule?.status ?? fb?.status;
      const normalizedCurrent = status
        ? status.toUpperCase().replace(/-/g, "_")
        : "PLANNED";
      // 초기값은 현재 상태 — 사용자가 Select 에서 자유롭게 변경 가능.
      setNextStatus(normalizedCurrent);
      setCancelReason(schedule?.cancelReason ?? fb?.cancelReason ?? "");
    }
  }, [schedule, fallbackSchedule, isCreating]);

  // durationsQuery 에서 출두/브리핑 hydrate — touched 이면 덮어쓰지 않음.
  React.useEffect(() => {
    if (!dutyReportTouchedRef.current)
      setDutyReportTime(formatLocalTime(durationsQuery.data?.dutyReportTime));
    if (!briefingTouchedRef.current)
      setBriefingTime(formatLocalTime(durationsQuery.data?.briefingTime));
  }, [durationsQuery.data?.dutyReportTime, durationsQuery.data?.briefingTime]);

  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});

  const update = (partial: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...partial }));
    setFormErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(partial)) {
        delete next[key];
        // etd 변경 시 eta 에러도 제거 (순서 검증)
        if (key === "etd") delete next.eta;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // IN_FLIGHT / FINISHED / CANCELED 상태는 BE 가 PUT 을 거부함.
    // Save 버튼 클릭이 아닌 Enter 키 등 우발적 form submit 시 명확한 안내 제공.
    if (!isCreating) {
      const blockedStatuses = ["FINISHED", "CANCELED", "IN_FLIGHT"];
      if (blockedStatuses.includes(currentNormalizedStatus)) {
        // fuel 만 변경됐다면 전용 PATCH /fuel endpoint 사용 안내 (운항 탭 인라인 "연료 저장" 버튼).
        const fuelOnlyChanged =
          (form.departureFuel !== (schedule?.departureFuel ?? 0) ||
            form.arrivalFuel !== (schedule?.arrivalFuel ?? 0) ||
            form.fuelConsumed !== (schedule?.fuelConsumed ?? 0)) &&
          form.aircraftId === (schedule?.aircraftId ?? "") &&
          form.departureHeliportId === (schedule?.departureHeliportId ?? "") &&
          form.arrivalHeliportId === (schedule?.arrivalHeliportId ?? "") &&
          form.flightDate === (schedule?.flightDate ?? "") &&
          form.etd === formatLocalTime(schedule?.etd) &&
          form.eta === formatLocalTime(schedule?.eta) &&
          form.callsign === (schedule?.callsign ?? "") &&
          form.flightRule === (schedule?.flightRule ?? "") &&
          form.routeDescription === (schedule?.routeDescription ?? "") &&
          form.memo === (schedule?.memo ?? "");

        if (fuelOnlyChanged) {
          toast.warning(
            t({
              ko: `${currentNormalizedStatus} 상태의 연료는 운항 탭의 "연료 저장" 버튼으로 별도 저장하세요.`,
              en: `Save fuel in ${currentNormalizedStatus} status via the "Save Fuel" button in the Ops tab.`,
            }),
          );
        } else {
          toast.warning(
            t({
              ko: `${currentNormalizedStatus} 상태에서는 기본 정보를 수정할 수 없습니다. 상태 변경이 필요하면 운항 탭을 이용하세요.`,
              en: `Cannot edit basic info in ${currentNormalizedStatus} status. Use the Ops tab to change status.`,
            }),
          );
        }
        return;
      }
    }

    const parsed = scheduleSchema.safeParse({
      flightDate: form.flightDate,
      departureHeliportId: form.departureHeliportId,
      arrivalHeliportId: form.arrivalHeliportId,
      aircraftId: form.aircraftId,
      etd: form.etd || undefined,
      eta: form.eta || undefined,
      callsign: form.callsign,
      routeDescription: form.routeDescription,
      memo: form.memo,
      passengerCount: form.passengerCount,
    });
    if (!parsed.success) {
      setFormErrors(flattenIssues(parsed.error.issues));
      toast.error(
        t({ ko: "입력값을 확인해주세요.", en: "Please check your input." })
      );
      return;
    }
    setFormErrors({});

    try {
      if (isCreating) {
        const body: ScheduleRequest = {
          aircraftId: form.aircraftId,
          departureHeliportId: form.departureHeliportId,
          arrivalHeliportId: form.arrivalHeliportId,
          flightDate: form.flightDate,
          etd: parseLocalTime(form.etd),
          eta: parseLocalTime(form.eta),
          callsign: form.callsign || undefined,
          flightRule: form.flightRule || undefined,
          routeDescription: form.routeDescription || undefined,
          memo: form.memo || undefined,
          departureFuel: form.departureFuel || undefined,
          arrivalFuel: form.arrivalFuel || undefined,
          fuelConsumed: form.fuelConsumed || undefined,
        };
        console.info("[createSchedule] body", body);
        const created = await createMutation.mutateAsync(body);
        if (created.id) {
          toast.success(
            t({ ko: "스케줄이 생성되었습니다.", en: "Schedule created successfully." })
          );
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
          flightRule: form.flightRule || undefined,
          routeDescription: form.routeDescription || undefined,
          memo: form.memo || undefined,
          // 기존 예약 계약 연결 보존 — PUT 시 누락하면 BE 가 unlink 시도해 500 가능성.
          reservationContractId:
            schedule?.reservationContractId ??
            fallbackSchedule?.reservationContractId ??
            undefined,
          departureFuel: form.departureFuel || undefined,
          arrivalFuel: form.arrivalFuel || undefined,
          fuelConsumed: form.fuelConsumed || undefined,
        };
        console.info("[updateSchedule] body", {
          scheduleId,
          currentStatus: schedule?.status,
          currentAtd: schedule?.atd,
          currentAta: schedule?.ata,
          body,
        });
        await updateMutation.mutateAsync({ id: scheduleId, body });
        toast.success(
          t({ ko: "스케줄이 수정되었습니다.", en: "Schedule updated successfully." })
        );
        onSaved(scheduleId);
      }
    } catch (err) {
      console.error("[submitSchedule] failed", err);
      if (err instanceof ApiError) {
        console.error("[submitSchedule] BE response", {
          status: err.status,
          message: err.message,
          body: err.body,
        });
      }
    }
  };

  const handleDelete = () => {
    if (!scheduleId) return;
    setDeleteOpen(true);
  };

  const [isExporting, setIsExporting] = React.useState(false);
  const [jsonOpen, setJsonOpen] = React.useState(false);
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
        t({ ko: "운항 문서를 내보냈습니다.", en: "Operation document exported." })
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

  // FE 사전 가드 없음 — 모든 6개 status 옵션을 항상 표시. 상태 전이 룰은 BE 가 강제.
  const allowedNextStatuses = Object.keys(SCHEDULE_STATUS);
  const currentNormalizedStatus = schedule?.status
    ? schedule.status.toUpperCase().replace(/-/g, "_")
    : "PLANNED";
  // CONFIRMED 인데 운항 준비 항목(승무원·FPL·W&B·브리핑·승객)이 비어 있으면 탭 제목에 경고.
  const isConfirmed = currentNormalizedStatus === "CONFIRMED";
  // 실제 시간 기준 "출발 미기록(ETD 경과)" 경고 — 60초 tick 으로 자동 갱신.
  const now = useNow();
  const overdueSrc = schedule ?? fallbackSchedule;
  const departureOverdue = overdueSrc
    ? isDepartureOverdue(overdueSrc, now)
    : false;
  const arrivalOverdue = overdueSrc ? isArrivalOverdue(overdueSrc, now) : false;
  const displayedSelectValue = allowedNextStatuses.includes(nextStatus)
    ? nextStatus
    : currentNormalizedStatus;

  const handleChangeStatus = async () => {
    if (!scheduleId) return;
    const target = displayedSelectValue;
    // CANCELED 전이는 사유 입력 다이얼로그를 경유. 기존 사유는 defaultValue 로 prefill.
    if (target === "CANCELED") {
      setCancelReasonOpen(true);
      return;
    }
    // 그 외 상태 전이 룰은 BE 가 강제. BE 거부 시 apiClient 가 toast.error 자동 표시.
    try {
      await statusMutation.mutateAsync({
        id: scheduleId,
        body: { status: target },
      });
      toast.success(
        t({
          ko: `상태가 ${target} 로 변경되었습니다.`,
          en: `Status changed to ${target}.`,
        })
      );
    } catch (err) {
      console.error("[changeStatus] failed", {
        scheduleId,
        from: currentNormalizedStatus,
        to: target,
        error: err,
      });
    }
  };

  // CANCELED 전이 확정 — 다이얼로그에서 입력한 사유로 status mutation 호출.
  const handleConfirmCancel = async (reason: string) => {
    if (!scheduleId) return;
    const trimmed = reason.trim();
    try {
      await statusMutation.mutateAsync({
        id: scheduleId,
        body: { status: "CANCELED", cancelReason: trimmed },
      });
      toast.success(
        t({
          ko: "상태가 CANCELED 로 변경되었습니다.",
          en: "Status changed to CANCELED.",
        })
      );
    } catch (err) {
      console.error("[changeStatus] failed", {
        scheduleId,
        from: currentNormalizedStatus,
        to: "CANCELED",
        cancelReason: trimmed,
        error: err,
      });
    }
  };

  const aircraftsQuery = useAircraftList({});
  // 퇴역(RETIRED) 기체는 신규 배정에서 제외. 단 이미 이 스케줄에 배정된 기체는 유지(편집 호환).
  const aircrafts = excludeRetiredAircraft(
    (aircraftsQuery.data ?? []).filter(
      (a): a is NonNullable<typeof a> & { registrationNo: string } =>
        typeof a.registrationNo === "string" && a.registrationNo.length > 0
    ),
    form.aircraftId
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
  // 사번 → 승무원 이름. ScheduleCrew 에는 crewName 이 없어 Ops 탭 이착륙 수행자 표시에 쓴다.
  const crewNameByEmployeeNo: Record<string, string> = {};
  for (const c of crewList) {
    if (c.crewName) crewNameByEmployeeNo[c.employeeNo] = c.crewName;
  }
  const passengerListQuery = usePassengerList({});
  const passengerList = (passengerListQuery.data ?? []).filter(
    (p): p is NonNullable<typeof p> & { id: string } =>
      typeof p.id === "string" && p.id.length > 0
  );

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const crews = crewsQuery.data ?? [];
  const passengers = passengersQuery.data ?? [];

  // 이미 배정된 탑승객은 후보에서 제외 (중복 추가 방지)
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

  const handleRecordTimes = async () => {
    if (!scheduleId) return;

    // ATA 는 ATD 이전일 수 없음 — 둘 다 입력된 경우 HH:MM 문자열 비교로 가드.
    if (atd && ata && ata < atd) {
      toast.error(
        t({
          ko: "도착 시각(ATA)은 출발 시각(ATD)보다 빠를 수 없습니다.",
          en: "Arrival time (ATA) cannot be earlier than departure time (ATD).",
        })
      );
      return;
    }

    // 신규 입력 여부 — 자동 status 전이 컨펌 대상 판단
    const oldAtd = formatLocalTime(schedule?.atd);
    const oldAta = formatLocalTime(schedule?.ata);
    const atdJustSet = !oldAtd && Boolean(atd);
    const ataJustSet = !oldAta && Boolean(ata);

    // 작업 2 (옵션 B): dirty 추적 — 변경된 필드만 mutation body 에 포함.
    // 변경되지 않은 필드는 전송하지 않아 실수로 덮어쓰는 것을 방지.
    // 이착륙 수행자·횟수도 같은 버튼으로 저장(BE: SCH_033/034, 운항관리사 허가는 정정에만 필요).
    const atdDirty = atd !== oldAtd;
    const ataDirty = ata !== oldAta;
    const savedTakeoffBy = schedule?.takeoffBy ?? "";
    const savedTakeoffCount =
      schedule?.takeoffCount != null ? String(schedule.takeoffCount) : "";
    const savedLandingBy = schedule?.landingBy ?? "";
    const savedLandingCount =
      schedule?.landingCount != null ? String(schedule.landingCount) : "";

    const mutationBody: OperationPatchRequest = {};
    if (atdDirty) mutationBody.atd = parseLocalTime(atd);
    if (ataDirty) mutationBody.ata = parseLocalTime(ata);
    if (takeoffByTouchedRef.current && form.takeoffBy !== savedTakeoffBy)
      mutationBody.takeoffBy = form.takeoffBy || null;
    if (form.takeoffCount !== savedTakeoffCount)
      mutationBody.takeoffCount = form.takeoffCount
        ? Number(form.takeoffCount)
        : null;
    if (landingByTouchedRef.current && form.landingBy !== savedLandingBy)
      mutationBody.landingBy = form.landingBy || null;
    if (form.landingCount !== savedLandingCount)
      mutationBody.landingCount = form.landingCount
        ? Number(form.landingCount)
        : null;

    // FE 사전 가드 없음 — BE 거부 시 apiClient 가 toast.error 자동 표시.
    await recordTimesMutation.mutateAsync({
      id: scheduleId,
      body: mutationBody,
    });

    toast.success(
      t({ ko: "운항 시간이 기록되었습니다.", en: "Flight times recorded." })
    );

    // 자동 status 전이 컨펌 — ATA 신규는 FINISHED, ATD 단독 신규는 IN_FLIGHT.
    // 둘 다 신규면 FINISHED 한 번에 (사용자가 ATD/ATA 한꺼번에 사후 입력하는 케이스).
    let target: "IN_FLIGHT" | "FINISHED" | null = null;
    let trigger: "ATD" | "ATA" | "ATD/ATA" | null = null;
    if (atdJustSet && ataJustSet) {
      target = "FINISHED";
      trigger = "ATD/ATA";
    } else if (ataJustSet) {
      target = "FINISHED";
      trigger = "ATA";
    } else if (atdJustSet) {
      target = "IN_FLIGHT";
      trigger = "ATD";
    }

    if (target && trigger && target !== currentNormalizedStatus) {
      setPendingStatusTransition({
        from: currentNormalizedStatus,
        target,
        trigger,
      });
    }
  };

  // ATD/ATA 개별 clear — BE 에 명시적 null 전송. local state 도 함께 비워 즉시 반영.
  // 저장된 값이 있을 때만 의미가 있어 UI 측에서 savedAtd/savedAta 존재 시에만 버튼 노출.
  const handleClearAtd = async () => {
    if (!scheduleId) return;
    await timesMutation.mutateAsync({
      id: scheduleId,
      body: { atd: null },
    });
    setAtd("");
    toast.success(t({ ko: "ATD가 삭제되었습니다.", en: "ATD cleared." }));
  };

  const handleClearAta = async () => {
    if (!scheduleId) return;
    await timesMutation.mutateAsync({
      id: scheduleId,
      body: { ata: null },
    });
    setAta("");
    toast.success(t({ ko: "ATA가 삭제되었습니다.", en: "ATA cleared." }));
  };

  // 지연 사유 즉시 저장 — 전용 endpoint PATCH /schedules/{id}/delayreason 사용.
  // IN_FLIGHT/FINISHED/CANCELED 에서도 동작 (일반 PUT 차단 우회). body 의 null 은 미변경 의미라
  // delayReason 값이 비어있을 때는 빈 문자열을 전송해 명시적으로 비우는 의미로 사용.
  const handleSaveDelayReason = async () => {
    if (!scheduleId) return;
    await delayReasonMutation.mutateAsync({
      id: scheduleId,
      body: { delayReason: form.delayReason },
    });
    toast.success(
      t({ ko: "지연 사유가 저장되었습니다.", en: "Delay reason saved." })
    );
  };

  // 회항 즉시 저장 — 전용 endpoint PATCH /schedules/{id}/divert. 상태 제한 없음.
  // arrivalHeliportId + divertReason 모두 필수. 빈 값이면 toast.error 로 안내.
  const handleSaveDivert = async () => {
    if (!scheduleId) return;
    if (!form.divertArrivalHeliportId || !form.divertReason.trim()) {
      toast.error(
        t({
          ko: "변경 도착 헬리포트와 회항 사유를 모두 입력해 주세요.",
          en: "Please enter both alternate heliport and divert reason.",
        })
      );
      return;
    }
    // 원 도착지 보존(임시방편) — 첫 회항 시에만 현재(원) 도착지를 사유 앞에 자동 기록.
    // 재편집(divertedYn=true)이면 arrivalHeliportId 가 이미 회항지라 prepend 하지 않는다(중복 가드).
    // 정식 해법은 BE 의 originalArrivalHeliportId 컬럼 신설(추후 구조화 전환).
    const userReason = form.divertReason.trim();
    const original = schedule?.arrivalHeliportId ?? "";
    const alreadyHasOrigin = ["원 도착지", "Original dest"].some((m) =>
      userReason.includes(m),
    );
    const finalReason =
      !schedule?.divertedYn && original && !alreadyHasOrigin
        ? t({
            ko: `원 도착지: ${original} → ${userReason}`,
            en: `Original dest: ${original} → ${userReason}`,
          })
        : userReason;
    await divertMutation.mutateAsync({
      id: scheduleId,
      body: {
        arrivalHeliportId: form.divertArrivalHeliportId,
        divertReason: finalReason,
      },
    });
    toast.success(
      t({ ko: "회항 정보가 저장되었습니다.", en: "Divert information saved." })
    );
  };

  // 회항 dirty 추적 — BE 저장값과 다를 때만 인라인 "회항 저장" 버튼 활성화.
  // divertedYn=true 인 경우 BE 도착 헬리포트가 이미 변경된 상태이므로, 현재 arrivalHeliportId 와 비교.
  const savedDivertHeliportId = schedule?.divertedYn
    ? schedule.arrivalHeliportId ?? ""
    : "";
  const savedDivertReason = schedule?.divertReason ?? "";
  const divertChanged =
    form.divertArrivalHeliportId !== savedDivertHeliportId ||
    form.divertReason !== savedDivertReason;

  // 연료 dirty 추적 — BE 저장값과 다를 때만 인라인 "연료 저장" 버튼 활성화.
  const fuelChanged =
    form.departureFuel !== (schedule?.departureFuel ?? 0) ||
    form.arrivalFuel !== (schedule?.arrivalFuel ?? 0) ||
    form.fuelConsumed !== (schedule?.fuelConsumed ?? 0);

  // 연료 즉시 저장 — 전용 endpoint PATCH /schedules/{id}/fuel 사용.
  // 3 필드 모두 nullable, null = 미변경. 변경된 필드만 body 에 포함해 우발적 덮어쓰기 방지.
  // IN_FLIGHT/FINISHED/CANCELED 에서도 동작 (일반 PUT 차단 우회).
  const handleSaveFuel = async () => {
    if (!scheduleId) return;
    const body: import("@/services/schedule").FuelRequest = {};
    if (form.departureFuel !== (schedule?.departureFuel ?? 0))
      body.departureFuel = form.departureFuel;
    if (form.arrivalFuel !== (schedule?.arrivalFuel ?? 0))
      body.arrivalFuel = form.arrivalFuel;
    if (form.fuelConsumed !== (schedule?.fuelConsumed ?? 0))
      body.fuelConsumed = form.fuelConsumed;
    await fuelMutation.mutateAsync({ id: scheduleId, body });
    toast.success(
      t({ ko: "연료량이 저장되었습니다.", en: "Fuel saved." })
    );
  };

  // 엔진시동/정지 입력 시 출두(−1h)·브리핑(+30m) 미리보기 자동 채움 (사용자가 직접 만지지 않은 경우).
  // 엔진시동/정지 자체의 기본값(ATD/ATA)은 TimePickerHybrid 의 baseValue 로 처리(schedule-ops-tab).
  const handleEngineOnChange = (v: string) => {
    setEngineOn(v);
    if (!dutyReportTouchedRef.current)
      setDutyReportTime(v ? minutesToTimeStr(timeToMinutes(v) - 60) : "");
  };
  const handleEngineOffChange = (v: string) => {
    setEngineOff(v);
    if (!briefingTouchedRef.current)
      setBriefingTime(v ? minutesToTimeStr(timeToMinutes(v) + 30) : "");
  };
  const handleDutyReportTimeChange = (v: string) => {
    dutyReportTouchedRef.current = true;
    setDutyReportTime(v);
  };
  const handleBriefingTimeChange = (v: string) => {
    briefingTouchedRef.current = true;
    setBriefingTime(v);
  };

  const handleRecordEngineTime = async () => {
    if (!scheduleId) return;

    if (engineOn && engineOff && engineOff < engineOn) {
      toast.error(
        t({
          ko: "엔진 정지 시각은 시동 시각보다 빠를 수 없습니다.",
          en: "Engine Off cannot be earlier than Engine On.",
        })
      );
      return;
    }

    const savedOn = formatLocalTime(schedule?.engineOn);
    const savedOff = formatLocalTime(schedule?.engineOff);
    const savedDuty = formatLocalTime(durationsQuery.data?.dutyReportTime);
    const savedBrief = formatLocalTime(durationsQuery.data?.briefingTime);

    // 엔진시각(engineOn/engineOff)과 출두/브리핑을 /operation 한 번의 PATCH 로 통합 반영.
    // 출두·브리핑이 dirty 가 아니면(=운영자 override 없음) 키 자체를 생략해 BE 가 engineOn/Off 로부터
    // 자동 산출한 기본값을 그대로 채택하게 한다 — 기존 "engineTime 먼저 → report-briefing 나중" 순서
    // 트릭과 동일한 의도를, 한 요청 안에서 두 값을 함께 실어 보내는 방식으로 대체(경합 자체가 사라짐).
    const body: OperationPatchRequest = {};
    if (engineOn !== savedOn) body.engineOn = engineOn ? parseLocalTime(engineOn) : null;
    if (engineOff !== savedOff) body.engineOff = engineOff ? parseLocalTime(engineOff) : null;
    if (dutyReportTime !== savedDuty)
      body.dutyReportTime = dutyReportTime ? parseLocalTime(dutyReportTime) : null;
    if (briefingTime !== savedBrief)
      body.briefingTime = briefingTime ? parseLocalTime(briefingTime) : null;

    await recordEngineMutation.mutateAsync({ id: scheduleId, body });

    toast.success(t({ ko: "엔진 시각이 기록되었습니다.", en: "Engine times recorded." }));
    dutyReportTouchedRef.current = false;
    briefingTouchedRef.current = false;
  };

  const engineChanged =
    engineOn !== formatLocalTime(schedule?.engineOn) ||
    engineOff !== formatLocalTime(schedule?.engineOff) ||
    dutyReportTime !== formatLocalTime(durationsQuery.data?.dutyReportTime) ||
    briefingTime !== formatLocalTime(durationsQuery.data?.briefingTime);

  // 운항관리사 허가/철회 — PATCH /operational-schedules/{id}/dispatch-approval.
  // 활성/비활성 판정은 Ops 탭이 담당(ATD·ATA 저장 여부, 엔진시각 저장 여부).
  const handleSetDispatchApproval = async (approved: boolean) => {
    if (!scheduleId) return;
    await dispatchApprovalMutation.mutateAsync({ id: scheduleId, approved });
    toast.success(
      approved
        ? t({ ko: "운항관리사 허가가 승인되었습니다.", en: "Dispatch approval granted." })
        : t({ ko: "운항관리사 허가가 철회되었습니다.", en: "Dispatch approval withdrawn." })
    );
  };

  // 자동 status 전이 컨펌 — 사용자 OK 시 statusMutation 호출. BE 룰 위반 시 BE 토스트.
  const handleConfirmStatusTransition = async () => {
    if (!pendingStatusTransition || !scheduleId) return;
    const { target } = pendingStatusTransition;
    try {
      await statusMutation.mutateAsync({
        id: scheduleId,
        body: { status: target },
      });
      toast.success(
        t({
          ko: `상태가 ${target} 로 변경되었습니다.`,
          en: `Status changed to ${target}.`,
        })
      );
    } catch (err) {
      console.error("[autoStatusTransition] failed", {
        scheduleId,
        from: pendingStatusTransition.from,
        to: target,
        trigger: pendingStatusTransition.trigger,
        error: err,
      });
    } finally {
      setPendingStatusTransition(null);
    }
  };

  // 연결편 일괄 적용 — 현재 편은 mutation(캐시 무효화 포함)으로 먼저 처리하고,
  // 나머지 레그는 BE 에 일괄 endpoint 가 없어 단건 fan-out 한다. 레그마다 좌석 점유 상황이
  // 달라 일부만 실패(409)하는 것이 정상 시나리오라 allSettled 로 부분 성공을 허용한다.
  const invalidateLegs = (legIds: string[]) => {
    for (const id of legIds) {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
    }
    qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
  };

  // failedLabels — 실패한 구간의 표시 라벨(구간 순번+경로). legLabels 미전달/미매칭 시 legId 로 대체.
  const toastLegResult = (
    ok: number,
    fail: number,
    mode: "assign" | "remove",
    failedLabels: string[] = [],
    /** 이미 같은 상태라 호출을 건너뛴 구간 수 — 실패가 아니므로 성공 문구에 덧붙인다. */
    skipped = 0,
  ) => {
    const skippedText =
      skipped > 0
        ? t({
            ko: ` (${skipped}개 구간은 이미 반영되어 있어 건너뜀)`,
            en: ` (${skipped} legs already up to date, skipped)`,
          })
        : "";
    if (fail === 0) {
      toast.success(
        mode === "assign"
          ? t({
              ko: `연결편 ${ok}개 구간에 승무원이 배정되었습니다.${skippedText}`,
              en: `Crew assigned to ${ok} connected legs.${skippedText}`,
            })
          : t({
              ko: `연결편 ${ok}개 구간에서 승무원이 해제되었습니다.${skippedText}`,
              en: `Crew unassigned from ${ok} connected legs.${skippedText}`,
            }),
      );
      return;
    }
    const detail = failedLabels.length > 0 ? ` (${failedLabels.join(", ")})` : "";
    toast.warning(
      mode === "assign"
        ? t({
            ko: `${ok}개 구간 배정 · ${fail}개 구간 실패${detail}`,
            en: `${ok} legs assigned · ${fail} failed${detail}`,
          })
        : t({
            ko: `${ok}개 구간 해제 · ${fail}개 구간 실패${detail}`,
            en: `${ok} legs unassigned · ${fail} failed${detail}`,
          }),
    );
  };

  const handleAssignCrew = async (
    body: CrewAssignRequest,
    legIds?: string[],
    legLabels?: Record<string, string>,
    /** 탭이 "이미 배정되어 있어" 대상에서 뺀 구간 수 — 실패가 아니라 건너뜀으로 표기한다. */
    skipped = 0,
  ) => {
    // 현재 편 먼저 — 여기서 실패하면 throw 되어 탭이 409 등을 처리하고 나머지는 건드리지 않는다.
    await assignCrewMutation.mutateAsync(body);
    // legIds 는 탭이 "이미 같은 승무원이 배정된 구간" 을 걸러낸 뒤 넘긴다(skipped 로 별도 전달).
    // 걸러내지 않고 보내면 BE 가 중복(SCH_013/014)으로 거부해 "실패" 로 집계되는데,
    // 실제로는 원하는 상태에 이미 도달해 있어 오해를 부른다.
    const others = (legIds ?? []).filter((id) => id !== scheduleId);
    if (others.length === 0) {
      toast.success(
        skipped > 0
          ? t({
              ko: `승무원이 배정되었습니다. (${skipped}개 구간은 이미 배정되어 있어 건너뜀)`,
              en: `Crew member assigned. (${skipped} legs already assigned, skipped)`,
            })
          : t({ ko: "승무원이 배정되었습니다.", en: "Crew member assigned." }),
      );
      return;
    }
    const results = await Promise.allSettled(
      others.map((id) => assignCrew(id, body, { skipErrorToast: true })),
    );
    const failedIds = others.filter((_, i) => results[i]?.status === "rejected");
    invalidateLegs(others);
    toastLegResult(
      others.length - failedIds.length + 1,
      failedIds.length,
      "assign",
      failedIds.map((id) => legLabels?.[id] ?? id),
      skipped,
    );
  };

  const handleRemoveCrew = async (
    crewId: string,
    legIds?: string[],
    legLabels?: Record<string, string>,
  ) => {
    await removeCrewMutation.mutateAsync(crewId);
    const others = (legIds ?? []).filter((id) => id !== scheduleId);
    if (others.length === 0) {
      toast.success(t({ ko: "승무원이 해제되었습니다.", en: "Crew member unassigned." }));
      return;
    }
    const results = await Promise.allSettled(
      others.map((id) => removeCrew(id, crewId, { skipErrorToast: true })),
    );
    const failedIds = others.filter((_, i) => results[i]?.status === "rejected");
    invalidateLegs(others);
    toastLegResult(
      others.length - failedIds.length + 1,
      failedIds.length,
      "remove",
      failedIds.map((id) => legLabels?.[id] ?? id),
    );
  };

  const handleAddPassenger = async (body: PassengerAddRequest) => {
    await addPassengerMutation.mutateAsync(body);
  };

  const handleRemovePassenger = async (passengerId: string) => {
    await removePassengerMutation.mutateAsync(passengerId);
    toast.success(t({ ko: "탑승객이 제거되었습니다.", en: "Passenger removed." }));
  };

  const handleUpdatePassenger = async (body: PassengerAddRequest) => {
    try {
      await removePassengerMutation.mutateAsync(body.passengerId);
      await addPassengerMutation.mutateAsync(body);
      toast.success(
        t({ ko: "탑승객 정보가 수정되었습니다.", en: "Passenger updated." }),
      );
    } catch {
      toast.error(
        t({
          ko: "탑승객 수정에 실패했습니다.",
          en: "Failed to update passenger.",
        }),
      );
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 개발자용 JSON viewer — scheduleNo 클릭 시 schedule 객체 raw JSON 표시 */}
      <Dialog open={jsonOpen} onOpenChange={setJsonOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-6">
              <span className="font-mono text-sm">
                {schedule?.scheduleNo ?? scheduleId ?? "-"}
                <span className="ml-2 text-xs text-muted-foreground font-normal">
                  (Schedule JSON)
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!schedule) return;
                  navigator.clipboard.writeText(
                    JSON.stringify(schedule, null, 2)
                  );
                  toast.success(t({ ko: "복사됨", en: "Copied" }));
                }}
              >
                {t({ ko: "복사", en: "Copy" })}
              </Button>
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] w-full rounded-md border bg-muted/30">
            <pre className="p-3 text-xs font-mono whitespace-pre-wrap break-all">
              {schedule ? JSON.stringify(schedule, null, 2) : "-"}
            </pre>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* CANCELED 전이 시 취소 사유 입력 다이얼로그. 기존 사유를 prefill, 사유 필수. */}
      <PromptDialog
        open={cancelReasonOpen}
        onOpenChange={setCancelReasonOpen}
        title={t({ ko: "스케줄 취소", en: "Cancel Schedule" })}
        description={t({
          ko: "이 스케줄을 취소합니다. 취소 사유를 입력해 주세요.",
          en: "Cancel this schedule. Please enter a reason.",
        })}
        label={t({ ko: "취소 사유", en: "Cancel reason" })}
        placeholder={t({
          ko: "예) 고객 요청, 기체 정비, 기상 …",
          en: "e.g. customer request, maintenance, weather …",
        })}
        defaultValue={cancelReason}
        required
        confirmText={t({ ko: "스케줄 취소", en: "Cancel schedule" })}
        cancelText={t({ ko: "닫기", en: "Close" })}
        onConfirm={handleConfirmCancel}
      />

      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t({ ko: "스케줄 삭제", en: "Delete Schedule" })}
        description={t({
          ko: "이 스케줄을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
          en: "Are you sure you want to delete this schedule? This action cannot be undone.",
        })}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          if (!scheduleId) return;
          await deleteMutation.mutateAsync(scheduleId);
          toast.success(
            t({ ko: "스케줄이 삭제되었습니다.", en: "Schedule deleted successfully." })
          );
          onDeleted();
        }}
      />

      {/* ATD/ATA 기록 직후 자동 status 전이 컨펌 다이얼로그.
          사용자가 OK 누르면 statusMutation 실행, Cancel 누르면 status 변경 안 함. */}
      <ConfirmationModal
        open={pendingStatusTransition !== null}
        onOpenChange={(open) => {
          if (!open) setPendingStatusTransition(null);
        }}
        title={t({
          ko: "스케줄 상태 변경 확인",
          en: "Confirm Status Change",
        })}
        description={
          pendingStatusTransition ? (
            <span className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">
                {t({
                  ko: `${pendingStatusTransition.trigger} 가 기록되었습니다. 스케줄 상태를 변경하시겠습니까?`,
                  en: `${pendingStatusTransition.trigger} recorded. Change schedule status?`,
                })}
              </span>
              <span className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge
                  config={SCHEDULE_STATUS}
                  value={pendingStatusTransition.from}
                />
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-none" />
                <StatusBadge
                  config={SCHEDULE_STATUS}
                  value={pendingStatusTransition.target}
                />
              </span>
            </span>
          ) : (
            ""
          )
        }
        type="info"
        confirmText={t({ ko: "상태 변경", en: "Change Status" })}
        cancelText={t({ ko: "변경 안 함", en: "Skip" })}
        onConfirm={handleConfirmStatusTransition}
      />

      <div className="flex-none flex flex-col gap-2 border-b border-border p-4">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary flex-none" />
            {isCreating
              ? t({ ko: "신규 스케줄", en: "New Schedule" })
              : t({ ko: "스케줄 수정", en: "Edit Schedule" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? (
              "Create a new flight schedule"
            ) : schedule ? (
              <button
                type="button"
                onClick={() => setJsonOpen(true)}
                className="font-mono hover:text-foreground hover:underline underline-offset-2 transition-colors cursor-pointer"
                title={t({ ko: "JSON 보기 (개발자용)", en: "View JSON (dev)" })}
              >
                {schedule.scheduleNo ?? "-"}
              </button>
            ) : (
              "-"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* 상태 변경 — Ops 탭에서 헤더로 이동. 현재 상태 → Select → (CANCELED 시 사유) → 적용 버튼. */}
          {!isCreating && scheduleId && (
            <div className="flex items-center gap-2 min-w-0">
              <StatusBadge
                config={SCHEDULE_STATUS}
                value={currentNormalizedStatus}
              />
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground flex-none" />
              <Select value={displayedSelectValue} onValueChange={setNextStatus}>
                <SelectTrigger
                  className="h-9 w-[130px] text-sm"
                  data-testid="schedule-status-select"
                >
                  <StatusBadge
                    config={SCHEDULE_STATUS}
                    value={displayedSelectValue}
                  />
                </SelectTrigger>
                <SelectContent>
                  {allowedNextStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      <StatusBadge config={SCHEDULE_STATUS} value={s} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                onClick={handleChangeStatus}
                disabled={statusMutation.isPending}
                data-testid="change-status-button"
                title={
                  statusMutation.isPending
                    ? t({ ko: "처리 중…", en: "Processing…" })
                    : undefined
                }
              >
                {t({ ko: "상태 적용", en: "Apply Status" })}
              </Button>
            </div>
          )}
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
              disabled={deleteMutation.isPending || !canWrite("schedule")}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
        </div>
        {!isCreating && detailQuery.data ? (
          <div
            className="flex items-center gap-1.5 w-full min-w-0 flex-nowrap overflow-x-auto scrollbar-thin-themed pb-1"
            data-testid="schedule-doc-status"
          >
            {departureOverdue && (
              <Badge
                variant="outline"
                className="text-xs h-5 inline-flex items-center gap-1 shrink-0 whitespace-nowrap bg-destructive/10 text-destructive border-destructive/30 dark:bg-destructive/20 dark:text-destructive dark:border-destructive/40"
                data-testid="schedule-departure-overdue-badge"
                title={t({
                  ko: "ETD가 지났지만 ATD가 입력되지 않았습니다.",
                  en: "ETD has passed but ATD is not entered.",
                })}
              >
                <AlertTriangle className="h-3 w-3" />
                {t({ ko: "출발 미기록 (ETD 경과)", en: "Departure overdue" })}
              </Badge>
            )}
            {arrivalOverdue && (
              <Badge
                variant="outline"
                className="text-xs h-5 inline-flex items-center gap-1 shrink-0 whitespace-nowrap bg-destructive/10 text-destructive border-destructive/30 dark:bg-destructive/20 dark:text-destructive dark:border-destructive/40"
                data-testid="schedule-arrival-overdue-badge"
                title={t({
                  ko: "ETA가 지났지만 ATA가 입력되지 않았습니다.",
                  en: "ETA has passed but ATA is not entered.",
                })}
              >
                <AlertTriangle className="h-3 w-3" />
                {t({ ko: "도착 미기록 (ETA 경과)", en: "Arrival overdue" })}
              </Badge>
            )}
            {(
              [
                { label: "FPL", done: !!detailQuery.data.fplId },
                { label: "W&B", done: !!detailQuery.data.wbId },
                // 브리핑은 연결편 1편째에만 저장된다 — 2편째 이후에서 자기 것만 보면
                // 브리핑이 있는데도 미작성으로 뜬다(:1527 경고 배지와 같은 기준).
                {
                  label: "Briefing",
                  done: !!(briefingAnchor ?? detailQuery.data).briefingSheetId,
                },
              ] as const
            ).map((d) => (
              <Badge
                key={d.label}
                variant="outline"
                className={cn(
                  "text-xs h-5 shrink-0",
                  d.done
                    ? "bg-success/10 text-success border-success/20" // 문서 완료 → success
                    : "bg-muted text-muted-foreground border-border"
                )}
                title={d.done ? `${d.label} 준비 완료` : `${d.label} 미준비`}
              >
                {d.label}
              </Badge>
            ))}
            {schedule?.divertedYn === true && (
              <Badge
                variant="outline"
                className="text-xs h-5 inline-flex items-center gap-1 shrink-0 bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30"
                data-testid="schedule-diverted-badge"
                title={
                  schedule.divertReason
                    ? t({
                        ko: `회항 사유: ${schedule.divertReason}`,
                        en: `Divert reason: ${schedule.divertReason}`,
                      })
                    : t({ ko: "회항 처리됨", en: "Diverted" })
                }
              >
                <Navigation className="h-3 w-3" />
                {t({ ko: "회항", en: "Diverted" })}
              </Badge>
            )}
            {schedule?.reservationContractId ? (
              <Link
                href={`/charter-reservation?id=${encodeURIComponent(schedule.reservationContractId)}`}
                className="inline-flex items-center gap-1 border bg-muted/40 hover:bg-muted text-xs h-5 px-1.5 rounded-md transition-colors text-foreground shrink-0"
                data-testid="schedule-contract-link"
                title={t({ ko: "계약 상세로 이동", en: "Open contract details" })}
              >
                <FileText className="h-3 w-3" />
                <span className="font-mono">{schedule.reservationContractId}</span>
              </Link>
            ) : null}
            {scheduleId ? (
              <Link
                href={`/fleet-schedule?schedule=${encodeURIComponent(scheduleId)}`}
                className="inline-flex items-center gap-1 border bg-muted/40 hover:bg-muted text-xs h-5 px-1.5 rounded-md transition-colors text-foreground shrink-0"
                data-testid="schedule-fleet-timeline-link"
                title={t({
                  ko: "기단 타임라인에서 보기",
                  en: "View in Fleet Timeline",
                })}
              >
                <BarChartHorizontal className="h-3 w-3" />
                <span>{t({ ko: "타임라인", en: "Timeline" })}</span>
              </Link>
            ) : null}
          </div>
        ) : null}
        {/* 취소 사유 — 상태 전이 다이얼로그에서만 입력받고 저장 후엔 볼 곳이 없어
            헤더에 상시 노출. 전용 endpoint 가 없어 read-only. */}
        {currentNormalizedStatus === "CANCELED" && schedule?.cancelReason ? (
          <div
            className="flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/5 p-2 text-sm"
            data-testid="schedule-cancel-reason-banner"
          >
            <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 flex-none" />
            <p className="text-destructive min-w-0">
              <span className="font-semibold">
                {t({ ko: "취소 사유: ", en: "Cancellation: " })}
              </span>
              {schedule.cancelReason}
            </p>
          </div>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="basic"
          onValueChange={setActiveTab}
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          {/* data-demo-region: 시연 흐름 바(Shift+D)가 "운항 문서 자동 생성" 배지로
              이 탭 바(FPL·OFP·W&B·브리핑 포함)만 좁게 지목한다. */}
          <div
            className="px-4 mt-4 mb-4 flex-none min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:h-0 md:[scrollbar-width:thin] md:[&::-webkit-scrollbar]:h-1.5 md:[&::-webkit-scrollbar-thumb]:rounded-full md:[&::-webkit-scrollbar-thumb]:bg-border"
            data-demo-region="schedule-documents"
          >
            <TabsList
              ref={tabsListRef}
              className="flex w-max min-w-full gap-1 [&>button]:grow [&>button]:shrink-0"
            >
              <TabsTrigger value="basic">
                {t({ ko: "기본", en: "Basic" })}
              </TabsTrigger>
              {/* data-demo-region: 시연 흐름 바(Shift+D)의 "입력 이력" 배지가
                  이 탭을 지목한다 — 이착륙·엔진 시각 이력이 이 안에 있다. */}
              <TabsTrigger value="ops" data-demo-region="schedule-ops-tab">
                {t({ ko: "운항", en: "Ops" })}
                {(departureOverdue || arrivalOverdue) && (
                  <TabAlert
                    tone="warn"
                    label={
                      departureOverdue
                        ? t({
                            ko: "ETD 경과, ATD 미기록",
                            en: "ETD passed, ATD not recorded",
                          })
                        : t({
                            ko: "ETA 경과, ATA 미기록",
                            en: "ETA passed, ATA not recorded",
                          })
                    }
                  />
                )}
              </TabsTrigger>
              <TabsTrigger value="crew">
                {t({ ko: "승무원", en: "Crew" })} ({crews.length})
                {isConfirmed && crews.length === 0 && (
                  <TabAlert
                    tone="warn"
                    label={t({
                      ko: "확정 스케줄에 승무원 미배정",
                      en: "No crew on confirmed schedule",
                    })}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger value="pax">
                {t({ ko: "승객", en: "PAX" })} ({passengers.length})
                {isConfirmed && passengers.length === 0 && (
                  <TabAlert
                    tone="muted"
                    label={t({
                      ko: "확정 스케줄에 승객 미등록",
                      en: "No passengers on confirmed schedule",
                    })}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger value="fpl" disabled={isCreating}>
                {t({ ko: "FPL", en: "FPL" })} (
                {fplVersionsQuery.data?.length ?? 0} /{" "}
                {fplFilesQuery.data?.length ?? 0})
                {isConfirmed && !schedule?.fplId && (
                  <TabAlert
                    tone="warn"
                    label={t({
                      ko: "확정 스케줄에 FPL 미작성",
                      en: "No FPL on confirmed schedule",
                    })}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger value="ofp" disabled={isCreating}>
                {t({ ko: "OFP", en: "OFP" })}
              </TabsTrigger>
              <TabsTrigger value="wb" disabled={isCreating}>
                {t({ ko: "W&B", en: "W&B" })} (
                {wbVersionsQuery.data?.length ?? 0} /{" "}
                {wbFilesQuery.data?.length ?? 0})
                {isConfirmed && !schedule?.wbId && (
                  <TabAlert
                    tone="warn"
                    label={t({
                      ko: "확정 스케줄에 W&B 미작성",
                      en: "No W&B on confirmed schedule",
                    })}
                  />
                )}
              </TabsTrigger>
              <TabsTrigger value="briefing" disabled={isCreating}>
                {t({ ko: "브리핑", en: "Briefing" })} (
                {briefingVersionsQuery.data?.length ?? 0} /{" "}
                {briefingDocsQuery.data?.length ?? 0})
                {/* 연결편이면 브리핑은 1편째에만 저장되므로 앵커 레그의 작성 여부로 판정 */}
                {isConfirmed &&
                  briefingKey &&
                  !(briefingAnchor ?? schedule)?.briefingSheetId && (
                    <TabAlert
                      tone="warn"
                      label={t({
                        ko: "확정 스케줄에 브리핑 미작성",
                        en: "No briefing on confirmed schedule",
                      })}
                    />
                  )}
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <ScheduleBasicTab
                  form={form}
                  onUpdate={update}
                  aircrafts={aircrafts}
                  heliports={heliports}
                  isAircraftsPending={aircraftsQuery.isPending}
                  isHeliportsPending={heliportsQuery.isPending}
                  errors={formErrors}
                />

                <ScheduleOpsTab
                  isCreating={isCreating}
                  scheduleId={scheduleId ?? undefined}
                  tripId={schedule?.tripId}
                  legSequence={schedule?.legSequence}
                  isTerminalLeg={schedule?.isTerminalLeg}
                  atd={atd}
                  ata={ata}
                  onAtdChange={setAtd}
                  onAtaChange={setAta}
                  currentNormalizedStatus={currentNormalizedStatus}
                  departureOverdue={departureOverdue}
                  arrivalOverdue={arrivalOverdue}
                  savedAtd={formatLocalTime(schedule?.atd)}
                  savedAta={formatLocalTime(schedule?.ata)}
                  scheduledEtd={formatLocalTime(schedule?.etd)}
                  scheduledEta={formatLocalTime(schedule?.eta)}
                  onRecordTimes={handleRecordTimes}
                  onClearAtd={handleClearAtd}
                  onClearAta={handleClearAta}
                  isTimesPending={
                    timesMutation.isPending || recordTimesMutation.isPending
                  }
                  takeoffBy={form.takeoffBy}
                  takeoffCount={form.takeoffCount}
                  onTakeoffByChange={(v) => {
                    takeoffByTouchedRef.current = true;
                    update({ takeoffBy: v });
                  }}
                  onTakeoffCountChange={(v) => update({ takeoffCount: v })}
                  landingBy={form.landingBy}
                  landingCount={form.landingCount}
                  onLandingByChange={(v) => {
                    landingByTouchedRef.current = true;
                    update({ landingBy: v });
                  }}
                  onLandingCountChange={(v) => update({ landingCount: v })}
                  savedTakeoffBy={schedule?.takeoffBy ?? ""}
                  defaultPerformerBy={
                    (schedule?.crew ?? []).find(
                      (c) => (c.role ?? "").toUpperCase() === "C",
                    )?.crewId ?? ""
                  }
                  savedTakeoffCount={
                    schedule?.takeoffCount != null
                      ? String(schedule.takeoffCount)
                      : ""
                  }
                  savedLandingBy={schedule?.landingBy ?? ""}
                  savedLandingCount={
                    schedule?.landingCount != null
                      ? String(schedule.landingCount)
                      : ""
                  }
                  crews={crews}
                  // ScheduleCrew.crewName 은 BE 가 안 내려주므로 크루 마스터에서 이름을 조인한다
                  // (승무원 탭이 쓰는 방식과 동일). 없으면 사번만 표시된다.
                  crewNameByEmployeeNo={crewNameByEmployeeNo}
                  isCrewsPending={crewsQuery.isPending}
                  dispatchApproved={schedule?.dispatchApproved}
                  dispatchApprovedAt={schedule?.dispatchApprovedAt}
                  dispatchApprovedBy={schedule?.dispatchApprovedBy}
                  onSetDispatchApproval={handleSetDispatchApproval}
                  isDispatchApprovalPending={dispatchApprovalMutation.isPending}
                  delayReason={form.delayReason}
                  onDelayReasonChange={(v) => update({ delayReason: v })}
                  showDelayReason={
                    schedule?.delayYn === true ||
                    Boolean(schedule?.delayReason) ||
                    Boolean(form.delayReason)
                  }
                  delayReasonChanged={
                    form.delayReason !== (schedule?.delayReason ?? "")
                  }
                  onSaveDelayReason={handleSaveDelayReason}
                  isDelayReasonSaving={delayReasonMutation.isPending}
                  cancelReason={schedule?.cancelReason ?? ""}
                  departureFuel={form.departureFuel}
                  arrivalFuel={form.arrivalFuel}
                  fuelConsumed={form.fuelConsumed}
                  // departure/arrival 변경 시 consumed 도 max(0, dep - arr) 로 자동 동기화.
                  // arrival 은 departure 를 넘지 못함 — dep > 0 일 때만 clamp (dep 미입력 시엔 arr 자유 입력 허용).
                  // 사용자가 fuelConsumed 를 수동으로 다른 값으로 바꿔도, 다음 dep/arr 변경 시 다시 자동 계산값으로 덮어씀.
                  onDepartureFuelChange={(v) => {
                    const dep = v;
                    const arr =
                      dep > 0 && form.arrivalFuel > dep ? dep : form.arrivalFuel;
                    update({
                      departureFuel: dep,
                      arrivalFuel: arr,
                      fuelConsumed: Math.max(0, dep - arr),
                    });
                  }}
                  onArrivalFuelChange={(v) => {
                    const dep = form.departureFuel;
                    const arr = dep > 0 ? Math.min(v, dep) : v;
                    update({
                      arrivalFuel: arr,
                      fuelConsumed: dep > 0 ? Math.max(0, dep - arr) : 0,
                    });
                  }}
                  onFuelConsumedChange={(v) => update({ fuelConsumed: v })}
                  fuelChanged={fuelChanged}
                  onSaveFuel={handleSaveFuel}
                  isFuelSaving={fuelMutation.isPending}
                  divertArrivalHeliportId={form.divertArrivalHeliportId}
                  onDivertArrivalHeliportIdChange={(v) =>
                    update({ divertArrivalHeliportId: v })
                  }
                  divertReason={form.divertReason}
                  onDivertReasonChange={(v) => update({ divertReason: v })}
                  divertChanged={divertChanged}
                  onSaveDivert={handleSaveDivert}
                  isDivertSaving={divertMutation.isPending}
                  heliports={heliports}
                  isHeliportsPending={heliportsQuery.isPending}
                  engineOn={engineOn}
                  engineOff={engineOff}
                  onEngineOnChange={handleEngineOnChange}
                  onEngineOffChange={handleEngineOffChange}
                  savedEngineOn={formatLocalTime(schedule?.engineOn)}
                  savedEngineOff={formatLocalTime(schedule?.engineOff)}
                  dutyReportTime={dutyReportTime}
                  briefingTime={briefingTime}
                  onDutyReportTimeChange={handleDutyReportTimeChange}
                  onBriefingTimeChange={handleBriefingTimeChange}
                  onRecordEngineTime={handleRecordEngineTime}
                  isEnginePending={recordEngineMutation.isPending}
                  engineChanged={engineChanged}
                  durations={
                    durationsQuery.data
                      ? {
                          flightDurationMin: durationsQuery.data.flightDurationMin,
                          crewFlightDurationMin: durationsQuery.data.crewFlightDurationMin,
                          flightDutyDurationMin: durationsQuery.data.flightDutyDurationMin,
                          dutyDurationMin: durationsQuery.data.dutyDurationMin,
                          dutyReportTime: formatLocalTime(durationsQuery.data.dutyReportTime),
                          engineOn: formatLocalTime(durationsQuery.data.engineOn),
                          atd: formatLocalTime(durationsQuery.data.atd),
                          ata: formatLocalTime(durationsQuery.data.ata),
                          engineOff: formatLocalTime(durationsQuery.data.engineOff),
                          briefingTime: formatLocalTime(durationsQuery.data.briefingTime),
                        }
                      : undefined
                  }
                />

                <ScheduleCrewTab
                  isCreating={isCreating}
                  crews={crews}
                  crewList={crewList}
                  isCrewListPending={crewListQuery.isPending}
                  onAssign={handleAssignCrew}
                  onRemove={handleRemoveCrew}
                  isAssignPending={assignCrewMutation.isPending}
                  isConfirmed={isConfirmed}
                  schedule={isCreating ? null : (schedule ?? null)}
                />

                <SchedulePaxTab
                  isCreating={isCreating}
                  scheduleId={scheduleId}
                  passengers={passengers}
                  availablePassengers={availablePassengers}
                  passengerList={passengerList}
                  isPassengerListPending={passengerListQuery.isPending}
                  onAdd={handleAddPassenger}
                  onRemove={handleRemovePassenger}
                  isAddPending={addPassengerMutation.isPending}
                  onUpdate={handleUpdatePassenger}
                  isUpdatePending={
                    addPassengerMutation.isPending ||
                    removePassengerMutation.isPending
                  }
                  crews={crews}
                  crewList={crewList}
                  flightSummary={{
                    scheduleNo: schedule?.scheduleNo,
                    aircraftId: schedule?.aircraftId,
                    flightDate: schedule?.flightDate,
                    departureHeliportId: schedule?.departureHeliportId,
                    arrivalHeliportId: schedule?.arrivalHeliportId,
                    etd: formatLocalTime(schedule?.etd),
                    eta: formatLocalTime(schedule?.eta),
                    // 다구간 통합 메일 발송 후보 판정 축
                    tripId: schedule?.tripId,
                    reservationContractId: schedule?.reservationContractId,
                  }}
                />

                <TabsContent value="fpl" className="mt-0">
                  {scheduleId ? (
                    // key={scheduleId} — 스케줄 전환 시 FplTab 전체를 강제 remount.
                    <ScheduleFplTab key={scheduleId} scheduleId={scheduleId} />
                  ) : (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t({
                        ko: "스케줄 저장 후 FPL을 작성할 수 있습니다.",
                        en: "FPL is available after saving the schedule.",
                      })}
                    </p>
                  )}
                </TabsContent>

                <TabsContent value="ofp" className="mt-0">
                  {scheduleId ? (
                    <ScheduleOfpTab key={scheduleId} scheduleId={scheduleId} />
                  ) : (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t({
                        ko: "스케줄 저장 후 OFP를 작성할 수 있습니다.",
                        en: "OFP is available after saving the schedule.",
                      })}
                    </p>
                  )}
                </TabsContent>

                <TabsContent value="wb" className="mt-0">
                  {scheduleId ? (
                    <ScheduleWbTab
                      scheduleId={scheduleId}
                      flightDate={form.flightDate || schedule?.flightDate || undefined}
                      etd={formatLocalTime(schedule?.etd) || form.etd || undefined}
                    />
                  ) : (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t({
                        ko: "스케줄 저장 후 W&B를 작성할 수 있습니다.",
                        en: "W&B is available after saving the schedule.",
                      })}
                    </p>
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
            {(() => {
              // BE `delayMinutes` 는 자정 wrap 시 modulo 1440 버그가 있어 FE 직접 계산.
              // 출발·도착 지연 중 절대값이 큰 쪽을 대표값으로 표시.
              const depDelay = computeDelay(schedule?.etd, schedule?.atd);
              const arrDelay = computeDelay(schedule?.eta, schedule?.ata);
              const candidates = [depDelay, arrDelay].filter(
                (d): d is number => d !== null
              );
              if (candidates.length === 0) return null;
              const worst = candidates.reduce((m, d) =>
                Math.abs(d) > Math.abs(m) ? d : m
              );
              if (isOnTime(worst)) {
                return (
                  <span className="text-success">
                    {t({ ko: "정시", en: "On time" })}
                  </span>
                );
              }
              if (worst > ON_TIME_THRESHOLD_MIN) {
                return (
                  <span className="text-warning"> {/* 지연 → warning */}
                    {t({ ko: "지연", en: "Delayed" })} +{worst}m
                  </span>
                );
              }
              return (
                <span className="text-success">
                  {t({ ko: "조기", en: "Early" })} {worst}m
                </span>
              );
            })()}
          </div>
          <div className="flex items-center gap-2">
            <Separator orientation="vertical" className="h-6" />
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              {t(L.cancel)}
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !canWrite("schedule")}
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

// CONFIRMED 스케줄의 운항 준비 미비 탭 제목 경고 아이콘.
// tone="warn"(노랑)=필수 운항 항목, tone="muted"(약한 톤)=PAX 등 선택 항목.
function TabAlert({ tone, label }: { tone: "warn" | "muted"; label: string }) {
  return (
    <AlertTriangle
      className={cn(
        "ml-1 h-3.5 w-3.5 shrink-0",
        tone === "warn"
          ? "text-warning"           // 탭 경고 아이콘 → warning
          : "text-muted-foreground"
      )}
      aria-label={label}
    />
  );
}
