"use client";

import type { Msg } from "@/lib/i18n";
import Link from "@/components/common/link";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { formatLocalTime, type Schedule } from "@/services/schedule";
import {
  type CompanyLookup,
  type CrewLookup,
  compareScheduleByEtd,
  getCompanyName,
  summarizeCrew,
} from "./today-data";

type LangMap = Msg;

const COL_LABELS = {
  registration: { key: "dashboard.today-grid-view.registration" } satisfies LangMap,
  company: { key: "dashboard.today-grid-view.customer" } satisfies LangMap,
  etd: { key: "dashboard.today-grid-view.etd" } satisfies LangMap,
  eta: { key: "dashboard.today-grid-view.eta" } satisfies LangMap,
  atd: { key: "dashboard.today-grid-view.atd" } satisfies LangMap,
  ata: { key: "dashboard.today-grid-view.ata" } satisfies LangMap,
  status: { key: "dashboard.today-grid-view.status" } satisfies LangMap,
  finished: { key: "dashboard.today-grid-view.finished" } satisfies LangMap,
  crew: { key: "dashboard.today-grid-view.crew" } satisfies LangMap,
  fuel: { key: "dashboard.today-grid-view.fuelL" } satisfies LangMap,
};

const FUEL_HINT: LangMap = { key: "dashboard.today-grid-view.fuelHint" };

function fmt(value?: string): string {
  return formatLocalTime(value) || "—";
}

function isFinished(status?: string): boolean {
  return (status ?? "").toUpperCase() === "FINISHED";
}

function fuelDisplay(s: Schedule): string {
  const dep = s.departureFuel;
  const arr = s.arrivalFuel;
  const used = s.fuelConsumed;
  if (dep === undefined && arr === undefined && used === undefined) return "—";
  const fmtN = (n?: number) =>
    typeof n === "number" ? n.toLocaleString() : "—";
  return `${fmtN(dep)} / ${fmtN(arr)} / ${fmtN(used)}`;
}

interface TodayGridViewProps {
  schedules: Schedule[];
  companyLookup: CompanyLookup;
  crewLookup: CrewLookup;
}

export function TodayGridView({
  schedules,
  companyLookup,
  crewLookup,
}: TodayGridViewProps) {
  const { t } = useLanguage();

  // 정렬: ETD 오름차순 (모든 행이 운항편이므로 "스케줄 있는 항공기 위" 는 자동 충족)
  const sorted = [...schedules].sort(compareScheduleByEtd);

  return (
    <Table>
      <TableHeader className="sticky top-0 z-10 bg-card">
        <TableRow>
          <TableHead className="text-xs">{t(COL_LABELS.registration)}</TableHead>
          <TableHead className="text-xs">{t(COL_LABELS.company)}</TableHead>
          <TableHead className="text-xs tabular-nums">
            {t(COL_LABELS.etd)}
          </TableHead>
          <TableHead className="text-xs tabular-nums">
            {t(COL_LABELS.eta)}
          </TableHead>
          <TableHead className="text-xs tabular-nums">
            {t(COL_LABELS.atd)}
          </TableHead>
          <TableHead className="text-xs tabular-nums">
            {t(COL_LABELS.ata)}
          </TableHead>
          <TableHead className="text-xs">{t(COL_LABELS.status)}</TableHead>
          <TableHead className="text-xs">{t(COL_LABELS.finished)}</TableHead>
          <TableHead className="text-xs">{t(COL_LABELS.crew)}</TableHead>
          <TableHead className="text-xs">
            {t(COL_LABELS.fuel)}
            <span className="ml-1 text-muted-foreground">({t(FUEL_HINT)})</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((s) => {
          const finished = isFinished(s.status);
          const crewItems = summarizeCrew(s.crew, crewLookup);
          return (
            <TableRow key={s.id ?? s.scheduleNo}>
              <TableCell className="font-medium">
                <Link
                  href={
                    s.id
                      ? `/schedule?id=${s.id}${
                          s.flightDate ? `&date=${s.flightDate}` : ""
                        }`
                      : "/schedule"
                  }
                  className="hover:underline"
                >
                  {s.aircraftId ?? "—"}
                </Link>
              </TableCell>
              <TableCell className="max-w-[160px] truncate">
                {getCompanyName(s, companyLookup) ??
                  s.reservationContractId ??
                  "—"}
              </TableCell>
              <TableCell className="tabular-nums">{fmt(s.etd)}</TableCell>
              <TableCell className="tabular-nums">{fmt(s.eta)}</TableCell>
              <TableCell className="tabular-nums text-muted-foreground">
                {fmt(s.atd)}
              </TableCell>
              <TableCell className="tabular-nums text-muted-foreground">
                {fmt(s.ata)}
              </TableCell>
              <TableCell>
                <StatusBadge config={SCHEDULE_STATUS} value={s.status} />
              </TableCell>
              <TableCell>
                <span
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full",
                    finished
                      ? "bg-success/10 text-success"
                      : "bg-muted text-muted-foreground"
                  )}
                  aria-label={finished ? "finished" : "not finished"}
                >
                  {finished ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <X className="h-3 w-3" />
                  )}
                </span>
              </TableCell>
              <TableCell className="max-w-[180px]">
                {crewItems.length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                    {crewItems.map((c, idx) => (
                      <span
                        key={`${c.mission}-${c.display}-${idx}`}
                        className="text-xs"
                      >
                        <span className="text-muted-foreground">
                          {c.mission}:
                        </span>{" "}
                        {c.display}
                      </span>
                    ))}
                  </div>
                )}
              </TableCell>
              <TableCell className="tabular-nums text-xs">
                {fuelDisplay(s)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
