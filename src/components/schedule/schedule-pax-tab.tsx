"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Trash2,
  Phone,
  Globe,
  Briefcase,
  Armchair,
  Scale,
} from "lucide-react";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { PASSENGER_BOARDING_STATUS } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import type { SchedulePassengerEntry, PassengerAddRequest } from "@/services/schedule";
import type { Passenger } from "@/services/passenger";

interface SchedulePaxTabProps {
  isCreating: boolean;
  passengers: SchedulePassengerEntry[];
  availablePassengers: (Passenger & { id: string })[];
  passengerList: (Passenger & { id: string })[];
  isPassengerListPending: boolean;
  onAdd: (body: PassengerAddRequest) => Promise<void>;
  onRemove: (passengerId: string) => void;
  isAddPending: boolean;
}

export function SchedulePaxTab({
  isCreating,
  passengers,
  availablePassengers,
  passengerList,
  isPassengerListPending,
  onAdd,
  onRemove,
  isAddPending,
}: SchedulePaxTabProps) {
  const { t } = useLanguage();

  // 탭 전용 state — 추가 폼 및 제거 확인 모달 대상
  // 폼 단계에서는 passengerId 가 picker 선택 전까지 비어있을 수 있어 Partial 로 운용,
  // 제출 시점에 passengerId 존재를 검증 (BE 는 passengerId required).
  const [passengerForm, setPassengerForm] = React.useState<
    Partial<PassengerAddRequest>
  >({ passengerName: "" });
  const [removeTarget, setRemoveTarget] = React.useState<string | null>(null);

  // Passenger master lookup (id/email 키 양쪽 등록)
  const passengerByKey = new Map<string, (typeof passengerList)[number]>();
  for (const p of passengerList) {
    if (p.id) passengerByKey.set(p.id, p);
    if (p.email) passengerByKey.set(p.email, p);
  }

  // 이미 배정된 탑승객 키 집합
  const assignedPassengerKeys = new Set<string>();
  for (const p of passengers) {
    if (typeof p.passengerId === "string" && p.passengerId.length > 0)
      assignedPassengerKeys.add(p.passengerId);
  }

  const handleAdd = async () => {
    if (!passengerForm.passengerName) {
      toast.error(
        t({ ko: "Passenger Name 은 필수입니다.", en: "Passenger Name is required." })
      );
      return;
    }
    if (!passengerForm.passengerId) {
      toast.error(
        t({ ko: "Passenger 를 선택하세요.", en: "Please select a passenger." })
      );
      return;
    }
    // 중복 추가 방어
    if (assignedPassengerKeys.has(passengerForm.passengerId)) {
      toast.error(
        t({ ko: "이미 배정된 탑승객입니다.", en: "Passenger is already assigned." })
      );
      return;
    }
    await onAdd({
      passengerId: passengerForm.passengerId,
      passengerName: passengerForm.passengerName,
      passengerWeight: passengerForm.passengerWeight,
      baggageWeight: passengerForm.baggageWeight,
      seatNo: passengerForm.seatNo,
    });
    setPassengerForm({ passengerName: "" });
    toast.success(t({ ko: "탑승객이 추가되었습니다.", en: "Passenger added." }));
  };

  return (
    <TabsContent value="pax" className="space-y-3 mt-0">
      <ConfirmationModal
        open={!!removeTarget}
        onOpenChange={(o) => {
          if (!o) setRemoveTarget(null);
        }}
        title={t({ ko: "탑승객 제거", en: "Remove Passenger" })}
        description={t({
          ko: "이 탑승객을 제거하시겠습니까?",
          en: "Are you sure you want to remove this passenger?",
        })}
        type="warning"
        confirmText={t({ ko: "제거", en: "Remove" })}
        onConfirm={async () => {
          if (!removeTarget) return;
          onRemove(removeTarget);
        }}
      />

      {isCreating ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
          data-testid="schedule-pax-pending-create"
        >
          {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
        </div>
      ) : (
        <>
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t({ ko: "탑승객 추가", en: "Add Passenger" })}
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "탑승객 *", en: "Passenger *" })}
                </Label>
                <SearchableCombobox
                  items={availablePassengers}
                  value={passengerForm.passengerId ?? ""}
                  onChange={(_id, p) =>
                    setPassengerForm({
                      ...passengerForm,
                      passengerId: p?.id,
                      passengerName: p?.passengerName ?? "",
                      passengerWeight: p?.weightKg,
                    })
                  }
                  getKey={(p) => p.id}
                  getSearchText={(p) =>
                    `${p.passengerName ?? ""} ${p.nameEn ?? ""} ${p.phone ?? ""}`
                  }
                  renderItem={(p) => (
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="truncate font-medium">
                        {p.passengerName ?? "-"}
                      </span>
                      {p.nameEn ? (
                        <span className="text-xs text-muted-foreground truncate">
                          ({p.nameEn})
                        </span>
                      ) : null}
                    </span>
                  )}
                  placeholder={
                    isPassengerListPending ? "Loading..." : "탑승객 선택"
                  }
                  disabled={isPassengerListPending}
                  searchPlaceholder="이름·전화번호 검색"
                  data-testid="passenger-picker"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "좌석 번호", en: "Seat No" })}
                </Label>
                <Input
                  value={passengerForm.seatNo ?? ""}
                  onChange={(e) =>
                    setPassengerForm({
                      ...passengerForm,
                      seatNo: e.target.value,
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleAdd}
              disabled={isAddPending}
              data-testid="add-passenger-button"
            >
              {t({ ko: "탑승객 추가", en: "Add Passenger" })}
            </Button>
          </div>

          {passengers.length === 0 ? (
            <div
              className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
              data-testid="passenger-empty"
            >
              {t({ ko: "배정된 탑승객 없음", en: "No passengers" })}
            </div>
          ) : (
            passengers.map((p) => {
              // BE schedule-passenger manifest 응답은 phone/nationality/
              // position/nameEn/weightKg/internalExternal 등 customer
              // registry 필드를 enrichment 해주지 않으므로 master 만 사용.
              const masterKey = p.passengerId ?? "";
              const master = masterKey
                ? passengerByKey.get(masterKey)
                : undefined;
              const phone = master?.phone;
              const nationality = master?.nationality;
              const position = master?.position;
              const nameEn = master?.nameEn;
              const weightKg =
                typeof p.passengerWeight === "number"
                  ? p.passengerWeight
                  : master?.weightKg;
              const intExt = master?.internalExternal?.toUpperCase();
              const intExtBadge =
                intExt === "INTERNAL"
                  ? {
                      label: "Internal",
                      cls: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
                    }
                  : intExt === "EXTERNAL"
                    ? {
                        label: "External",
                        cls: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
                      }
                    : null;

              return (
                <div
                  key={p.id}
                  className="rounded-lg border p-3 flex items-start justify-between bg-card"
                  data-testid={`passenger-row-${p.id}`}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* 헤더 라인 */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground">
                        {p.passengerName ?? "-"}
                      </span>
                      {nameEn && (
                        <span className="text-xs text-muted-foreground">
                          ({nameEn})
                        </span>
                      )}
                      {intExtBadge && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs h-5 px-1.5",
                            intExtBadge.cls
                          )}
                        >
                          {intExtBadge.label}
                        </Badge>
                      )}
                      {p.boardingStatus && (
                        <StatusBadge
                          config={PASSENGER_BOARDING_STATUS}
                          value={p.boardingStatus}
                        />
                      )}
                    </div>
                    {/* 메타 라인 1 */}
                    {(phone || nationality || position) && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span className="font-mono">{phone}</span>
                          </span>
                        )}
                        {nationality && (
                          <span className="flex items-center gap-1">
                            <Globe className="h-3 w-3 shrink-0" />
                            {nationality}
                          </span>
                        )}
                        {position && (
                          <span className="flex items-center gap-1">
                            <Briefcase className="h-3 w-3 shrink-0" />
                            {position}
                          </span>
                        )}
                      </div>
                    )}
                    {/* 메타 라인 2 — 좌석/무게 칩 */}
                    {(p.seatNo ||
                      typeof weightKg === "number" ||
                      typeof p.baggageWeight === "number") && (
                      <div className="flex flex-wrap gap-1.5">
                        {p.seatNo && (
                          <Badge
                            variant="secondary"
                            className="text-xs h-5 px-1.5 flex items-center gap-1"
                          >
                            <Armchair className="h-3 w-3 shrink-0" />
                            {p.seatNo}
                          </Badge>
                        )}
                        {typeof weightKg === "number" && (
                          <Badge
                            variant="secondary"
                            className="text-xs h-5 px-1.5 flex items-center gap-1"
                          >
                            <Scale className="h-3 w-3 shrink-0" />
                            {weightKg} kg
                          </Badge>
                        )}
                        {typeof p.baggageWeight === "number" && (
                          <Badge
                            variant="secondary"
                            className="text-xs h-5 px-1.5 flex items-center gap-1"
                          >
                            <Briefcase className="h-3 w-3 shrink-0" />
                            {p.baggageWeight} kg bag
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
                    onClick={() => p.id && setRemoveTarget(p.id)}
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
