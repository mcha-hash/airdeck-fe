"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, X, Trash2, Save, Stamp } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { type Schedule, formatScheduleLabel } from "@/services/schedule";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { opsClearanceSchema, flattenIssues } from "@/lib/form-validation";
import type { OpsClearance, OpsClearanceRequest } from "@/services/ops-clearance";
import { OPS_CLEARANCE_STATUS, statusLabel } from "@/lib/status";
import { L } from "@/lib/i18n/common";

interface OpsClearancesDetailPanelProps {
  clearance: OpsClearance | null;
  onClose: () => void;
  onSave: (request: OpsClearanceRequest, clearanceNo?: string) => Promise<void> | void;
  onDelete: (clearanceNo: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
  /** page.tsx 에서 전달하는 스케줄 목록 (중복 fetch 방지) */
  schedules?: Schedule[];
  /** 스케줄 목록 로딩 중 여부 */
  schedulesLoading?: boolean;
}

type FormState = {
  clearanceNo: string;
  scheduleId: string;
  approver: string;
  validFrom: string;
  validTo: string;
  status: string;
  memo: string;
};

function toFormState(c: OpsClearance | null): FormState {
  if (!c) {
    return {
      clearanceNo: "",
      scheduleId: "",
      approver: "",
      validFrom: "",
      validTo: "",
      status: "",
      memo: "",
    };
  }
  return {
    clearanceNo: c.clearanceNo ?? "",
    scheduleId: c.scheduleId ?? "",
    approver: c.approver ?? "",
    validFrom: c.validFrom ?? "",
    validTo: c.validTo ?? "",
    status: c.status ?? "",
    memo: c.memo ?? "",
  };
}


export function OpsClearancesDetailPanel({
  clearance,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
  schedules: schedulesProp = [],
  schedulesLoading = false,
}: OpsClearancesDetailPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const [form, setForm] = React.useState<FormState>(() => toFormState(clearance));
  const [errors, setErrors] = React.useState<Partial<Record<string, string>>>({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    setForm(toFormState(clearance));
    setErrors({});
  }, [clearance]);

  const isCreating = clearance === null;
  const isBusy = isSaving || isDeleting;

  const schedules = schedulesProp;

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => ({ ...prev, [field as string]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = opsClearanceSchema.safeParse({
      clearanceNo: form.clearanceNo,
      scheduleId: form.scheduleId || undefined,
      approver: form.approver || undefined,
      validFrom: form.validFrom || undefined,
      validTo: form.validTo || undefined,
      status: form.status || undefined,
      memo: form.memo || undefined,
    });

    if (!parsed.success) {
      const flat = flattenIssues(parsed.error.issues, t);
      setErrors(flat);
      toast.error(t("resource.ops-clearances.ops-clearances-detail-panel.pleaseCheckYourInput"));
      return;
    }

    setErrors({});

    const body: OpsClearanceRequest = {
      clearanceNo: form.clearanceNo.trim(),
      scheduleId: form.scheduleId || undefined,
      approver: form.approver || undefined,
      validFrom: form.validFrom || undefined,
      validTo: form.validTo || undefined,
      status: (form.status as OpsClearanceRequest["status"]) || undefined,
      memo: form.memo || undefined,
    };

    await onSave(body, clearance?.clearanceNo);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.ops-clearances.ops-clearances-detail-panel.deleteOpsClearance")}
        description={t("resource.ops-clearances.ops-clearances-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          await onDelete(clearance!.clearanceNo as string);
          onClose();
        }}
      />

      {/* 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Stamp className="h-5 w-5 text-primary" />
            {isCreating
              ? t("resource.ops-clearances.ops-clearances-detail-panel.newOpsClearance")
              : t("resource.ops-clearances.ops-clearances-detail-panel.editOpsClearance")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.ops-clearances.ops-clearances-detail-panel.registerNewOpsClearance")
              : `Clearance No: ${clearance?.clearanceNo ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && clearance?.clearanceNo ? (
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
                {t("resource.ops-clearances.ops-clearances-detail-panel.info")}
              </TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">
                  {t("resource.ops-clearances.ops-clearances-detail-panel.system")}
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
                    {t("resource.ops-clearances.ops-clearances-detail-panel.identification")}
                  </h3>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="clearanceNo"
                      className={cn("text-xs font-medium text-muted-foreground", errors.clearanceNo && "text-destructive")}
                    >
                      {t("resource.ops-clearances.ops-clearances-detail-panel.clearanceNo")}
                    </Label>
                    <Input
                      id="clearanceNo"
                      value={form.clearanceNo}
                      onChange={(e) => update("clearanceNo", e.target.value)}
                      disabled={!isCreating}
                      required
                      aria-invalid={!!errors.clearanceNo}
                      className={cn(
                        "h-9 text-sm font-mono",
                        !isCreating && "bg-muted text-muted-foreground cursor-not-allowed",
                        errors.clearanceNo && "border-destructive focus-visible:ring-destructive/50"
                      )}
                      placeholder={t("resource.ops-clearances.ops-clearances-detail-panel.clearanceNoPlaceholder")}
                    />
                    {errors.clearanceNo && (
                      <p className="text-xs text-destructive">{errors.clearanceNo}</p>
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
                          placeholder={t("resource.ops-clearances.ops-clearances-detail-panel.select")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">
                          <span className="text-muted-foreground">
                            {t("resource.ops-clearances.ops-clearances-detail-panel.none")}
                          </span>
                        </SelectItem>
                        {Object.keys(OPS_CLEARANCE_STATUS).map((k) => (
                          <SelectItem key={k} value={k}>
                            {statusLabel(t, OPS_CLEARANCE_STATUS[k].label)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* 스케줄 연결 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.ops-clearances.ops-clearances-detail-panel.linkedSchedule")}
                  </h3>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {t("resource.ops-clearances.ops-clearances-detail-panel.scheduleOptional")}
                    </Label>
                    <SearchableCombobox
                      items={schedules}
                      value={form.scheduleId}
                      onChange={(key) => update("scheduleId", key)}
                      getKey={(s) => s.id ?? ""}
                      getSearchText={(s) => formatScheduleLabel(s)}
                      renderItem={(s) => (
                        <span className="font-mono text-xs">{formatScheduleLabel(s)}</span>
                      )}
                      renderSelected={(s) => (
                        <span className="font-mono text-xs">{formatScheduleLabel(s)}</span>
                      )}
                      placeholder={t(
                        schedulesLoading
                          ? L.loading
                          : "resource.ops-clearances.ops-clearances-detail-panel.selectSchedule"
                      )}
                      searchPlaceholder={t("resource.ops-clearances.ops-clearances-detail-panel.scheduleNoDateRoute")}
                      emptyMessage={t("resource.ops-clearances.ops-clearances-detail-panel.noMatchingSchedule")}
                      disabled={schedulesLoading}
                    />
                  </div>
                </div>

                {/* 유효기간 및 승인 정보 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.ops-clearances.ops-clearances-detail-panel.validityApproval")}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {t("resource.ops-clearances.ops-clearances-detail-panel.validFrom")}
                      </Label>
                      <DatePickerHybrid
                        value={form.validFrom}
                        onChange={(v) => update("validFrom", v)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {t("resource.ops-clearances.ops-clearances-detail-panel.validTo")}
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
                      htmlFor="approver"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t("resource.ops-clearances.ops-clearances-detail-panel.approver")}
                    </Label>
                    <Input
                      id="approver"
                      value={form.approver}
                      onChange={(e) => update("approver", e.target.value)}
                      className="h-9 text-sm"
                      placeholder={t("resource.ops-clearances.ops-clearances-detail-panel.eGHongGil")}
                    />
                  </div>
                </div>

                {/* 메모 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.ops-clearances.ops-clearances-detail-panel.memo")}
                  </h3>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="memo"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t("resource.ops-clearances.ops-clearances-detail-panel.memoOptional")}
                    </Label>
                    <Textarea
                      id="memo"
                      value={form.memo}
                      onChange={(e) => update("memo", e.target.value)}
                      className="text-sm resize-none"
                      rows={3}
                      placeholder={t("resource.ops-clearances.ops-clearances-detail-panel.notesEGRegular")}
                    />
                  </div>
                </div>

              </TabsContent>

              {/* ── System 탭 ── */}
              {!isCreating && clearance ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">
                      {t("resource.ops-clearances.ops-clearances-detail-panel.systemInfo")}
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">
                        {t(L.createdAt)}
                      </dt>
                      <dd className="font-mono">
                        {clearance.createdAt
                          ? new Date(clearance.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t(L.updatedAt)}
                      </dt>
                      <dd className="font-mono">
                        {clearance.updatedAt
                          ? new Date(clearance.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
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
                {t("resource.ops-clearances.ops-clearances-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.ops-clearances.ops-clearances-detail-panel.saveClearance")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
