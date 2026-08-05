"use client";

import * as React from "react";
import dynamic from "next/dynamic";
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

// mapbox-gl + three.js 가 무거워 지도를 안 보는 사용자도 비용을 지불하므로 client-only 지연 로딩.
const RouteMap = dynamic(
  () => import("./route-map").then((m) => m.RouteMap),
  {
    ssr: false,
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
          {t({ ko: "비행 정보", en: "Flight Information" })}
        </h3>
        <FormGrid cols={2} gap="sm">
          <div className="space-y-1.5">
            <Label className={cn("text-xs font-medium text-muted-foreground", errors.aircraftId && "text-destructive")}>
              {t({ ko: "항공기 *", en: "Aircraft *" })}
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
                  ? t({ ko: "불러오는 중...", en: "Loading..." })
                  : t({ ko: "기체 선택", en: "Select aircraft" })
              }
              searchPlaceholder={t({
                ko: "등록기호/기종 검색",
                en: "Search reg/model",
              })}
              emptyMessage={t({ ko: "일치하는 기체 없음", en: "No matches" })}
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
              {t({ ko: "운항일 *", en: "Flight Date *" })}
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
              {t({ ko: "출발 헬리포트 *", en: "Departure Heliport *" })}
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
                  ? t({ ko: "불러오는 중...", en: "Loading..." })
                  : t({ ko: "헬기장 선택", en: "Select heliport" })
              }
              searchPlaceholder={t({ ko: "코드/명칭 검색", en: "Search code/name" })}
              emptyMessage={t({ ko: "일치하는 헬기장 없음", en: "No matches" })}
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
              {t({ ko: "도착 헬리포트 *", en: "Arrival Heliport *" })}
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
                  ? t({ ko: "불러오는 중...", en: "Loading..." })
                  : t({ ko: "헬기장 선택", en: "Select heliport" })
              }
              searchPlaceholder={t({ ko: "코드/명칭 검색", en: "Search code/name" })}
              emptyMessage={t({ ko: "일치하는 헬기장 없음", en: "No matches" })}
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
              {t({ ko: "노선 미리보기", en: "Route Preview" })}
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
              {t({ ko: "콜사인", en: "Callsign" })}
            </Label>
            <Input
              value={form.callsign}
              onChange={(e) => onUpdate({ callsign: e.target.value })}
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "비행 규칙", en: "Flight Rules" })}
            </Label>
            {/* value 에 undefined 를 넘기면 Radix 가 uncontrolled 로 전환해 이전 스케줄 선택이
                잔상으로 남는다 — 빈 문자열을 controlled 로 유지해 placeholder 로 복귀시킨다. */}
            <Select
              value={form.flightRule}
              onValueChange={(v) => onUpdate({ flightRule: v })}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue
                  placeholder={t({ ko: "선택 안 함", en: "Not set" })}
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
              {t({ ko: "탑승객 수", en: "Passenger Count" })}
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
              {t({ ko: "노선 설명", en: "Route Description" })}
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
          {t({ ko: "메모", en: "Memo" })}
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
