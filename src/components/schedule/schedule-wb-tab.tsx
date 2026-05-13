"use client";

import * as React from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Save,
  Scale,
  History,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useWeightBalance,
  useCreateWeightBalance,
  useUpdateWeightBalance,
  useWeightBalanceVersions,
  type WeightBalanceUpdateRequest,
} from "@/services/weight-balance";

interface Props {
  scheduleId: string;
  // 페이지 단독 사용 (documentation/wb) 시 readOnly. 기본은 schedule-detail-panel 안에서 편집 가능.
  readOnly?: boolean;
}

// 폼 입력: nested load + wbStatus (새 스키마 반영)
type FormState = {
  fuelKg?: number;
  baggageKg?: number;
  wbStatus?: string;
};

const WB_STATUS_OPTIONS = ["DRAFT", "CALCULATED", "APPROVED", "EXECUTED"];

export function ScheduleWbTab({ scheduleId, readOnly = false }: Props) {
  const { t } = useLanguage();
  const wbQuery = useWeightBalance(scheduleId);
  const createMutation = useCreateWeightBalance(scheduleId);
  const updateMutation = useUpdateWeightBalance(scheduleId);

  // W&B 버전 이력 — GET /api/v1/weight-balances/{scheduleId}/versions (최신순)
  const versionsQuery = useWeightBalanceVersions(scheduleId);

  const [form, setForm] = React.useState<FormState>({});
  const [hydrated, setHydrated] = React.useState(false);

  // 서버 데이터 → 폼 초기화 (nested load 구조 반영)
  React.useEffect(() => {
    if (wbQuery.data && !hydrated) {
      const w = wbQuery.data;
      setForm({
        fuelKg: w.load?.fuelKg,
        baggageKg: w.load?.baggageKg,
        wbStatus: w.wbStatus,
      });
      setHydrated(true);
    }
  }, [wbQuery.data, hydrated]);

  const existing = wbQuery.data;
  const isExisting = !!existing?.id;

  const handleSave = async () => {
    try {
      if (isExisting) {
        // UpdateRequest: load 그룹 교체 + wbStatus
        const body: WeightBalanceUpdateRequest = {
          load: {
            fuelKg: form.fuelKg,
            baggageKg: form.baggageKg,
          },
          wbStatus: form.wbStatus,
        };
        await updateMutation.mutateAsync(body);
      } else {
        // CreateRequest: aircraft/load/snapshot 필수 — aircraft/snapshot 은 서버 기본값 사용 목적으로 최소값 전달
        await createMutation.mutateAsync({
          aircraft: { type: "", regNo: "" },
          load: {
            fuelKg: form.fuelKg,
            baggageKg: form.baggageKg,
          },
          snapshot: {},
        });
      }
      toast.success(t({ ko: "W&B가 저장되었습니다.", en: "W&B saved." }));
    } catch (err) {
      toast.error(t({ ko: "W&B 저장 실패", en: "Failed to save W&B" }));
      console.error(err);
    }
  };

  if (wbQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const numericChange = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setForm((prev) => ({
      ...prev,
      [key]: raw === "" ? undefined : Number.parseFloat(raw),
    }));
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  // result.checks: { [key: string]: boolean } — BE "withinLimits" 키로 한계 준수 여부 반환
  const withinLimits = existing?.result?.checks?.["withinLimits"];

  return (
    <div className="space-y-4" data-testid="schedule-wb-tab">
      {/* 메타 카드 */}
      {isExisting && (
        <div className="space-y-1.5 rounded-md border border-border bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-foreground">
              v{existing?.version ?? 1}
            </span>
            {existing?.wbStatus && (
              <Badge variant="outline" className="font-mono">
                {existing.wbStatus}
              </Badge>
            )}
            {withinLimits === true && (
              <Badge
                variant="outline"
                className="border-green-500/20 bg-green-500/10 text-green-600 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
              >
                <CheckCircle2 className="mr-1 h-3 w-3" />
                {t({ ko: "한도 내", en: "Within Limits" })}
              </Badge>
            )}
            {withinLimits === false && (
              <Badge
                variant="outline"
                className="border-red-500/20 bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
              >
                <AlertTriangle className="mr-1 h-3 w-3" />
                {t({ ko: "한도 초과", en: "Out of Limits" })}
              </Badge>
            )}
          </div>
          {existing?.calculatedBy && (
            <p className="text-muted-foreground">
              {t({ ko: "계산자", en: "Calculated by" })}: {existing.calculatedBy}
              {existing.updatedAt && ` · ${existing.updatedAt}`}
            </p>
          )}
        </div>
      )}

      {/* 입력 폼 — Create/Update 가능 필드 */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-foreground">
          {t({ ko: "입력값 (kg)", en: "Inputs (kg)" })}
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <NumericField
            label={{ ko: "연료 (kg)", en: "Fuel (kg)" }}
            value={form.fuelKg}
            onChange={numericChange("fuelKg")}
            disabled={readOnly}
          />
          <NumericField
            label={{ ko: "수하물 (kg)", en: "Baggage (kg)" }}
            value={form.baggageKg}
            onChange={numericChange("baggageKg")}
            disabled={readOnly}
          />
        </div>
        {isExisting && (
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "상태", en: "Status" })}
              </Label>
              <select
                value={form.wbStatus ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    wbStatus: e.target.value || undefined,
                  }))
                }
                disabled={readOnly}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">-</option>
                {WB_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 계산 결과 — Read-only */}
      {isExisting && (
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            {t({ ko: "계산 결과", en: "Calculated" })}
          </h3>
          {/* ResultBlock: aggregates 맵에서 주요 값 추출 */}
          <div className="grid grid-cols-3 gap-3 text-sm">
            <DerivedField
              label={{ ko: "이륙중량 (kg)", en: "Takeoff (kg)" }}
              value={existing?.result?.aggregates?.["takeoffWeight"]?.["weightKg"] as number | undefined}
            />
            <DerivedField
              label={{ ko: "착륙중량 (kg)", en: "Landing (kg)" }}
              value={existing?.result?.aggregates?.["landingWeight"]?.["weightKg"] as number | undefined}
            />
            <DerivedField
              label={{ ko: "연료 (kg)", en: "Fuel (kg)" }}
              value={existing?.load?.fuelKg}
            />
            <DerivedField
              label={{ ko: "수하물 (kg)", en: "Baggage (kg)" }}
              value={existing?.load?.baggageKg}
            />
          </div>
        </div>
      )}

      {/* 액션 */}
      {!readOnly && (
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isPending}
            data-testid="wb-save-button"
          >
            {isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1 h-4 w-4" />
            )}
            {t({ ko: "W&B 저장", en: "Save W&B" })}
          </Button>
        </div>
      )}

      {/* W&B 버전 이력 — GET /api/v1/weight-balances/{scheduleId}/versions */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="wb-history-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          {t({ ko: "이력 (Revision History)", en: "Revision History" })}
          {versionsQuery.data && versionsQuery.data.length > 0 && (
            <Badge variant="outline" className="text-xs font-mono">
              {versionsQuery.data.length}
            </Badge>
          )}
        </h3>
        {versionsQuery.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : !versionsQuery.data || versionsQuery.data.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t({ ko: "이력이 없습니다.", en: "No history." })}
          </p>
        ) : (
          <div className="space-y-1.5">
            {versionsQuery.data.map((wb) => {
              // checks 는 { [key: string]: boolean } — dot notation 가능
              const withinLimits = wb.result?.checks?.["withinLimits"];
              return (
                <div
                  key={`${wb.id ?? ""}-${wb.version ?? 0}`}
                  className="flex items-center gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                  data-testid={`wb-history-row-${wb.version ?? wb.id}`}
                >
                  <Badge variant="outline" className="font-mono text-xs flex-none">
                    rev {wb.version ?? "-"}
                  </Badge>
                  <span className="text-muted-foreground flex-1 min-w-0 truncate">
                    {wb.calculatedBy ?? "-"}
                  </span>
                  {wb.wbStatus && (
                    <Badge variant="outline" className="font-mono text-xs flex-none">
                      {wb.wbStatus}
                    </Badge>
                  )}
                  {withinLimits === true && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 flex-none" />
                  )}
                  {withinLimits === false && (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600 dark:text-red-400 flex-none" />
                  )}
                  <span className="font-mono text-muted-foreground flex-none">
                    {wb.createdAt ? wb.createdAt.slice(0, 10) : "-"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function NumericField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: { ko: string; en: string };
  value: number | undefined;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        step={1}
        value={value ?? ""}
        onChange={onChange}
        disabled={disabled}
        className="h-9 text-sm"
      />
    </div>
  );
}

function DerivedField({
  label,
  value,
  unit,
}: {
  label: { ko: string; en: string };
  value: number | undefined;
  unit?: string;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-0.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {t(label)}
      </Label>
      <p
        className={cn(
          "text-sm font-mono",
          value === undefined ? "text-muted-foreground" : "text-foreground"
        )}
      >
        {value ?? "-"}
        {unit && value !== undefined ? ` ${unit}` : ""}
      </p>
    </div>
  );
}
