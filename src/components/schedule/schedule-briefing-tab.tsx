"use client";

import * as React from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  AlertTriangle,
  History,
  Download,
  Info,
  Image as ImageIcon,
  X,
  ExternalLink,
  ChevronDown,
  Link2,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useScheduleDetail,
  useScheduleList,
  useUpsertBriefing,
  useConfirmBriefing,
  useBriefingVersions,
  type BriefingCreateRequest,
} from "@/services/schedule";
import {
  useDocumentList,
  getDocumentFileUrl,
  useUploadDocument,
  fetchDocumentFileBlob,
} from "@/services/documents";
import { useFlightplan } from "@/services/flightplan";
import { useAircraftDetail } from "@/services/aircraft";
import {
  fetchAirportWeather,
  useNotamRoute,
  kstDateTime,
  ENROUTE_WEATHER_STATIONS,
  BRIEFING_NOTAM_CORRIDOR_NM,
  type NotamRouteItem,
  type NotamRoutePoint,
} from "@/services/weather";
import { useHeliportList } from "@/services/heliport";
import { toRoutePoint } from "@/lib/route-point";
import { metarCandidates, type MetarCandidate } from "@/lib/metar-station";
import {
  EMPTY_CHARTS,
  loadBriefingCharts,
  saveBriefingCharts,
  type ChartImages,
} from "@/lib/briefing-chart-store";
import {
  loadExcludedNotams,
  saveExcludedNotams,
} from "@/lib/briefing-notam-store";
import { collectTripLegs } from "@/lib/trip-legs";
import {
  belowCruiseOnly,
  compareNotamRoute,
  conflictingOnly,
  cruisingLevelToFL,
  dedupeNotamBody,
  inForceNotams,
  summarizeAipNotam,
} from "@/lib/notam-geo";
import { buildIcaoFplMessage } from "@/lib/flightplan-icao";
import { mergePdfBlobs, safePdfFilename } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import type { BriefingPdfNotam } from "@/components/schedule/briefing-pdf-document";
import { StatusBadge } from "@/components/common/status-badge";
import {
  RISK_LEVEL,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";
import { L } from "@/lib/i18n/common";

type LangMap = { ko: string; en: string };

interface Props {
  scheduleId: string;
}

// BE BriefingSheetRequest.riskLevel enum = LOW/MEDIUM/HIGH (CRITICAL 미지원).
// RISK_LEVEL 상수엔 CRITICAL 도 있으나 배지 표시용 — 입력 드롭다운은 BE 가 받는 3종으로 제한.
const BRIEFING_RISK_LEVELS = ["LOW", "MEDIUM", "HIGH"] as const;

/**
 * 경로 저촉 NOTAM 응답 → 브리핑 항목 (탭 선택 목록·PDF 공용).
 * 시간 필터는 BE 판정 ②가 이미 했으므로 다시 걸지 않는다. 대신 네 단계로 줄인다:
 * 취소·교체분 제거 → 참고(저촉 아님) 제거 → 순항고도 초과 제외 → 동일 본문 재발행분 접기.
 * BE 는 거리로만 목록을 만들어 실측 204건이 오는데(RKSS→RKPC), 이를 거치면
 * 브리핑에 실을 만한 20여 건이 된다. 정렬은 BE 가 안 해서 FE 기준으로 세운다.
 */
function toBriefingNotams(
  routeNotams: NotamRouteItem[],
  cruisingLevel: string | undefined | null,
): BriefingPdfNotam[] {
  const dedupe = dedupeNotamBody(
    belowCruiseOnly(
      conflictingOnly(inForceNotams(routeNotams)),
      cruisingLevelToFL(cruisingLevel),
    ),
  );
  return dedupe.items.sort(compareNotamRoute).map((n) => ({
    icaoCode: n.location ?? "",
    label: undefined,
    ...summarizeAipNotam(n),
    dupCount: dedupe.counts.get(n.notamNo ?? "") ?? 1,
  }));
}

/** 차트 이미지 업로드 슬롯 — 파일 선택 또는 클립보드 붙여넣기(캡처) → data URL. */
function ChartUploadSlot({
  label,
  href,
  value,
  onChange,
  onClear,
  disabled,
  pasteHint,
}: {
  label: string;
  /** 캡처 출처 사이트 — 라벨 클릭 시 새 탭으로 열림 */
  href: string;
  value: string;
  onChange: (dataUrl: string) => void;
  onClear: () => void;
  disabled?: boolean;
  pasteHint: string;
}) {
  const { t } = useLanguage();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const readFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onChange(reader.result);
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="space-y-1.5">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary hover:underline"
      >
        {label}
        <ExternalLink className="h-3 w-3" />
      </a>
      {value ? (
        <div className="relative rounded-md border bg-muted/30 p-1">
          {/* 미리보기 — 캡처 이미지라 next/image 대신 native img */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label}
            className="max-h-40 w-full rounded object-contain"
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-1 top-1 h-6 w-6"
            onClick={onClear}
            disabled={disabled}
            aria-label={t({ ko: "차트 삭제", en: "Remove chart" })}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onPaste={(e) => {
            const item = Array.from(e.clipboardData.items).find((it) =>
              it.type.startsWith("image/")
            );
            if (item) {
              readFile(item.getAsFile());
              e.preventDefault();
            }
          }}
          disabled={disabled}
          className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:bg-muted/40 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ImageIcon className="h-5 w-5" />
          <span className="text-xs">{pasteHint}</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          readFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function ScheduleBriefingTab({ scheduleId }: Props) {
  const { t } = useLanguage();
  const scheduleDetail = useScheduleDetail(scheduleId);
  const sched = scheduleDetail.data;

  // 연결편 레그 — OFP·승무원 탭과 동일한 쿼리 파라미터라 react-query 캐시를 공유한다(추가 네트워크 없음).
  // tripId 가 없는 단독편이면 collectTripLegs 가 빈 배열을 반환한다.
  const tripQuery = useScheduleList(
    sched?.tripId && sched?.flightDate
      ? {
          startDate: sched.flightDate,
          endDate: sched.flightDate,
          aircraftId: sched.aircraftId,
        }
      : {},
    { enabled: Boolean(sched?.tripId && sched?.flightDate) },
  );
  const tripLegs = collectTripLegs(tripQuery.data ?? [], sched);

  // 브리핑은 그날 연결편 전체를 한 번에 하므로 문서 1건만 남긴다 → 연결편이면 1편째(legSequence=1)
  // 스케줄 id 를 문서 키로 쓴다. 단독편(tripLegs 빈 배열)은 자기 자신 = 기존 동작과 동일.
  // 앵커가 확정되기 전(=상세·레그 목록 로딩 중)에는 undefined 로 두어 잘못된 키로 조회·저장되는 것을 막는다.
  // useScheduleList 에 placeholderData 가 있어 스케줄 전환 직후 이전 파라미터의 목록이
  // isPending:false 로 남으므로 isPlaceholderData 도 미해결로 본다.
  const tripPending =
    Boolean(sched?.tripId && sched?.flightDate) &&
    (tripQuery.isPending || tripQuery.isPlaceholderData);
  // 조회 실패는 "연결편 아님" 이 아니라 "아직 모름" 이다. 자기 자신으로 폴백하면 연결편
  // 2편째에 두 번째 브리핑 문서가 조용히 생기므로, 실패 시엔 앵커를 확정하지 않고 안내한다.
  const anchorFailed =
    scheduleDetail.isError ||
    (Boolean(sched?.tripId && sched?.flightDate) && tripQuery.isError);
  const anchorResolved =
    !anchorFailed && !scheduleDetail.isPending && !tripPending;
  const briefingKey = anchorResolved
    ? (tripLegs[0]?.id ?? scheduleId)
    : undefined;

  const confirmMutation = useConfirmBriefing(briefingKey ?? scheduleId);

  // Briefing 데이터 버전 이력 — 헤더 버전 Select(데이터 수) source (FPL/W&B 컨벤션).
  const versionsQuery = useBriefingVersions(briefingKey);
  // Briefing PDF 문서 이력 — 헤더 PDF popover(PDF 수) source.
  const historyQuery = useDocumentList("briefing-sheet", briefingKey);

  // FPL 요약 + ATS FPL 전문 — PDF §1 운항 정보 섹션용 (내부 도메인)
  const fplQuery = useFlightplan(scheduleId);
  // 항공기 마스터 — ICAO Item 9 기종(aircraftModel) lookup
  const aircraftQuery = useAircraftDetail(scheduleDetail.data?.aircraftId);
  // NOTAM 경로 저촉 조회에 출발·도착 좌표가 필요하다(코드만으론 안 됨).
  const heliportsQuery = useHeliportList({});

  // 브리핑 대상 레그 — 연결편이면 trip 전체(legSequence 순), 단독편이면 이 스케줄 1건.
  const briefingLegs = tripLegs.length > 0 ? tripLegs : sched ? [sched] : [];

  // 비행규칙 — V/I 만 BE 에 넘겨 계기·시계 전용 NOTAM 을 거른다. 혼합(Y/Z)·미상은 전부 포함.
  const flightRule = (fplQuery.data?.flightRules ?? sched?.flightRule ?? "").toUpperCase();
  const notamFlightRule = flightRule === "V" || flightRule === "I" ? flightRule : undefined;

  // NOTAM 경로 저촉 조회 지점 — 레그 순서대로 출발 → (경유) → 도착 좌표.
  // 좌표가 없으면 그 지점은 건너뛴다.
  const notamPoints: NotamRoutePoint[] = [];
  for (const [i, leg] of briefingLegs.entries()) {
    const depPoint = toRoutePoint(leg.departureHeliportId, heliportsQuery.data ?? []);
    const arrPoint = toRoutePoint(leg.arrivalHeliportId, heliportsQuery.data ?? []);
    const prev = notamPoints[notamPoints.length - 1];
    // 연결편 경유지 — 앞 레그의 착륙지와 같은 지점이면 한 점으로 합쳐 이륙 시각만 덧쓴다.
    if (i > 0 && depPoint && prev && prev.code === depPoint.code) {
      prev.takeoffTime = kstDateTime(leg.flightDate, leg.etd);
    } else if (depPoint) {
      notamPoints.push({
        code: depPoint.code,
        latitude: depPoint.lat,
        longitude: depPoint.lon,
        takeoffTime: kstDateTime(leg.flightDate, leg.etd),
      });
    }
    if (arrPoint) {
      notamPoints.push({
        code: arrPoint.code,
        latitude: arrPoint.lat,
        longitude: arrPoint.lon,
        landingTime: kstDateTime(leg.flightDate, leg.eta),
      });
    }
  }

  // NOTAM 경로 저촉 조회(POST /aip/notam/route) — BE 가 항로 회랑·시각·항목 3조건으로
  // 판정한 결과. 탭에서 목록으로 보여주고, 사용자가 체크한 것만 PDF 에 싣는다.
  const notamQuery = useNotamRoute(
    sched?.flightDate,
    notamPoints,
    anchorResolved,
    BRIEFING_NOTAM_CORRIDOR_NM,
    notamFlightRule,
  );
  const briefingNotams = notamQuery.data
    ? toBriefingNotams(notamQuery.data, fplQuery.data?.cruisingLevel)
    : [];

  // PDF 미리보기·업로드 — /documents/briefing-sheet (briefingKey 기준)
  const uploadMutation = useUploadDocument("briefing-sheet");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  // 업로드 파일명 suffix — 기존 문서 수 + 1
  const nextPdfIndex = (historyQuery.data?.length ?? 0) + 1;

  // 헤더 버전 Select 에서 선택한 version (없으면 latest fallback)
  const [selectedVersion, setSelectedVersion] = React.useState<
    number | undefined
  >(undefined);

  // BE 가 version DESC 정렬을 보장하지만 안전망 차원에서 클라이언트에서도 정렬.
  // version 이 0/undefined 면 배열 순서(BE 최신순) 기반으로 재부여 (FPL/W&B 동일 패턴).
  const sortedVersions = React.useMemo(() => {
    const arr = versionsQuery.data ?? [];
    if (arr.length === 0) return [];
    const allValid = arr.every(
      (r) => typeof r.version === "number" && r.version > 0,
    );
    if (allValid) {
      return [...arr].sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    }
    return arr.map((r, i) => ({ ...r, version: arr.length - i }));
  }, [versionsQuery.data]);

  const latestVersion = sortedVersions[0]?.version;
  const validSelected =
    typeof selectedVersion === "number" && selectedVersion > 0
      ? selectedVersion
      : undefined;
  const effectiveVersion = validSelected ?? latestVersion;

  // 선택된 (또는 latest) 브리핑 row — 폼 hydrate + 메타/PDF source.
  const existing = React.useMemo(
    () =>
      effectiveVersion !== undefined
        ? sortedVersions.find((r) => r.version === effectiveVersion)
        : undefined,
    [sortedVersions, effectiveVersion],
  );

  // briefing-sheets 리소스는 전부 scheduleId 키 (PUT /briefing-sheets/{scheduleId}).
  // 연결편이면 그 키가 1편째 스케줄 id (briefingKey).
  // 존재(versions 비어있지 않음)하면 PUT, 아니면 POST. 이전 briefingSheetId(FK) PUT 은 404 원인.
  const existingBriefingId = sortedVersions.length > 0 ? briefingKey : undefined;
  const upsertMutation = useUpsertBriefing(
    briefingKey ?? scheduleId,
    existingBriefingId,
  );

  const [form, setForm] = React.useState<BriefingCreateRequest>({});
  // 사용자가 폼을 편집 중인지 — true 면 BE refetch 가 form 을 덮지 않음.
  const [dirty, setDirty] = React.useState(false);
  // BE hydration 완료 여부 — true 가 된 후에만 폼 섹션 마운트(Radix Select race 방지).
  const [formHydrated, setFormHydrated] = React.useState(false);
  // 명시적 version 전환 플래그 — dirty 가드 우회용 (FPL 패턴).
  const versionSwitchRef = React.useRef<number | null>(null);

  // 첨부 차트 3종 — 정부 항공기상·NOTAM 사이트에서 수동 캡처한 이미지(data URL).
  // BE 저장 필드가 없어 브리핑 문서 키(briefingKey)별로 브라우저(IndexedDB)에 보관한다.
  const [charts, setCharts] = React.useState<ChartImages>(EMPTY_CHARTS);
  const updateCharts = (patch: Partial<ChartImages>) => {
    const next = { ...charts, ...patch };
    setCharts(next);
    if (briefingKey) void saveBriefingCharts(briefingKey, next);
  };

  // PDF 에서 뺄 NOTAM 번호 — 기본은 전부 첨부. 브리핑 문서 키별로 브라우저에 보관한다.
  const [excludedNotams, setExcludedNotams] = React.useState<string[]>([]);
  const updateExcludedNotams = (next: string[]) => {
    setExcludedNotams(next);
    if (briefingKey) saveExcludedNotams(briefingKey, next);
  };

  // scheduleId·문서 키 변경 시 폼·상태 즉시 리셋 — 이전 스케줄/문서 데이터 누수 방지.
  // (앵커가 뒤늦게 1편째로 바뀌면 폼이 다른 문서를 대상으로 남는 것을 막는다)
  React.useEffect(() => {
    setForm({});
    setDirty(false);
    setFormHydrated(false);
    setSelectedVersion(undefined);
    versionSwitchRef.current = null;
    // charts 는 BE hydrate 대상이 아니다. 여기서 비우지 않으면 이전 스케줄에 첨부한 차트가
    // 남아 다음 스케줄의 브리핑 PDF 에 그대로 임베드·업로드된다. 비운 뒤 아래 effect 가 복원.
    setCharts(EMPTY_CHARTS);
    setExcludedNotams([]);
  }, [scheduleId, briefingKey]);

  // 브라우저에 보관해 둔 이 문서의 차트 복원
  React.useEffect(() => {
    if (!briefingKey) return;
    setExcludedNotams(loadExcludedNotams(briefingKey));
    let cancelled = false;
    void loadBriefingCharts(briefingKey).then((saved) => {
      if (!cancelled && saved) setCharts(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [briefingKey]);

  // 선택 version 의 브리핑으로 폼 hydrate. 편집 중(dirty)이면 덮지 않음 — 명시적 version 전환은 우회.
  React.useEffect(() => {
    if (versionsQuery.isPending) return;
    const isVersionSwitch = versionSwitchRef.current !== null;
    if (dirty && !isVersionSwitch) return;
    if (existing) {
      setForm({
        riskAssessment: existing.riskAssessment,
        crewBriefing: existing.crewBriefing,
        passengerBriefing: existing.passengerBriefing,
        specialInstructions: existing.specialInstructions,
        riskLevel: existing.riskLevel,
      });
    } else {
      setForm({});
    }
    versionSwitchRef.current = null;
    setFormHydrated(true);
  }, [
    versionsQuery.dataUpdatedAt,
    versionsQuery.isPending,
    existing,
    dirty,
    scheduleId,
  ]);

  // Save 후 새 버전 생기면 latest 로 자동 전환 (W&B 패턴).
  const prevLatestRef = React.useRef<number | undefined>(latestVersion);
  React.useEffect(() => {
    if (latestVersion === undefined) return;
    const prev = prevLatestRef.current;
    if (prev !== undefined && latestVersion > prev) {
      setSelectedVersion(latestVersion);
    }
    prevLatestRef.current = latestVersion;
  }, [latestVersion]);

  const update = <K extends keyof BriefingCreateRequest>(
    key: K,
    value: BriefingCreateRequest[K]
  ) => {
    setDirty(true);
    setForm((prev: BriefingCreateRequest) => ({ ...prev, [key]: value }));
  };

  // 이력 Select 에서 version 선택 — 해당 version 으로 폼 재-hydrate (편집 중이면 경고).
  function handleVersionClick(targetVersion: number) {
    if (effectiveVersion === targetVersion) return;
    if (dirty) {
      toast.warning(
        t({
          ko: "편집 중인 내용이 있어 다른 버전을 볼 수 없습니다. 저장하거나 변경을 취소하세요.",
          en: "You have unsaved changes. Save or discard before switching versions.",
        }),
      );
      return;
    }
    versionSwitchRef.current = targetVersion;
    setSelectedVersion(targetVersion);
    setFormHydrated(false);
  }

  const handleSave = async () => {
    // 앵커 미확정 구간에서는 저장 금지 — 잘못된 키로 문서가 생기는 것을 차단.
    if (!briefingKey) return;
    try {
      await upsertMutation.mutateAsync(form);
      setDirty(false);
      // 저장 후 latest 추적 — versions refetch 로 새 latest 가 잡히면 prevLatestRef effect 가 전환.
      setSelectedVersion(undefined);
      versionSwitchRef.current = -1;
      toast.success(
        t({ ko: "브리핑이 저장되었습니다.", en: "Briefing saved." })
      );
    } catch (err) {
      toast.error(
        t({ ko: "브리핑 저장 실패", en: "Failed to save briefing" })
      );
      console.error(err);
    }
  };

  const handleConfirm = async () => {
    // confirm-pic — 현재 보고 있는 version 을 확정.
    // version 미지정 시 BE 가 최신을 확정하므로, 옛 버전을 보는 중이면 effectiveVersion 필수.
    if (!existing?.id) return;
    try {
      await confirmMutation.mutateAsync(effectiveVersion);
      toast.success(
        t({ ko: "브리핑이 확정되었습니다.", en: "Briefing confirmed." })
      );
    } catch (err) {
      toast.error(
        t({ ko: "브리핑 확정 실패", en: "Failed to confirm briefing" })
      );
      console.error(err);
    }
  };

  const isExisting = !!existing?.id;
  // picConfirmed — PIC 확정 여부. 표시 전용(상태 배지 + Confirm 버튼 노출 제어)이며
  // 폼 편집·저장은 막지 않는다. 확정 후 수정 시 저장하면 새 unconfirmed 버전이 생성된다.
  const isApproved = !!existing?.picConfirmed;
  const documents = historyQuery.data ?? [];

  return (
    <div className="relative" data-testid="schedule-briefing-tab">
      {/* 상단 sticky 액션 헤더 — FPL/W&B 탭 컨벤션 그대로 적용 */}
      <div
        className={cn(
          "sticky top-0 z-20 flex items-center justify-between gap-2 flex-wrap",
          "py-3 px-1 border-b border-border",
          "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        )}
        data-testid="briefing-action-bar"
      >
        {/* 좌측: 버전 Select + Save + 확정 — 편집 흐름의 primary 액션 */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* 연결편 2편째 이후 안내 — 브리핑은 1편째 스케줄에 1건으로 저장됨 */}
          {/* 배지가 길면 액션 바가 한 줄 더 밀린다 — 라벨은 짧게 두고 1편째 스케줄 번호는
              툴팁으로 뺀다(§7 툴팁 컨벤션: 밝은 popover 톤 · side=top · hideArrow). */}
          {briefingKey && briefingKey !== scheduleId && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className="h-8 shrink-0 gap-1.5 border-info/20 bg-info/10 px-2.5 text-info"
                  data-testid="briefing-trip-anchor-badge"
                  // 배지는 span 이라 기본적으로 포커스를 못 받는다 → 키보드로도 툴팁을 열 수
                  // 있게 하고, 툴팁이 안 열리는 터치 환경을 위해 전체 문구를 aria-label 로 남긴다.
                  tabIndex={0}
                  aria-label={t({
                    ko: `연결편 전체가 브리핑 1건을 공유합니다 — 1편째(${tripLegs[0]?.scheduleNo ?? ""})에 저장됩니다`,
                    en: `All legs share one briefing — stored on leg 1 (${tripLegs[0]?.scheduleNo ?? ""})`,
                  })}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {t({ ko: "연결편 브리핑", en: "Trip briefing" })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({
                  ko: `연결편 전체가 브리핑 1건을 공유합니다 — 1편째(${tripLegs[0]?.scheduleNo ?? ""})에 저장됩니다`,
                  en: `All legs share one briefing — stored on leg 1 (${tripLegs[0]?.scheduleNo ?? ""})`,
                })}
              </TooltipContent>
            </Tooltip>
          )}

          {/* Briefing 데이터 버전 선택 — useBriefingVersions 결과 사용 */}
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
              data-testid="briefing-version-select-trigger"
            >
              <History className="mr-1.5 h-3.5 w-3.5 text-muted-foreground flex-none" />
              <SelectValue
                placeholder={
                  versionsQuery.isPending
                    ? t(L.loading)
                    : versionsQuery.isError
                      ? t({ ko: "이력 오류", en: "Error" })
                      : !versionsQuery.data || versionsQuery.data.length === 0
                        ? t({ ko: "이력 없음", en: "No history" })
                        : t({ ko: "버전 선택", en: "Select version" })
                }
              >
                {(() => {
                  if (effectiveVersion === undefined) return null;
                  const row = sortedVersions.find(
                    (r) => r.version === effectiveVersion,
                  );
                  if (!row) {
                    return (
                      <span className="truncate">rev {effectiveVersion}</span>
                    );
                  }
                  return (
                    <span className="truncate">
                      rev {row.version}
                      {row.createdAt ? ` · ${row.createdAt.slice(0, 10)}` : ""}
                      {row.briefedBy ? ` · ${row.briefedBy}` : ""}
                    </span>
                  );
                })()}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {sortedVersions.map((row) => (
                <SelectItem
                  key={`${row.id ?? ""}-${row.version ?? 0}`}
                  value={row.version != null ? String(row.version) : "__none__"}
                  disabled={row.version == null}
                  data-testid={`briefing-version-row-${row.version}`}
                >
                  <span className="flex items-center gap-2">
                    {row.picConfirmed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success flex-none" /> // 확정 → success
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-warning flex-none" /> // 초안 → warning
                    )}
                    <span className="font-mono text-xs">
                      rev {row.version ?? "-"}
                    </span>
                    {row.createdAt && (
                      <span className="text-muted-foreground text-xs">
                        {row.createdAt.slice(0, 10)}
                      </span>
                    )}
                    {row.briefedBy && (
                      <span className="text-muted-foreground text-xs truncate">
                        · {row.briefedBy}
                      </span>
                    )}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Save — 버전 Select 옆 좌측 그룹 (FPL 컨벤션 동일) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSave}
            disabled={upsertMutation.isPending || !briefingKey}
            data-testid="briefing-save-button"
          >
            {upsertMutation.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1 h-4 w-4" />
            )}
            {t({ ko: "저장", en: "Save" })}
          </Button>

          {/* 확정 — 기존 브리핑이 있고 아직 PIC 미확정일 때만 */}
          {isExisting && !isApproved && (
            <Button
              type="button"
              size="sm"
              onClick={handleConfirm}
              disabled={confirmMutation.isPending}
              data-testid="briefing-confirm-button"
            >
              {confirmMutation.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1 h-4 w-4" />
              )}
              {t({ ko: "브리핑 확정", en: "Confirm" })}
            </Button>
          )}
        </div>

        {/* 우측: PDF popover + Preview PDF — 출력 액션 그룹 (FPL/W&B 컨벤션 동일) */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* PDF 첨부 파일 목록 Popover — useDocumentList("briefing-sheet", briefingKey) 사용 */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-sm gap-1.5"
                disabled={documents.length === 0 && !historyQuery.isPending}
                data-testid="briefing-pdf-popover-trigger"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {historyQuery.isPending
                    ? t({ ko: "PDF 불러오는 중...", en: "Loading PDFs..." })
                    : `PDF (${documents.length})`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-80 p-2 space-y-1"
              align="end"
              data-testid="briefing-pdf-popover-content"
            >
              {historyQuery.isPending ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t(L.loading)}
                </p>
              ) : historyQuery.isError ? (
                <p className="text-xs text-destructive px-2 py-1">
                  {t({
                    ko: "이력을 불러오지 못했습니다.",
                    en: "Failed to load history.",
                  })}
                </p>
              ) : documents.length === 0 ? (
                <p className="text-xs text-muted-foreground px-2 py-1">
                  {t({ ko: "첨부된 PDF가 없습니다.", en: "No attached PDFs." })}
                </p>
              ) : (
                documents.map((doc) => (
                  <div
                    key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                    className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                    data-testid={`briefing-file-row-${doc.version ?? doc.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-mono text-xs">
                          rev {doc.version ?? "-"}
                        </Badge>
                        <span className="font-medium truncate">
                          {doc.originalFilename ?? "-"}
                        </span>
                      </div>
                      <p className="text-muted-foreground font-mono text-xs mt-0.5">
                        {doc.createdBy ?? "-"}
                        {doc.createdAt ? ` · ${doc.createdAt}` : ""}
                      </p>
                    </div>
                    <a
                      href={getDocumentFileUrl(
                        "briefing-sheet",
                        briefingKey ?? scheduleId,
                        doc.version,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                      title={t(L.download)}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))
              )}
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            size="sm"
            onClick={() => setPreviewOpen(true)}
            // 앵커 미확정 구간에서는 미리보기도 금지 — 앵커가 아닌 편명·레그로 PDF 가 만들어진다.
            disabled={!briefingKey}
            data-testid="briefing-preview-pdf-button"
            title={t({
              ko: "브리핑 시트 PDF 미리보기 (다운로드·업로드 가능)",
              en: "Preview Briefing PDF (download / upload)",
            })}
          >
            <FileText className="mr-1 h-4 w-4" />
            {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
          </Button>
        </div>
      </div>

      {/* sticky 헤더 아래 스크롤 영역 */}
      <div className="space-y-4 pt-4 pb-4">
        {anchorFailed ? (
          // 앵커(문서 키) 확정 실패 — 잘못된 키로 중복 문서가 생기지 않도록 폼 자체를 열지 않는다.
          <div
            className="rounded-md border border-destructive/30 bg-destructive/5 p-6 text-center"
            data-testid="briefing-anchor-error"
          >
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="mb-3 text-sm text-muted-foreground">
              {t({
                ko: "스케줄 정보를 불러오지 못해 브리핑을 열 수 없습니다.",
                en: "Failed to load schedule info — briefing cannot be opened.",
              })}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void scheduleDetail.refetch();
                void tripQuery.refetch();
              }}
              data-testid="briefing-anchor-retry"
            >
              {t(L.retry)}
            </Button>
          </div>
        ) : versionsQuery.isPending ? (
          <div className="space-y-4" data-testid="briefing-loading">
            <Skeleton className="h-12 rounded-md" />
            <div className="rounded-lg border p-4 space-y-3">
              <Skeleton className="h-4 w-32" />
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
              </div>
            </div>
            <div className="rounded-lg border p-4 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        ) : (
          <>
            {/* 메타 카드 — 기존 브리핑이 있을 때만 */}
            {isExisting && (
              <div className="space-y-1.5 rounded-md border border-border bg-muted/40 p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-mono text-foreground">
                    {existing?.briefingNo ?? "-"}
                  </span>
                  {isApproved ? (
                    <Badge
                      variant="outline"
                      className="border-success/20 bg-success/10 text-success" // 확정 → success
                    >
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      {t({ ko: "PIC 확정", en: "PIC Confirmed" })}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-warning/20 bg-warning/10 text-warning" // 초안/미확정 → warning
                    >
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      {t({ ko: "초안", en: "Draft" })}
                    </Badge>
                  )}
                  {existing?.riskLevel && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono",
                        getStatusConfig(RISK_LEVEL, existing.riskLevel).color,
                      )}
                    >
                      {statusLabel(t, RISK_LEVEL[existing.riskLevel]?.label ?? existing.riskLevel)}
                    </Badge>
                  )}
                </div>
                {existing?.picId && isApproved && (
                  <p className="text-muted-foreground">
                    {t({ ko: "PIC 확인", en: "PIC" })}: {existing.picId}
                  </p>
                )}
              </div>
            )}

            {/* 빈 브리핑 안내 배너 — 저장된 브리핑이 없을 때 */}
            {!isExisting && formHydrated && (
              <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                <Info className="h-4 w-4 flex-none" />
                {t({
                  ko: "저장된 브리핑이 없습니다. 내용을 입력하고 저장하세요.",
                  en: "No briefing saved yet. Fill in the form and save.",
                })}
              </div>
            )}

            {/* 폼 — RiskLevel + 차트 + 위험평가/브리핑.
              key={scheduleId} 로 스케줄 전환 시 재마운트 → Radix Select 내부 state 초기화. */}
            {formHydrated && (
              <div key={`briefing-form-${scheduleId}`} className="space-y-4">
                {/* 첨부 차트 — SIGWX/wind·temp/NOTAM 수동 캡처 이미지 (PDF 임베드 전용) */}
                <div
                  className="rounded-lg border bg-card p-4 space-y-3"
                  data-testid="briefing-charts-section"
                >
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    {t({ ko: "차트 첨부", en: "Chart Attachments" })}
                    <Badge
                      variant="outline"
                      className="text-xs font-mono text-muted-foreground"
                    >
                      {t({ ko: "PDF 임베드", en: "PDF embed" })}
                    </Badge>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t({
                      ko: "정부 항공기상·NOTAM 사이트에서 캡처한 이미지를 첨부하면 PDF에 포함됩니다. 첨부하면 이 PC의 브라우저에 자동 저장됩니다(다른 PC·사용자에게는 보이지 않음).",
                      en: "Capture charts from government weather/NOTAM sites and attach them here to embed in the PDF. Attached charts are saved automatically in this browser (not visible on other PCs or to other users).",
                    })}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <ChartUploadSlot
                      label={t({ ko: "저고도 SIGWX 예보", en: "Low-Level SIGWX" })}
                      href="https://global.amo.go.kr/forecast/sigwx-altitude.do"
                      value={charts.sigwx}
                      onChange={(dataUrl) => updateCharts({ sigwx: dataUrl })}
                      onClear={() => updateCharts({ sigwx: "" })}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                    <ChartUploadSlot
                      label={t({ ko: "한반도 바람·기온", en: "Wind / Temp" })}
                      href="https://global.amo.go.kr/weatherMap/detail-wind-temp.do"
                      value={charts.windTemp}
                      onChange={(dataUrl) => updateCharts({ windTemp: dataUrl })}
                      onClear={() => updateCharts({ windTemp: "" })}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                    <ChartUploadSlot
                      label={t({ ko: "NOTAM 지도", en: "NOTAM Map" })}
                      href="https://aim.koca.go.kr/xNotam/index.do?type=map&language=ko_KR"
                      value={charts.notam}
                      onChange={(dataUrl) => updateCharts({ notam: dataUrl })}
                      onClear={() => updateCharts({ notam: "" })}                      pasteHint={t({ ko: "클릭 선택 · 붙여넣기", en: "Click or paste" })}
                    />
                  </div>
                </div>

                {/* 경로 NOTAM — 체크한 항목만 PDF §5 에 첨부 (기본 전부 체크) */}
                <div
                  className="rounded-lg border bg-card p-4 space-y-3"
                  data-testid="briefing-notam-section"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-primary" />
                      {t({ ko: "NOTAM 첨부", en: "NOTAM Attachments" })}
                      {briefingNotams.length > 0 && (
                        <Badge
                          variant="outline"
                          className="text-xs font-mono text-muted-foreground"
                        >
                          {briefingNotams.filter((n) => !excludedNotams.includes(n.notamId)).length}
                          {" / "}
                          {briefingNotams.length}
                        </Badge>
                      )}
                    </h3>
                    {briefingNotams.length > 0 && (
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => updateExcludedNotams([])}
                        >
                          {t({ ko: "전체 선택", en: "Select all" })}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() =>
                            updateExcludedNotams(briefingNotams.map((n) => n.notamId))
                          }
                        >
                          {t({ ko: "전체 해제", en: "Clear all" })}
                        </Button>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t({
                      ko: "운항 경로에 저촉되는 NOTAM 중 체크한 항목만 PDF에 포함됩니다. 선택은 이 PC의 브라우저에 자동 저장됩니다(다른 PC·사용자에게는 보이지 않음).",
                      en: "Only the checked NOTAMs on the flight route are included in the PDF. Your selection is saved automatically in this browser (not visible on other PCs or to other users).",
                    })}
                  </p>
                  {notamPoints.length < 2 ? (
                    <p className="text-sm text-muted-foreground">
                      {t({
                        ko: "출발·도착 헬기장 좌표가 없어 NOTAM을 조회할 수 없습니다.",
                        en: "NOTAMs cannot be fetched without departure/arrival heliport coordinates.",
                      })}
                    </p>
                  ) : notamQuery.isPending ? (
                    <div className="space-y-2">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : notamQuery.isError ? (
                    <p className="text-sm text-destructive">
                      {t({ ko: "NOTAM 조회에 실패했습니다.", en: "Failed to load NOTAMs." })}
                    </p>
                  ) : briefingNotams.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t({
                        ko: "경로에 저촉되는 NOTAM이 없습니다.",
                        en: "No NOTAMs affect this route.",
                      })}
                    </p>
                  ) : (
                    <ScrollArea className="rounded-md border [&>[data-slot=scroll-area-viewport]]:max-h-80">
                      <ul className="divide-y">
                        {briefingNotams.map((n) => (
                          <li key={n.notamId}>
                            {/* relative — Checkbox 의 숨은 absolute input 이 ScrollArea 밖(탭 루트)을 기준 삼아
                                  잘린 목록 높이만큼 페이지 아래 공백을 만드는 것을 막는다. */}
                            <label className="relative flex cursor-pointer items-start gap-2 p-2 hover:bg-muted/50">
                              <Checkbox
                                className="mt-0.5"
                                checked={!excludedNotams.includes(n.notamId)}
                                onCheckedChange={(v) =>
                                  updateExcludedNotams(
                                    v === true
                                      ? excludedNotams.filter((id) => id !== n.notamId)
                                      : [...excludedNotams, n.notamId],
                                  )
                                }
                                data-testid={`briefing-notam-${n.notamId}`}
                              />
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-start gap-2">
                                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                                    <span className="font-mono text-xs font-semibold">
                                      {n.location ? `${n.location} · ` : ""}
                                      {n.notamId}
                                    </span>
                                    {n.category && (
                                      <span className="text-xs text-muted-foreground truncate">
                                        {n.category}
                                      </span>
                                    )}
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-xs h-5 px-1.5 shrink-0",
                                      n.level === "warn"
                                        ? "bg-destructive/10 text-destructive border-destructive/20"
                                        : "bg-info/10 text-info border-info/20",
                                    )}
                                  >
                                    {n.level === "warn"
                                      ? t({ ko: "경고", en: "WARN" })
                                      : t({ ko: "정보", en: "INFO" })}
                                  </Badge>
                                </div>
                                <p className="text-xs text-foreground line-clamp-2">
                                  {n.text}
                                </p>
                              </div>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </ScrollArea>
                  )}
                </div>

                {/* 위험 평가 카드 — 위험 등급 + 위험 평가 텍스트 */}
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-primary" />
                    {t({ ko: "위험 평가", en: "Risk Assessment" })}
                  </h3>
                  <BriefingField
                    label={{ ko: "위험 등급", en: "Risk Level" }}
                    options={BRIEFING_RISK_LEVELS}
                    value={form.riskLevel ?? ""}
                    onChange={(v) => update("riskLevel", v || undefined)}
                  />
                  <BriefingTextarea
                    label={{ ko: "위험 평가 내용", en: "Risk Assessment" }}
                    placeholder={
                      !form.riskLevel
                        ? { ko: "위험 등급 선택 후 입력 가능", en: "Select a risk level first" }
                        : { ko: "기상/지형/장비/인적 요인 등", en: "Weather, terrain, equipment, human factors..." }
                    }
                    rows={3}
                    value={form.riskAssessment ?? ""}
                    onChange={(v) => update("riskAssessment", v)}
                    disabled={!form.riskLevel}
                  />
                </div>

                {/* 브리핑 카드 — 승무원/승객/특이사항 */}
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    {t({ ko: "브리핑", en: "Briefing" })}
                  </h3>
                  <BriefingTextarea
                    label={{ ko: "승무원 브리핑", en: "Crew Briefing" }}
                    rows={3}
                    value={form.crewBriefing ?? ""}
                    onChange={(v) => update("crewBriefing", v)}
                  />
                  <BriefingTextarea
                    label={{ ko: "승객 브리핑", en: "Passenger Briefing" }}
                    rows={3}
                    value={form.passengerBriefing ?? ""}
                    onChange={(v) => update("passengerBriefing", v)}
                  />
                  <BriefingTextarea
                    label={{ ko: "특이사항", en: "Special Instructions" }}
                    rows={2}
                    value={form.specialInstructions ?? ""}
                    onChange={(v) => update("specialInstructions", v)}
                  />
                </div>
              </div>
            )}

            {/* 시스템 / 메타 카드 — briefedBy/briefedAt/approvedBy/weatherCacheId */}
            {isExisting && (existing?.briefedBy || existing?.approvedBy || existing?.weatherCacheId) && (
              <div className="rounded-lg border bg-card p-4 space-y-2" data-testid="briefing-meta-card">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Info className="h-4 w-4 text-muted-foreground" />
                  {t({ ko: "시스템 정보", en: "System Info" })}
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {existing?.briefedBy && (
                    <>
                      <dt className="text-muted-foreground">
                        {t({ ko: "브리핑 실시자", en: "Briefed By" })}
                      </dt>
                      <dd className="text-foreground">
                        {existing.briefedBy}
                        {existing.briefedAt && (
                          <span className="text-muted-foreground ml-1 font-mono">
                            · {existing.briefedAt}
                          </span>
                        )}
                      </dd>
                    </>
                  )}
                  {existing?.approvedBy && (
                    <>
                      <dt className="text-muted-foreground">
                        {t({ ko: "승인자", en: "Approved By" })}
                      </dt>
                      <dd className="text-foreground">{existing.approvedBy}</dd>
                    </>
                  )}
                  {existing?.weatherCacheId && (
                    <>
                      <dt className="text-muted-foreground">
                        {t({ ko: "기상 캐시 ID", en: "Weather Cache ID" })}
                      </dt>
                      <dd className="font-mono text-xs text-muted-foreground truncate">
                        {existing.weatherCacheId}
                      </dd>
                    </>
                  )}
                </dl>
              </div>
            )}
          </>
        )}
      </div>

      {/* 브리핑 시트 PDF 미리보기 통합 다이얼로그 — 공용 PdfPreviewDialog 사용 */}
      <PdfPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t({ ko: "브리핑 시트 PDF 미리보기", en: "Briefing Sheet PDF Preview" })}
        description={t({
          ko: "현재 브리핑 내용으로 자동 생성된 PDF 입니다. 저장된 OFP·W&B PDF 가 있으면 뒤에 함께 붙습니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
          en: "Auto-generated from current briefing, with saved OFP and W&B PDFs appended when available. Preview, then download or upload directly to BE.",
        })}
        generateBlob={async () => {
          const fpl = fplQuery.data;
          const pdfLegs = briefingLegs;
          // 구간·기상·NOTAM 은 trip 전체 기준 — 출발지는 1편째, 도착지는 마지막 레그.
          const depHeli = pdfLegs[0]?.departureHeliportId;
          const arrHeli = pdfLegs[pdfLegs.length - 1]?.arrivalHeliportId;

          // 브리핑 뒤에 붙일 첨부 — 앞 탭에서 작성·저장한 최신 PDF. OFP 는 연결편 단위
          // (tripId = ofpId), W&B 는 구간별. 저장본이 없으면 건너뛴다. 기상 조회와 병렬로 받는다.
          const appendixPromise = Promise.all([
            sched?.tripId
              ? fetchDocumentFileBlob("ofp", sched.tripId)
              : Promise.resolve(null),
            ...pdfLegs.map((leg) =>
              leg.id ? fetchDocumentFileBlob("wb", leg.id) : Promise.resolve(null),
            ),
          ]);

          const heliports = heliportsQuery.data ?? [];

          // 기상 조회 대상 — 레그별 출발·도착 헬기장(중복 제외) + 항로 고정 공항.
          // 헬기장 코드가 기상 관측소가 아니면(장외이착륙장 등) 무자료라, metarCandidates 가
          // 준 후보(마스터 ICAO → 인근 관측 공항 순)를 METAR 가 나올 때까지 차례로 시도한다.
          const endpointCodes: string[] = [];
          for (const leg of pdfLegs) {
            for (const code of [leg.departureHeliportId, leg.arrivalHeliportId]) {
              if (code && !endpointCodes.includes(code)) endpointCodes.push(code);
            }
          }
          const fetchStationWx = async (icao: string) => {
            const [metar, taf] = await Promise.all([
              fetchAirportWeather(icao, "METAR").catch(() => null),
              fetchAirportWeather(icao, "TAF").catch(() => null),
            ]);
            return { metar: metar?.rawText ?? undefined, taf: taf?.rawText ?? undefined };
          };
          const fetchWeather = async () => {
            const endpointWx = await Promise.all(
              endpointCodes.map(async (code) => {
                const found = metarCandidates(code, heliports);
                const candidates: MetarCandidate[] =
                  found.length > 0 ? found : [{ icao: code, nearby: false }];
                const labelOf = (c: MetarCandidate) =>
                  c.nearby
                    ? t({
                        ko: `${code} 인근 · ${c.label ?? ""}`,
                        en: `near ${code} · ${c.label ?? ""}`,
                      })
                    : undefined;
                for (const c of candidates) {
                  const wx = await fetchStationWx(c.icao);
                  if (wx.metar) return { icaoCode: c.icao, label: labelOf(c), ...wx };
                }
                return { icaoCode: candidates[0].icao, label: labelOf(candidates[0]) };
              }),
            );
            const result: {
              icaoCode: string;
              label?: string;
              metar?: string;
              taf?: string;
            }[] = [];
            for (const w of endpointWx) {
              if (!result.some((r) => r.icaoCode === w.icaoCode)) result.push(w);
            }
            const enroute = await Promise.all(
              ENROUTE_WEATHER_STATIONS.filter(
                (s) => !result.some((r) => r.icaoCode === s.icao),
              ).map(async (s) => ({
                icaoCode: s.icao,
                label: s.label,
                ...(await fetchStationWx(s.icao)),
              })),
            );
            return [...result, ...enroute];
          };

          // 기상(METAR/TAF) 조회 — 실패해도 PDF 는 "-" 로 생성. NOTAM 목록이 아직 없으면
          // (조회 중·실패) 여기서 한 번 더 받는다. 탭에서 체크 해제한 NOTAM 은 뺀다.
          const [weather, routeNotams] = await Promise.all([
            fetchWeather(),
            notamQuery.data ??
              (notamPoints.length >= 2 && sched?.flightDate
                ? notamQuery.refetch().then((r) => r.data ?? null)
                : Promise.resolve(null)),
          ]);
          const notams = toBriefingNotams(
            routeNotams ?? [],
            fpl?.cruisingLevel,
          ).filter((n) => !excludedNotams.includes(n.notamId));

          // ATS FPL 전문(raw ICAO Doc4444) — FPL 데이터 + schedule + 항공기 모델 조립
          const fplMessage = buildIcaoFplMessage({
            callsign: sched?.callsign,
            flightRules: fpl?.flightRules,
            flightType: fpl?.flightType,
            aircraftModel: aircraftQuery.data?.aircraftModel,
            departureAerodrome: fpl?.departureAerodrome ?? depHeli,
            departureTime: fpl?.departureTime,
            cruisingSpeed: fpl?.cruisingSpeed,
            cruisingLevel: fpl?.cruisingLevel,
            route: fpl?.route,
            destinationAerodrome: fpl?.destinationAerodrome ?? arrHeli,
            totalEet: fpl?.totalEet,
            alternateAerodrome: fpl?.alternateAerodrome,
            secondAlternate: fpl?.secondAlternate,
            dof: fpl?.dof ?? sched?.flightDate,
            operator: fpl?.operator,
            regMark: fpl?.regMark ?? sched?.aircraftId,
            selcalCode: fpl?.selcalCode,
            departureAlternate: fpl?.departureAlternate,
            otherInfo: fpl?.otherInfo,
            endurance: fpl?.endurance,
            personsOnBoard: fpl?.personsOnBoard,
            emergencyEquipment: fpl?.emergencyEquipment,
            pilotInCommand: fpl?.pilotInCommand,
            supplementaryInfo: fpl?.supplementaryInfo,
          });
          const fplTitle =
            [sched?.callsign, sched?.routeDescription]
              .filter(Boolean)
              .join(" ") || undefined;

          // 첨부 차트 — 업로드된 것만 (라벨 + data URL)
          const chartList = [
            {
              label: t({ ko: "저고도 SIGWX 예보", en: "Low-Level SIGWX" }),
              dataUrl: charts.sigwx,
            },
            {
              label: t({ ko: "한반도 바람·기온", en: "Wind / Temp" }),
              dataUrl: charts.windTemp,
            },
            {
              label: t({ ko: "NOTAM 지도", en: "NOTAM Map" }),
              dataUrl: charts.notam,
            },
          ].filter((c) => c.dataUrl);

          const { generateBriefingPdfBlob } = await import(
            "@/lib/briefing-pdf"
          );
          const briefingBlob = await generateBriefingPdfBlob({
            schedule: {
              // 연결편이면 문서가 쌓이는 앵커(1편째) 편명 — 파일명·문서함과 일치시킨다.
              scheduleNo: pdfLegs[0]?.scheduleNo ?? sched?.scheduleNo,
              flightDate: sched?.flightDate,
              aircraftId: sched?.aircraftId,
              departureHeliportId: depHeli,
              arrivalHeliportId: arrHeli,
            },
            // 레그 표 — 레그가 2개 이상일 때만 PDF 에 렌더된다.
            legs: pdfLegs.map((leg) => ({
              legSequence: leg.legSequence,
              scheduleNo: leg.scheduleNo,
              departureHeliportId: leg.departureHeliportId,
              arrivalHeliportId: leg.arrivalHeliportId,
              etd: leg.etd,
              eta: leg.eta,
            })),
            briefing: {
              briefingNo: existing?.briefingNo,
              riskLevel: form.riskLevel,
              riskAssessment: form.riskAssessment,
              crewBriefing: form.crewBriefing,
              passengerBriefing: form.passengerBriefing,
              specialInstructions: form.specialInstructions,
              weatherInfo: existing?.weatherInfo,
              notamInfo: existing?.notamInfo,
              routeInfo: existing?.routeInfo,
              briefedBy: existing?.briefedBy,
              briefedAt: existing?.briefedAt,
              picId: existing?.picId,
              picConfirmed: existing?.picConfirmed,
              approvedBy: existing?.approvedBy,
            },
            fpl: {
              callsign: sched?.callsign,
              flightRules: fpl?.flightRules,
              route: fpl?.route,
              cruisingSpeed: fpl?.cruisingSpeed,
              cruisingLevel: fpl?.cruisingLevel,
              departureTime: fpl?.departureTime,
              totalEet: fpl?.totalEet,
              pic: fpl?.pilotInCommand,
              personsOnBoard: fpl?.personsOnBoard,
            },
            weather,
            notams,
            charts: chartList,
            fplMessage,
            fplTitle,
          });
          const appendix = (await appendixPromise).filter(
            (b): b is Blob => b !== null,
          );
          return mergePdfBlobs(briefingBlob, appendix);
        }}
        filename={safePdfFilename({
          prefix: "BRIEFING",
          // 파일은 앵커(1편째) 문서함에 쌓이므로 파일명도 앵커 편명 기준.
          scheduleNo: tripLegs[0]?.scheduleNo ?? sched?.scheduleNo,
          flightDate: sched?.flightDate ?? "",
          suffix: nextPdfIndex,
        })}
        onUpload={async (file) => {
          if (!briefingKey) return;
          try {
            await uploadMutation.mutateAsync({ key: briefingKey, file });
            toast.success(
              t({ ko: `${file.name} 업로드 완료`, en: `Uploaded ${file.name}` })
            );
            setPreviewOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" })
            );
            console.error(err);
          }
        }}
        uploadPending={uploadMutation.isPending}
        canUpload={!!briefingKey}
        uploadDisabledTitle={t({
          ko: "스케줄 저장 후 업로드 가능",
          en: "Save schedule before uploading",
        })}
        testIdPrefix="briefing-preview"
      />
    </div>
  );
}

function BriefingField({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: LangMap;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="h-9 text-sm">
          {/* Radix ItemText 자동 추출이 Badge children 에서 실패 → 선택값 배지를 명시 렌더 */}
          <SelectValue placeholder="-">
            {value ? <StatusBadge config={RISK_LEVEL} value={value} /> : null}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              <StatusBadge config={RISK_LEVEL} value={o} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function BriefingTextarea({
  label,
  placeholder,
  rows,
  value,
  onChange,
  disabled,
}: {
  label: LangMap;
  placeholder?: LangMap;
  rows: number;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <Textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ? t(placeholder) : undefined}
        disabled={disabled}
        className="text-sm"
      />
    </div>
  );
}
