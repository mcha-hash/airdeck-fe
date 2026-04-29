"use client";

import * as React from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  AlertTriangle,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useBriefing,
  useUpsertBriefing,
  useConfirmBriefing,
  type BriefingCreateRequest,
} from "@/services/schedule";

type LangMap = { ko: string; en: string };

// BE enum 미확정 — sync 시점 추정값. BE 확정 후 src/lib/status.ts 로 이전 권장.
const RISK_LEVEL_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const BRIEFING_TYPE_OPTIONS = [
  "PRE_FLIGHT",
  "ROUTE",
  "WEATHER",
  "POST_FLIGHT",
] as const;

const RISK_TONE: Record<string, string> = {
  LOW: "bg-green-500/10 text-green-600 border-green-500/20",
  MEDIUM: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  HIGH: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  CRITICAL: "bg-red-500/10 text-red-600 border-red-500/20",
};

interface Props {
  scheduleId: string;
}

export function ScheduleBriefingTab({ scheduleId }: Props) {
  const { t } = useLanguage();
  const briefingQuery = useBriefing(scheduleId);
  const upsertMutation = useUpsertBriefing(scheduleId);
  const confirmMutation = useConfirmBriefing(scheduleId);

  const [form, setForm] = React.useState<BriefingCreateRequest>({});
  const [hydrated, setHydrated] = React.useState(false);

  // 기존 브리핑 응답으로 폼 초기화 (1회만 — 사용자 편집 덮어쓰기 방지).
  React.useEffect(() => {
    if (briefingQuery.data && !hydrated) {
      const b = briefingQuery.data;
      setForm({
        briefingType: b.briefingType,
        riskAssessment: b.riskAssessment,
        crewBriefing: b.crewBriefing,
        passengerBriefing: b.passengerBriefing,
        specialInstructions: b.specialInstructions,
        riskLevel: b.riskLevel,
      });
      setHydrated(true);
    }
  }, [briefingQuery.data, hydrated]);

  const update = <K extends keyof BriefingCreateRequest>(
    key: K,
    value: BriefingCreateRequest[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      await upsertMutation.mutateAsync(form);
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
    try {
      await confirmMutation.mutateAsync();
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

  if (briefingQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const existing = briefingQuery.data;
  const isExisting = !!existing?.id;
  const isApproved = !!existing?.approvedBy;

  return (
    <div className="space-y-4" data-testid="schedule-briefing-tab">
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
                className="border-green-500/20 bg-green-500/10 text-green-600"
              >
                <CheckCircle2 className="mr-1 h-3 w-3" />
                {t({ ko: "확정됨", en: "Confirmed" })}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-yellow-500/20 bg-yellow-500/10 text-yellow-600"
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
                  RISK_TONE[existing.riskLevel] ??
                    "bg-muted text-muted-foreground"
                )}
              >
                {existing.riskLevel}
              </Badge>
            )}
          </div>
          {existing?.briefedBy && (
            <p className="text-muted-foreground">
              {t({ ko: "작성자", en: "Briefed by" })}: {existing.briefedBy}
              {existing.briefedAt && ` · ${existing.briefedAt}`}
            </p>
          )}
          {existing?.approvedBy && (
            <p className="text-muted-foreground">
              {t({ ko: "확정자", en: "Approved by" })}: {existing.approvedBy}
            </p>
          )}
        </div>
      )}

      {/* 폼 */}
      <div className="grid grid-cols-2 gap-4">
        <BriefingField
          label={{ ko: "브리핑 유형", en: "Briefing Type" }}
          options={BRIEFING_TYPE_OPTIONS}
          value={form.briefingType ?? ""}
          onChange={(v) => update("briefingType", v || undefined)}
          disabled={isApproved}
        />
        <BriefingField
          label={{ ko: "위험 등급", en: "Risk Level" }}
          options={RISK_LEVEL_OPTIONS}
          value={form.riskLevel ?? ""}
          onChange={(v) => update("riskLevel", v || undefined)}
          disabled={isApproved}
        />
      </div>

      <BriefingTextarea
        label={{ ko: "위험 평가", en: "Risk Assessment" }}
        placeholder={{
          ko: "기상/지형/장비/인적 요인 등",
          en: "Weather, terrain, equipment, human factors...",
        }}
        rows={3}
        value={form.riskAssessment ?? ""}
        onChange={(v) => update("riskAssessment", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "승무원 브리핑", en: "Crew Briefing" }}
        rows={3}
        value={form.crewBriefing ?? ""}
        onChange={(v) => update("crewBriefing", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "승객 브리핑", en: "Passenger Briefing" }}
        rows={3}
        value={form.passengerBriefing ?? ""}
        onChange={(v) => update("passengerBriefing", v)}
        disabled={isApproved}
      />

      <BriefingTextarea
        label={{ ko: "특이사항", en: "Special Instructions" }}
        rows={2}
        value={form.specialInstructions ?? ""}
        onChange={(v) => update("specialInstructions", v)}
        disabled={isApproved}
      />

      {/* 액션 */}
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSave}
          disabled={upsertMutation.isPending || isApproved}
          data-testid="briefing-save-button"
        >
          {upsertMutation.isPending ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-1 h-4 w-4" />
          )}
          {t({ ko: "저장", en: "Save" })}
        </Button>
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
            {t({ ko: "브리핑 확정", en: "Confirm Briefing" })}
          </Button>
        )}
      </div>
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
          <SelectValue placeholder="-" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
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
