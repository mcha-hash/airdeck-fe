"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { format } from "date-fns";
import { Info, Map as MapIcon, X } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { NotamAirportIndex } from "@/components/notam/notam-airport-index";
import { NotamCodeLegend } from "@/components/notam/notam-code-legend";
import { NotamListPanel } from "@/components/notam/notam-list-panel";
import {
  NotamFiltersBar,
  type NotamFilterValues,
} from "@/components/notam/notam-filters";
import { useAipNotamFir, type AipNotam } from "@/services/weather";
import {
  inForceNotams,
  isNotamActive,
  notamActiveWindow,
  notamAirspaceKey,
  notamBodyText,
  notamLevel,
  type NotamWindow,
} from "@/lib/notam-geo";
import { useIsMobileView } from "@/hooks/use-mobile";
import { useLanguage } from "@/components/layout/language-provider";

// 지도는 mapbox+three.js 라 무겁다 — 다른 화면(schedule-basic-tab)과 같은 지연 로드 패턴.
const RouteMap = dynamic(
  () => import("@/components/schedule/route-map").then((m) => m.RouteMap),
  { ssr: false },
);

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
  const isMobileView = useIsMobileView();
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const { data, isPending, isError, refetch } = useAipNotamFir("RKRR", true);
  // 바깥 분할 = 지도 | (공항 리스트 + NOTAM 목록), 안쪽 분할 = 공항 리스트 | NOTAM 목록.
  // ResizablePanel 은 2분할 전용이라 3분할은 중첩으로 만든다. 안쪽 퍼센트는 안쪽
  // 컨테이너 기준이므로 바깥 폭이 바뀌면 중·우가 함께 비례 축소된다.
  const [mapWidth, setMapWidth] = React.useState(50);
  const [airportWidth, setAirportWidth] = React.useState(30);
  const [selectedLocation, setSelectedLocation] = React.useState<string | null>(null);
  // 목록에서 상세로 연 NOTAM / 호버 중인 NOTAM — 지도 공역 강조 연동용.
  const [activeNotamNo, setActiveNotamNo] = React.useState<string | null>(null);
  const [hoveredNotamNo, setHoveredNotamNo] = React.useState<string | null>(null);
  // 모바일 전용 — 지도를 전체화면 오버레이로 띄운다(데스크톱은 항상 좌측 컬럼).
  const [mobileMapOpen, setMobileMapOpen] = React.useState(false);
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
  // 지도 기상 격자 기준일 — "날짜지정" 이면 그 날짜, "지금"·"오늘" 이면 오늘.
  const mapDate =
    filters.effectiveMode === "date" ? filters.effectiveDate : todayStr;
  const searchQuery = filters.search.trim().toLowerCase();

  // location 별 필터 적용 결과 — 좌측 배지 카운트 + 목록 + 지도가 같은 결과를 공유한다.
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
        // 본문은 ecode 가 비면 qcodeMean 으로 폴백해 표시되므로(notamBodyText),
        // 검색 대상도 같아야 한다. 아니면 화면에 보이는 문자열이 검색에 안 잡힌다.
        list = list.filter(
          (n) =>
            notamBodyText(n).toLowerCase().includes(searchQuery) ||
            (n.notamNo ?? "").toLowerCase().includes(searchQuery),
        );
      }
      out.set(loc, list);
    }
    return out;
  }, [groupedAll, filters.inForce, activeWindow, searchQuery]);

  const airports = React.useMemo(
    () =>
      [...groupedAll.keys()].sort().map((location) => {
        const list = filteredByLocation.get(location) ?? [];
        return {
          location,
          count: list.length,
          warnCount: list.filter((n) => notamLevel(n.fullText ?? "") === "warn")
            .length,
        };
      }),
    [groupedAll, filteredByLocation],
  );

  // 지도에 그릴 공역 — 목록·배지와 완전히 같은 필터 결과. 매 렌더 새 배열이면 지도
  // 오버레이가 재생성되므로 메모이즈한다.
  const mapNotams = React.useMemo(
    () => [...filteredByLocation.values()].flat(),
    [filteredByLocation],
  );

  const selectedItems = React.useMemo(
    () => (selectedLocation ? (filteredByLocation.get(selectedLocation) ?? []) : []),
    [selectedLocation, filteredByLocation],
  );

  // 목록 → 지도 강조. 상세로 연 NOTAM 이 있으면 그 공역 하나, 아니면 선택 공항 전체.
  const highlightKeys = React.useMemo(() => {
    const source = activeNotamNo
      ? selectedItems.filter((n) => n.notamNo === activeNotamNo)
      : selectedItems;
    return [...new Set(source.map(notamAirspaceKey).filter((k): k is string => !!k))];
  }, [selectedItems, activeNotamNo]);

  // 목록 호버 → 그 공역만 임시 강조(카메라는 움직이지 않는다).
  const previewKeys = React.useMemo(() => {
    if (!hoveredNotamNo) return [];
    const hit = selectedItems.find((n) => n.notamNo === hoveredNotamNo);
    const key = hit ? notamAirspaceKey(hit) : null;
    return key ? [key] : [];
  }, [selectedItems, hoveredNotamNo]);

  // 지도 공역 원 클릭 → 그 공항으로 목록을 맞춘다(지도 팝업은 그대로 유지).
  const handleNotamSelect = ({ location }: { location: string }) => {
    if (location) setSelectedLocation(location);
  };

  const mapPanel = (
    <RouteMap
      departure={null}
      arrival={null}
      fill
      // 강수·바람 격자 조회 기준일. 날짜가 없으면 쿼리 자체가 비활성(useForecastGrid).
      // 필터에서 특정 날짜를 고르면 지도 기상도 그 날짜를 따라간다 — 목록과 다른 날을
      // 보여주면 혼동된다. 예보 시각은 지도 하단 슬라이더로 조정(기본 12시).
      flightDate={mapDate}
      // 한반도(DEFAULT_CENTER) 중심, 정사 뷰. 3D 아크가 없는 화면이라 기울일 이유가 없다.
      initialZoom={7}
      initialPitch={0}
      defaultNotamOn
      notamItems={mapNotams}
      onNotamSelect={handleNotamSelect}
      highlightKeys={highlightKeys}
      previewKeys={previewKeys}
    />
  );

  const airportPanel = (
    <NotamAirportIndex
      airports={airports}
      selectedLocation={selectedLocation}
      onSelect={setSelectedLocation}
      isLoading={isPending}
      isError={isError}
      onRetry={() => refetch()}
    />
  );

  const listPanel = (
    <NotamListPanel
      location={selectedLocation}
      items={selectedItems}
      onBack={() => setSelectedLocation(null)}
      onActiveNotamChange={setActiveNotamNo}
      onHoverNotam={setHoveredNotamNo}
      isLoading={isPending}
      isError={isError}
      onRetry={() => refetch()}
    />
  );

  const coverageNotice = t({
    ko: "본 화면은 항공정보(AIS) NOTAM 수집 데이터를 표시합니다. 수집 범위는 2026-06-26 이후 약 39일치, 총 14개 공항으로 제한되며 장기(PERM) NOTAM은 누락될 수 있습니다. 참고용 — 공식 브리핑을 대체하지 않습니다.",
    en: "This screen shows collected AIS NOTAM data. Coverage is limited to about 39 days since 2026-06-26 across 14 airports, and long-term (PERM) NOTAMs may be missing. Advisory only — not a substitute for an official briefing.",
  });

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "항공고시보 (NOTAM)", en: "NOTAM" }}
        description={{ ko: "공항별 항공고시보 조회", en: "Airport NOTAM lookup" }}
      >
        {/* 모바일에서만 — 지도를 전체화면 오버레이로 연다(데스크톱은 좌측 컬럼에 상시 노출).
            아래 isMobileView(1024px) 분기와 짝을 맞춰야 하므로 lg:hidden. */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 lg:hidden"
          onClick={() => setMobileMapOpen(true)}
        >
          <MapIcon className="h-4 w-4 mr-1" />
          {t({ ko: "지도", en: "Map" })}
        </Button>
        {/* 수집 범위 고지 — 상시 배너는 지도 세로 공간을 잠식해 툴팁으로 옮겼다. */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              aria-label={t({ ko: "데이터 수집 범위", en: "Data coverage" })}
            >
              <Info className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            hideArrow
            className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
          >
            {coverageNotice}
          </TooltipContent>
        </Tooltip>
        {/* 상세 항목표의 코드 표기(QCODE 5글자·목적 글자)를 읽는 법 — 항목마다 툴팁을
            다는 대신 화면당 하나로 모은다. */}
        <NotamCodeLegend />
      </PageHeader>

      {/* 필터 — 공항 배지 카운트·NOTAM 목록·지도 세 곳에 동시에 적용된다. */}
      <div className="flex-none mt-3 mb-3">
        <NotamFiltersBar value={filters} onChange={setFilters} />
      </div>

      <div className="flex-1 overflow-hidden">
        {isMobileView === true ? (
          // 모바일 — 공항 리스트 → NOTAM 목록 드릴다운. 지도는 별도 전체화면 오버레이.
          <div className="relative w-full h-full min-h-0">
            {airportPanel}
            {selectedLocation && (
              <div className="absolute inset-0 z-20 bg-background animate-in slide-in-from-right-8 duration-300 motion-reduce:animate-none">
                {listPanel}
              </div>
            )}
            {mobileMapOpen && (
              // 닫기 버튼은 지도 위에 겹치지 않게 상단 바로 분리한다 — 지도 좌상단은
              // RouteMap 자체 컨트롤(초기시점·날씨·NOTAM 토글) 자리다.
              <div className="absolute inset-0 z-30 flex flex-col bg-background animate-in fade-in duration-200 motion-reduce:animate-none">
                <div className="flex-none flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                  <span className="text-sm font-medium">
                    {t({ ko: "공역 지도", en: "Airspace Map" })}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setMobileMapOpen(false)}
                    aria-label={t({ ko: "지도 닫기", en: "Close map" })}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex-1 min-h-0">{mapPanel}</div>
              </div>
            )}
          </div>
        ) : (
          <ResizablePanel
            leftPanelWidth={mapWidth}
            onResize={setMapWidth}
            minWidth={35}
            maxWidth={65}
            // 리사이즈 바에 지도 테두리가 붙지 않도록 우측 여백을 준다.
            leftPanel={
              <div className="h-full min-h-0 pr-3">{mapPanel}</div>
            }
            rightPanel={
              <ResizablePanel
                leftPanelWidth={airportWidth}
                onResize={setAirportWidth}
                minWidth={20}
                maxWidth={45}
                rightMinWidthPx={320}
                leftPanel={airportPanel}
                rightPanel={listPanel}
              />
            }
          />
        )}
      </div>
    </div>
  );
}
