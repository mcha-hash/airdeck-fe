"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Calculator,
  Save,
  Printer,
  Upload,
  CheckCircle,
  AlertTriangle,
  Info,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";

import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { useLanguage } from "@/components/layout/language-provider";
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

import {
  useWeightBalance,
  useCreateWeightBalance,
  useUpdateWeightBalance,
} from "@/services/weight-balance";
import { useUploadDocument } from "@/services/documents";
import { useScheduleList, formatScheduleLabel } from "@/services/schedule";

import { WbWeightBreakdownChart } from "./wb-weight-breakdown-chart";
import { WbCgEnvelopeChart } from "./wb-cg-envelope-chart";
import { WbManifestPrintView } from "./wb-manifest-print-view";

// 메인 탭 — 운영 BEW 데이터가 입력된 variant 만 (현재 11석 2종 + 6석 VIP 2종)
const PRIMARY_VARIANTS = AW139_VARIANTS;

interface WbManifestCalculatorProps {
  initialScheduleId?: string | null;
}

export function WbManifestCalculator({
  initialScheduleId,
}: WbManifestCalculatorProps = {}) {
  const { t } = useLanguage();
  const today = new Date().toISOString().slice(0, 10);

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
  const createWb = useCreateWeightBalance(scheduleId);
  const updateWb = useUpdateWeightBalance(scheduleId);
  const uploadDoc = useUploadDocument("wb");

  // ─── 입력 상태 ────────────────────────────────────────────────────────────
  const [flightDate, setFlightDate] = React.useState<string>(today);
  const [paxFwd, setPaxFwd] = React.useState(0);
  const [paxMid, setPaxMid] = React.useState(0);
  const [paxAft, setPaxAft] = React.useState(0);
  const [baggageKg, setBaggageKg] = React.useState(0);
  const [fuelKg, setFuelKg] = React.useState(0);

  // ─── 인쇄 다이얼로그 ──────────────────────────────────────────────────────
  const [printOpen, setPrintOpen] = React.useState(false);
  const pdfInputRef = React.useRef<HTMLInputElement>(null);

  // variant 변경 시 PAX count 초기화 (새 variant 한계 초과 방지)
  React.useEffect(() => {
    setPaxFwd(0);
    setPaxMid(0);
    setPaxAft(0);
  }, [variantId]);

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
  const handleSave = async () => {
    if (!scheduleId || !result || !variant) return;
    try {
      if (existingWb) {
        // UpdateRequest: load 그룹만 갱신
        await updateWb.mutateAsync({
          load: { fuelKg, baggageKg },
        });
      } else {
        // CreateRequest: aircraft/load/snapshot 필수
        await createWb.mutateAsync({
          aircraft: {
            type: variant.regMark,
            regNo: variant.regMark,
            seatConfig: variant.variantLabel.ko,
            maxGrossWeightKg: variant.maxGrossWeightKg,
          },
          load: { fuelKg, baggageKg },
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

  // ─── PDF 업로드 핸들러 ────────────────────────────────────────────────────
  const handlePdfUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !scheduleId) return;
    try {
      await uploadDoc.mutateAsync({ key: scheduleId, file });
      toast.success(
        t({ ko: "PDF 업로드 완료", en: "PDF uploaded successfully" })
      );
    } catch {
      // apiClient 가 자동 toast.error 호출
    }
    // input 초기화
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  };

  const isSaving = createWb.isPending || updateWb.isPending;

  if (!variant) return null;

  return (
    <div className="flex flex-col gap-4 p-4 h-full overflow-auto">
      {/* ── 헤더: 기체 탭 ── */}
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

      {/* ── 비행 정보 카드 ── */}
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm">
            {t({ ko: "비행 정보", en: "Flight Info" })}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 기체 배지 */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              {t({ ko: "기체", en: "Aircraft" })}
            </Label>
            <div className="flex items-center gap-2">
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

          {/* 비행 날짜 */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              {t({ ko: "비행 날짜", en: "Flight Date" })}
            </Label>
            <DatePickerHybrid
              value={flightDate}
              onChange={(v) => setFlightDate(v)}
            />
          </div>

          {/* 스케줄 선택 */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              {t({ ko: "스케줄 (선택)", en: "Schedule (optional)" })}
            </Label>
            <SearchableCombobox
              items={schedules}
              value={scheduleId}
              onChange={(key) => setScheduleId(key)}
              getKey={(s) => s.id ?? ""}
              getSearchText={(s) =>
                formatScheduleLabel(s) + " " + (s.aircraftId ?? "")
              }
              renderItem={(s) => (
                <span className="text-xs">
                  {formatScheduleLabel(s)}
                  {s.aircraftId && (
                    <span className="ml-1 text-muted-foreground font-mono">
                      {s.aircraftId}
                    </span>
                  )}
                </span>
              )}
              placeholder={t({
                ko: "스케줄 선택 (미선택 시 계산 전용)",
                en: "Select schedule (optional)",
              })}
              emptyMessage={t({ ko: "스케줄 없음", en: "No schedules" })}
              searchPlaceholder={t({ ko: "검색…", en: "Search…" })}
            />
          </div>
        </CardContent>
      </Card>

      {/* ── 입력 카드 ── */}
      <Card>
        <CardHeader className="py-3 px-4">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm">
              {t({ ko: "입력값", en: "Inputs" })}
            </CardTitle>
            {result && (
              <Badge
                variant="outline"
                className={cn(
                  "text-xs",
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
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* PAX FWD — 좌석이 있을 때만 표시 (HL9487 / HL9698 등 6석 변형은 FWD 없음) */}
          {variant.seats.fwd > 0 && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                PAX FWD (0~{variant.seats.fwd})
              </Label>
              <Select
                value={String(paxFwd)}
                onValueChange={(v) => setPaxFwd(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: variant.seats.fwd + 1 }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {i}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* PAX MID */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              PAX MID (0~{variant.seats.mid})
            </Label>
            <Select
              value={String(paxMid)}
              onValueChange={(v) => setPaxMid(Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: variant.seats.mid + 1 }, (_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {i}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* PAX AFT */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              PAX AFT (0~{variant.seats.aft})
            </Label>
            <Select
              value={String(paxAft)}
              onValueChange={(v) => setPaxAft(Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: variant.seats.aft + 1 }, (_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {i}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 수하물 */}
          <div className="space-y-1">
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
          <div className="space-y-1">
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
            />
          </div>
        </CardContent>
      </Card>

      {/* ── 결과 테이블 ── */}
      {result && (
        <Card>
          <CardHeader className="py-3 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">
                {t({ ko: "W&B 결과표", en: "W&B Results" })}
              </CardTitle>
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
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {/* 초과 항목 인라인 알림 */}
            {!result.withinLimits && (
              <div className="mb-3 space-y-1">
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
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                      {t({ ko: "항목", en: "Items" })}
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      {t({ ko: "수", en: "Count" })}
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      {t({ ko: "중량 (KG)", en: "Wt (KG)" })}
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      {t({ ko: "중량 (LB)", en: "Wt (LB)" })}
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      {t({ ko: "모멘트암 (IN)", en: "Arm (IN)" })}
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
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
                      <td className="px-3 py-2">
                        {t(row.label)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {row.count != null ? row.count : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.weightKg.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {row.weightLb.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {row.armIn != null ? row.armIn.toFixed(1) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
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
                      className="px-3 pt-2 text-right text-xs text-muted-foreground"
                    >
                      CG:{" "}
                      <span className="font-mono font-semibold">
                        {result.cgIn.toFixed(2)} IN
                      </span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="inline-block ml-1 h-3 w-3 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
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
          </CardContent>
        </Card>
      )}

      {/* ── 시각화 ── */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 중량 분포 */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">
                {t({ ko: "중량 분포", en: "Weight Breakdown" })}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <WbWeightBreakdownChart result={result} />
            </CardContent>
          </Card>

          {/* CG 엔벨로프 */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">
                {t({ ko: "CG 엔벨로프", en: "CG Envelope" })}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <WbCgEnvelopeChart variant={variant} result={result} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── 액션 영역 ── */}
      <div className="flex flex-wrap items-center gap-2 pb-2">
        {/* 저장 버튼 */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button
                onClick={handleSave}
                disabled={!scheduleId || !result || isSaving}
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
            <TooltipContent>
              <p className="text-xs">
                {t({
                  ko: "스케줄을 선택해야 저장할 수 있습니다",
                  en: "Select a schedule to save",
                })}
              </p>
            </TooltipContent>
          )}
        </Tooltip>

        {/* 인쇄 미리보기 버튼 */}
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setPrintOpen(true)}
          disabled={!result}
        >
          <Printer className="h-3.5 w-3.5" />
          {t({ ko: "인쇄 / PDF", en: "Print / PDF" })}
        </Button>

        {/* PDF 업로드 */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={!scheduleId || uploadDoc.isPending}
                onClick={() => pdfInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadDoc.isPending
                  ? t({ ko: "업로드 중…", en: "Uploading…" })
                  : t({ ko: "PDF 업로드", en: "Upload PDF" })}
              </Button>
            </span>
          </TooltipTrigger>
          {!scheduleId && (
            <TooltipContent>
              <p className="text-xs">
                {t({
                  ko: "스케줄을 선택해야 PDF를 업로드할 수 있습니다",
                  en: "Select a schedule to upload PDF",
                })}
              </p>
            </TooltipContent>
          )}
        </Tooltip>
        {/* 숨겨진 파일 input */}
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handlePdfUpload}
        />
      </div>

      {/* ── 인쇄 미리보기 다이얼로그 ── */}
      {result && (
        <Dialog open={printOpen} onOpenChange={setPrintOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] p-0">
            <DialogHeader className="p-4 pb-0">
              <DialogTitle className="text-sm">
                {t({ ko: "인쇄 미리보기", en: "Print Preview" })}
              </DialogTitle>
            </DialogHeader>
            <div className="flex items-center gap-2 px-4 pb-2">
              <Button
                size="sm"
                onClick={() => window.print()}
                className="gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                {t({
                  ko: "인쇄 (브라우저 PDF 저장 선택)",
                  en: "Print (choose Save as PDF)",
                })}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t({
                  ko: "인쇄 대화상자에서 '대상: PDF로 저장' 을 선택하세요",
                  en: "In the print dialog, select 'Save as PDF' as destination",
                })}
              </p>
            </div>
            <ScrollArea className="flex-1 max-h-[70vh]">
              <div id="wb-print-area">
                <WbManifestPrintView
                  variant={variant}
                  result={result}
                  flightDate={flightDate}
                  scheduleNo={selectedSchedule?.scheduleNo ?? undefined}
                />
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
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
