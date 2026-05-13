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
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
  useScheduleDetail,
  useUpsertBriefing,
  useConfirmBriefing,
  useBriefingVersions,
  type BriefingCreateRequest,
} from "@/services/schedule";
import { useDocumentList, getDocumentFileUrl } from "@/services/documents";

type LangMap = { ko: string; en: string };

// BE enum 미확정 — sync 시점 추정값. BE 확정 후 src/lib/status.ts 로 이전 권장.
const RISK_LEVEL_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const BRIEFING_TYPE_OPTIONS = [
  "PRE_FLIGHT",
  "ROUTE",
  "WEATHER",
  "POST_FLIGHT",
] as const;
// aircraftStatus enum — BriefingSheetRequest 미포함(Response 전용). UI 표시 전용.
const AIRCRAFT_STATUS_OPTIONS = ["AVAILABLE", "MAINTENANCE", "GROUNDED"] as const;

const RISK_TONE: Record<string, string> = {
  LOW: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  MEDIUM: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
  HIGH: "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30",
  CRITICAL: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
};

interface Props {
  scheduleId: string;
}

// 신규 필드 3종은 BriefingSheetRequest 에 미포함 (Response 전용).
// BE 스키마 업데이트 이후 BriefingCreateRequest 에 추가 필요 — 현재 UI 표시만 구현.
type ExtraFields = {
  fuelAvailability: boolean;
  aircraftStatus: string;
  heliportStatusSnapshot: string;
};

export function ScheduleBriefingTab({ scheduleId }: Props) {
  const { t } = useLanguage();
  const scheduleDetail = useScheduleDetail(scheduleId);
  const briefingSheetId = scheduleDetail.data?.briefingSheetId;
  const briefingQuery = useBriefing(scheduleId);
  const upsertMutation = useUpsertBriefing(scheduleId, briefingSheetId);
  const confirmMutation = useConfirmBriefing(scheduleId);

  // Briefing 문서 이력 — /documents/briefing-sheet/{scheduleId}/list (revision DESC).
  const historyQuery = useDocumentList("briefing-sheet", scheduleId);
  // Briefing 버전 이력 — GET /api/v1/briefing-sheets/{scheduleId}/versions (최신순)
  const versionsQuery = useBriefingVersions(scheduleId);

  const [form, setForm] = React.useState<BriefingCreateRequest>({});
  const [hydrated, setHydrated] = React.useState(false);

  // 신규 필드 로컬 상태 — BriefingSheetRequest 업데이트 전까지 저장 API 미연동.
  const [extra, setExtra] = React.useState<ExtraFields>({
    fuelAvailability: false,
    aircraftStatus: "",
    heliportStatusSnapshot: "",
  });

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
      // Response 필드에서 신규 필드 초기화.
      setExtra({
        fuelAvailability: b.fuelAvailability ?? false,
        aircraftStatus: b.aircraftStatus ?? "",
        heliportStatusSnapshot: b.heliportStatusSnapshot ?? "",
      });
      setHydrated(true);
    }
  }, [briefingQuery.data, hydrated]);

  const update = <K extends keyof BriefingCreateRequest>(
    key: K,
    value: BriefingCreateRequest[K]
  ) => {
    setForm((prev: BriefingCreateRequest) => ({ ...prev, [key]: value }));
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
    const briefingId = briefingQuery.data?.id;
    if (!briefingId) return;
    try {
      await confirmMutation.mutateAsync(briefingId);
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
  // picConfirmed=true 면 PIC 확정 완료 (BE: confirm-pic endpoint 기준)
  const isApproved = !!existing?.picConfirmed;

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
                className="border-green-500/20 bg-green-500/10 text-green-600 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
              >
                <CheckCircle2 className="mr-1 h-3 w-3" />
                {t({ ko: "PIC 확정", en: "PIC Confirmed" })}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-yellow-500/20 bg-yellow-500/10 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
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
          {existing?.picId && isApproved && (
            <p className="text-muted-foreground">
              {t({ ko: "PIC 확인", en: "PIC" })}: {existing.picId}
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

      {/* 신규 필드 — 운항 상태 (BriefingSheetRequest 미포함, BE 업데이트 대기 중) */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-ops-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          {t({ ko: "운항 상태", en: "Operational Status" })}
          <Badge variant="outline" className="text-xs font-mono text-muted-foreground">
            {t({ ko: "저장 예정", en: "pending BE" })}
          </Badge>
        </h3>
        {/* 연료 가용성 — boolean → Checkbox */}
        <div className="flex items-center gap-2">
          <Checkbox
            id="briefing-fuel-availability"
            checked={extra.fuelAvailability}
            onCheckedChange={(checked) =>
              setExtra((prev) => ({ ...prev, fuelAvailability: checked === true }))
            }
            disabled={isApproved}
          />
          <Label
            htmlFor="briefing-fuel-availability"
            className="text-xs font-medium text-foreground cursor-pointer"
          >
            {t({ ko: "연료 가용", en: "Fuel Available" })}
          </Label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {/* 항공기 상태 — enum → Select */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "항공기 상태", en: "Aircraft Status" })}
            </Label>
            <Select
              value={extra.aircraftStatus}
              onValueChange={(v) =>
                setExtra((prev) => ({ ...prev, aircraftStatus: v }))
              }
              disabled={isApproved}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder={t({ ko: "선택", en: "Select" })} />
              </SelectTrigger>
              <SelectContent>
                {AIRCRAFT_STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* 헬리포트 상태 — 자유 텍스트 → Input */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "헬리포트 상태", en: "Heliport Status" })}
            </Label>
            <Input
              value={extra.heliportStatusSnapshot}
              onChange={(e) =>
                setExtra((prev) => ({
                  ...prev,
                  heliportStatusSnapshot: e.target.value,
                }))
              }
              placeholder={t({
                ko: "예: 정상 운영 / 야간 조명 점검 중",
                en: "e.g. Normal / Night lighting under maintenance",
              })}
              disabled={isApproved}
              className="h-9 text-sm"
            />
          </div>
        </div>
      </div>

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
          {t({ ko: "브리핑 저장", en: "Save Briefing" })}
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

      {/* 시스템 / 메타 카드 — briefedBy/briefedAt/approvedBy/weatherCacheId */}
      {isExisting && (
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

      {/* Briefing 문서 이력 — /documents/briefing-sheet/{scheduleId}/list */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-history-section">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          {t({ ko: "이력", en: "Revision History" })}
          {historyQuery.data && historyQuery.data.length > 0 && (
            <Badge variant="outline" className="text-xs font-mono">
              {historyQuery.data.length}
            </Badge>
          )}
        </h3>
        {historyQuery.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : historyQuery.isError ? (
          <p className="text-xs text-destructive">
            {t({ ko: "이력을 불러오지 못했습니다.", en: "Failed to load history." })}
          </p>
        ) : !historyQuery.data || historyQuery.data.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t({ ko: "이력이 없습니다.", en: "No history." })}
          </p>
        ) : (
          <div className="space-y-1.5">
            {historyQuery.data.map((doc) => (
              <div
                key={`${doc.id ?? ""}-${doc.version ?? 0}`}
                className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                data-testid={`briefing-history-row-${doc.version ?? doc.id}`}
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
                  href={getDocumentFileUrl("briefing-sheet", scheduleId, doc.version)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                  title={t({ ko: "다운로드", en: "Download" })}
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Briefing 버전 이력 — GET /api/v1/briefing-sheets/{scheduleId}/versions */}
      <div className="rounded-lg border bg-card p-4 space-y-3" data-testid="briefing-versions-section">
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
            {versionsQuery.data.map((b) => (
              <div
                key={`${b.id ?? ""}-${b.createdAt ?? 0}`}
                className="flex items-center gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                data-testid={`briefing-version-row-${b.id}`}
              >
                {/* PIC 확정 여부 아이콘 */}
                {b.picConfirmed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 flex-none" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-yellow-500 dark:text-yellow-400 flex-none" />
                )}
                <span className="text-muted-foreground flex-1 min-w-0 truncate">
                  {b.briefedBy ?? "-"}
                </span>
                {/* 위험등급 배지 */}
                {b.riskLevel && (
                  <Badge
                    variant="outline"
                    className={`font-mono text-xs flex-none ${RISK_TONE[b.riskLevel] ?? "bg-muted text-muted-foreground"}`}
                  >
                    {b.riskLevel}
                  </Badge>
                )}
                <span className="font-mono text-muted-foreground flex-none">
                  {b.createdAt ? b.createdAt.slice(0, 10) : "-"}
                </span>
              </div>
            ))}
          </div>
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
