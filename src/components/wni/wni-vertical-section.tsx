"use client";

// 항로 연직 단면 — 가로 = 항로 거리(NM), 세로 = 지상고도(m) 격자.
// 칸 색 = 선택한 값(풍속 / 정풍·배풍 / 기온), 칸 안에는 항상 값(풍속은 화살표도)을 함께 쓴다.
// 지형 고도는 자료에 없어 그리지 않는다.
import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import type { MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  baseTimeUtcLabel,
  blockView,
  dateTimeShort,
  fmt,
  fmtDirection,
  fmtSigned,
  scaleColor,
  scaleLegend,
  sectionValue,
  WNI_SCALES,
  type WniSectionMode,
} from "@/lib/wni-format";
import type { WniBlock, WniVerticalSection as Section } from "@/services/wni";
import {
  WindArrow,
  WniBlockNotice,
  WniEmpty,
  WniLoading,
  WniQueryError,
  WniSection,
  WniStateBadge,
} from "@/components/wni/wni-common";

const MODES: { id: WniSectionMode; label: MessageKey; legend: MessageKey }[] = [
  { id: "wind", label: "wni.section.modeWind", legend: "wni.section.legendWind" },
  { id: "headwind", label: "wni.section.modeHeadwind", legend: "wni.section.legendHeadwind" },
  { id: "temp", label: "wni.section.modeTemp", legend: "wni.section.legendTemp" },
];

// 가로축 눈금은 3칸마다 + 마지막 칸.
const TICK_EVERY = 3;

export function WniVerticalSection({
  query,
  hasSelection,
  departureCode,
  arrivalCode,
}: {
  query: UseQueryResult<WniBlock<Section>>;
  hasSelection: boolean;
  departureCode: string | null | undefined;
  arrivalCode: string | null | undefined;
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [mode, setMode] = React.useState<WniSectionMode>("wind");
  const [hovered, setHovered] = React.useState<{ sample: number; level: number } | null>(null);

  const block = query.data;
  const view = block ? blockView(block.status) : null;
  const data = view?.hasValue ? block?.data : null;

  const modeToggle = (
    <div
      role="group"
      aria-label={t("wni.section.modeLabel")}
      className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
    >
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          data-testid={`wni-section-mode-${m.id}`}
          aria-pressed={mode === m.id}
          onClick={() => setMode(m.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            mode === m.id
              ? "bg-card text-foreground shadow-sm dark:bg-accent"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(m.label)}
        </button>
      ))}
    </div>
  );

  let body: React.ReactNode;
  if (!hasSelection) {
    body = <WniEmpty>{t("wni.common.selectFlight")}</WniEmpty>;
  } else if (query.isError) {
    body = <WniQueryError onRetry={() => query.refetch()} />;
  } else if (query.isPending || !block) {
    body = <WniLoading className="min-h-[380px]" />;
  } else if (!data || !data.samples.length || !data.levelsM.length) {
    body = data ? (
      <WniBlockNotice status="NO_DATA" reason={block.reason} source={block.source} />
    ) : (
      <WniBlockNotice status={block.status} reason={block.reason} source={block.source} />
    );
  } else {
    const levels = [...data.levelsM].sort((a, b) => b - a);
    const samples = data.samples;
    const lastIndex = samples.length - 1;
    const columns = `3.5rem repeat(${samples.length}, minmax(2.5rem, 1fr))`;
    const hoveredSample = hovered ? samples[hovered.sample] : null;
    const hoveredCell = hoveredSample?.cells.find((c) => c.altitudeM === hovered?.level) ?? null;

    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t("wni.common.forecastAt", { time: dateTimeShort(data.forecastTime) })}
          </span>
          <span>
            {t("wni.common.baseTime")}: {baseTimeUtcLabel(data.baseTimeUtc)}
          </span>
          <span>{t("wni.section.singleTimeNote")}</span>
        </div>

        {/* 가리킨 칸의 전체 값 — 색·칸 안 숫자만으로 읽기 어려운 값을 글로 준다. */}
        <div
          aria-live="polite"
          className="min-h-[2.5rem] rounded-lg bg-muted/50 px-3.5 py-2 text-xs tabular-nums"
        >
          {hoveredSample && hoveredCell ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold">
                {fmt(hoveredSample.distanceNm, 0)} NM · {hoveredCell.altitudeM} m{" "}
                {data.altitudeReference}
              </span>
              <span className="inline-flex items-center gap-1">
                <WindArrow direction={hoveredCell.windDirection} className="h-3.5 w-3.5" />
                {t("wni.wx.wind")} {fmtDirection(hoveredCell.windDirection)} /{" "}
                {fmt(hoveredCell.windSpeed, 1)} kt
              </span>
              <span>
                {t("wni.section.modeHeadwind")} {fmtSigned(hoveredCell.headwindKt)} kt
              </span>
              <span>
                {t("wni.route.colCross")} {fmtSigned(hoveredCell.crosswindKt)} kt
              </span>
              <span>
                {t("wni.wx.temperature")} {fmt(hoveredCell.temperature, 1)} ℃
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground">{t("wni.section.hoverHint")}</span>
          )}
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-max" onMouseLeave={() => setHovered(null)}>
            <div className="mb-1 text-[11px] text-muted-foreground">
              {t("wni.section.axisAltitude", { ref: data.altitudeReference })}
            </div>
            <div className="grid gap-0.5" style={{ gridTemplateColumns: columns }}>
              {levels.map((level) => (
                <React.Fragment key={level}>
                  <div className="flex items-center justify-end pr-2 text-[11px] tabular-nums text-muted-foreground">
                    {level}
                  </div>
                  {samples.map((s, si) => {
                    const cell = s.cells.find((c) => c.altitudeM === level);
                    const value = cell ? sectionValue(mode, cell) : null;
                    const color = scaleColor(mode, value, theme);
                    const isHovered = hovered?.sample === si && hovered.level === level;
                    return (
                      <div
                        key={s.index}
                        onMouseEnter={() => setHovered({ sample: si, level })}
                        className={cn(
                          "flex h-8 items-center justify-center gap-0.5 rounded-[3px] text-[11px] font-medium tabular-nums",
                          !color && "border border-dashed border-border text-muted-foreground",
                          isHovered && "outline outline-2 outline-offset-1 outline-foreground",
                        )}
                        style={
                          color ? { backgroundColor: color.background, color: color.ink } : undefined
                        }
                      >
                        {value == null ? (
                          "—"
                        ) : mode === "wind" ? (
                          <>
                            <WindArrow direction={cell?.windDirection} className="h-3 w-3" />
                            {fmt(value, 0)}
                          </>
                        ) : mode === "headwind" ? (
                          fmtSigned(value)
                        ) : (
                          fmt(value, 0)
                        )}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}

              {/* 가로축 눈금 */}
              <div />
              {samples.map((s, si) => (
                <div
                  key={s.index}
                  className="pt-1 text-center text-[11px] tabular-nums text-muted-foreground"
                >
                  {si % TICK_EVERY === 0 || si === lastIndex ? fmt(s.distanceNm, 0) : ""}
                </div>
              ))}
            </div>
            <div className="mt-1 flex items-center justify-between pl-14 text-xs">
              <span className="font-mono font-medium">
                {departureCode ?? ""}
                <span className="ml-1.5 font-sans font-normal text-muted-foreground">
                  {t("wni.route.roleDeparture")}
                </span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t("wni.section.axisDistance")}
              </span>
              <span className="font-mono font-medium">
                <span className="mr-1.5 font-sans font-normal text-muted-foreground">
                  {t("wni.route.roleArrival")}
                </span>
                {arrivalCode ?? ""}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
          <span className="text-xs font-medium">
            {t(MODES.find((m) => m.id === mode)?.legend ?? "wni.section.legendWind")}
          </span>
          <div className="flex flex-wrap gap-0.5">
            {scaleLegend(mode, theme).map((item) => (
              <span
                key={item.label}
                className="rounded-[3px] px-2 py-1 text-[11px] font-medium tabular-nums"
                style={{ backgroundColor: item.color.background, color: item.color.ink }}
              >
                {item.label}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-muted-foreground">{WNI_SCALES[mode].unit}</span>
          <span className="text-[11px] text-muted-foreground">
            {t("wni.section.noTerrainNote")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <WniSection
      testId="wni-vertical-section"
      title={t("wni.section.title")}
      description={t("wni.section.description")}
      badge={view && <WniStateBadge view={view} />}
      actions={modeToggle}
    >
      {body}
    </WniSection>
  );
}
