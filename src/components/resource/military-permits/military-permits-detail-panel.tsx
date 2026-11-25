"use client";

import * as React from "react";
import dynamic from "@/lib/dynamic";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, X, Trash2, Save, Shield, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { StatusBadge } from "@/components/common/status-badge";
import { ExpiryCell } from "@/components/common/expiry-cell";
import type { RoutePoint } from "@/components/schedule/route-map";
import { useHeliportList } from "@/services/heliport";
import { useWaypointList } from "@/services/waypoint";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { militaryPermitSchema, flattenIssues } from "@/lib/form-validation";
import type { MilitaryPermit, MilitaryPermitRequest } from "@/services/military-permit";
import { MILITARY_PERMIT_STATUS, statusLabel } from "@/lib/status";
import { L } from "@/lib/i18n/common";

// mapbox-gl + three.js 가 무거워 지도를 안 보는 사용자도 비용을 지불하므로 client-only 지연 로딩.
const RouteMap = dynamic(
  () => import("@/components/schedule/route-map").then((m) => m.RouteMap),
  {
    loading: () => (
      <div className="mt-1 h-[260px] w-full animate-pulse rounded-md border border-border bg-muted/20" />
    ),
  }
);

interface MilitaryPermitsDetailPanelProps {
  permit: MilitaryPermit | null;
  onClose: () => void;
  onSave: (request: MilitaryPermitRequest, permitNo?: string) => Promise<void> | void;
  onDelete: (permitNo: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

type FormState = {
  permitNo: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  waypointSequence: string[];
  issuingAuthority: string;
  validFrom: string;
  validTo: string;
  status: string;
  documentPath: string;
};

function toFormState(p: MilitaryPermit | null): FormState {
  if (!p) {
    return {
      permitNo: "",
      departureHeliportId: "",
      arrivalHeliportId: "",
      waypointSequence: [],
      issuingAuthority: "",
      validFrom: "",
      validTo: "",
      status: "",
      documentPath: "",
    };
  }
  return {
    permitNo: p.permitNo ?? "",
    departureHeliportId: p.departureHeliportId ?? "",
    arrivalHeliportId: p.arrivalHeliportId ?? "",
    waypointSequence: p.waypointSequence ?? [],
    issuingAuthority: p.issuingAuthority ?? "",
    validFrom: p.validFrom ?? "",
    validTo: p.validTo ?? "",
    status: p.status ?? "",
    documentPath: p.documentPath ?? "",
  };
}

export function MilitaryPermitsDetailPanel({
  permit,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: MilitaryPermitsDetailPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const [form, setForm] = React.useState<FormState>(() => toFormState(permit));
  const [errors, setErrors] = React.useState<Partial<Record<string, string>>>({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [waypointPickValue, setWaypointPickValue] = React.useState("");

  React.useEffect(() => {
    setForm(toFormState(permit));
    setErrors({});
    setWaypointPickValue("");
  }, [permit]);

  const isCreating = permit === null;
  const isBusy = isSaving || isDeleting;

  const heliportsQuery = useHeliportList({});
  const heliports = (heliportsQuery.data ?? []).filter(
    (h): h is NonNullable<typeof h> & { heliportCode: string } =>
      typeof h.heliportCode === "string" && h.heliportCode.length > 0
  );

  const waypointsQuery = useWaypointList({});
  const waypoints = (waypointsQuery.data ?? []).filter(
    (w): w is NonNullable<typeof w> & { waypointCode: string } =>
      typeof w.waypointCode === "string" && w.waypointCode.length > 0
  );

  // ── 노선 맵용 좌표 lookup (reactCompiler 메모이제이션 자동 처리) ────────────
  const _depH = heliports.find((x) => x.heliportCode === form.departureHeliportId);
  const mapDeparture: RoutePoint | null =
    _depH && _depH.latitude != null && _depH.longitude != null
      ? { code: _depH.heliportCode, name: _depH.heliportName ?? undefined, lat: _depH.latitude, lon: _depH.longitude }
      : null;

  const _arrH = heliports.find((x) => x.heliportCode === form.arrivalHeliportId);
  const mapArrival: RoutePoint | null =
    _arrH && _arrH.latitude != null && _arrH.longitude != null
      ? { code: _arrH.heliportCode, name: _arrH.heliportName ?? undefined, lat: _arrH.latitude, lon: _arrH.longitude }
      : null;

  const mapWaypoints: RoutePoint[] = form.waypointSequence.flatMap((code) => {
    const w = waypoints.find((x) => x.waypointCode === code);
    if (!w || w.latitude == null || w.longitude == null) return [];
    return [{ code: w.waypointCode, name: w.waypointName ?? undefined, lat: w.latitude, lon: w.longitude }];
  });

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => ({ ...prev, [field as string]: undefined }));
    }
  };

  const handleAddWaypoint = () => {
    if (!waypointPickValue) return;
    if (form.waypointSequence.includes(waypointPickValue)) {
      toast.warning(
        t("resource.military-permits.military-permits-detail-panel.waypointAlreadyAdded")
      );
      return;
    }
    setForm((prev) => ({
      ...prev,
      waypointSequence: [...prev.waypointSequence, waypointPickValue],
    }));
    setWaypointPickValue("");
  };

  const handleRemoveWaypoint = (code: string) => {
    setForm((prev) => ({
      ...prev,
      waypointSequence: prev.waypointSequence.filter((c) => c !== code),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = militaryPermitSchema.safeParse({
      permitNo: form.permitNo,
      departureHeliportId: form.departureHeliportId || undefined,
      arrivalHeliportId: form.arrivalHeliportId || undefined,
      waypointSequence: form.waypointSequence.length > 0 ? form.waypointSequence : undefined,
      issuingAuthority: form.issuingAuthority || undefined,
      validFrom: form.validFrom || undefined,
      validTo: form.validTo || undefined,
      status: form.status || undefined,
      documentPath: form.documentPath || undefined,
    });

    if (!parsed.success) {
      const flat = flattenIssues(parsed.error.issues, t);
      setErrors(flat);
      toast.error(t("resource.military-permits.military-permits-detail-panel.pleaseCheckYourInput"));
      return;
    }

    setErrors({});

    const body: MilitaryPermitRequest = {
      permitNo: form.permitNo.trim(),
      departureHeliportId: form.departureHeliportId || undefined,
      arrivalHeliportId: form.arrivalHeliportId || undefined,
      waypointSequence: form.waypointSequence.length > 0 ? form.waypointSequence : undefined,
      issuingAuthority: form.issuingAuthority || undefined,
      validFrom: form.validFrom || undefined,
      validTo: form.validTo || undefined,
      status: (form.status as MilitaryPermitRequest["status"]) || undefined,
      documentPath: form.documentPath || undefined,
    };

    await onSave(body, permit?.permitNo);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.military-permits.military-permits-detail-panel.deleteMilitaryPermit")}
        description={t("resource.military-permits.military-permits-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          await onDelete(permit!.permitNo as string);
          onClose();
        }}
      />

      {/* 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            {isCreating
              ? t("resource.military-permits.military-permits-detail-panel.newMilitaryPermit")
              : t("resource.military-permits.military-permits-detail-panel.editMilitaryPermit")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.military-permits.military-permits-detail-panel.registerNewMilitaryPermit")
              : `Permit No: ${permit?.permitNo ?? "-"}`}
          </p>
          {!isCreating && permit ? (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <StatusBadge config={MILITARY_PERMIT_STATUS} value={permit.status} />
              <ExpiryCell date={permit.validTo} warnDays={30} />
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && permit?.permitNo ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy || !canWrite("resource")}
              onClick={() => setDeleteOpen(true)}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="info"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="info">
                {t("resource.military-permits.military-permits-detail-panel.info")}
              </TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">
                  {t("resource.military-permits.military-permits-detail-panel.system")}
                </TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">

              {/* ── Info 탭 ── */}
              <TabsContent value="info" className="mt-0 space-y-4">

                {/* 식별 정보 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.military-permits.military-permits-detail-panel.identification")}
                  </h3>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="permitNo"
                      className={cn("text-xs font-medium text-muted-foreground", errors.permitNo && "text-destructive")}
                    >
                      {t("resource.military-permits.military-permits-detail-panel.permitNo")}
                    </Label>
                    <Input
                      id="permitNo"
                      value={form.permitNo}
                      onChange={(e) => update("permitNo", e.target.value)}
                      disabled={!isCreating}
                      required
                      aria-invalid={!!errors.permitNo}
                      className={cn(
                        "h-9 text-sm font-mono",
                        !isCreating && "bg-muted text-muted-foreground cursor-not-allowed",
                        errors.permitNo && "border-destructive focus-visible:ring-destructive/50"
                      )}
                      placeholder={t("resource.military-permits.military-permits-detail-panel.permitNoPlaceholder")}
                    />
                    {errors.permitNo && (
                      <p className="text-xs text-destructive">{errors.permitNo}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="status"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t(L.status)}
                    </Label>
                    <Select
                      value={form.status}
                      onValueChange={(v) => update("status", v === "__NONE__" ? "" : v)}
                    >
                      <SelectTrigger id="status" className="h-9 text-sm">
                        <SelectValue
                          placeholder={t("resource.military-permits.military-permits-detail-panel.select")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">
                          <span className="text-muted-foreground">
                            {t("resource.military-permits.military-permits-detail-panel.none")}
                          </span>
                        </SelectItem>
                        {Object.keys(MILITARY_PERMIT_STATUS).map((k) => (
                          <SelectItem key={k} value={k}>
                            {statusLabel(t, MILITARY_PERMIT_STATUS[k].label)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* 노선 정보 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.military-permits.military-permits-detail-panel.route")}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    {/* 출발 헬리포트 — 마스터 PK 참조: SearchableCombobox 의무 적용 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="militaryPermit-departureHeliportId" className="text-xs font-medium text-muted-foreground">
                        {t("resource.military-permits.military-permits-detail-panel.departureHeliport")}
                      </Label>
                      <SearchableCombobox
                        items={heliports}
                        value={form.departureHeliportId}
                        onChange={(v) => update("departureHeliportId", v)}
                        getKey={(h) => h.heliportCode}
                        getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
                        renderItem={(h) => (
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="font-mono">{h.heliportCode}</span>
                            {h.heliportName && (
                              <span className="text-muted-foreground truncate">{h.heliportName}</span>
                            )}
                          </span>
                        )}
                        placeholder={
                          heliportsQuery.isPending
                            ? t("resource.military-permits.military-permits-detail-panel.loading")
                            : t("resource.military-permits.military-permits-detail-panel.selectHeliport")
                        }
                        searchPlaceholder={t("resource.military-permits.military-permits-detail-panel.searchCodeName")}
                        disabled={heliportsQuery.isPending}
                      />
                    </div>
                    {/* 도착 헬리포트 — 마스터 PK 참조: SearchableCombobox 의무 적용 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="militaryPermit-arrivalHeliportId" className="text-xs font-medium text-muted-foreground">
                        {t("resource.military-permits.military-permits-detail-panel.arrivalHeliport")}
                      </Label>
                      <SearchableCombobox
                        items={heliports}
                        value={form.arrivalHeliportId}
                        onChange={(v) => update("arrivalHeliportId", v)}
                        getKey={(h) => h.heliportCode}
                        getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
                        renderItem={(h) => (
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="font-mono">{h.heliportCode}</span>
                            {h.heliportName && (
                              <span className="text-muted-foreground truncate">{h.heliportName}</span>
                            )}
                          </span>
                        )}
                        placeholder={
                          heliportsQuery.isPending
                            ? t("resource.military-permits.military-permits-detail-panel.loading")
                            : t("resource.military-permits.military-permits-detail-panel.selectHeliport")
                        }
                        searchPlaceholder={t("resource.military-permits.military-permits-detail-panel.searchCodeName")}
                        disabled={heliportsQuery.isPending}
                      />
                    </div>
                  </div>

                  {/* 경유 웨이포인트 시퀀스 */}
                  <div className="space-y-2">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {t("resource.military-permits.military-permits-detail-panel.waypointSequence")}
                    </Label>
                    {/* 추가 행 */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <SearchableCombobox
                          items={waypoints}
                          value={waypointPickValue}
                          onChange={(key) => setWaypointPickValue(key)}
                          getKey={(w) => w.waypointCode}
                          getSearchText={(w) =>
                            `${w.waypointCode} ${w.waypointName ?? ""}`
                          }
                          renderItem={(w) => (
                            <span>
                              <span className="font-mono">{w.waypointCode}</span>
                              {w.waypointName ? (
                                <span className="text-muted-foreground ml-2">
                                  {w.waypointName}
                                </span>
                              ) : null}
                            </span>
                          )}
                          renderSelected={(w) => (
                            <span className="font-mono">{w.waypointCode}</span>
                          )}
                          placeholder={t("resource.military-permits.military-permits-detail-panel.searchWaypoint")}
                          searchPlaceholder={t("resource.military-permits.military-permits-detail-panel.codeName")}
                          emptyMessage={t("resource.military-permits.military-permits-detail-panel.noMatchingWaypoint")}
                          disabled={waypointsQuery.isPending}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddWaypoint}
                        disabled={!waypointPickValue}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        {t("resource.military-permits.military-permits-detail-panel.add")}
                      </Button>
                    </div>
                    {/* 추가된 chip 리스트 */}
                    {form.waypointSequence.length === 0 ? (
                      <p className="text-xs text-muted-foreground pl-1">
                        {t("resource.military-permits.military-permits-detail-panel.directNoWaypoints")}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {form.waypointSequence.map((code, idx) => (
                          <span
                            key={`${code}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-mono"
                          >
                            <span className="text-muted-foreground mr-0.5">
                              {idx + 1}.
                            </span>
                            {code}
                            <button
                              type="button"
                              aria-label={t("resource.military-permits.military-permits-detail-panel.removeCode", { code })}
                              className="ml-0.5 rounded-full hover:text-destructive transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              onClick={() => handleRemoveWaypoint(code)}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 노선 맵 — 출발·도착 헬리포트 좌표가 모두 있을 때만 렌더 */}
                  {mapDeparture && mapArrival ? (
                    <RouteMap
                      departure={mapDeparture}
                      arrival={mapArrival}
                      waypoints={mapWaypoints.length > 0 ? mapWaypoints : undefined}
                      lineOnly
                      initialHeight={260}
                      className="mt-1"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground pl-1 mt-1">
                      {t("resource.military-permits.military-permits-detail-panel.selectDepartureArrivalHeliport")}
                    </p>
                  )}
                </div>

                {/* 유효기간 & 발급 정보 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.military-permits.military-permits-detail-panel.validityIssuance")}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {t("resource.military-permits.military-permits-detail-panel.validFrom")}
                      </Label>
                      <DatePickerHybrid
                        value={form.validFrom}
                        onChange={(v) => update("validFrom", v)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {t("resource.military-permits.military-permits-detail-panel.validTo")}
                      </Label>
                      <DatePickerHybrid
                        value={form.validTo}
                        onChange={(v) => update("validTo", v)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="issuingAuthority"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t("resource.military-permits.military-permits-detail-panel.issuingAuthority")}
                    </Label>
                    <Input
                      id="issuingAuthority"
                      value={form.issuingAuthority}
                      onChange={(e) => update("issuingAuthority", e.target.value)}
                      className="h-9 text-sm"
                      placeholder={t("resource.military-permits.military-permits-detail-panel.eGCapitalDefense")}
                    />
                  </div>
                </div>

                {/* 문서 경로 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.military-permits.military-permits-detail-panel.document")}
                  </h3>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="documentPath"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t("resource.military-permits.military-permits-detail-panel.permitPdfPath")}
                    </Label>
                    <Input
                      id="documentPath"
                      value={form.documentPath}
                      onChange={(e) => update("documentPath", e.target.value)}
                      className="h-9 text-sm font-mono"
                      placeholder="/docs/permits/MIL-2026-0001.pdf"
                    />
                  </div>
                </div>

              </TabsContent>

              {/* ── System 탭 ── */}
              {!isCreating && permit ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">
                      {t("resource.military-permits.military-permits-detail-panel.systemInfo")}
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">
                        {t(L.createdAt)}
                      </dt>
                      <dd className="font-mono">
                        {permit.createdAt
                          ? new Date(permit.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t(L.updatedAt)}
                      </dt>
                      <dd className="font-mono">
                        {permit.updatedAt
                          ? new Date(permit.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                  {/* waypointSequence 상세 표시 */}
                  {(permit.waypointSequence ?? []).length > 0 ? (
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold">
                        {t("resource.military-permits.military-permits-detail-panel.waypointSequence_2")}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {(permit.waypointSequence ?? []).map((code, idx) => (
                          <Badge
                            key={`sys-${code}-${idx}`}
                            variant="outline"
                            className="font-mono text-xs"
                          >
                            <span className="text-muted-foreground mr-1">{idx + 1}.</span>
                            {code}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </TabsContent>
              ) : null}

            </div>
          </ScrollArea>
        </Tabs>

        {/* Footer */}
        <div className="border-t border-border p-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isBusy || !canWrite("resource")}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("resource.military-permits.military-permits-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.military-permits.military-permits-detail-panel.savePermit")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
