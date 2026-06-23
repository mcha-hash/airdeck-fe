"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Trash2,
  Phone,
  IdCard,
  Clock,
  BadgeCheck,
  AlertTriangle,
} from "lucide-react";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import type { ScheduleCrew, CrewAssignRequest } from "@/services/schedule";
import type { Crew } from "@/services/crew";
import { CREW_ROLE, MISSION_TYPE, statusLabel, getStatusConfig } from "@/lib/status";

// C/F 는 한 스케줄당 최대 1명만 배정. DISP 는 복수 허용.
const SINGLETON_CREW_ROLES = new Set<string>(["C", "F"]);

interface ScheduleCrewTabProps {
  isCreating: boolean;
  crews: ScheduleCrew[];
  crewList: (Crew & { employeeNo: string })[];
  isCrewListPending: boolean;
  onAssign: (body: CrewAssignRequest) => Promise<void>;
  onRemove: (crewId: string) => void;
  isAssignPending: boolean;
  /** 스케줄이 CONFIRMED 상태인지 — 승무원 미배정 시 경고 UI 노출 판단에 사용 */
  isConfirmed: boolean;
}

// 자격 만료 경고 — 30일 이내 또는 만료 시 반환.
function checkExpiry(
  dateStr: string | undefined
): { tone: "warn" | "expired"; daysLeft: number } | null {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(dateStr);
  expiry.setHours(0, 0, 0, 0);
  const daysLeft = Math.floor(
    (expiry.getTime() - today.getTime()) / 86_400_000
  );
  if (daysLeft < 0) return { tone: "expired", daysLeft };
  if (daysLeft <= 30) return { tone: "warn", daysLeft };
  return null;
}

export function ScheduleCrewTab({
  isCreating,
  crews,
  crewList,
  isCrewListPending,
  onAssign,
  onRemove,
  isAssignPending,
  isConfirmed,
}: ScheduleCrewTabProps) {
  const { t } = useLanguage();

  // 탭 전용 state — 배정 폼 및 해제 확인 모달 대상
  const [crewForm, setCrewForm] = React.useState<CrewAssignRequest>({
    crewId: "",
    role: "C",
    mission: null,
  });
  const [unassignTarget, setUnassignTarget] = React.useState<string | null>(
    null
  );

  // Crew master lookup map (employeeNo 키)
  const crewByEmployeeNo = new Map<string, (typeof crewList)[number]>();
  for (const c of crewList) if (c.employeeNo) crewByEmployeeNo.set(c.employeeNo, c);

  const assignedRoles = new Set<string>(
    crews.map((c) => c.role ?? "").filter((r) => r.length > 0)
  );
  const isRoleTaken = (role: string) =>
    SINGLETON_CREW_ROLES.has(role) && assignedRoles.has(role);
  const currentRoleTaken = isRoleTaken(crewForm.role);

  // 선택된 Role 에 자격이 있는 Crew 만 필터링 (대소문자 무시)
  const normalizedRole = (crewForm.role ?? "").toUpperCase();
  const filteredCrewList = React.useMemo(
    () => crewList.filter((c) => (c.crewRole ?? "").toUpperCase() === normalizedRole),
    [crewList, normalizedRole]
  );

  const handleAssign = async () => {
    if (!crewForm.crewId || !crewForm.role) {
      toast.error(
        t({ ko: "Crew ID 와 Role 은 필수입니다.", en: "Crew ID and Role are required." })
      );
      return;
    }
    if (
      SINGLETON_CREW_ROLES.has(crewForm.role) &&
      crews.some((c) => c.role === crewForm.role)
    ) {
      toast.error(
        t({
          ko: `${crewForm.role} 은(는) 이미 배정되어 있습니다.`,
          en: `${crewForm.role} is already assigned.`,
        })
      );
      return;
    }
    try {
      await onAssign(crewForm);
      setCrewForm({ crewId: "", role: "C", mission: null });
      toast.success(
        t({ ko: "승무원이 배정되었습니다.", en: "Crew member assigned." })
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409) {
        toast.error(
          t({
            ko: "함께 배정할 수 없는 승무원입니다 (언매칭).",
            en: "This crew cannot be co-assigned (unmatched).",
          })
        );
      }
      // 그 외 에러는 상위 핸들러(apiClient) 가 toast 처리
    }
  };

  return (
    <TabsContent value="crew" className="space-y-3 mt-0">
      <ConfirmationModal
        open={!!unassignTarget}
        onOpenChange={(o) => {
          if (!o) setUnassignTarget(null);
        }}
        title={t({ ko: "승무원 배정 해제", en: "Unassign Crew" })}
        description={t({
          ko: "이 승무원의 배정을 해제하시겠습니까?",
          en: "Are you sure you want to unassign this crew member?",
        })}
        type="warning"
        confirmText={t({ ko: "해제", en: "Unassign" })}
        onConfirm={async () => {
          if (!unassignTarget) return;
          onRemove(unassignTarget);
        }}
      />

      {isCreating ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
          data-testid="schedule-crew-pending-create"
        >
          {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
        </div>
      ) : (
        <>
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t({ ko: "승무원 배정", en: "Assign Crew" })}
            </h3>
            <div className="grid gap-3 grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "역할 *", en: "Role *" })}
                </Label>
                <Select
                  value={crewForm.role}
                  onValueChange={(v) =>
                    setCrewForm({ role: v, crewId: "", mission: null })
                  }
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue
                      placeholder={t({ ko: "Role 선택", en: "Select role" })}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(CREW_ROLE).map((r) => {
                      const taken = isRoleTaken(r);
                      return (
                        <SelectItem key={r} value={r} disabled={taken}>
                          {statusLabel(t, CREW_ROLE[r].label)}
                          {taken ? (
                            <span className="text-muted-foreground ml-2 text-xs">
                              {t({ ko: "(배정됨)", en: "(assigned)" })}
                            </span>
                          ) : null}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "승무원 *", en: "Crew *" })}
                </Label>
                <SearchableCombobox
                  items={filteredCrewList}
                  value={crewForm.crewId}
                  onChange={(employeeNo) =>
                    setCrewForm({ ...crewForm, crewId: employeeNo, mission: null })
                  }
                  getKey={(c) => c.employeeNo}
                  getSearchText={(c) =>
                    `${c.crewName ?? ""} ${c.employeeNo}`
                  }
                  renderItem={(c) => (
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="truncate font-medium">
                        {c.crewName ?? "-"}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        ({c.employeeNo})
                      </span>
                      {c.crewRole && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs h-4 px-1 ml-auto",
                            getStatusConfig(CREW_ROLE, c.crewRole).color
                          )}
                        >
                          {c.crewRole}
                        </Badge>
                      )}
                    </span>
                  )}
                  placeholder={
                    isCrewListPending
                      ? t({ ko: "로딩 중...", en: "Loading..." })
                      : filteredCrewList.length === 0 && crewForm.role
                        ? t({
                            ko: `${crewForm.role} 자격 승무원 없음`,
                            en: `No ${crewForm.role} qualified crew`,
                          })
                        : t({ ko: "승무원 선택", en: "Select crew" })
                  }
                  disabled={isCrewListPending}
                  searchPlaceholder={t({ ko: "이름·사번 검색", en: "Search by name or ID" })}
                  data-testid="crew-picker"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "임무", en: "Mission" })}
                </Label>
                {(() => {
                  const selectedCrew = crewForm.crewId
                    ? crewByEmployeeNo.get(crewForm.crewId)
                    : undefined;
                  const availMissions = (selectedCrew?.availableMission ?? []).filter(
                    (m) => m in MISSION_TYPE
                  );
                  const disabled = !crewForm.crewId;
                  return (
                    <Select
                      value={crewForm.mission ?? "__none__"}
                      onValueChange={(v) =>
                        setCrewForm({
                          ...crewForm,
                          mission: v === "__none__" ? null : v,
                        })
                      }
                      disabled={disabled}
                    >
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue
                          placeholder={t({ ko: "임무 선택", en: "Select mission" })}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">
                          <span className="text-muted-foreground">
                            {t({ ko: "(미지정)", en: "(none)" })}
                          </span>
                        </SelectItem>
                        {availMissions.length === 0 && crewForm.crewId ? (
                          <div className="px-2 py-1.5 text-xs text-muted-foreground">
                            {t({ ko: "선택 가능한 임무 없음", en: "No available missions" })}
                          </div>
                        ) : (
                          availMissions.map((m) => (
                            <SelectItem key={m} value={m}>
                              {statusLabel(t, MISSION_TYPE[m].label)}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  );
                })()}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleAssign}
              disabled={isAssignPending || currentRoleTaken}
              data-testid="assign-crew-button"
            >
              {t({ ko: "승무원 배정", en: "Assign Crew" })}
            </Button>
          </div>

          {crews.length === 0 ? (
            isConfirmed ? (
              <div
                className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4 flex items-start gap-3 text-sm dark:border-yellow-500/30 dark:bg-yellow-500/20"
                data-testid="crew-empty-confirmed-warning"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-yellow-600 dark:text-yellow-400" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-yellow-700 dark:text-yellow-300">
                    {t({
                      ko: "확정된 스케줄에 승무원이 배정되지 않았습니다.",
                      en: "No crew assigned to a confirmed schedule.",
                    })}
                  </p>
                  <p className="text-yellow-700/80 dark:text-yellow-300/80">
                    {t({
                      ko: "운항 전 승무원을 배정해 주세요.",
                      en: "Please assign crew before the flight.",
                    })}
                  </p>
                </div>
              </div>
            ) : (
              <div
                className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                data-testid="crew-empty"
              >
                {t({ ko: "배정된 승무원 없음", en: "No crew assigned" })}
              </div>
            )
          ) : (
            crews.map((c, idx) => {
              // BE swagger: CrewResponse.id 는 "JSONB embed 전환 후 항상 null" shim 필드.
              // crewId(+role) 가 진짜 식별자 — 이걸로 key 안정화 (둘 다 비면 idx fallback).
              const empNo = c.crewId ?? c.employeeNo ?? "";
              const rowKey = empNo
                ? `${empNo}-${c.role ?? ""}`
                : `crew-idx-${idx}`;
              const master = crewByEmployeeNo.get(empNo);
              const displayName =
                master?.crewName ??
                c.crewName ??
                c.employeeNo ??
                c.crewId ??
                "-";
              const nameEn = master?.nameEn;
              const phone = master?.phone;
              const totalHours = master?.totalFlightHours;
              const licenseType = master?.licenseType;
              const licenseNo = master?.licenseNo;
              const licenseExpiry = master?.licenseExpiry;
              const medicalExpiry = master?.medicalExpiry;

              const roleColorClass = getStatusConfig(CREW_ROLE, c.role).color;

              const licenseWarn = checkExpiry(licenseExpiry);
              const medicalWarn = checkExpiry(medicalExpiry);

              return (
                <div
                  key={rowKey}
                  className="rounded-lg border p-3 flex items-start justify-between bg-card"
                  data-testid={`crew-row-${empNo || idx}`}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* 헤더 라인 */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground">
                        {displayName}
                      </span>
                      {nameEn && nameEn !== displayName && (
                        <span className="text-xs text-muted-foreground">
                          ({nameEn})
                        </span>
                      )}
                      {c.role && (
                        <Badge
                          variant="outline"
                          className={cn("text-xs h-5 px-1.5", roleColorClass)}
                        >
                          {c.role}
                        </Badge>
                      )}
                      {c.mission && MISSION_TYPE[c.mission] && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs h-5 px-1.5",
                            getStatusConfig(MISSION_TYPE, c.mission).color
                          )}
                        >
                          {statusLabel(t, MISSION_TYPE[c.mission].label)}
                        </Badge>
                      )}
                    </div>
                    {/* 메타 라인 */}
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {empNo && (
                        <span className="flex items-center gap-1">
                          <IdCard className="h-3 w-3 shrink-0" />
                          <span className="font-mono">{empNo}</span>
                        </span>
                      )}
                      {phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span className="font-mono">{phone}</span>
                        </span>
                      )}
                      {typeof totalHours === "number" && totalHours > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          {totalHours.toLocaleString()} hrs
                        </span>
                      )}
                      {licenseType && licenseNo && (
                        <span className="flex items-center gap-1">
                          <BadgeCheck className="h-3 w-3 shrink-0" />
                          {licenseType} {licenseNo}
                        </span>
                      )}
                    </div>
                    {/* 만료 경고 배지 */}
                    {(licenseWarn || medicalWarn) && (
                      <div className="flex flex-wrap gap-1.5">
                        {licenseWarn && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs h-5 px-1.5 flex items-center gap-1",
                              licenseWarn.tone === "expired"
                                ? "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
                                : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
                            )}
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            License{" "}
                            {licenseWarn.tone === "expired"
                              ? "expired"
                              : `exp. ${licenseWarn.daysLeft}d`}
                          </Badge>
                        )}
                        {medicalWarn && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs h-5 px-1.5 flex items-center gap-1",
                              medicalWarn.tone === "expired"
                                ? "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
                                : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
                            )}
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            Medical{" "}
                            {medicalWarn.tone === "expired"
                              ? "expired"
                              : `exp. ${medicalWarn.daysLeft}d`}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 ml-2"
                    onClick={() => c.crewId && setUnassignTarget(c.crewId)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })
          )}
        </>
      )}
    </TabsContent>
  );
}
