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
import { useRecentOfps, type Ofp } from "@/services/ofp";
import { sameSectors, type OfpDraft } from "@/lib/ofp-draft";
import { L } from "@/lib/i18n/common";

interface Props {
  draft: OfpDraft;
  /** 현재 OFP — 목록에서 제외 */
  ofpId: string | undefined;
  onPick: (ofp: Ofp) => void;
  disabled?: boolean;
}

/** 이전 OFP 불러오기 — 구간 순서가 같은 최근 OFP 목록에서 하나를 골라 노선 고정값을 복사한다. */
export function PreviousOfpPicker({ draft, ofpId, onPick, disabled }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8"
          disabled={disabled}
          data-testid="ofp-load-previous-button"
        >
          <History className="mr-1.5 h-4 w-4" />
          {t({ ko: "이전 OFP 불러오기", en: "Load previous OFP" })}
          <ChevronDown className="ml-1 h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-2 space-y-1"
        align="end"
        data-testid="ofp-load-previous-popover"
      >
        {/* 목록 조회는 팝오버를 열 때만 (내용이 열릴 때 마운트) */}
        <CandidateList
          draft={draft}
          ofpId={ofpId}
          onPick={(ofp) => {
            onPick(ofp);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function CandidateList({ draft, ofpId, onPick }: Omit<Props, "disabled">) {
  const { t } = useLanguage();
  const recentQuery = useRecentOfps(ofpId);

  if (recentQuery.isPending) {
    return <p className="text-xs text-muted-foreground px-2 py-1">{t(L.loading)}</p>;
  }
  if (recentQuery.isError) {
    return (
      <p className="text-xs text-destructive px-2 py-1">
        {t({ ko: "목록을 불러오지 못했습니다.", en: "Failed to load the list." })}
      </p>
    );
  }
  const candidates = (recentQuery.data ?? []).filter(
    (o) => o.legs?.length && sameSectors(draft, o.legs),
  );
  if (candidates.length === 0) {
    return (
      <p className="text-xs text-muted-foreground px-2 py-1">
        {t({
          ko: "구간 순서가 같은 이전 OFP가 없습니다.",
          en: "No previous OFP with the same sectors.",
        })}
      </p>
    );
  }
  return (
    <>
      <p className="text-xs text-muted-foreground px-2 py-1">
        {t({
          ko: "거리·급유·운항고도·GS·TAXI를 복사합니다. 승객·화물·지상온도는 그대로 둡니다.",
          en: "Copies distance, fuel, altitude, GS and taxi. Passengers, cargo and ground temp are kept.",
        })}
      </p>
      {candidates.map((o) => {
        const legs = o.legs ?? [];
        const totalNm = legs.reduce((sum, l) => sum + (l.distanceNm ?? 0), 0);
        return (
          <button
            key={o.id}
            type="button"
            className="w-full rounded border border-border/60 bg-muted/40 p-2 text-left text-xs hover:bg-accent"
            onClick={() => onPick(o)}
            data-testid={`ofp-previous-${o.id}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-medium">
                {o.members?.[0]?.flightDate ?? "-"}
              </span>
              <span className="font-mono text-muted-foreground">
                {o.aircraftRegNo ?? o.members?.[0]?.aircraftId ?? "-"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-muted-foreground">
              {t({
                ko: `거리 ${totalNm} NM · 급유 ${legs.map((l) => l.refuelKg ?? 0).join("/")} kg`,
                en: `Distance ${totalNm} NM · Fuel ${legs.map((l) => l.refuelKg ?? 0).join("/")} kg`,
              })}
            </p>
          </button>
        );
      })}
    </>
  );
}
