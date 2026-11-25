"use client";

import * as React from "react";
import { History, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useLanguage } from "@/components/layout/language-provider";
import { useFlightplanList, type Flightplan } from "@/services/flightplan";
import { previousFlightplanCandidates } from "@/lib/flightplan-derive";
import { L } from "@/lib/i18n/common";

interface Props {
  scheduleId: string;
  departure: string | undefined | null;
  destination: string | undefined | null;
  onPick: (fpl: Flightplan) => void;
  disabled?: boolean;
}

/** 이전 FPL 불러오기 — 출발·도착이 같은 이전 FPL 목록에서 하나를 골라 폼에 복사한다. */
export function PreviousFlightplanPicker({
  scheduleId,
  departure,
  destination,
  onPick,
  disabled,
}: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          data-testid="fpl-load-previous-button"
        >
          <History className="mr-1 h-4 w-4" />
          {t("schedule.previous-flightplan-picker.loadPreviousFpl")}
          <ChevronDown className="ml-1 h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-2 space-y-1"
        align="end"
        data-testid="fpl-load-previous-popover"
      >
        {/* 목록 조회는 팝오버를 열 때만 (내용이 열릴 때 마운트) */}
        <CandidateList
          scheduleId={scheduleId}
          departure={departure}
          destination={destination}
          onPick={(fpl) => {
            onPick(fpl);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function CandidateList({
  scheduleId,
  departure,
  destination,
  onPick,
}: Omit<Props, "disabled">) {
  const { t } = useLanguage();
  const listQuery = useFlightplanList();

  if (listQuery.isPending) {
    return <p className="text-xs text-muted-foreground px-2 py-1">{t(L.loading)}</p>;
  }
  if (listQuery.isError) {
    return (
      <p className="text-xs text-destructive px-2 py-1">
        {t("schedule.previous-flightplan-picker.failedToLoadThe")}
      </p>
    );
  }
  const candidates = previousFlightplanCandidates(listQuery.data ?? [], {
    scheduleId,
    departure,
    destination,
  });
  if (candidates.length === 0) {
    return (
      <p className="text-xs text-muted-foreground px-2 py-1">
        {t("schedule.previous-flightplan-picker.noPreviousFplFor", { p: departure ?? "-", p2: destination ?? "-" })}
      </p>
    );
  }
  return (
    <>
      <p className="text-xs text-muted-foreground px-2 py-1">
        {t("schedule.previous-flightplan-picker.aircraftDepartureTimePic")}
      </p>
      {candidates.map((f) => (
        <button
          key={f.scheduleId}
          type="button"
          className="w-full rounded border border-border/60 bg-muted/40 p-2 text-left text-xs hover:bg-accent"
          onClick={() => onPick(f)}
          data-testid={`fpl-previous-${f.scheduleId}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-medium">{f.dof ?? "-"}</span>
            <span className="font-mono text-muted-foreground">
              {f.regMark ?? "-"} · {f.departureTime?.slice(0, 5) ?? "-"}
            </span>
          </div>
          <p className="mt-0.5 truncate text-muted-foreground">
            {f.pilotInCommand ?? "-"} · {f.route ?? "-"}
          </p>
        </button>
      ))}
    </>
  );
}
