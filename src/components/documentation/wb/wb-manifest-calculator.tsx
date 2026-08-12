"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Calculator,
  Save,
  FileText,
  CheckCircle,
  AlertTriangle,
  Info,
  Plane,
  ClipboardList,
  Scale,
  BarChart3,
  Crosshair,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { todayInTz } from "@/lib/tz";
import { cn } from "@/lib/utils";

import {
  AW139_VARIANTS,
  getVariant,
  type AircraftVariant,
} from "@/lib/wb-aircraft-data";
import {
  calculateWb,
  type WbInputs,
  type WbResult,
} from "@/lib/wb-calculator";
import { aggregateCabinZones } from "@/lib/cabin-zone";

import {
  useWeightBalance,
  useCreateWeightBalance,
  useUpdateWeightBalance,
  type WeightBalance,
} from "@/services/weight-balance";
import { useScheduleList, useSchedulePassengers } from "@/services/schedule";

import { WbWeightBreakdownChart } from "./wb-weight-breakdown-chart";
import { WbCgEnvelopeChart } from "./wb-cg-envelope-chart";

// 메인 탭 — 운영 BEW 데이터가 입력된 variant 만 (현재 11석 2종 + 6석 VIP 2종)
const PRIMARY_VARIANTS = AW139_VARIANTS;

/** 부모(액션 헤더)가 외부에서 렌더할 액션 슬롯. onActionsChange 로 emit.
 *  PAX/FPL 컨벤션과 동일하게 PDF 미리보기·다운로드·업로드는 부모가 통합 다이얼로그로 처리.
 *  Calculator 는 저장 액션과 미리보기 가능 여부만 emit. 미리보기 데이터는 onPreviewDataChange 별도 prop. */
export interface WbCalculatorActions {
  onSave: () => void;
  canSave: boolean;
  isSaving: boolean;
  hasSchedule: boolean;
  /** PDF 미리보기 가능 — variant + result 가 모두 준비됐을 때 true */
  canPreview: boolean;
}

interface WbManifestCalculatorProps {
  initialScheduleId?: string | null;
  /** 콤보박스에서 선택된 W&B 버전. 변경 시 fuel/baggage 입력을 해당 버전 값으로 hydrate. */
  selectedWb?: WeightBalance;
  /** 부모가 액션 버튼을 외부에서 렌더할 때 사용. 제공 시 내부 액션 행 숨김. */
  onActionsChange?: (actions: WbCalculatorActions) => void;
  /** 부모가 PDF 미리보기 다이얼로그를 렌더하기 위한 데이터 emit.
   *  variant + result + flightDate(+scheduleNo) 패키지. 계산 결과 변경 시마다 호출. */
  onPreviewDataChange?: (data: WbPreviewData | null) => void;
}

export interface WbPreviewData {
  variant: AircraftVariant;
  result: WbResult;
  flightDate: string;
  scheduleNo?: string;
}

export function WbManifestCalculator({
  initialScheduleId,
  selectedWb,
  onActionsChange,
  onPreviewDataChange,
}: WbManifestCalculatorProps = {}) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  // 운항일자는 KST 기준 (UTC 는 00~09시에 하루 밀림)
  const today = todayInTz();

  // ─── 기체 선택 ────────────────────────────────────────────────────────────
  const [variantId, setVariantId] = React.useState<string>(
    PRIMARY_VARIANTS[0]?.id ?? ""
  );
  const variant: AircraftVariant | undefined = getVariant(variantId);

  // ─── 스케줄 선택 (optional) ───────────────────────────────────────────────
  const [scheduleId, setScheduleId] = React.useState<string>(
    initialScheduleId ?? ""
  );

  // initialScheduleId 변경 시 (선택 변경) 동기화
  React.useEffect(() => {
    if (initialScheduleId !== undefined && initialScheduleId !== null) {
      setScheduleId(initialScheduleId);
    }
  }, [initialScheduleId]);
  const scheduleQuery = useScheduleList({});
  const schedules = scheduleQuery.data ?? [];
  const selectedSchedule = schedules.find((s) => s.id === scheduleId);

  // BE W&B 데이터 (scheduleId 있을 때만)
  const { data: existingWb } = useWeightBalance(scheduleId || null);
  // PAX 데이터 — schedule-detail-panel 의 SchedulePaxTab 과 cache 공유 (queryKey 동일).
  // W&B 신규 작성 시 fwd → mid → aft 순으로 zone capacity 만큼 자동 분배 + baggage 합산.
  const passengersQuery = useSchedulePassengers(scheduleId || null);
  const createWb = useCreateWeightBalance(scheduleId);
  const updateWb = useUpdateWeightBalance(scheduleId);
  // PDF 업로드 / 첨부 목록은 부모(schedule-wb-tab) 가 통합 다이얼로그에서 호출하므로 calculator 에서 제거.

  // ─── 입력 상태 ────────────────────────────────────────────────────────────
  const flightDate = today;
  const [paxFwd, setPaxFwd] = React.useState(0);
  const [paxMid, setPaxMid] = React.useState(0);
  const [paxAft, setPaxAft] = React.useState(0);
  const [baggageKg, setBaggageKg] = React.useState(0);
  const [fuelKg, setFuelKg] = React.useState(0);


  // PDF 미리보기·업로드는 부모(schedule-wb-tab) 가 통합 다이얼로그로 처리.

  // paxRef — effect 내부에서 최신 pax 값을 읽기 위한 ref.
  // [variantId] 단독 deps 를 유지하면서 stale closure 없이 직전 값을 읽기 위해 필요.
  // render 중 직접 mutate 하지 않고, 별도 effect 로 동기화.
  const paxRef = React.useRef({ fwd: 0, mid: 0, aft: 0 });
  React.useEffect(() => {
    paxRef.current = { fwd: paxFwd, mid: paxMid, aft: paxAft };
  });

  // variant 변경 시 PAX count 를 새 좌석 한계로 clamp + FWD 초과분 MID 재배치.
  // - 11석↔11석: clamp no-op → 값 그대로 보존.
  // - 11석→6석 VIP(FWD 0석): FWD 인원을 MID 빈자리로만 이동. MID도 부족하면 버림. AFT로는 흘리지 않음.
  // prev ref 가드: 첫 마운트 시 동작 안 함 + Strict Mode dual-run 호환.
  const prevVariantIdRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (prevVariantIdRef.current === undefined) {
      prevVariantIdRef.current = variantId;
      return;
    }
    if (prevVariantIdRef.current === variantId) return;
    prevVariantIdRef.current = variantId;

    const newVariant = getVariant(variantId);
    if (!newVariant) return;

    const { fwd: prevFwd, mid: prevMid, aft: prevAft } = paxRef.current;
    const { fwd: maxFwd, mid: maxMid, aft: maxAft } = newVariant.seats;

    // 각 존을 새 한계로 clamp
    const clampedFwd = Math.min(prevFwd, maxFwd);
    const clampedMid = Math.min(prevMid, maxMid);
    const clampedAft = Math.min(prevAft, maxAft);

    // FWD 초과분(이전 값 중 새 한계를 넘는 인원)을 MID 빈자리로만 이동.
    // MID 도 꽉 차면 넘치는 만큼 버림 (AFT 로 흘리지 않음).
    const fwdOverflow = prevFwd - clampedFwd; // 새 FWD 한계를 초과한 인원
    const midVacancy = maxMid - clampedMid;   // MID 에 남은 빈 자리
    const movedToMid = Math.min(fwdOverflow, midVacancy);

    setPaxFwd(clampedFwd);
    setPaxMid(clampedMid + movedToMid);
    setPaxAft(clampedAft);
  }, [variantId]);

  // 선택된 W&B 버전 hydrate — load.fuelKg / load.baggageKg + paxZones 적용.
  // BE 응답: load.paxZones: [{zone:"fwd",count:N}, ...] (PaxZone[]).
  // OpenAPI generator 가 LoadBlock.paxZones 를 generic Record 로 떨어뜨려 cast 필요.
  //
  // dep 을 [selectedWb?.id] 로 둔다 — selectedWb reference 가 매 render 새 객체로 emit 되어도
  // id 가 동일하면 effect 미실행 → 사용자 입력 자동 보존. id 가 변경(undefined→A 또는 A→B)될 때만
  // 한 번 hydrate. 이전 dedup ref 패턴은 Strict Mode dual mount + selectedWb reference instability
  // 와 결합해 race 가 발생했으므로 dep 자체로 dedup 책임을 옮긴다.
  // selectedWbRef 로 최신 selectedWb 를 추적 — effect dep 은 .id 만 유지하면서 최신 데이터 접근.
  const selectedWbRef = React.useRef(selectedWb);
  React.useEffect(() => {
    selectedWbRef.current = selectedWb;
  });
  React.useEffect(() => {
    const wb = selectedWbRef.current;
    if (!wb) return;
    setFuelKg(wb.load?.fuelKg ?? 0);
    setBaggageKg(wb.load?.baggageKg ?? 0);
    const rawZones = (wb.load?.paxZones ?? []) as Array<{
      zone?: string;
      count?: number;
    }>;
    if (rawZones.length > 0) {
      const zoneCount = (z: string) =>
        rawZones.find((r) => r.zone === z)?.count ?? 0;
      setPaxFwd(zoneCount("fwd"));
      setPaxMid(zoneCount("mid"));
      setPaxAft(zoneCount("aft"));
    }
  }, [selectedWb?.id]);

  // ScheduleResponse.departureFuel default hydrate — selectedWb 가 없을 때 (= 새 W&B 작성 모드)
  // ops 탭에서 입력한 출발 연료를 fuelKg default 로 자동 적용. selectedWb 가 있으면 그쪽 hydrate 가 우선.
  // hydratedFuelForScheduleRef 로 schedule 당 1회만 실행 — 사용자가 calculator 안에서 fuel 직접 수정한 값을
  // ops 탭 갱신마다 덮어쓰지 않음. departureFuel = 0 일 때는 hydrate 안 하고 ref 도 미갱신 → 나중에 ops 에서
  // 양수로 저장하면 그 시점에 1회 hydrate.
  const hydratedFuelForScheduleRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    hydratedFuelForScheduleRef.current = null;
  }, [scheduleId]);
  React.useEffect(() => {
    if (selectedWb) return;
    const key = scheduleId || "";
    if (hydratedFuelForScheduleRef.current === key) return;
    const f = selectedSchedule?.departureFuel;
    if (typeof f === "number" && f > 0) {
      setFuelKg(f);
      hydratedFuelForScheduleRef.current = key;
    }
  }, [scheduleId, selectedWb?.id, selectedSchedule?.departureFuel, selectedWb]);

  // SchedulePassengerEntry[] → fwd/mid/aft zone 집계 + baggage 합산.
  // - selectedWb 가 있으면 그쪽 paxZones 가 우선 (저장된 manifest 보존).
  // - boardingStatus NO_SHOW / CANCELED 제외한 유효 탑승객만 카운트.
  // - 승객별 cabinZone(FWD/MID/AFT)이 지정돼 있으면 그대로 존에 배치(aggregateCabinZones).
  //   cabinZone 미지정(unassigned) 승객만 잔여 좌석에 fwd → mid → aft 순차 분배(capacity 한도).
  // - baggageWeight 합 > 0 일 때만 baggageKg 갱신 (사용자 수동 입력 보존).
  // hydratedPaxForScheduleRef 로 schedule 당 1회 — variant 자동 reset effect 와 충돌 없이 한 번만 적용.
  const hydratedPaxForScheduleRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    hydratedPaxForScheduleRef.current = null;
  }, [scheduleId]);
  React.useEffect(() => {
    if (selectedWb) return;
    if (!variant) return;
    const key = scheduleId || "";
    if (hydratedPaxForScheduleRef.current === key) return;
    const pax = passengersQuery.data ?? [];
    const activePax = pax.filter(
      (p) =>
        p.boardingStatus !== "NO_SHOW" && p.boardingStatus !== "CANCELED",
    );
    if (activePax.length === 0) return;

    // 지정 존은 그대로 반영, 미지정 인원은 잔여 좌석에 순차 분배.
    const counts = aggregateCabinZones(activePax);
    let fwd = counts.fwd;
    let mid = counts.mid;
    let aft = counts.aft;
    let remaining = counts.unassigned;
    const addFwd = Math.min(remaining, Math.max(0, variant.seats.fwd - fwd));
    fwd += addFwd;
    remaining -= addFwd;
    const addMid = Math.min(remaining, Math.max(0, variant.seats.mid - mid));
    mid += addMid;
    remaining -= addMid;
    const addAft = Math.min(remaining, Math.max(0, variant.seats.aft - aft));
    aft += addAft;
    setPaxFwd(fwd);
    setPaxMid(mid);
    setPaxAft(aft);

    const totalBaggage = activePax.reduce(
      (sum, p) => sum + (p.baggageWeight ?? 0),
      0,
    );
    if (totalBaggage > 0) setBaggageKg(totalBaggage);

    hydratedPaxForScheduleRef.current = key;
  }, [scheduleId, selectedWb?.id, passengersQuery.data, variant?.id, selectedWb, variant]);

  // ─── 계산 — React Compiler 자동 메모이제이션 (useMemo 금지) ─────────────────
  const result: WbResult | null = (() => {
    if (!variant) return null;
    const inputs: WbInputs = {
      paxFwd,
      paxMid,
      paxAft,
      baggageKg,
      fuelKg,
      flightDate: flightDate || today,
    };
    return calculateWb(variant, inputs);
  })();

  // ─── 저장 핸들러 ──────────────────────────────────────────────────────────
  // BE Load 스키마: { paxZones: [{ zone, count }], baggageKg, fuelKg }
  // zone 코드는 swagger 예제대로 소문자 fwd/mid/aft.
  const buildPaxZones = () => [
    { zone: "fwd", count: paxFwd },
    { zone: "mid", count: paxMid },
    { zone: "aft", count: paxAft },
  ];

  const handleSave = async () => {
    if (!scheduleId || !result || !variant) return;
    try {
      const loadBody = { paxZones: buildPaxZones(), fuelKg, baggageKg };
      if (existingWb) {
        // UpdateRequest: load 그룹만 갱신
        await updateWb.mutateAsync({ load: loadBody });
      } else {
        // CreateRequest: aircraft/load/snapshot 필수
        await createWb.mutateAsync({
          aircraft: {
            type: variant.regMark,
            regNo: variant.regMark,
            seatConfig: variant.variantLabel.ko,
            maxGrossWeightKg: variant.maxGrossWeightKg,
          },
          load: loadBody,
          snapshot: {},
        });
      }
      toast.success(
        t({ ko: "W&B 저장 완료", en: "W&B saved successfully" })
      );
    } catch {
      // apiClient 가 자동 toast.error 호출
    }
  };

  const isSaving = createWb.isPending || updateWb.isPending;

  // 핸들러 ref — useEffect 의존배열 변동 없이 최신 핸들러 호출 보장.
  // 매 commit 후 동기화 (render 중 직접 mutation 은 lint 위반).
  const handleSaveRef = React.useRef(handleSave);
  React.useEffect(() => {
    handleSaveRef.current = handleSave;
  });

  const scheduleNo = selectedSchedule?.scheduleNo ?? undefined;

  // 부모 액션 헤더로 액션/상태 emit. onActionsChange 미제공 시 내부 액션 행 자체 렌더.
  // deps 에는 primitive 만 — result 객체는 IIFE 로 매 render 새로 생성되므로
  // 객체 reference 를 dep 에 넣으면 emit → 부모 setState → 자식 re-render → 객체 재생성 → 무한 루프.
  const hasResult = !!result;
  React.useEffect(() => {
    if (!onActionsChange) return;
    onActionsChange({
      onSave: () => handleSaveRef.current(),
      canSave: !!scheduleId && hasResult && !isSaving,
      canPreview: hasResult,
      isSaving,
      hasSchedule: !!scheduleId,
    });
  }, [onActionsChange, scheduleId, hasResult, isSaving]);

  // 미리보기 데이터 emit — variant + result 가 모두 있을 때만 (없으면 null).
  // 부모는 이 데이터로 통합 다이얼로그 안에서 PDF Blob 을 생성한다.
  //
  // ⚠ deps 주의 — `result` 는 IIFE 로 매 render 새 객체. variant 도 동일하게 새 객체일 수 있음.
  // dep 에 그대로 두면 emit → 부모 setState → re-render → 새 객체 → 또 emit … 무한 루프.
  // 해결: input primitive(paxFwd/paxMid/paxAft/baggageKg/fuelKg/variant.id) 만 dep.
  // result 가 input 변경 없이 새 reference 만 만들어지는 경우는 무시한다 (값은 동일).
  // 핸들러/객체는 ref 로 최신값 추적 — 부모가 다른 callback 을 넘기는 회귀에도 안전.
  const onPreviewDataChangeRef = React.useRef(onPreviewDataChange);
  React.useEffect(() => {
    onPreviewDataChangeRef.current = onPreviewDataChange;
  });
  const variantRef = React.useRef(variant);
  React.useEffect(() => {
    variantRef.current = variant;
  });
  const resultRef = React.useRef(result);
  React.useEffect(() => {
    resultRef.current = result;
  });
  React.useEffect(() => {
    const emit = onPreviewDataChangeRef.current;
    if (!emit) return;
    const v = variantRef.current;
    const r = resultRef.current;
    if (!v || !r) {
      emit(null);
      return;
    }
    emit({ variant: v, result: r, flightDate, scheduleNo });
  }, [
    variant?.id,
    paxFwd,
    paxMid,
    paxAft,
    baggageKg,
    fuelKg,
    flightDate,
    scheduleNo,
  ]);

  if (!variant) return null;

  return (
    <div className="flex flex-col gap-2 p-2 h-full overflow-auto">
      {/* ── 헤더: 기체 탭 + (외부 호스트 미제공 시) 액션 버튼 ── */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary flex-none" />
          <h2 className="text-base font-bold">
            {t({ ko: "W&B 계산기", en: "W&B Calculator" })}
          </h2>
        </div>
        <Tabs value={variantId} onValueChange={setVariantId}>
          <TabsList>
            {PRIMARY_VARIANTS.map((v) => (
              <TabsTrigger key={v.id} value={v.id} className="text-xs">
                {v.regMark}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* ── 액션 영역 (상단) — 부모가 외부 헤더로 호스팅하지 않을 때만 렌더.
            저장 버튼만 노출. PDF 미리보기는 부모(schedule-wb-tab) 통합 다이얼로그를 통해서만 호출. ── */}
      {!onActionsChange && (
        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  onClick={handleSave}
                  disabled={
                    !scheduleId ||
                    !result ||
                    isSaving ||
                    !canWrite("documentation")
                  }
                  size="sm"
                  className="gap-1.5"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSaving
                    ? t({ ko: "저장 중…", en: "Saving…" })
                    : t({ ko: "저장", en: "Save" })}
                </Button>
              </span>
            </TooltipTrigger>
            {!scheduleId && (
              <TooltipContent side="top" hideArrow className="bg-popover text-popover-foreground border border-border shadow-md">
                <p className="text-xs">
                  {t({
                    ko: "스케줄을 선택해야 저장할 수 있습니다",
                    en: "Select a schedule to save",
                  })}
                </p>
              </TooltipContent>
            )}
          </Tooltip>
        </div>
      )}

      {/* ── 기체 정보 카드 ── */}
      <div className="rounded-lg border p-3 space-y-2 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Plane className="h-4 w-4 text-primary" />
          {t({ ko: "기체 정보", en: "Aircraft Information" })}
        </h3>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="secondary" className="font-mono text-xs">
            {variant.regMark}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {t(variant.variantLabel)}
          </Badge>
          <Badge variant="outline" className="text-xs">
            Max {variant.maxGrossWeightKg.toLocaleString()} kg
          </Badge>
        </div>
      </div>

      {/* ── 입력 카드 ── */}
      <div className="rounded-lg border p-3 space-y-2 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-primary" />
          {t({ ko: "입력값", en: "Inputs" })}
          {result && (
            <Badge
              variant="outline"
              className={cn(
                "text-xs ml-1",
                result.isSummer
                  ? "border-chart-5 text-chart-5"
                  : "border-chart-2 text-chart-2"
              )}
            >
              {result.isSummer
                ? t({ ko: "하계 75 kg/인", en: "Summer 75 kg/pax" })
                : t({ ko: "동계 77 kg/인", en: "Winter 77 kg/pax" })}
            </Badge>
          )}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
          {/* PAX FWD — 좌석이 있을 때만 표시 (HL9487 / HL9698 등 6석 변형은 FWD 없음).
              Radix Select 는 controlled value 와 SelectItem mount race 로 onValueChange("")
              자동 호출 → state 0 으로 reset 되는 known issue 가 있어 Input 으로 통일. */}
          {variant.seats.fwd > 0 && (
            <div className="space-y-0.5">
              <Label className="text-xs text-muted-foreground">
                PAX FWD (0~{variant.seats.fwd})
              </Label>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={variant.seats.fwd}
                step={1}
                value={paxFwd}
                onChange={(e) => {
                  const v = Math.max(
                    0,
                    Math.min(variant.seats.fwd, Number(e.target.value)),
                  );
                  setPaxFwd(v);
                }}
                onKeyDown={(e) => {
                  if (["e", "+", "-", "."].includes(e.key)) e.preventDefault();
                }}
                className={cn(
                  "h-8",
                  paxFwd > variant.seats.fwd && "border-destructive",
                )}
              />
            </div>
          )}

          {/* PAX MID */}
          <div className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">
              PAX MID (0~{variant.seats.mid})
            </Label>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={variant.seats.mid}
              step={1}
              value={paxMid}
              onChange={(e) => {
                const v = Math.max(
                  0,
                  Math.min(variant.seats.mid, Number(e.target.value)),
                );
                setPaxMid(v);
              }}
              onKeyDown={(e) => {
                if (["e", "+", "-", "."].includes(e.key)) e.preventDefault();
              }}
              className={cn(
                "h-8",
                paxMid > variant.seats.mid && "border-destructive",
              )}
            />
          </div>

          {/* PAX AFT */}
          <div className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">
              PAX AFT (0~{variant.seats.aft})
            </Label>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={variant.seats.aft}
              step={1}
              value={paxAft}
              onChange={(e) => {
                const v = Math.max(
                  0,
                  Math.min(variant.seats.aft, Number(e.target.value)),
                );
                setPaxAft(v);
              }}
              onKeyDown={(e) => {
                if (["e", "+", "-", "."].includes(e.key)) e.preventDefault();
              }}
              className={cn(
                "h-8",
                paxAft > variant.seats.aft && "border-destructive",
              )}
            />
          </div>

          {/* 수하물 */}
          <div className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">
              {t({ ko: "수하물 (kg)", en: "Baggage (kg)" })} (0~
              {variant.maxBaggageKg})
            </Label>
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              max={variant.maxBaggageKg}
              step={1}
              value={baggageKg}
              onChange={(e) => {
                const v = Math.max(0, Number(e.target.value));
                setBaggageKg(v);
              }}
              onKeyDown={(e) => {
                if (["e", "+", "-"].includes(e.key)) e.preventDefault();
              }}
              className={cn(
                "h-8",
                baggageKg > variant.maxBaggageKg && "border-destructive"
              )}
            />
            {baggageKg > variant.maxBaggageKg && (
              <p className="text-xs text-destructive">
                {t({
                  ko: `최대 ${variant.maxBaggageKg} kg 초과`,
                  en: `Exceeds max ${variant.maxBaggageKg} kg`,
                })}
              </p>
            )}
          </div>

          {/* 연료 */}
          <div className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">
              {t({ ko: "연료 (kg)", en: "Fuel (kg)" })}
            </Label>
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step={1}
              value={fuelKg}
              onChange={(e) => setFuelKg(Math.max(0, Number(e.target.value)))}
              onKeyDown={(e) => {
                if (["e", "+", "-"].includes(e.key)) e.preventDefault();
              }}
              className="h-8"
            />
          </div>
        </div>
      </div>

      {/* ── 결과 테이블 ── */}
      {result && (
        <div className="rounded-lg border p-3 space-y-2 bg-card">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" />
              {t({ ko: "W&B 결과표", en: "W&B Results" })}
            </h3>
            {/* 한계 준수 배지 */}
            {result.withinLimits ? (
              <Badge className="bg-success text-success-foreground gap-1 text-xs">
                <CheckCircle className="h-3 w-3" />
                {t({ ko: "한계 내", en: "Within Limits" })}
              </Badge>
            ) : (
              <Badge className="bg-destructive text-destructive-foreground gap-1 text-xs">
                <AlertTriangle className="h-3 w-3" />
                {t({ ko: "한계 초과", en: "Out of Limits" })}
              </Badge>
            )}
          </div>
          <div>
            {/* 초과 항목 인라인 알림 */}
            {!result.withinLimits && (
              <div className="mb-2 space-y-1">
                {result.exceedances.maxGrossWeight && (
                  <ExceedanceAlert
                    message={t({
                      ko: `이륙 중량 초과: ${result.takeoffWeightKg.toFixed(0)} kg > ${variant.maxGrossWeightKg.toLocaleString()} kg`,
                      en: `TOW exceeded: ${result.takeoffWeightKg.toFixed(0)} kg > ${variant.maxGrossWeightKg.toLocaleString()} kg`,
                    })}
                  />
                )}
                {result.exceedances.baggage && (
                  <ExceedanceAlert
                    message={t({
                      ko: `수하물 초과: ${baggageKg} kg > ${variant.maxBaggageKg} kg`,
                      en: `Baggage exceeded: ${baggageKg} kg > ${variant.maxBaggageKg} kg`,
                    })}
                  />
                )}
                {result.exceedances.cgForward && (
                  <ExceedanceAlert
                    message={t({
                      ko: `CG 전방 초과: ${result.cgIn.toFixed(2)} IN < ${variant.cgLimitForwardIn} IN`,
                      en: `CG forward limit: ${result.cgIn.toFixed(2)} IN < ${variant.cgLimitForwardIn} IN`,
                    })}
                  />
                )}
                {result.exceedances.cgAft && (
                  <ExceedanceAlert
                    message={t({
                      ko: `CG 후방 초과: ${result.cgIn.toFixed(2)} IN > ${variant.cgLimitAftIn} IN`,
                      en: `CG aft limit: ${result.cgIn.toFixed(2)} IN > ${variant.cgLimitAftIn} IN`,
                    })}
                  />
                )}
              </div>
            )}

            {/* W&B 테이블 */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "항목", en: "Items" })}
                    </th>
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "수", en: "Count" })}
                    </th>
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "중량 (KG)", en: "Wt (KG)" })}
                    </th>
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "중량 (LB)", en: "Wt (LB)" })}
                    </th>
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "모멘트암 (IN)", en: "Arm (IN)" })}
                    </th>
                    <th className="px-2 py-1 text-center font-medium text-muted-foreground">
                      {t({ ko: "모멘트/100", en: "Moment/100" })}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr
                      key={row.key}
                      className={cn(
                        "border-b border-border/50 transition-colors",
                        row.isGrandTotal &&
                          "bg-primary/10 font-bold border-b-2 border-primary/30",
                        row.isSubtotal &&
                          "bg-muted/30 font-semibold border-b border-border"
                      )}
                    >
                      <td className="px-2 py-1 text-center">
                        {t(row.label)}
                      </td>
                      <td className="px-2 py-1 text-center font-mono tabular-nums text-muted-foreground">
                        {row.count != null ? row.count : "—"}
                      </td>
                      <td className="px-2 py-1 text-center font-mono tabular-nums">
                        {row.weightKg.toFixed(1)}
                      </td>
                      <td className="px-2 py-1 text-center font-mono tabular-nums text-muted-foreground">
                        {row.weightLb.toFixed(1)}
                      </td>
                      <td className="px-2 py-1 text-center font-mono tabular-nums text-muted-foreground">
                        {row.armIn != null ? row.armIn.toFixed(1) : "—"}
                      </td>
                      <td className="px-2 py-1 text-center font-mono tabular-nums">
                        {row.momentDiv100 != null
                          ? row.momentDiv100.toFixed(1)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td
                      colSpan={6}
                      className="px-2 pt-1.5 text-right text-xs text-muted-foreground"
                    >
                      CG:{" "}
                      <span className="font-mono font-semibold">
                        {result.cgIn.toFixed(2)} IN
                      </span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="inline-block ml-1 h-3 w-3 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent side="top" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
                          <p className="text-xs">
                            {t({
                              ko: "CG 엔벨로프 한계값은 placeholder (205~225 IN). 실운항 전 TCDS 확인 필요.",
                              en: "CG envelope limits are placeholder (205~225 IN). Verify with TCDS before operational use.",
                            })}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── 시각화 ── */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {/* 중량 분포 */}
          <div className="rounded-lg border p-3 space-y-2 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              {t({ ko: "중량 분포", en: "Weight Breakdown" })}
            </h3>
            <WbWeightBreakdownChart result={result} />
          </div>

          {/* CG 엔벨로프 */}
          <div className="rounded-lg border p-3 space-y-2 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-primary" />
              {t({ ko: "CG 엔벨로프", en: "CG Envelope" })}
            </h3>
            <WbCgEnvelopeChart variant={variant} result={result} />
          </div>
        </div>
      )}

    </div>
  );
}

// ─── 초과 알림 인라인 컴포넌트 ────────────────────────────────────────────────
function ExceedanceAlert({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-xs text-destructive">
      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-none" />
      <span>{message}</span>
    </div>
  );
}
