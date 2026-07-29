"use client";

import * as React from "react";
import { format } from "date-fns";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { NotamAirportIndex } from "@/components/notam/notam-airport-index";
import { NotamListPanel } from "@/components/notam/notam-list-panel";
import type { NotamFilterValues } from "@/components/notam/notam-filters";
import { useAipNotamFir, type AipNotam } from "@/services/weather";
import {
  inForceNotams,
  isNotamActive,
  notamActiveWindow,
  type NotamWindow,
} from "@/lib/notam-geo";
import { useLanguage } from "@/components/layout/language-provider";

// 필터의 유효시각 모드 → active 판정 구간. "지금"은 현재 시점 단일점, 그 외는 하루 전체(KST).
function computeActiveWindow(filters: NotamFilterValues): NotamWindow | null {
  if (filters.effectiveMode === "now") {
    const now = Date.now();
    return { fromMs: now, toMs: now };
  }
  const date =
    filters.effectiveMode === "today"
      ? format(new Date(), "yyyy-MM-dd")
      : filters.effectiveDate;
  return notamActiveWindow(date, "00:00", "23:59");
}

export default function NotamPage() {
  const { t } = useLanguage();
  const { data, isPending, isError, refetch } = useAipNotamFir("RKRR", true);
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(20);
  const [selectedLocation, setSelectedLocation] = React.useState<string | null>(null);
  const [filters, setFilters] = React.useState<NotamFilterValues>({
    effectiveMode: "now",
    effectiveDate: format(new Date(), "yyyy-MM-dd"),
    inForce: true,
    search: "",
  });

  // location 별 원본 그룹핑 (필터 미적용).
  const groupedAll = React.useMemo(() => {
    const map = new Map<string, AipNotam[]>();
    for (const n of data ?? []) {
      const loc = n.location ?? "";
      if (!loc) continue;
      const arr = map.get(loc);
      if (arr) arr.push(n);
      else map.set(loc, [n]);
    }
    return map;
  }, [data]);

  const activeWindow = React.useMemo(() => computeActiveWindow(filters), [filters]);
  const searchQuery = filters.search.trim().toLowerCase();

  // location 별 필터 적용 결과 — 좌측 배지 카운트 + 우측 목록이 같은 결과를 공유.
  const filteredByLocation = React.useMemo(() => {
    const out = new Map<string, AipNotam[]>();
    for (const [loc, items] of groupedAll) {
      let list = filters.inForce ? inForceNotams(items) : items;
      if (activeWindow) {
        list = list.filter((n) =>
          isNotamActive(n.fullText ?? "", activeWindow.fromMs, activeWindow.toMs),
        );
      }
      if (searchQuery) {
        list = list.filter(
          (n) =>
            (n.ecode ?? "").toLowerCase().includes(searchQuery) ||
            (n.notamNo ?? "").toLowerCase().includes(searchQuery),
        );
      }
      out.set(loc, list);
    }
    return out;
  }, [groupedAll, filters.inForce, activeWindow, searchQuery]);

  const airports = React.useMemo(
    () =>
      [...groupedAll.keys()]
        .sort()
        .map((location) => ({
          location,
          count: filteredByLocation.get(location)?.length ?? 0,
        })),
    [groupedAll, filteredByLocation],
  );

  const selectedItems = selectedLocation
    ? (filteredByLocation.get(selectedLocation) ?? [])
    : [];

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "항행경보 (NOTAM)", en: "NOTAM" }}
        description={{ ko: "공항별 항행경보 조회", en: "Airport NOTAM lookup" }}
      />
      <div className="flex-none flex items-start gap-2 rounded-lg border border-border bg-muted/30 mt-3 mb-3 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 flex-none mt-0.5" />
        <p>
          {t({
            ko: "본 화면은 항공정보(AIS) NOTAM 수집 데이터를 표시합니다. 수집 범위는 2026-06-26 이후 약 39일치, 총 14개 공항으로 제한되며 장기(PERM) NOTAM은 누락될 수 있습니다. 참고용 — 공식 브리핑을 대체하지 않습니다.",
            en: "This screen shows collected AIS NOTAM data. Coverage is limited to about 39 days since 2026-06-26 across 14 airports, and long-term (PERM) NOTAMs may be missing. Advisory only — not a substitute for an official briefing.",
          })}
        </p>
      </div>
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={15}
          maxWidth={35}
          mobileShow={selectedLocation ? "right" : "left"}
          leftPanel={
            <NotamAirportIndex
              airports={airports}
              selectedLocation={selectedLocation}
              onSelect={setSelectedLocation}
              isLoading={isPending}
              isError={isError}
              onRetry={() => refetch()}
            />
          }
          rightPanel={
            <NotamListPanel
              location={selectedLocation}
              items={selectedItems}
              filters={filters}
              onFilterChange={setFilters}
              onBack={() => setSelectedLocation(null)}
              isLoading={isPending}
              isError={isError}
              onRetry={() => refetch()}
            />
          }
        />
      </div>
    </div>
  );
}
