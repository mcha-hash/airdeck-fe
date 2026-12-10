"use client";

import type { MessageKey, Msg } from "@/lib/i18n";
import * as React from "react";
import {
  FileText,
  FilePlus2,
  Loader2,
  Save,
  Settings2,
  PlaneTakeoff,
  Route,
  PlaneLanding,
  Info,
  ClipboardList,
  Fuel,
  Wand2,
  Download,
  Trash2,
  History,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { FormGrid } from "@/components/common/form-grid";
import { useLanguage } from "@/components/layout/language-provider";
import {
  type Flightplan,
  type FlightplanRequest,
  useUpsertFlightplan,
  useFlightplanVersions,
} from "@/services/flightplan";
import { useHeliportList } from "@/services/heliport";
import { useAircraftList, excludeRetiredAircraft } from "@/services/aircraft";
import {
  formatLocalTime,
  parseLocalTime,
  useScheduleDetail,
  useScheduleList,
} from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import { useWeightBalance } from "@/services/weight-balance";
import {
  useFileMetadataByEntity,
  useUploadFileMetadata,
  useDeleteFileMetadata,
  getFileDownloadUrl,
} from "@/services/file-metadata";
import { useFlightplanDraftStore } from "@/store/use-flightplan-draft-store";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "@/components/ui/custom/time-picker-hybrid";
import {
  FLIGHT_RULES_OPTIONS,
  FLIGHT_TYPE_OPTIONS,
  type FlightplanCodeOption,
} from "@/lib/flightplan-options";
import type { FlightplanPdfDocumentProps } from "@/components/schedule/flightplan-pdf-document";
import { safePdfFilename } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { FLIGHTPLAN_DEFAULTS } from "@/lib/flightplan-defaults";
import {
  fplUnitHint,
  buildAtsFplParts,
  eetFromEtdEta,
  kstTimeToUtc,
  type AtsFplInput,
  type AtsFplLeg,
} from "@/lib/flightplan-icao";
import { findCrewBySeat } from "@/lib/crew-seat";
import {
  deriveFromSchedule,
  deriveFromAircraft,
  derivePilotInCommand,
  deriveFromWeightBalance,
  hasPicAssigned,
  currentFlightOverride,
} from "@/lib/flightplan-derive";
import { PreviousFlightplanPicker } from "@/components/schedule/previous-flightplan-picker";
import { L } from "@/lib/i18n/common";

// file-metadata entityType: BE 합의 후 정식 enum 으로 이전 권장.
const FPL_FILE_ENTITY_TYPE = "FPL";

// ICAO ATS 전문은 IA-5/ASCII 전용 — 한글 등 비ASCII 는 전문 본문에 들어가면 안 되고,
// PDF 본문 폰트(Courier)에도 글리프가 없어 깨진다. 지점 설명·조종사명은 ASCII 일 때만 사용한다.
const isAscii = (s: string): boolean => /^[\x20-\x7E]*$/.test(s);

// BE FPL 응답을 FlightplanRequest 형태로 변환.
// - audit/서버 전용 필드 제거
// - null/undefined/"" 값도 함께 제거 → spread 합성 시 FLIGHTPLAN_DEFAULTS 가 살아남도록
//   (BE 가 flightRules: null 로 echo 해도 default "V" 가 유지되어야 함)
// 컴포넌트 외부 순수 함수 — React Compiler 의존배열 규칙 준수.
const AUDIT_KEYS = new Set([
  "id",
  "scheduleId",
  "fplNo",
  "filedBy",
  "filedAt",
  "approvalNo",
  "createdAt",
  "updatedAt",
]);
function toFlightplanRequest(
  beData: Record<string, unknown>,
): FlightplanRequest {
  return Object.fromEntries(
    Object.entries(beData).filter(
      ([k, v]) =>
        !AUDIT_KEYS.has(k) && v !== null && v !== undefined && v !== "",
    ),
  ) as FlightplanRequest;
}

interface Props {
  scheduleId: string;
  readOnly?: boolean;
  /** 특정 version 의 FPL 데이터 조회 (Detail 패널 readOnly 진입용). 생략 시 최신. */
  version?: number;
}

type LangMap = Msg;

// ICAO Doc 4444 Appendix 2 비행계획서 양식 — 섹션별 그룹.
// 항공기 유형/WTC·탑재장비(Equipment) 는 항공기 마스터에서 derive 되므로 폼 미포함.
// 연료 세부 분해(takeoff/enroute/reserve/...) 는 ICAO 표준 외 운항 부가 항목.
const SECTIONS: Array<{
  title: LangMap;
  icon: React.ElementType;
  fields: Array<{
    key: keyof FlightplanRequest;
    label: LangMap;
    /** 코드형 예시는 문자열 그대로, 언어별 예시(인명·평문)는 { key } 로 번역. */
    placeholder?: string | Exclude<Msg, string>;
    multiline?: boolean;
    type?: "number";
    span?: 1 | 2;
    mono?: boolean;
    options?: readonly FlightplanCodeOption[];
    /** 헬리포트 마스터 기반 SearchableCombobox 렌더링. */
    aerodrome?: boolean;
    /** 항공기 마스터 기반 SearchableCombobox 렌더링. */
    aircraft?: boolean;
    /** DatePickerHybrid 렌더링 (YYYY-MM-DD). */
    date?: boolean;
    /** TimePickerHybrid 렌더링 (HH:mm:ss ↔ HH:mm 변환). */
    time?: boolean;
    /** EET 등 HHmm duration 입력 — 스타일 가이드 표준 컴포넌트 없음, text Input 으로 유지하되 mono. */
    duration?: boolean;
    /** ICAO 인코딩 값(N0165/A025) 디코딩 단위 힌트 — 입력 하단에 kt/ft + 변환값 표기. */
    unitHint?: "speed" | "level";
    /** 읽기전용 파생 필드 — 값을 스케줄(basic 탭 flightRule)에서 미러링, 편집 불가. */
    derived?: boolean;
  }>;
}> = [
  {
    title: { key: "schedule.schedule-fpl-tab.title" },
    icon: Settings2,
    fields: [
      {
        key: "flightRules",
        label: { key: "schedule.schedule-fpl-tab.label" },
        options: FLIGHT_RULES_OPTIONS,
        derived: true,
      },
      {
        key: "flightType",
        label: { key: "schedule.schedule-fpl-tab.label_2" },
        options: FLIGHT_TYPE_OPTIONS,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_2" },
    icon: PlaneTakeoff,
    fields: [
      {
        key: "departureAerodrome",
        label: { key: "schedule.schedule-fpl-tab.label_3" },
        placeholder: "RKSS",
        mono: true,
        aerodrome: true,
      },
      {
        key: "departureTime",
        label: { key: "schedule.schedule-fpl-tab.label_4" },
        time: true,
      },
      {
        key: "departureAlternate",
        label: { key: "schedule.schedule-fpl-tab.label_5" },
        placeholder: "RKSI",
        mono: true,
        aerodrome: true,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_3" },
    icon: Route,
    fields: [
      {
        key: "cruisingSpeed",
        label: { key: "schedule.schedule-fpl-tab.label_6" },
        placeholder: "N0165",
        mono: true,
        unitHint: "speed",
      },
      {
        key: "cruisingLevel",
        label: { key: "schedule.schedule-fpl-tab.label_7" },
        placeholder: "A025",
        mono: true,
        unitHint: "level",
      },
      {
        key: "route",
        label: { key: "schedule.schedule-fpl-tab.label_8" },
        placeholder: "DCT",
        multiline: true,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_4" },
    icon: PlaneLanding,
    fields: [
      {
        key: "destinationAerodrome",
        label: { key: "schedule.schedule-fpl-tab.label_9" },
        placeholder: "RKPC",
        mono: true,
        aerodrome: true,
      },
      {
        key: "totalEet",
        label: { key: "schedule.schedule-fpl-tab.label_10" },
        placeholder: "0130",
        mono: true,
        duration: true,
      },
      {
        key: "alternateAerodrome",
        label: { key: "schedule.schedule-fpl-tab.label_11" },
        placeholder: "RKPK",
        mono: true,
        aerodrome: true,
      },
      {
        key: "secondAlternate",
        label: { key: "schedule.schedule-fpl-tab.label_12" },
        placeholder: "RKTU",
        mono: true,
        aerodrome: true,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_5" },
    icon: Info,
    fields: [
      {
        key: "dof",
        label: { key: "schedule.schedule-fpl-tab.label_13" },
        date: true,
      },
      {
        key: "operator",
        label: { key: "schedule.schedule-fpl-tab.label_14" },
        placeholder: "AIRDECK",
      },
      {
        key: "regMark",
        label: { key: "schedule.schedule-fpl-tab.label_15" },
        mono: true,
        aircraft: true,
      },
      {
        key: "selcalCode",
        label: { key: "schedule.schedule-fpl-tab.label_16" },
        placeholder: "ABCD",
        mono: true,
      },
      {
        key: "otherInfo",
        label: { key: "schedule.schedule-fpl-tab.label_17" },
        placeholder: "SPOT NBR / GIMP KOREAN OC RAMP\nOP:08 PAX FLT",
        multiline: true,
        span: 2,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_6" },
    icon: ClipboardList,
    fields: [
      {
        key: "endurance",
        label: { key: "schedule.schedule-fpl-tab.label_18" },
        placeholder: "0300",
        mono: true,
      },
      {
        key: "personsOnBoard",
        label: { key: "schedule.schedule-fpl-tab.label_19" },
        type: "number",
      },
      {
        key: "emergencyEquipment",
        label: { key: "schedule.schedule-fpl-tab.label_20" },
        placeholder: "R/VE S/J",
        mono: true,
      },
      {
        key: "pilotInCommand",
        label: { key: "schedule.schedule-fpl-tab.label_21" },
        placeholder: { key: "schedule.schedule-fpl-tab.pilotInCommandPlaceholder" },
      },
      {
        key: "sarTime",
        label: { key: "schedule.schedule-fpl-tab.label_22" },
        placeholder: "0030",
        mono: true,
      },
      {
        key: "remarks",
        label: { key: "schedule.schedule-fpl-tab.label_23" },
        placeholder: { key: "schedule.schedule-fpl-tab.remarksPlaceholder" },
        multiline: true,
        span: 2,
      },
      {
        key: "supplementaryInfo",
        label: { key: "schedule.schedule-fpl-tab.label_24" },
        placeholder: { key: "schedule.schedule-fpl-tab.supplementaryInfoPlaceholder" },
        multiline: true,
        span: 2,
      },
    ],
  },
  {
    title: { key: "schedule.schedule-fpl-tab.title_7" },
    icon: Fuel,
    fields: [
      {
        key: "takeoffFuel",
        label: { key: "schedule.schedule-fpl-tab.label_25" },
        placeholder: "800",
        type: "number",
      },
      {
        key: "enrouteFuel",
        label: { key: "schedule.schedule-fpl-tab.label_26" },
        placeholder: "600",
        type: "number",
      },
      {
        key: "reserveFuel",
        label: { key: "schedule.schedule-fpl-tab.label_27" },
        placeholder: "200",
        type: "number",
      },
      {
        key: "finalReserveFuel",
        label: { key: "schedule.schedule-fpl-tab.label_28" },
        placeholder: "100",
        type: "number",
      },
      {
        key: "diversionFuel",
        label: { key: "schedule.schedule-fpl-tab.label_29" },
        placeholder: "80",
        type: "number",
      },
    ],
  },
];

export function ScheduleFplTab({
  scheduleId,
  readOnly = false,
  version,
}: Props) {
  const { t, lang } = useLanguage();

  // PDF 미리보기 통합 다이얼로그 — open 만 부모가 추적, 나머지는 PdfPreviewDialog 내부에서.
  const [previewOpen, setPreviewOpen] = React.useState(false);

  // 사용자가 이력에서 명시적으로 선택한 version (없으면 versionProp 또는 최신)
  const [selectedVersion, setSelectedVersion] = React.useState<
    number | undefined
  >(version);

  // 외부 version prop 이 바뀌면 (다른 PDF 카드로 진입 등) 동기화
  React.useEffect(() => {
    setSelectedVersion(version);
  }, [version]);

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

  // 자동 채우기 source — schedule / crew master / W&B. 캐시 공유로 추가 비용 최소.
  const scheduleQuery = useScheduleDetail(scheduleId);
  const sched = scheduleQuery.data;
  // ATS 전문 모드용 트립(OFP) 연결편 레그 수집 — tripId 있으면 그 날 같은 트립 스케줄 전체 조회.
  // tripId 없으면(단일 레그) 결과 미사용.
  const dayLegsQuery = useScheduleList(
    sched?.tripId && sched?.flightDate
      ? { startDate: sched.flightDate, endDate: sched.flightDate, aircraftId: sched.aircraftId }
      : {},
  );
  const crewListQuery = useCrewList({});
  // W&B 는 handleAutofill / handleCreate 의 derive source 전용.
  // readOnly 컨텍스트(documentation detail panel)에서는 두 핸들러가 호출되지 않으므로 fetch 불필요.
  const wbQuery = useWeightBalance(readOnly ? undefined : scheduleId);

  const upsertMutation = useUpsertFlightplan(scheduleId);

  // FPL 데이터 버전 이력 — GET /api/v1/flightplans/{scheduleId}/versions (BE 최신순).
  // versions 배열이 모든 버전의 전체 FPL 데이터를 포함하므로 단건 조회 불필요.
  const versionsQuery = useFlightplanVersions(scheduleId);

  // BE 가 version DESC 정렬을 보장하지만 안전망 차원에서 클라이언트에서도 정렬.
  // BE 가 version 필드를 0 또는 undefined 로 반환하는 경우(배열 길이와 실제값 불일치 버그 근원)
  // — 배열 길이 기반으로 1-indexed version 을 클라이언트에서 재부여한다.
  // BE 가 최신순(DESC) 으로 정렬해서 보내므로 index 0 = 최신, index N-1 = 최초.
  // 모든 row 의 version 이 올바른(>0) 경우에만 sort 로 정렬, 그렇지 않으면 BE 순서 그대로 유지.
  const sortedVersions = React.useMemo(() => {
    const arr = versionsQuery.data ?? [];
    if (arr.length === 0) return [];

    const allValid = arr.every(
      (r) => typeof r.version === "number" && r.version > 0,
    );

    if (allValid) {
      // 정상 케이스: version 값으로 DESC 정렬
      return [...arr].sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    }

    // BE 가 version 을 0 또는 undefined 로 반환 — 배열 순서(BE 최신순)를 신뢰하고
    // index 기반으로 version 을 재부여. arr[0] 이 최신 → version = arr.length, arr[N-1] = 1.
    return arr.map((r, i) => ({
      ...r,
      version: arr.length - i,
    }));
  }, [versionsQuery.data]);

  // effectiveVersion: 사용자 선택 → version prop → 최신 순으로 derived. effect 없이 단순 파생.
  // selectedVersion=0 / versionProp=0 같은 invalid 값은 무시 — Radix Select 의 어떤 path 가
  // 0 을 set 하는 회귀가 발견되어 (대상 source 미확정), 안전 fallback 으로 latest 추적.
  const latestVersion = sortedVersions[0]?.version;
  const validSelected =
    typeof selectedVersion === "number" && selectedVersion > 0
      ? selectedVersion
      : undefined;
  const validVersionProp =
    typeof version === "number" && version > 0 ? version : undefined;
  const effectiveVersion = validSelected ?? validVersionProp ?? latestVersion;

  // 선택된 version 의 FPL row — hydration 소스.
  const selectedFplRow = React.useMemo(() => {
    if (effectiveVersion === undefined) return undefined;
    return sortedVersions.find((r) => r.version === effectiveVersion);
  }, [sortedVersions, effectiveVersion]);

  // zustand draft — BE hydrate 이후 로컬 편집 상태 관리에 계속 활용.
  const draftStore = useFlightplanDraftStore();

  // PDF 첨부 — documents entityType="FPL", entityId=scheduleId.
  const filesQuery = useFileMetadataByEntity(FPL_FILE_ENTITY_TYPE, scheduleId);
  const uploadMutation = useUploadFileMetadata(
    FPL_FILE_ENTITY_TYPE,
    scheduleId,
  );
  const deleteFileMutation = useDeleteFileMetadata(
    FPL_FILE_ENTITY_TYPE,
    scheduleId,
  );

  const [form, setForm] = React.useState<FlightplanRequest>({});
  // 사용자가 폼을 편집 중인지 여부 — true 이면 BE refetch 가 form 을 덮지 않음.
  const [dirty, setDirty] = React.useState(false);
  // BE hydration 완료 여부 — true 가 된 후에만 폼 섹션 마운트.
  // Select 가 빈 값으로 마운트되어 Radix 내부 state 에 캐싱되는 race condition 방지.
  const [formHydrated, setFormHydrated] = React.useState(false);

  // hydration effect 에서 form 최신 값을 dep 없이 참조하기 위한 ref —
  // form 을 dep 에 넣으면 사용자 타이핑마다 effect 재실행되어 성능 문제 발생.
  const formRef = React.useRef<FlightplanRequest>(form);
  React.useEffect(() => {
    formRef.current = form;
  });

  // 명시적 version 전환 플래그 — dirty 가드를 우회하고 새 데이터로 hydrate 해야 하는 경우.
  // 사용자가 handleVersionClick 으로 선택한 version 값을 저장; hydration 후 null 로 초기화.
  const versionSwitchRef = React.useRef<number | null>(null);

  // scheduleId 변경 시 form·dirty·formHydrated 즉시 리셋 —
  // 이전 스케줄의 데이터/편집 상태가 새 스케줄에 누수되지 않도록 보장.
  // version 전환은 handleVersionClick 이 직접 form/formHydrated 를 리셋하므로
  // effectiveVersion 을 dep 에서 제거 — save 후 latestVersion 변경으로 인한 의도치 않은 리셋 방지.
  React.useEffect(() => {
    setForm({});
    setDirty(false);
    setFormHydrated(false);
    versionSwitchRef.current = null;
  }, [scheduleId]);

  // BE 데이터 변경 시 form 재-hydrate.
  // dirty 상태(사용자 편집 중)이면 BE 데이터로 덮지 않음.
  // 단, 명시적 version 전환(versionSwitchRef) 인 경우에는 dirty 가드를 우회.
  React.useEffect(() => {
    if (versionsQuery.isPending) return;
    // 명시적 version 전환 — dirty 가드 우회 (편집 미적용 상태)
    const isVersionSwitch = versionSwitchRef.current !== null;
    if (dirty && !isVersionSwitch) return;

    // BE 가 echo 하지 않는 표준값(Flight Rules/Type 등) 은 defaults 로 자동 보완.
    // PIC 는 BE 스냅샷보다 schedule.crew 의 현재 배정을 우선 — crew 변경 시 즉시 반영.
    // 단, historical view 컨텍스트에서는 해당 version 의 스냅샷 PIC 을 그대로 표시.
    //
    // isHistoricalView 의 두 조건은 *둘 다* live overlay 부적절한 케이스이므로 OR 결합:
    //   1) readOnly === true : documentation/fpl detail panel 진입 — 과거 문서 조회 컨텍스트.
    //      최신 version 이라도 historical snapshot 그대로 보여야 함 (편집 흐름 아님).
    //   2) effectiveVersion !== latestVersion : 편집 컨텍스트의 구버전 조회 — 사용자가
    //      이력 콤보박스에서 과거 version 선택. 현재 schedule.crew 로 덮어쓰면 안 됨.
    // 둘 중 하나라도 true 면 liveCrewOverlay 비활성화. 조건 수정 시 양쪽 시나리오 모두 검증 필수.
    const isHistoricalView =
      readOnly ||
      (effectiveVersion !== undefined && effectiveVersion !== latestVersion);
    // 편집 컨텍스트(최신·비 readOnly)에서 PIC·비행규칙을 스케줄(basic 탭)에서 live 미러.
    // 비행규칙은 읽기전용 파생 필드라 항상 schedule.flightRule 을 정본으로 덮는다.
    const liveOverlay: Partial<FlightplanRequest> = isHistoricalView
      ? {}
      : {
          ...derivePilotInCommand(scheduleQuery.data?.crew, crewListQuery.data),
          ...(scheduleQuery.data?.flightRule
            ? { flightRules: scheduleQuery.data.flightRule }
            : {}),
        };

    if (selectedFplRow) {
      setForm({
        ...FLIGHTPLAN_DEFAULTS,
        ...toFlightplanRequest(selectedFplRow as Record<string, unknown>),
        ...liveOverlay,
      });
    } else if (versionsQuery.isFetching && Object.keys(formRef.current).length > 0) {
      // save 직후 refetch 진행 중인데 새 row 가 아직 캐시에 없는 race window —
      // 폼이 이미 채워져 있으면 빈 폼으로 깜박이지 않도록 보류.
      return;
    } else if (
      sortedVersions.length > 0 &&
      Object.keys(formRef.current).length > 0
    ) {
      // versions 캐시는 비어있지 않은데 effectiveVersion 매칭 실패 — 일시적 race
      // (invalidate 직후 캐시 동기화 사이의 짧은 사이클). 폼이 채워져 있으면 보존.
      // 다음 사이클에서 selectedFplRow 가 결정되면 정상 hydrate.
      return;
    } else {
      // 진정한 빈 상태(versions 없음) — 빈 폼.
      setForm({});
    }
    // 명시적 version 전환 완료 — 플래그 해제
    versionSwitchRef.current = null;
    // hydration 완료 플래그 — 이후 폼 섹션 마운트 허용.
    setFormHydrated(true);
  }, [
    versionsQuery.dataUpdatedAt,
    versionsQuery.isPending,
    versionsQuery.isFetching,
    selectedFplRow,
    dirty,
    scheduleId,
    effectiveVersion,
    latestVersion,
    readOnly,
    // PIC live overlay 의존성 — schedule.crew 가 바뀌면 form 도 갱신되어야 함
    scheduleQuery.dataUpdatedAt,
    scheduleQuery.data?.crew,
    scheduleQuery.data?.flightRule,
    crewListQuery.dataUpdatedAt,
    crewListQuery.data,
  ]);

  const update = <K extends keyof FlightplanRequest>(
    key: K,
    value: FlightplanRequest[K],
  ) => {
    // 사용자가 폼을 편집하면 dirty = true → BE refetch 가 form 을 덮지 않음.
    setDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // 이력 row 클릭 — 선택한 version 의 FPL 데이터를 폼에 표시
  function handleVersionClick(targetVersion: number) {
    // 이미 그 version 을 보고 있으면 no-op
    if (effectiveVersion === targetVersion) return;

    // 편집 중이고 readOnly 가 아니면 toast 경고 후 무시 (편집 손실 방지)
    if (dirty && !readOnly) {
      toast.warning(
        t("schedule.schedule-fpl-tab.youHaveUnsavedChanges"),
      );
      return;
    }

    // 명시적 version 전환 — dirty 가드 우회를 허용하도록 ref 설정
    versionSwitchRef.current = targetVersion;
    // version 전환 — form/dirty/formHydrated 는 effectiveVersion effect 가 자동 리셋
    setSelectedVersion(targetVersion);
    setFormHydrated(false); // hydration effect 가 새 selectedFplRow 로 폼 재구성하도록
  }

  const handleAutofill = () => {
    const schedule = scheduleQuery.data;
    const aircraft = schedule?.aircraftId
      ? aircrafts.find((a) => a.registrationNo === schedule.aircraftId)
      : undefined;
    const scheduleCrew = schedule?.crew;
    const crewMaster = crewListQuery.data;

    const derived: Partial<FlightplanRequest> = {
      ...FLIGHTPLAN_DEFAULTS,
      ...deriveFromSchedule(schedule),
      ...deriveFromAircraft(aircraft),
      ...derivePilotInCommand(scheduleCrew, crewMaster),
      ...deriveFromWeightBalance(wbQuery.data),
    };

    let filled = 0;
    let kept = 0;
    // 자동 채우기도 사용자 의도 편집으로 간주 → dirty 표시.
    setDirty(true);
    setForm((prev) => {
      const next: FlightplanRequest = { ...prev };
      for (const [k, v] of Object.entries(derived) as Array<
        [keyof FlightplanRequest, FlightplanRequest[keyof FlightplanRequest]]
      >) {
        if (v === undefined) continue;
        const existing = prev[k];
        if (existing === undefined || existing === "" || existing === null) {
          (next[k] as FlightplanRequest[typeof k]) =
            v as FlightplanRequest[typeof k];
          filled++;
        } else {
          kept++;
        }
      }
      return next;
    });

    if (filled === 0 && kept === 0) {
      toast.warning(
        t("schedule.schedule-fpl-tab.noDataToAuto"),
      );
      return;
    }

    toast.success(
      t("schedule.schedule-fpl-tab.autoFilledFilledField", { filled, kept }),
    );

    if (!hasPicAssigned(scheduleCrew)) {
      toast.warning(
        t("schedule.schedule-fpl-tab.picNotAssignedPlease"),
      );
    }
  };

  // 이전 FPL 불러오기 — 노선 운항은 항로가 같으므로 이전 FPL 을 통째로 복사하고
  // 호기·출발시각·운항일·비행규칙·기장만 현재 스케줄 값으로 덮는다. 저장은 사용자가 한다.
  const handleLoadPrevious = (prev: Flightplan) => {
    const copied: Record<string, unknown> = toFlightplanRequest(
      prev as Record<string, unknown>,
    );
    delete copied.version;
    setDirty(true);
    setForm({
      ...FLIGHTPLAN_DEFAULTS,
      ...(copied as FlightplanRequest),
      ...currentFlightOverride(scheduleQuery.data, crewListQuery.data),
    });
    toast.success(
      t("schedule.schedule-fpl-tab.loadedTheFplFrom", { p: prev.dof ?? "" }),
    );
    if (!hasPicAssigned(scheduleQuery.data?.crew)) {
      toast.warning(
        t("schedule.schedule-fpl-tab.picNotAssignedAssign"),
      );
    }
  };

  // FPL 미생성 빈 상태 여부 — pending 완료 후, versions 빈 배열이고, 아직 dirty 하지 않을 때.
  const isEmptyState =
    !versionsQuery.isPending && sortedVersions.length === 0 && !dirty;

  // "비행계획서 생성" 버튼 핸들러 — 3단계 사전 검증 후 자동 채우기 + 즉시 저장(POST) 수행.
  const handleCreate = async () => {
    const schedule = scheduleQuery.data;
    const aircraft = schedule?.aircraftId
      ? aircrafts.find((a) => a.registrationNo === schedule.aircraftId)
      : undefined;
    const scheduleCrew = schedule?.crew;
    const crewMaster = crewListQuery.data;

    // L1 — PIC 배정 검사 (Hard block)
    if (!hasPicAssigned(scheduleCrew)) {
      toast.warning(
        t("schedule.schedule-fpl-tab.picNotAssignedPlease_2"),
      );
      return;
    }

    // L2 — 스케줄 핵심 필드 검사 (Hard block)
    const l2Missing: string[] = [];
    if (!schedule?.aircraftId) {
      l2Missing.push(t("schedule.schedule-fpl-tab.aircraft"));
    }
    if (!schedule?.departureHeliportId) {
      l2Missing.push(t("schedule.schedule-fpl-tab.label_3"));
    }
    if (!schedule?.arrivalHeliportId) {
      l2Missing.push(t("schedule.schedule-fpl-tab.label_9"));
    }
    if (!schedule?.etd) {
      l2Missing.push("EOBT");
    }
    if (l2Missing.length > 0) {
      toast.warning(
        t("schedule.schedule-fpl-tab.scheduleIsMissingRequired", { items: l2Missing.join(", ") }),
      );
      return;
    }

    const derived: Partial<FlightplanRequest> = {
      ...FLIGHTPLAN_DEFAULTS,
      ...deriveFromSchedule(schedule),
      ...deriveFromAircraft(aircraft),
      ...derivePilotInCommand(scheduleCrew, crewMaster),
      ...deriveFromWeightBalance(wbQuery.data),
    };

    // L3 — 폼 mandatory 필드 검사 (derive 후, Hard block)
    // label: null 이면 약어(EOBT)를 그대로 표시.
    const l3Fields: Array<{
      key: keyof FlightplanRequest;
      label: MessageKey | null;
    }> = [
      { key: "departureAerodrome", label: "schedule.schedule-fpl-tab.label_3" },
      { key: "destinationAerodrome", label: "schedule.schedule-fpl-tab.label_9" },
      { key: "departureTime", label: null },
      { key: "flightRules", label: "schedule.schedule-fpl-tab.label" },
      { key: "flightType", label: "schedule.schedule-fpl-tab.label_2" },
    ];
    const l3Missing: string[] = [];
    for (const f of l3Fields) {
      if (!derived[f.key]) {
        l3Missing.push(f.label ? t(f.label) : "EOBT");
      }
    }
    if (l3Missing.length > 0) {
      // 이미 채워진 값은 보존하면서 derive 결과를 폼에 반영 후 폼 섹션 노출.
      const derivedEntries = Object.entries(derived).filter(
        ([, v]) => v !== undefined,
      );
      const filledForm = Object.fromEntries(
        derivedEntries,
      ) as FlightplanRequest;
      setDirty(true);
      setForm(filledForm);
      toast.warning(
        t("schedule.schedule-fpl-tab.autoFillCouldNot", { items: l3Missing.join(", ") }),
      );
      return;
    }

    const derivedEntries = Object.entries(derived).filter(
      ([, v]) => v !== undefined,
    );
    const filledForm = Object.fromEntries(derivedEntries) as FlightplanRequest;
    setDirty(true);
    setForm(filledForm);

    // 검증 통과 후 즉시 BE POST.
    try {
      const created = await upsertMutation.mutateAsync({
        body: filledForm,
        existingId: undefined,
      });
      draftStore.clearDraft(scheduleId);
      setDirty(false);
      // BE PUT/POST 응답의 version 이 부정확(0 또는 undefined)할 수 있으므로
      // valid number(>0) 인 경우만 명시 추적, 그 외엔 versions endpoint refetch 의
      // latestVersion 으로 자동 추적 (selectedVersion=undefined). versionSwitchRef 는
      // dirty 가드 우회 신호로만 사용 (값 무시 — 음수 sentinel 이라도 hydration 우회 동작).
      const newVersion =
        typeof created.version === "number" && created.version > 0
          ? created.version
          : undefined;
      versionSwitchRef.current = newVersion ?? -1;
      setSelectedVersion(newVersion);
      toast.success(
        t("schedule.schedule-fpl-tab.flightPlanCreated"),
      );
    } catch (err) {
      toast.error(t("schedule.schedule-fpl-tab.failedToCreateFlight"));
      console.error(err);
    }
  };

  // BE 저장 — FPL 이 이미 존재하면 PUT /flightplans/{scheduleId}, 미생성이면 POST /flightplans?scheduleId=.
  const handleSave = async () => {
    try {
      // PK=scheduleId 이므로 existingId 도 항상 scheduleId. 단 FPL 미생성 시에만 POST 분기.
      const existingId = sortedVersions.length > 0 ? scheduleId : undefined;
      const saved = await upsertMutation.mutateAsync({ body: form, existingId });
      // 성공 시 draft 정리 + dirty 해제 (BE 가 정본).
      draftStore.clearDraft(scheduleId);
      setDirty(false);
      // BE PUT 응답의 version 이 부정확(0 또는 undefined)할 수 있어 무조건 신뢰하지 않음.
      // valid number(>0) 인 경우만 명시 추적, 그 외엔 versions endpoint refetch 의
      // latestVersion 으로 자동 추적 (selectedVersion=undefined). versionSwitchRef 는
      // dirty 가드 우회 신호로만 사용 (값 무시 — -1 sentinel 도 non-null 이라 hydration 우회 동작).
      const newVersion =
        typeof saved.version === "number" && saved.version > 0
          ? saved.version
          : undefined;
      versionSwitchRef.current = newVersion ?? -1;
      setSelectedVersion(newVersion);
      toast.success(
        t("schedule.schedule-fpl-tab.flightPlanSaved"),
      );
    } catch (err) {
      toast.error(t("schedule.schedule-fpl-tab.failedToSave"));
      console.error(err);
    }
  };

  // ─── PDF 미리보기·다운로드·업로드 — 통합 (PAX 패턴) ────────────────────────
  // 현재 form + schedule/aircraft/crew master 로 FlightplanPdfDocument props 빌더.
  const buildFplPdfProps = React.useCallback((): FlightplanPdfDocumentProps => {
    const schedule = scheduleQuery.data;
    const aircraft = schedule?.aircraftId
      ? aircrafts.find((a) => a.registrationNo === schedule.aircraftId)
      : undefined;

    const heliportByCode: Record<string, string> = {};
    const heliportIcaoByCode: Record<string, string> = {};
    for (const h of heliports) {
      if (h.heliportCode && h.heliportName)
        heliportByCode[h.heliportCode] = h.heliportName;
      if (h.heliportCode && h.icaoCode)
        heliportIcaoByCode[h.heliportCode] = h.icaoCode;
    }

    // BE response 의 crew 항목은 CrewResponse 기반 — runtime 에 crewName 이 enrich 되어 들어오므로
    // print-view 와 동일한 cast 패턴 사용 (ScheduleCrew = CrewResponse & { crewName? }).
    const crewByRole: Record<string, string> = {};
    const scheduleCrews = (schedule?.crew ?? []) as Array<{
      role?: string;
      mission?: string | null;
      crewId?: string;
      crewName?: string;
    }>;
    for (const seat of ["C", "F"] as const) {
      const e = findCrewBySeat(scheduleCrews, seat);
      if (!e?.crewId) continue;
      const master = (crewListQuery.data ?? []).find((m) => m.employeeNo === e.crewId);
      // ATS 전문(ASCII 전용) → 로마자 nameEn 우선, 없으면 ASCII 인 crewName, 최후엔 사번(ASCII).
      const romanized =
        master?.nameEn?.trim() ||
        (e.crewName && isAscii(e.crewName) ? e.crewName : "") ||
        (master?.crewName && isAscii(master.crewName) ? master.crewName : "");
      crewByRole[seat] = romanized || e.crewId;
    }

    const flightRulesOption = form.flightRules
      ? FLIGHT_RULES_OPTIONS.find((o) => o.value === form.flightRules)
      : undefined;
    const flightRulesLabel = flightRulesOption
      ? t(flightRulesOption.label)
      : undefined;
    const flightTypeOption = form.flightType
      ? FLIGHT_TYPE_OPTIONS.find((o) => o.value === form.flightType)
      : undefined;
    const flightTypeLabel = flightTypeOption
      ? t(flightTypeOption.label)
      : undefined;

    const fuelSum = [
      form.takeoffFuel,
      form.enrouteFuel,
      form.reserveFuel,
      form.finalReserveFuel,
      form.diversionFuel,
    ]
      .filter((v): v is number => typeof v === "number")
      .reduce((a, b) => a + b, 0);

    const personsOnBoard =
      form.personsOnBoard ??
      (schedule?.crew?.length ?? 0) + (schedule?.passengers?.length ?? 0);

    // FPL PDF 는 항상 ATS 전문 출력 — 트립 레그 조립 + AtsFplInput.
    let atsParts: FlightplanPdfDocumentProps["atsParts"];
    {
      // ICAO 4-letter 비행장 코드 판정 — heliport master 의 icaoCode 우선, 미확보 시
      // 기존 PK 정규식(/^RK[A-Z]{2}$/) 로 폴백, 둘 다 실패하면 ZZZZ(미지정/좌표 운항) placeholder.
      const icaoOrZzzz = (code: string | null | undefined): string => {
        if (!code) return "ZZZZ";
        const icao = heliportIcaoByCode[code];
        if (icao && /^[A-Z]{4}$/.test(icao)) return icao;
        if (/^RK[A-Z]{2}$/.test(code)) return code;
        return "ZZZZ";
      };

      const legs = schedule?.tripId
        ? (dayLegsQuery.data ?? [])
            .filter((s) => s.tripId === schedule.tripId)
            .sort((a, b) => (a.legSequence ?? 0) - (b.legSequence ?? 0))
        : schedule
          ? [schedule]
          : [];

      const firstLeg = legs[0];
      const lastLeg = legs[legs.length - 1];
      const firstEtd = firstLeg?.etd;

      // Item 18 경로상 지점 평문설명(CODE/평문) — 헬리포트 마스터 이름이 영문(ASCII)일 때만
      // 사용, 한글명은 undefined 로 두어 빌더가 해당 지점 줄을 생략하게 한다(비ASCII 전문 오염·
      // PDF 깨짐 방지). heliportNameEn 컬럼이 BE 에 없어 대부분 비어 나간다.
      const plaintextName = (code: string | null | undefined): string | undefined => {
        if (!code) return undefined;
        const raw = heliportByCode[code];
        return raw && isAscii(raw) ? raw : undefined;
      };

      // 구간줄 두 번째 숫자 = 이 지점에서 재이륙하는 다음 레그의 EOBT(UTC). etd 는 KST 저장값
      // 이므로 kstTimeToUtc 로 변환. 다음 레그가 없으면(마지막 구간) 생략.
      const atsLegs: AtsFplLeg[] = legs.map((leg, i) => {
        const nextEtd = legs[i + 1]?.etd;
        return {
          toCode: leg.arrivalHeliportId,
          segmentEet: eetFromEtdEta(leg.etd, leg.eta),
          restartTimeUtc: nextEtd ? kstTimeToUtc(nextEtd).hhmm : undefined,
          toName: plaintextName(leg.arrivalHeliportId),
          passengerCount: leg.passengerCount,
        };
      });

      const departureCode = firstLeg?.departureHeliportId;
      const destinationCode = lastLeg?.arrivalHeliportId;
      const departureName = plaintextName(departureCode);
      const destinationName = plaintextName(destinationCode);

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const inputTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
        now.getDate(),
      )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      const atsInput: AtsFplInput = {
        callsign: schedule?.callsign,
        flightRules: schedule?.flightRule ?? form.flightRules,
        flightType: form.flightType,
        aircraftModel: aircraft?.aircraftModel,
        departureAerodrome: icaoOrZzzz(firstLeg?.departureHeliportId),
        departureTime: firstEtd,
        cruisingSpeed: form.cruisingSpeed,
        cruisingLevel: form.cruisingLevel,
        route: form.route,
        destinationAerodrome: icaoOrZzzz(lastLeg?.arrivalHeliportId),
        // 총 EET(Item 16b) = 트립 최초 ETD → 최종 ETA. Field 15 구간줄의 restartTimeUtc(재이륙
        // 시각)와는 별개 값이라 여기서 명시 계산해 전달한다.
        totalEet: eetFromEtdEta(firstEtd, lastLeg?.eta),
        alternateAerodrome: form.alternateAerodrome,
        secondAlternate: form.secondAlternate,
        dof: form.dof,
        operator: form.operator,
        regMark: form.regMark,
        selcalCode: form.selcalCode,
        departureAlternate: form.departureAlternate,
        otherInfo: form.otherInfo,
        endurance: form.endurance,
        personsOnBoard,
        emergencyEquipment: form.emergencyEquipment,
        pilotInCommand: crewByRole["C"],
        supplementaryInfo: form.supplementaryInfo,
        header: {
          title: t("schedule.schedule-fpl-tab.atsFlightPlanTitle"),
          inputTime,
          channelId: schedule?.callsign,
        },
        legs: atsLegs,
        departureName,
        destinationName,
      };
      atsParts = buildAtsFplParts(atsInput);
    }

    return {
      mode: "ats",
      atsParts,
      schedule: {
        scheduleNo: schedule?.scheduleNo,
        flightDate: schedule?.flightDate,
        callsign: schedule?.callsign,
        aircraftId: schedule?.aircraftId,
        aircraftModel: aircraft?.aircraftModel,
        departureHeliportId: schedule?.departureHeliportId,
        arrivalHeliportId: schedule?.arrivalHeliportId,
        etd: schedule?.etd,
      },
      fpl: {
        ...form,
        flightRulesLabel,
        flightTypeLabel,
      },
      crewByRole,
      heliportByCode,
      fuelTotal: fuelSum > 0 ? fuelSum : undefined,
      personsOnBoard,
      lang,
    };
  }, [
    scheduleQuery.data,
    aircrafts,
    heliports,
    crewListQuery.data,
    form,
    dayLegsQuery.data,
    t,
    lang,
  ]);

  const handleOpenPreview = () => {
    // form 이 비어있으면 안내 — 빈 미리보기 의미 없음.
    if (Object.keys(form).length === 0) {
      toast.warning(
        t("schedule.schedule-fpl-tab.noFplDataFill"),
      );
      return;
    }
    // 미리보기 직전 draft 에도 commit — 다른 곳(documentation) 에서 같은 데이터 참조 시 일관성.
    draftStore.saveDraft(scheduleId, form);
    setPreviewOpen(true);
  };

  const handleDeleteFile = async (_id: string, name?: string) => {
    try {
      await deleteFileMutation.mutateAsync(_id);
      toast.success(
        t("schedule.schedule-fpl-tab.deletedP2", { name: name ?? t("schedule.schedule-fpl-tab.file") }),
      );
    } catch (err) {
      toast.error(t("schedule.schedule-fpl-tab.failedToDeleteFile"));
      console.error(err);
    }
  };

  const files = filesQuery.data ?? [];

  // PDF 파일명 자동 증가 인덱스 — 기존 첨부의 trailing _N 패턴을 스캔해 max+1.
  // 파일이 없으면 1 부터 시작. 사용자가 중간 파일을 삭제해도 충돌 없이 다음 번호 부여.
  const nextPdfIndex = React.useMemo(() => {
    const indices = files
      .map((f) => {
        const m = (f.originalFilename ?? "").match(/_(\d+)(?:\.pdf)?$/i);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    return indices.length > 0 ? Math.max(...indices) + 1 : 1;
  }, [files]);

  return (
    <div className="relative" data-testid="schedule-fpl-tab">
      {/* PDF 미리보기 통합 다이얼로그 — 공용 PdfPreviewDialog 사용 */}
      <PdfPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t("schedule.schedule-fpl-tab.flightPlanPdfPreview")}
        description={t("schedule.schedule-fpl-tab.autoGeneratedFromCurrent")}
        generateBlob={async () => {
          const { generateFlightplanPdfBlob } = await import(
            "@/lib/flightplan-pdf"
          );
          return generateFlightplanPdfBlob(buildFplPdfProps());
        }}
        filename={safePdfFilename({
          prefix: "FPL",
          scheduleNo: scheduleQuery.data?.scheduleNo,
          flightDate: scheduleQuery.data?.flightDate,
          suffix: nextPdfIndex,
        })}
        onUpload={async (file) => {
          try {
            await uploadMutation.mutateAsync(file);
            toast.success(
              t("schedule.schedule-fpl-tab.uploadedName", { name: file.name }),
            );
            setPreviewOpen(false);
          } catch (err) {
            toast.error(
              t("schedule.schedule-fpl-tab.failedToUploadPdf"),
            );
            console.error(err);
          }
        }}
        uploadPending={uploadMutation.isPending}
        testIdPrefix="fpl-preview"
      />

      {/* 상단 sticky 액션 헤더 — 버전 선택 / PDF 콤보박스 / 자동 채우기 / 저장 / PDF 미리보기 */}
      <div
        className={cn(
          "sticky top-0 z-20 flex items-center justify-between gap-2 flex-wrap",
          "py-3 px-1 border-b border-border",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        )}
        data-testid="fpl-action-bar"
      >
        {/* 좌측: 버전 Select + Save — 편집 흐름의 primary 액션을 좌측에 정렬 */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* FPL 데이터 버전 선택 — Select (단순 선택) */}
          <Select
            value={
              effectiveVersion !== undefined
                ? String(effectiveVersion)
                : "__none__"
            }
            onValueChange={(v) => {
              if (v === "__none__") return;
              handleVersionClick(Number(v));
            }}
            disabled={
              versionsQuery.isPending ||
              versionsQuery.isError ||
              !versionsQuery.data ||
              versionsQuery.data.length === 0
            }
          >
            <SelectTrigger
              className="h-8 text-sm w-auto min-w-[180px] max-w-[260px]"
              data-testid="fpl-version-select-trigger"
            >
              <History className="mr-1.5 h-3.5 w-3.5 text-muted-foreground flex-none" />
              <SelectValue
                placeholder={
                  versionsQuery.isPending
                    ? t(L.loading)
                    : versionsQuery.isError
                      ? t("schedule.schedule-fpl-tab.error")
                      : !versionsQuery.data || versionsQuery.data.length === 0
                        ? t("schedule.schedule-fpl-tab.noHistory")
                        : t("schedule.schedule-fpl-tab.selectVersion")
                }
              >
                {(() => {
                  if (effectiveVersion === undefined) return null;
                  const row = versionsQuery.data?.find(
                    (r) => r.version === effectiveVersion,
                  );
                  // row 매칭 실패(invalidate 직후 stale refetch race) 시에도
                  // placeholder 로 떨어지지 않도록 effectiveVersion 만으로 fallback 표시.
                  if (!row) {
                    return (
                      <span className="truncate">rev {effectiveVersion}</span>
                    );
                  }
                  return (
                    <span className="truncate">
                      rev {row.version}
                      {row.createdAt ? ` · ${row.createdAt.slice(0, 10)}` : ""}
                      {row.pilotInCommand ? ` · ${row.pilotInCommand}` : ""}
                    </span>
                  );
                })()}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(versionsQuery.data ?? []).map((row) => {
                return (
                  <SelectItem
                    key={`${row.id ?? ""}-${row.version ?? 0}`}
                    value={
                      row.version != null ? String(row.version) : "__none__"
                    }
                    disabled={row.version == null}
                    data-testid={`fpl-version-row-${row.version}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs">
                        rev {row.version ?? "-"}
                      </span>
                      {row.createdAt && (
                        <span className="text-muted-foreground text-xs">
                          {row.createdAt.slice(0, 10)}
                        </span>
                      )}
                      {row.pilotInCommand && (
                        <span className="text-muted-foreground text-xs truncate">
                          · {row.pilotInCommand}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          {/* Save — 버전 Select 옆 좌측 그룹 (편집 흐름의 primary 액션) */}
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSave}
              disabled={upsertMutation.isPending || isEmptyState}
              data-testid="fpl-save-button"
            >
              {upsertMutation.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1 h-4 w-4" />
              )}
              {t("schedule.schedule-fpl-tab.save")}
            </Button>
          )}
        </div>

        {/* 우측: Auto-fill + PDF popover + Preview PDF — 보조/출력 액션 그룹 (readOnly 시 PDF popover 만) */}
        <div className="flex items-center gap-2 flex-wrap">
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAutofill}
              disabled={scheduleQuery.isPending}
              data-testid="fpl-autofill-button"
            >
              <Wand2 className="mr-1 h-4 w-4" />
              {t("schedule.schedule-fpl-tab.autoFill")}
            </Button>
          )}
          {!readOnly && !isEmptyState && (
            <PreviousFlightplanPicker
              scheduleId={scheduleId}
              departure={sched?.departureHeliportId}
              destination={sched?.arrivalHeliportId}
              onPick={handleLoadPrevious}
              disabled={scheduleQuery.isPending}
            />
          )}

          {/* PDF 첨부 파일 목록 — Popover (다운로드/삭제 버튼 필요) */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-sm gap-1.5"
                disabled={files.length === 0 && !filesQuery.isPending}
                data-testid="fpl-pdf-popover-trigger"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {filesQuery.isPending
                    ? t("schedule.schedule-fpl-tab.loadingPdfs")
                    : `PDF (${files.length})`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-2 space-y-1"
              align="end"
              data-testid="fpl-pdf-popover-content"
            >
              {filesQuery.isPending ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t(L.loading)}
                </p>
              ) : files.length === 0 ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t("schedule.schedule-fpl-tab.noAttachedPdfs")}
                </p>
              ) : (
                files.map((f) => (
                  <div
                    key={f.id ?? f.originalFilename}
                    className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                    data-testid={`fpl-file-row-${f.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {f.originalFilename ?? "-"}
                      </p>
                      <p className="text-muted-foreground font-mono text-xs">
                        {f.createdAt ?? "-"}
                        {typeof f.fileSize === "number"
                          ? ` · ${f.fileSize.toLocaleString()} bytes`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-none">
                      {f.id && (
                        <a
                          href={getFileDownloadUrl(scheduleId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground"
                          title={t(L.download)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {f.id && !readOnly && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            handleDeleteFile(f.id!, f.originalFilename)
                          }
                          disabled={deleteFileMutation.isPending}
                          title={t(L.delete)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </PopoverContent>
          </Popover>

          {!readOnly && (
            <Button
              type="button"
              size="sm"
              onClick={handleOpenPreview}
              disabled={isEmptyState}
              data-testid="fpl-preview-pdf-button"
              title={t("schedule.schedule-fpl-tab.previewFplPdfDownload")}
            >
              <FileText className="mr-1 h-4 w-4" />
              {t("schedule.schedule-fpl-tab.previewPdf")}
            </Button>
          )}
        </div>
      </div>

      {/* sticky 헤더 아래 스크롤 영역 */}
      <div className="space-y-4 pt-4">
        {/* 로딩 — 스케줄 전환 직후 BE 응답 대기 중. 이전 스케줄 폼이 깜박이지 않도록
          폼/빈 상태 둘 다 가리고 스켈레톤만 노출. */}
        {versionsQuery.isPending && (
          <div className="space-y-3" data-testid="fpl-loading">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {/* FPL 미생성 빈 상태 UI — 사용자가 폼을 건드리지 않은 versions 빈 배열 케이스 */}
        {!versionsQuery.isPending && isEmptyState && (
          <Card className="p-8 bg-background/50" data-testid="fpl-empty-state">
            <div className="text-center text-muted-foreground">
              <FilePlus2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium">
                {t("schedule.schedule-fpl-tab.noFplHasBeen")}
              </p>
              <p className="text-xs mt-1">
                {t("schedule.schedule-fpl-tab.wouldYouLikeTo")}
              </p>
              {!readOnly && (
                <Button
                  type="button"
                  size="sm"
                  className="mt-4"
                  onClick={handleCreate}
                  disabled={upsertMutation.isPending || scheduleQuery.isPending}
                  data-testid="fpl-create-button"
                >
                  {upsertMutation.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <FilePlus2 className="mr-1 h-4 w-4" />
                  )}
                  {t("schedule.schedule-fpl-tab.createFlightPlan")}
                </Button>
              )}
              {!readOnly && (
                <div className="mt-2">
                  <PreviousFlightplanPicker
                    scheduleId={scheduleId}
                    departure={sched?.departureHeliportId}
                    destination={sched?.arrivalHeliportId}
                    onPick={handleLoadPrevious}
                    disabled={scheduleQuery.isPending}
                  />
                </div>
              )}
            </div>
          </Card>
        )}

        {/* 폼 섹션 — ICAO Doc 4444 Appendix 2 양식. 로딩/빈 상태/hydration 미완료 시 숨김.
          key={scheduleId} 로 스케줄 전환 시 전체 강제 재마운트 → Radix Select 내부 state 초기화. */}
        {!versionsQuery.isPending && !isEmptyState && formHydrated && (
          <div key={`fpl-form-${scheduleId}`} className="contents space-y-2">
            {SECTIONS.map((section, sectionIndex) => {
              const SectionIcon = section.icon;
              return (
                <div
                  key={typeof section.title === "string" ? section.title : section.title.key}
                  className="rounded-lg border p-3 space-y-2 bg-card"
                  data-testid={`fpl-section-${sectionIndex + 1}`}
                >
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <SectionIcon className="h-4 w-4 text-primary" />
                    {t(section.title)}
                  </h3>
                  <FormGrid cols={2} gap="sm">
                    {section.fields.map((field) => {
                      const spanFullRow = field.multiline || field.span === 2;
                      return (
                        <div
                          key={field.key}
                          className={
                            spanFullRow
                              ? "col-span-full space-y-1.5"
                              : "space-y-1.5"
                          }
                          data-testid={`fpl-field-${field.key}`}
                        >
                          <Label className="text-xs font-medium text-muted-foreground">
                            {t(field.label)}
                          </Label>
                          {field.aerodrome ? (
                            <SearchableCombobox
                              items={heliports}
                              value={(form[field.key] as string) ?? ""}
                              onChange={(code) =>
                                update(
                                  field.key,
                                  (code ||
                                    undefined) as FlightplanRequest[typeof field.key],
                                )
                              }
                              getKey={(h) => h.heliportCode}
                              getSearchText={(h) =>
                                `${h.heliportCode} ${h.heliportName ?? ""}`
                              }
                              renderItem={(h) => (
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono">
                                    {h.heliportCode}
                                  </span>
                                  {h.heliportName && (
                                    <span className="text-muted-foreground truncate">
                                      {h.heliportName}
                                    </span>
                                  )}
                                </span>
                              )}
                              placeholder={
                                heliportsQuery.isPending
                                  ? t(L.loading)
                                  : t("schedule.schedule-fpl-tab.selectAerodrome")
                              }
                              searchPlaceholder={t("schedule.schedule-fpl-tab.searchCodeOrName")}
                              emptyMessage={t("schedule.schedule-fpl-tab.noMatches")}
                              disabled={readOnly || heliportsQuery.isPending}
                            />
                          ) : field.aircraft ? (
                            <SearchableCombobox
                              items={excludeRetiredAircraft(
                                aircrafts,
                                form[field.key] as string | undefined,
                              )}
                              value={(form[field.key] as string) ?? ""}
                              onChange={(reg) =>
                                update(
                                  field.key,
                                  (reg ||
                                    undefined) as FlightplanRequest[typeof field.key],
                                )
                              }
                              getKey={(a) => a.registrationNo}
                              getSearchText={(a) =>
                                `${a.registrationNo} ${a.aircraftModel ?? ""}`
                              }
                              renderItem={(a) => (
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono">
                                    {a.registrationNo}
                                  </span>
                                  {a.aircraftModel && (
                                    <span className="text-muted-foreground truncate">
                                      {a.aircraftModel}
                                    </span>
                                  )}
                                </span>
                              )}
                              placeholder={
                                aircraftsQuery.isPending
                                  ? t(L.loading)
                                  : t("schedule.schedule-fpl-tab.selectAircraft")
                              }
                              searchPlaceholder={t("schedule.schedule-fpl-tab.searchRegistrationOrModel")}
                              emptyMessage={t("schedule.schedule-fpl-tab.noMatches")}
                              disabled={readOnly || aircraftsQuery.isPending}
                            />
                          ) : field.date ? (
                            <DatePickerHybrid
                              value={(form[field.key] as string) ?? ""}
                              onChange={(v) =>
                                update(
                                  field.key,
                                  (v ||
                                    undefined) as FlightplanRequest[typeof field.key],
                                )
                              }
                              disabled={readOnly}
                              className="h-9 text-sm"
                            />
                          ) : field.time ? (
                            <TimePickerHybrid
                              value={formatLocalTime(
                                form[field.key] as string | undefined,
                              )}
                              onChange={(v) =>
                                update(
                                  field.key,
                                  parseLocalTime(
                                    v,
                                  ) as FlightplanRequest[typeof field.key],
                                )
                              }
                              disabled={readOnly}
                              className="h-9 text-sm"
                            />
                          ) : field.options ? (
                            (() => {
                              const currentValue =
                                (form[field.key] as string) ?? "";
                              const currentOpt = field.options.find(
                                (o) => o.value === currentValue,
                              );
                              return (
                                <Select
                                  value={currentValue}
                                  onValueChange={(v) =>
                                    update(
                                      field.key,
                                      (v === ""
                                        ? undefined
                                        : v) as FlightplanRequest[typeof field.key],
                                    )
                                  }
                                  disabled={readOnly || field.derived}
                                >
                                  <SelectTrigger className="h-9 text-sm">
                                    {/* SelectValue children — Radix 의 ItemText 자동 추출이
                                  다중 span children 에서 실패하므로 명시적으로 렌더. */}
                                    <SelectValue
                                      placeholder={t("schedule.schedule-fpl-tab.select")}
                                    >
                                      {currentOpt ? (
                                        <span className="flex items-center gap-2">
                                          <span className="font-mono">
                                            {currentOpt.value}
                                          </span>
                                          <span className="text-muted-foreground">
                                            {t(currentOpt.label)}
                                          </span>
                                        </span>
                                      ) : null}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {field.options.map((o) => (
                                      <SelectItem key={o.value} value={o.value}>
                                        <span className="font-mono">
                                          {o.value}
                                        </span>
                                        <span className="text-muted-foreground ml-2">
                                          {t(o.label)}
                                        </span>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              );
                            })()
                          ) : field.multiline ? (
                            <Textarea
                              rows={2}
                              value={(form[field.key] as string) ?? ""}
                              placeholder={
                                typeof field.placeholder === "object"
                                  ? t(field.placeholder)
                                  : field.placeholder
                              }
                              onChange={(e) =>
                                update(
                                  field.key,
                                  e.target
                                    .value as FlightplanRequest[typeof field.key],
                                )
                              }
                              disabled={readOnly}
                              className="text-sm"
                            />
                          ) : (
                            <Input
                              type={field.type === "number" ? "number" : "text"}
                              value={
                                form[field.key] === undefined
                                  ? ""
                                  : String(form[field.key])
                              }
                              placeholder={
                                typeof field.placeholder === "object"
                                  ? t(field.placeholder)
                                  : field.placeholder
                              }
                              onChange={(e) => {
                                const v = e.target.value;
                                if (field.type === "number") {
                                  update(
                                    field.key,
                                    (v === ""
                                      ? undefined
                                      : Number.parseFloat(
                                          v,
                                        )) as FlightplanRequest[typeof field.key],
                                  );
                                } else {
                                  update(
                                    field.key,
                                    (v === ""
                                      ? undefined
                                      : v) as FlightplanRequest[typeof field.key],
                                  );
                                }
                              }}
                              disabled={readOnly}
                              className={
                                field.mono
                                  ? "h-9 text-sm font-mono"
                                  : "h-9 text-sm"
                              }
                            />
                          )}
                          {field.unitHint &&
                            (() => {
                              const hint = fplUnitHint(
                                form[field.key] as string | undefined,
                                field.unitHint,
                              );
                              return hint ? (
                                <p className="text-xs text-muted-foreground font-mono">
                                  {hint}
                                </p>
                              ) : null;
                            })()}
                          {field.derived && (
                            <p className="text-xs text-muted-foreground">
                              {t("schedule.schedule-fpl-tab.syncedFromBasicTab")}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </FormGrid>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
