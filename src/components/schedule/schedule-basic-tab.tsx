"use client";

import * as React from "react";
import dynamic from "@/lib/dynamic";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FLIGHT_RULES_OPTIONS } from "@/lib/flightplan-options";
import { TabsContent } from "@/components/ui/tabs";
import { Plane, Info } from "lucide-react";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import type { Aircraft } from "@/services/aircraft";
import type { Heliport } from "@/services/heliport";
import { toRoutePoint } from "@/lib/route-point";
import { FormGrid } from "@/components/common/form-grid";
import { L } from "@/lib/i18n/common";

// mapbox-gl + three.js 가 무거워 지도를 안 보는 사용자도 비용을 지불하므로 client-only 지연 로딩.
const RouteMap = dynamic(
  () => import("./route-map").then((m) => m.RouteMap),
  {
    loading: () => (
      <div className="h-[452px] w-full animate-pulse rounded-md border border-border bg-muted/20" />
    ),
  }
);

type FormState = {
  aircraftId: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  flightDate: string;
  etd: string;
  eta: string;
  callsign: string;
  flightRule: string;
  routeDescription: string;
  memo: string;
  passengerCount: number;
};

interface ScheduleBasicTabProps {
  form: FormState;
  onUpdate: (partial: Partial<FormState>) => void;
  aircrafts: (Aircraft & { registrationNo: string })[];
  heliports: (Heliport & { heliportCode: string })[];
  isAircraftsPending: boolean;
  isHeliportsPending: boolean;
  errors?: Record<string, string>;
}

export function ScheduleBasicTab({
  form,
  onUpdate,
  aircrafts,
  heliports,
  isAircraftsPending,
  isHeliportsPending,
  errors = {},
}: ScheduleBasicTabProps) {
  const { t } = useLanguage();

  // 선택된 출발/도착 헬리포트를 좌표가 있는 RoutePoint 로 변환 (없으면 null → 지도에서 생략).
  const departurePoint = toRoutePoint(form.departureHeliportId, heliports);
  const arrivalPoint = toRoutePoint(form.arrivalHeliportId, heliports);

  return (
    <TabsContent value="basic" className="space-y-4 mt-0">
      <div className="rounded-lg border p-3 space-y-3 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Plane className="h-4 w-4 text-primary" />
          {t("schedule.schedule-basic-tab.flightInformation")}
        </h3>
        <FormGrid cols={2} gap="sm">
          <div className="space-y-1.5">
            <Label className={cn("text-xs font-medium text-muted-foreground", errors.aircraftId && "text-destructive")}>
              {t("schedule.schedule-basic-tab.aircraft")}
            </Label>
            {/* 마스터 PK(registrationNo) 참조 — shadcn Select 는 hydration sync 실패
                known issue 라 SearchableCombobox(items.find lookup) 로 구현. */}
            <SearchableCombobox
              items={aircrafts}
              value={form.aircraftId}
              // 콜사인 미입력이거나 직전 기체의 기단번호 그대로면 새 기단번호로 동기화.
              // 사용자가 직접 고쳐 쓴 콜사인은 기체를 바꿔도 보존한다.
              onChange={(v) =>
                onUpdate(
                  !form.callsign || form.callsign === form.aircraftId
                    ? { aircraftId: v, callsign: v }
                    : { aircraftId: v },
                )
              }
              getKey={(a) => a.registrationNo}
              getSearchText={(a) => `${a.registrationNo} ${a.aircraftModel ?? ""}`}
              renderItem={(a) => (
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono">{a.registrationNo}</span>
                  {a.aircraftModel && (
                    <span className="truncate text-muted-foreground">
                      {a.aircraftModel}
                    </span>
                  )}
                </span>
              )}
              placeholder={
                isAircraftsPending
                  ? t(L.loading)
                  : t("schedule.schedule-basic-tab.selectAircraft")
              }
              searchPlaceholder={t("schedule.schedule-basic-tab.searchRegModel")}
              emptyMessage={t("schedule.schedule-basic-tab.noMatches")}
              disabled={isAircraftsPending}
              className={cn("h-9", errors.aircraftId && "border-destructive")}
              data-testid="schedule-aircraft-combobox"
            />
            {errors.aircraftId && (
              <p className="text-xs text-destructive">{errors.aircraftId}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="flightDate"
              className={cn("text-xs font-medium text-muted-foreground", errors.flightDate && "text-destructive")}
            >
              {t("schedule.schedule-basic-tab.flightDate")}
            </Label>
            <DatePickerHybrid
              id="flightDate"
              value={form.flightDate}
              onChange={(v) => onUpdate({ flightDate: v })}
              className={cn("h-9 text-sm", errors.flightDate && "border-destructive")}
            />
            {errors.flightDate && (
              <p className="text-xs text-destructive">{errors.flightDate}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className={cn("text-xs font-medium text-muted-foreground", errors.departureHeliportId && "text-destructive")}>
              {t("schedule.schedule-basic-tab.departureHeliport")}
            </Label>
            {/* 마스터 PK(heliportCode) 참조 — Select hydration sync 회피용 Combobox. */}
            <SearchableCombobox
              items={heliports}
              value={form.departureHeliportId}
              onChange={(v) => onUpdate({ departureHeliportId: v })}
              getKey={(h) => h.heliportCode}
              getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
              renderItem={(h) => (
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono">{h.heliportCode}</span>
                  {h.heliportName && (
                    <span className="truncate text-muted-foreground">
                      {h.heliportName}
                    </span>
                  )}
                </span>
              )}
              placeholder={
                isHeliportsPending
                  ? t(L.loading)
                  : t("schedule.schedule-basic-tab.selectHeliport")
              }
              searchPlaceholder={t("schedule.schedule-basic-tab.searchCodeName")}
              emptyMessage={t("schedule.schedule-basic-tab.noMatches_2")}
              disabled={isHeliportsPending}
              className={cn("h-9", errors.departureHeliportId && "border-destructive")}
              data-testid="schedule-departure-heliport-combobox"
            />
            {errors.departureHeliportId && (
              <p className="text-xs text-destructive">{errors.departureHeliportId}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className={cn("text-xs font-medium text-muted-foreground", errors.arrivalHeliportId && "text-destructive")}>
              {t("schedule.schedule-basic-tab.arrivalHeliport")}
            </Label>
            {/* 마스터 PK(heliportCode) 참조 — Select hydration sync 회피용 Combobox. */}
            <SearchableCombobox
              items={heliports}
              value={form.arrivalHeliportId}
              onChange={(v) => onUpdate({ arrivalHeliportId: v })}
              getKey={(h) => h.heliportCode}
              getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
              renderItem={(h) => (
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono">{h.heliportCode}</span>
                  {h.heliportName && (
                    <span className="truncate text-muted-foreground">
                      {h.heliportName}
                    </span>
                  )}
                </span>
              )}
              placeholder={
                isHeliportsPending
                  ? t(L.loading)
                  : t("schedule.schedule-basic-tab.selectHeliport")
              }
              searchPlaceholder={t("schedule.schedule-basic-tab.searchCodeName")}
              emptyMessage={t("schedule.schedule-basic-tab.noMatches_2")}
              disabled={isHeliportsPending}
              className={cn("h-9", errors.arrivalHeliportId && "border-destructive")}
              data-testid="schedule-arrival-heliport-combobox"
            />
            {errors.arrivalHeliportId && (
              <p className="text-xs text-destructive">{errors.arrivalHeliportId}</p>
            )}
          </div>
          {/* 출발→도착 노선 미리보기 지도 (선택 좌표 기반) */}
          <div className="col-span-full space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("schedule.schedule-basic-tab.routePreview")}
            </Label>
            <RouteMap
              departure={departurePoint}
              arrival={arrivalPoint}
              flightDate={form.flightDate}
              etd={form.etd}
              eta={form.eta}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              ETD
            </Label>
            <TimePickerHybrid
              value={form.etd}
              onChange={(v) => onUpdate({ etd: v })}
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className={cn("text-xs font-medium text-muted-foreground", errors.eta && "text-destructive")}>
              ETA
            </Label>
            <TimePickerHybrid
              value={form.eta}
              onChange={(v) => onUpdate({ eta: v })}
              className={cn("h-9 text-sm", errors.eta && "border-destructive")}
            />
            {errors.eta && (
              <p className="text-xs text-destructive">{errors.eta}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("schedule.schedule-basic-tab.callsign")}
            </Label>
            <Input
              value={form.callsign}
              onChange={(e) => onUpdate({ callsign: e.target.value })}
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("schedule.schedule-basic-tab.flightRules")}
            </Label>
            {/* value 에 undefined 를 넘기면 Radix 가 uncontrolled 로 전환해 이전 스케줄 선택이
                잔상으로 남는다 — 빈 문자열을 controlled 로 유지해 placeholder 로 복귀시킨다. */}
            <Select
              value={form.flightRule}
              onValueChange={(v) => onUpdate({ flightRule: v })}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue
                  placeholder={t("schedule.schedule-basic-tab.notSet")}
                />
              </SelectTrigger>
              <SelectContent>
                {FLIGHT_RULES_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    <span className="font-mono">{o.value}</span>
                    <span className="ml-2 text-muted-foreground">
                      {t(o.label)}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("schedule.schedule-basic-tab.passengerCount")}
            </Label>
            <Input
              type="number"
              min={0}
              value={form.passengerCount}
              onChange={(e) =>
                onUpdate({
                  passengerCount: Number.parseInt(e.target.value, 10) || 0,
                })
              }
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5 col-span-full">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("schedule.schedule-basic-tab.routeDescription")}
            </Label>
            <Input
              value={form.routeDescription}
              onChange={(e) => onUpdate({ routeDescription: e.target.value })}
              className="h-9 text-sm"
            />
          </div>
        </FormGrid>
      </div>
      <div className="rounded-lg border p-3 space-y-3 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          {t("schedule.schedule-basic-tab.memo")}
        </h3>
        <Textarea
          value={form.memo}
          onChange={(e) => onUpdate({ memo: e.target.value })}
          rows={4}
          className="resize-none text-sm"
        />
      </div>
    </TabsContent>
  );
}
