"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { CREW_ROLE, statusLabel } from "@/lib/status";
import { cn } from "@/lib/utils";
import {
  Plus,
  Trash2,
  Loader2,
  BadgeCheck,
  Briefcase,
} from "lucide-react";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useCrewExperiences,
  useCreateCrewExperience,
  useUpdateCrewExperience,
  useDeleteCrewExperience,
  type CrewExperience,
  type CrewExperienceRequest,
} from "@/services/crew-experience";

interface CrewExperienceSectionProps {
  crewId: string;
}

const EMPTY: CrewExperienceRequest = {
  aircraftType: "",
  experienceType: "",
  organization: "",
  startDate: "",
  endDate: "",
  flightHours: undefined,
  description: "",
  verified: false,
  landingCount: undefined,
  missionFlightHours: "",
};

function dateValue(v: string | null | undefined): string {
  if (!v) return "";
  return v.length >= 10 ? v.slice(0, 10) : v;
}

// 경력 유형: 역할 필드(CREW_ROLE)와 동일한 표준 코드(C/F/DISP)로 표시.
// BE 가 자유 텍스트로 보관한 레거시 값(PIC/Training 등)은 코드 매칭 실패 시 원문 그대로 노출.
function experienceTypeLabel(
  t: (m: { ko: string; en: string }) => string,
  value: string | null | undefined
): string {
  if (!value) return "";
  const cfg = CREW_ROLE[value];
  return cfg ? statusLabel(t, cfg.label) : value;
}

function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function toRequest(e: CrewExperience): CrewExperienceRequest {
  return {
    aircraftType: e.aircraftType ?? "",
    experienceType: e.experienceType ?? "",
    organization: e.organization ?? "",
    startDate: e.startDate ?? "",
    endDate: e.endDate ?? "",
    flightHours: e.flightHours,
    description: e.description ?? "",
    verified: e.verified ?? false,
    landingCount: e.landingCount,
    missionFlightHours: e.missionFlightHours ?? "",
  };
}

export function CrewExperienceSection({ crewId }: CrewExperienceSectionProps) {
  const listQuery = useCrewExperiences(crewId);
  const createMutation = useCreateCrewExperience(crewId);
  const updateMutation = useUpdateCrewExperience(crewId);
  const deleteMutation = useDeleteCrewExperience(crewId);
  const { t } = useLanguage();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CrewExperience | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<CrewExperience | null>(null);

  const experiences = listQuery.data ?? [];

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (exp: CrewExperience) => {
    setEditing(exp);
    setFormOpen(true);
  };

  const handleSubmit = async (body: CrewExperienceRequest) => {
    try {
      if (editing?.id) {
        await updateMutation.mutateAsync({ expId: editing.id, body });
        toast.success(t({ ko: "경력이 수정되었습니다.", en: "Experience updated successfully." }));
      } else {
        await createMutation.mutateAsync(body);
        toast.success(t({ ko: "경력이 추가되었습니다.", en: "Experience added successfully." }));
      }
      setFormOpen(false);
      setEditing(null);
    } catch {
      // apiClient 가 이미 서버 메시지로 toast.error 호출
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success(t({ ko: "경력이 삭제되었습니다.", en: "Experience deleted successfully." }));
    } catch {
      // apiClient 가 이미 서버 메시지로 toast.error 호출
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary" />
          {t({ ko: "경력", en: "Experience" })}
          {experiences.length > 0 ? (
            <span className="text-xs font-normal text-muted-foreground">
              ({experiences.length})
            </span>
          ) : null}
        </h3>
        <Button type="button" size="sm" variant="outline" onClick={openAdd}>
          <Plus className="h-4 w-4 mr-1" />
          {t({ ko: "추가", en: "Add" })}
        </Button>
      </div>

      {listQuery.isPending ? (
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : experiences.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">
          {t({ ko: "등록된 경력이 없습니다.", en: "No experience registered." })}
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "기종", en: "Aircraft" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "유형", en: "Type" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "소속", en: "Organization" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "기간", en: "Period" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "비행시간", en: "Hours" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "착륙", en: "Landings" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "임무", en: "Mission" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "검증", en: "Verified" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "설명", en: "Description" })}
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                    {t({ ko: "액션", en: "Actions" })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {experiences.map((exp) => {
                  const range =
                    exp.startDate && exp.endDate
                      ? `${exp.startDate} ~ ${exp.endDate}`
                      : exp.startDate
                        ? `${exp.startDate} ~`
                        : exp.endDate
                          ? `~ ${exp.endDate}`
                          : null;
                  return (
                    <tr
                      key={exp.id}
                      role="button"
                      tabIndex={0}
                      className="border-b border-border last:border-b-0 transition-colors cursor-pointer hover:bg-muted/50"
                      onClick={() => openEdit(exp)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openEdit(exp);
                        }
                      }}
                      data-testid={`experience-row-${exp.id}`}
                    >
                      {/* 기종 */}
                      <td className="px-3 py-2 text-center align-middle">
                        <span className="font-medium text-foreground">
                          {exp.aircraftType || "-"}
                        </span>
                      </td>
                      {/* 유형 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle">
                        {exp.experienceType ? (
                          CREW_ROLE[exp.experienceType] ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "px-1.5 font-mono text-xs",
                                  CREW_ROLE[exp.experienceType].color,
                                )}
                              >
                                {exp.experienceType}
                              </Badge>
                              <span className="text-xs text-foreground">
                                {experienceTypeLabel(t, exp.experienceType)}
                              </span>
                            </span>
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              {exp.experienceType}
                            </Badge>
                          )
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 소속 */}
                      <td className="px-3 py-2 text-center align-middle">
                        {exp.organization ? (
                          <span className="text-xs text-foreground">
                            {exp.organization}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 기간 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle">
                        <span className="font-mono text-xs text-muted-foreground">
                          {range ?? "-"}
                        </span>
                      </td>
                      {/* 비행시간 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle font-mono text-xs">
                        {typeof exp.flightHours === "number" ? (
                          <span className="text-foreground">
                            {exp.flightHours.toFixed(1)}h
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 착륙 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle font-mono text-xs">
                        {typeof exp.landingCount === "number" ? (
                          <span className="text-foreground">
                            {exp.landingCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 임무 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle font-mono text-xs">
                        {exp.missionFlightHours ? (
                          <span className="text-foreground">
                            {exp.missionFlightHours}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 검증 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle">
                        {exp.verified ? (
                          <Badge
                            variant="outline"
                            className="text-xs gap-1 border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          >
                            <BadgeCheck className="h-3 w-3" />
                            {t({ ko: "검증됨", en: "Verified" })}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground">
                            {t({ ko: "미검증", en: "Unverified" })}
                          </Badge>
                        )}
                      </td>
                      {/* 설명 */}
                      <td className="px-3 py-2 align-middle">
                        {exp.description ? (
                          <span
                            className="block max-w-[240px] truncate text-xs text-muted-foreground"
                            title={exp.description}
                          >
                            {exp.description}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      {/* 액션 */}
                      <td className="px-3 py-2 whitespace-nowrap text-center align-middle">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(exp);
                          }}
                          aria-label={t({ ko: "삭제", en: "Delete" })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ExperienceFormDialog
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setEditing(null);
        }}
        editing={editing}
        isSaving={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
      />

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        type="danger"
        title={t({ ko: "경력 삭제", en: "Delete Experience" })}
        description={t({
          ko: `'${
            deleteTarget?.aircraftType ?? deleteTarget?.experienceType ?? "이 항목"
          }' 경력을 삭제하시겠습니까?`,
          en: `Delete experience '${
            deleteTarget?.aircraftType ?? deleteTarget?.experienceType ?? "this item"
          }'?`,
        })}
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={handleDelete}
      />
    </div>
  );
}

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: CrewExperience | null;
  isSaving: boolean;
  onSubmit: (body: CrewExperienceRequest) => void | Promise<void>;
}

function ExperienceFormDialog({
  open,
  onOpenChange,
  editing,
  isSaving,
  onSubmit,
}: FormDialogProps) {
  const [form, setForm] = React.useState<CrewExperienceRequest>(EMPTY);
  const { t } = useLanguage();

  React.useEffect(() => {
    if (!open) return;
    setForm(editing ? toRequest(editing) : EMPTY);
  }, [open, editing]);

  const update = <K extends keyof CrewExperienceRequest>(
    field: K,
    value: CrewExperienceRequest[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? t({ ko: "경력 수정", en: "Edit Experience" })
              : t({ ko: "경력 추가", en: "Add Experience" })}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(form);
          }}
          className="space-y-4"
        >
          {/* 기종·유형 */}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold">
              {t({ ko: "기종·유형", en: "Aircraft & Type" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-aircraftType" className="text-xs font-medium text-muted-foreground">{t({ ko: "기종 (경력)", en: "Aircraft Type (Experience)" })}</Label>
                <Input
                  id="exp-aircraftType"
                  value={form.aircraftType ?? ""}
                  onChange={(e) => update("aircraftType", e.target.value)}
                  className="h-9 text-sm"
                  placeholder={t({ ko: "예: AW139, H225...", en: "e.g., AW139, H225..." })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-experienceType" className="text-xs font-medium text-muted-foreground">{t({ ko: "경력 유형", en: "Experience Type" })}</Label>
                <Select
                  value={form.experienceType ?? ""}
                  onValueChange={(v) => update("experienceType", v)}
                >
                  <SelectTrigger id="exp-experienceType" className="h-9 text-sm">
                    <SelectValue placeholder={t({ ko: "유형 선택", en: "Select type" })} />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(CREW_ROLE).map((k) => (
                      <SelectItem key={k} value={k}>
                        <span className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              "px-1.5 font-mono text-xs",
                              CREW_ROLE[k].color,
                            )}
                          >
                            {k}
                          </Badge>
                          {statusLabel(t, CREW_ROLE[k].label)}
                        </span>
                      </SelectItem>
                    ))}
                    {/* 레거시 자유 텍스트 값은 코드 목록에 없어도 표시·유지 */}
                    {form.experienceType && !CREW_ROLE[form.experienceType] ? (
                      <SelectItem value={form.experienceType}>
                        {form.experienceType}
                      </SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="exp-organization" className="text-xs font-medium text-muted-foreground">{t({ ko: "소속", en: "Organization" })}</Label>
                <Input
                  id="exp-organization"
                  value={form.organization ?? ""}
                  onChange={(e) =>
                    update("organization", e.target.value || undefined)
                  }
                  className="h-9 text-sm"
                  placeholder={t({ ko: "이전 소속", en: "Previous organization" })}
                />
              </div>
            </div>
          </div>

          {/* 기간 — §7 날짜 의무 컴포넌트 DatePickerHybrid */}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold">
              {t({ ko: "기간", en: "Period" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-startDate" className="text-xs font-medium text-muted-foreground">{t({ ko: "시작일", en: "Start Date" })}</Label>
                <DatePickerHybrid
                  value={dateValue(form.startDate)}
                  onChange={(v) => update("startDate", v || undefined)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-endDate" className="text-xs font-medium text-muted-foreground">{t({ ko: "종료일", en: "End Date" })}</Label>
                <DatePickerHybrid
                  value={dateValue(form.endDate)}
                  onChange={(v) => update("endDate", v || undefined)}
                  className="h-9"
                />
              </div>
            </div>
          </div>

          {/* 시간·실적 */}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold">
              {t({ ko: "시간·실적", en: "Hours & Records" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-flightHours" className="text-xs font-medium text-muted-foreground">{t({ ko: "비행시간", en: "Flight Hours" })}</Label>
                <Input
                  id="exp-flightHours"
                  type="number"
                  min={0}
                  step="0.1"
                  value={form.flightHours ?? ""}
                  onChange={(e) =>
                    update("flightHours", numberValue(e.target.value))
                  }
                  className="h-9 text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-landingCount" className="text-xs font-medium text-muted-foreground">{t({ ko: "착륙 횟수", en: "Landing Count" })}</Label>
                <Input
                  id="exp-landingCount"
                  type="number"
                  min={0}
                  step="1"
                  value={form.landingCount ?? ""}
                  onChange={(e) =>
                    update("landingCount", numberValue(e.target.value))
                  }
                  className="h-9 text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="exp-missionFlightHours" className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "임무 비행시간", en: "Mission Flight Hours" })}
                </Label>
                <Input
                  id="exp-missionFlightHours"
                  value={form.missionFlightHours ?? ""}
                  onChange={(e) =>
                    update("missionFlightHours", e.target.value || undefined)
                  }
                  className="h-9 text-sm font-mono"
                  placeholder={t({ ko: "예: 120:30", en: "e.g., 120:30" })}
                />
              </div>
            </div>
          </div>

          {/* 메모·검증 */}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold">
              {t({ ko: "메모·검증", en: "Notes & Verification" })}
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="exp-description" className="text-xs font-medium text-muted-foreground">{t({ ko: "설명", en: "Description" })}</Label>
              <Textarea
                id="exp-description"
                value={form.description ?? ""}
                onChange={(e) =>
                  update("description", e.target.value || undefined)
                }
                rows={3}
                className="text-sm"
                placeholder={t({ ko: "경력 상세 내용", en: "Experience details" })}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="exp-verified"
                checked={form.verified ?? false}
                onCheckedChange={(v) => update("verified", Boolean(v))}
              />
              <Label
                htmlFor="exp-verified"
                className="text-sm font-normal cursor-pointer"
              >
                {t({ ko: "검증됨", en: "Verified" })}
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              {t({ ko: "취소", en: "Cancel" })}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t({ ko: "저장 중...", en: "Saving..." })}
                </>
              ) : editing ? (
                t({ ko: "수정", en: "Update" })
              ) : (
                t({ ko: "추가", en: "Add" })
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
