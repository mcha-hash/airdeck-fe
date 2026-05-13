"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Plane, Info } from "lucide-react";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
import { useLanguage } from "@/components/layout/language-provider";
import type { Aircraft } from "@/services/aircraft";
import type { Heliport } from "@/services/heliport";

type FormState = {
  aircraftId: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  flightDate: string;
  etd: string;
  eta: string;
  callsign: string;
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
}

export function ScheduleBasicTab({
  form,
  onUpdate,
  aircrafts,
  heliports,
  isAircraftsPending,
  isHeliportsPending,
}: ScheduleBasicTabProps) {
  const { t } = useLanguage();

  return (
    <TabsContent value="basic" className="space-y-4 mt-0">
      <div className="rounded-lg border p-3 space-y-3 bg-card">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Plane className="h-4 w-4 text-primary" />
          {t({ ko: "비행 정보", en: "Flight Information" })}
        </h3>
        <div className="grid gap-3 grid-cols-2">
          <div className="space-y-1.5">
            <Label
              htmlFor="aircraftId"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "항공기 *", en: "Aircraft *" })}
            </Label>
            <Select
              // master list 가 mount 이후 도착하면 Radix 의 controlled value <-> SelectItem
              // 매칭이 자동 갱신되지 않는 문제(빈 trigger) 우회 — list 길이 변동 시 re-mount.
              key={`aircraft-${aircrafts.length}`}
              value={form.aircraftId}
              onValueChange={(v) => onUpdate({ aircraftId: v })}
              disabled={isAircraftsPending}
            >
              <SelectTrigger id="aircraftId" className="h-9 text-sm">
                <SelectValue
                  placeholder={isAircraftsPending ? "Loading..." : "기체 선택"}
                />
              </SelectTrigger>
              <SelectContent>
                {aircrafts.map((a) =>
                  a.registrationNo ? (
                    <SelectItem key={a.registrationNo} value={a.registrationNo}>
                      <span className="font-mono">{a.registrationNo}</span>
                      {a.aircraftModel ? (
                        <span className="text-muted-foreground ml-2">
                          {a.aircraftModel}
                        </span>
                      ) : null}
                    </SelectItem>
                  ) : null
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="flightDate"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "운항일 *", en: "Flight Date *" })}
            </Label>
            <DatePickerHybrid
              value={form.flightDate}
              onChange={(v) => onUpdate({ flightDate: v })}
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "출발 헬리포트 *", en: "Departure Heliport *" })}
            </Label>
            <Select
              // master list 도착 시 Radix Select 가 매칭을 재평가하도록 re-mount.
              key={`dep-heliport-${heliports.length}`}
              value={form.departureHeliportId}
              onValueChange={(v) => onUpdate({ departureHeliportId: v })}
              disabled={isHeliportsPending}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue
                  placeholder={
                    isHeliportsPending ? "Loading..." : "헬기장 선택"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {heliports.map((h) =>
                  h.heliportCode ? (
                    <SelectItem key={h.heliportCode} value={h.heliportCode}>
                      <span className="font-mono">{h.heliportCode}</span>
                      {h.heliportName ? (
                        <span className="text-muted-foreground ml-2">
                          {h.heliportName}
                        </span>
                      ) : null}
                    </SelectItem>
                  ) : null
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "도착 헬리포트 *", en: "Arrival Heliport *" })}
            </Label>
            <Select
              // master list 도착 시 Radix Select 가 매칭을 재평가하도록 re-mount.
              key={`arr-heliport-${heliports.length}`}
              value={form.arrivalHeliportId}
              onValueChange={(v) => onUpdate({ arrivalHeliportId: v })}
              disabled={isHeliportsPending}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue
                  placeholder={
                    isHeliportsPending ? "Loading..." : "헬기장 선택"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {heliports.map((h) =>
                  h.heliportCode ? (
                    <SelectItem key={h.heliportCode} value={h.heliportCode}>
                      <span className="font-mono">{h.heliportCode}</span>
                      {h.heliportName ? (
                        <span className="text-muted-foreground ml-2">
                          {h.heliportName}
                        </span>
                      ) : null}
                    </SelectItem>
                  ) : null
                )}
              </SelectContent>
            </Select>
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
            <Label className="text-xs font-medium text-muted-foreground">
              ETA
            </Label>
            <TimePickerHybrid
              value={form.eta}
              onChange={(v) => onUpdate({ eta: v })}
              className="h-9 text-sm"
            />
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
          <div className="space-y-1.5 col-span-2">
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "노선 설명", en: "Route Description" })}
            </Label>
            <Input
              value={form.routeDescription}
              onChange={(e) => onUpdate({ routeDescription: e.target.value })}
              className="h-9 text-sm"
            />
          </div>
        </div>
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
