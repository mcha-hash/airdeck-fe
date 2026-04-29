"use client";

import { useMemo } from "react";
import { Clock, Droplet, Users, ListChecks } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { todayInTz, localTimeToMinutes } from "./_constants";

type LangMap = { ko: string; en: string };

const TITLE: LangMap = { ko: "당일 운항 요약", en: "Today Dispatch Summary" };
const ERROR: LangMap = {
  ko: "운항 정보를 불러올 수 없습니다",
  en: "Failed to load summary",
};
const LABEL = {
  flightHours: { ko: "총 비행시간", en: "Total Flight Hours" } satisfies LangMap,
  fuel: { ko: "소비 연료", en: "Fuel Consumed" } satisfies LangMap,
  pax: { ko: "누적 탑승객", en: "Total PAX" } satisfies LangMap,
  doneCanceled: { ko: "완료 / 취소", en: "Done / Canceled" } satisfies LangMap,
};

const HOUR_UNIT: LangMap = { ko: "시간", en: "h" };
const FUEL_UNIT = "L";
const PAX_UNIT: LangMap = { ko: "명", en: "PAX" };

interface SummaryStats {
  flightHours: number;
  fuelConsumed: number;
  totalPax: number;
  finished: number;
  canceled: number;
}

/**
 * 비행 시간 누적 규칙:
 * - status === FINISHED 이고 atd/ata 가 모두 있으면 (ata - atd) 분 사용
 * - 아니면 flightTimeMinutes (있을 경우) 사용
 * - 둘 다 없으면 0
 */
function flightMinutesOf(s: Schedule): number {
  const status = (s.status ?? "").toUpperCase();
  if (status === "FINISHED") {
    const atd = localTimeToMinutes(s.atd);
    const ata = localTimeToMinutes(s.ata);
    if (atd !== undefined && ata !== undefined && ata > atd) return ata - atd;
  }
  return s.flightTimeMinutes ?? 0;
}

function aggregate(schedules: Schedule[]): SummaryStats {
  let mins = 0;
  let fuel = 0;
  let pax = 0;
  let finished = 0;
  let canceled = 0;
  for (const s of schedules) {
    const status = (s.status ?? "").toUpperCase();
    if (status === "FINISHED") finished += 1;
    if (status === "CANCELED") canceled += 1;
    if (status !== "CANCELED") {
      mins += flightMinutesOf(s);
      fuel += s.fuelConsumed ?? 0;
      pax += s.passengerCount ?? 0;
    }
  }
  return {
    flightHours: mins / 60,
    fuelConsumed: fuel,
    totalPax: pax,
    finished,
    canceled,
  };
}

function fmtHours(h: number): string {
  if (h <= 0) return "0.0";
  return h.toFixed(1);
}

function fmtNumber(n: number): string {
  return n.toLocaleString();
}

export function DispatchSummaryCard() {
  const { t } = useLanguage();
  const today = todayInTz();
  const { data, isLoading, isError } = useScheduleList({
    startDate: today,
    endDate: today,
  });

  const stats = useMemo(() => aggregate(data ?? []), [data]);

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden">
      <CardHeader className="shrink-0">
        <CardTitle className="text-sm font-semibold">{t(TITLE)}</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="px-4 pb-4">
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : isError ? (
              <p className="py-6 text-center text-sm text-destructive">
                {t(ERROR)}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <SummaryItem
                  icon={<Clock className="h-4 w-4" />}
                  label={t(LABEL.flightHours)}
                  value={fmtHours(stats.flightHours)}
                  unit={t(HOUR_UNIT)}
                />
                <SummaryItem
                  icon={<Droplet className="h-4 w-4" />}
                  label={t(LABEL.fuel)}
                  value={fmtNumber(stats.fuelConsumed)}
                  unit={FUEL_UNIT}
                />
                <SummaryItem
                  icon={<Users className="h-4 w-4" />}
                  label={t(LABEL.pax)}
                  value={fmtNumber(stats.totalPax)}
                  unit={t(PAX_UNIT)}
                />
                <SummaryItem
                  icon={<ListChecks className="h-4 w-4" />}
                  label={t(LABEL.doneCanceled)}
                  value={`${stats.finished} / ${stats.canceled}`}
                />
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function SummaryItem({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-muted/20 p-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span>{label}</span>
      </span>
      <span className="flex items-baseline gap-1">
        <span className="text-2xl font-bold tabular-nums leading-tight">
          {value}
        </span>
        {unit && (
          <span className="text-xs text-muted-foreground">{unit}</span>
        )}
      </span>
    </div>
  );
}
