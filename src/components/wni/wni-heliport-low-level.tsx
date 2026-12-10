"use client";

// 헬리포트 저고도 — 출발/도착 헬리포트의 지상 시계열(현재~+10h)과 고도별 바람 프로파일.
// 첫 조회는 6~9초 걸릴 수 있어(이후 캐시) 스켈레톤과 안내를 함께 보여준다.
import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import { cn } from "@/lib/utils";
import {
  baseTimeUtcLabel,
  blockView,
  dateTimeShort,
  fmt,
  fmtDirection,
  scaleColor,
  surfaceImpact,
  timeHHmm,
} from "@/lib/wni-format";
import { useWniHeliportLowLevel, type WniHeliportLowLevel as LowLevel } from "@/services/wni";
import {
  ImpactMark,
  WindArrow,
  WniBlockNotice,
  WniEmpty,
  WniLoading,
  WniQueryError,
  WniSection,
  WniStateBadge,
} from "@/components/wni/wni-common";

type Side = "departure" | "arrival";

function SeriesTable({ data }: { data: LowLevel }) {
  const { t } = useLanguage();
  const head = "sticky left-0 z-10 bg-card px-3 py-2 text-left text-xs font-medium text-muted-foreground";
  const cell = "px-2.5 py-2 text-center tabular-nums";
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-max text-sm">
        <thead className="border-b border-border bg-muted/50">
          <tr>
            <th className={cn(head, "bg-muted")}>{t("wni.heliport.rowTime")}</th>
            {data.series.map((s) => (
              <th key={s.time} className="px-2.5 py-2 text-center text-xs font-semibold tabular-nums">
                {timeHHmm(s.time)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-border">
            <th className={head}>{t("wni.wx.windDirSpeed")}</th>
            {data.series.map((s) => (
              <td key={s.time} className={cell}>
                <div className="flex flex-col items-center gap-0.5">
                  <WindArrow direction={s.windDirection} />
                  <span className="text-xs text-muted-foreground">
                    {fmtDirection(s.windDirection)}
                  </span>
                  <span className="font-medium">{fmt(s.windSpeed, 1)}</span>
                </div>
              </td>
            ))}
          </tr>
          <tr className="border-b border-border">
            <th className={head}>{t("wni.wx.temperatureUnit")}</th>
            {data.series.map((s) => (
              <td key={s.time} className={cell}>
                {fmt(s.temperature, 1)}
              </td>
            ))}
          </tr>
          <tr className="border-b border-border">
            <th className={head}>{t("wni.wx.lowCloudUnit")}</th>
            {data.series.map((s) => (
              <td key={s.time} className={cell}>
                {fmt(s.lowCloudPercent, 0)}
              </td>
            ))}
          </tr>
          <tr className="border-b border-border">
            <th className={head}>{t("wni.wx.precipitationUnit")}</th>
            {data.series.map((s) => (
              <td key={s.time} className={cell}>
                {s.precipitation == null ? (
                  <span
                    className="text-muted-foreground"
                    title={t("wni.wx.precipNotProvided")}
                  >
                    —
                  </span>
                ) : (
                  fmt(s.precipitation, 1)
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th className={head}>{t("wni.common.reference")}</th>
            {data.series.map((s) => (
              <td key={s.time} className={cell}>
                <ImpactMark level={surfaceImpact(s)} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function ProfileChart({ data }: { data: LowLevel }) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const levels = [...data.profile].sort((a, b) => b.altitudeM - a.altitudeM);
  const speeds = levels.flatMap((l) => (l.windSpeed == null ? [] : [l.windSpeed]));
  // 막대 길이 기준 — 최대 풍속을 10 kt 단위로 올림(최소 20 kt).
  const axisMax = Math.max(20, Math.ceil(Math.max(0, ...speeds) / 10) * 10);
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold">{t("wni.heliport.profileTitle")}</h4>
        <span className="text-xs tabular-nums text-muted-foreground">
          {t("wni.common.forecastAt", { time: dateTimeShort(data.profileTime) })}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[3rem_minmax(0,1fr)_7.5rem_3.5rem] items-center gap-x-3 gap-y-1 text-xs tabular-nums">
        <div className="text-right text-[11px] text-muted-foreground">
          m {data.altitudeReference}
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>0</span>
          <span>{axisMax} kt</span>
        </div>
        <div className="text-[11px] text-muted-foreground">{t("wni.wx.windDirSpeed")}</div>
        <div className="text-right text-[11px] text-muted-foreground">℃</div>
        {levels.map((l) => {
          const color = scaleColor("wind", l.windSpeed, theme);
          return (
            <React.Fragment key={l.altitudeM}>
              <div className="text-right text-muted-foreground">{l.altitudeM}</div>
              <div className="h-4 rounded-sm bg-muted/60">
                {l.windSpeed != null && (
                  <div
                    className="h-full rounded-sm"
                    style={{
                      width: `${Math.min(100, (l.windSpeed / axisMax) * 100)}%`,
                      minWidth: "2px",
                      backgroundColor: color?.background,
                      // 가장 옅은 단계도 바탕과 구분되게 테두리를 둔다.
                      boxShadow: "inset 0 0 0 1px color-mix(in oklab, currentColor 18%, transparent)",
                    }}
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 font-medium">
                <WindArrow direction={l.windDirection} className="h-3.5 w-3.5" />
                {fmtDirection(l.windDirection)} / {fmt(l.windSpeed, 1)}
              </div>
              <div className="text-right">{fmt(l.temperature, 1)}</div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function WniHeliportLowLevel({
  departureCode,
  arrivalCode,
}: {
  departureCode: string | null | undefined;
  arrivalCode: string | null | undefined;
}) {
  const { t } = useLanguage();
  const [side, setSide] = React.useState<Side>("departure");
  const code = (side === "departure" ? departureCode : arrivalCode) ?? null;
  const query = useWniHeliportLowLevel(code);

  const block = query.data;
  const view = block ? blockView(block.status) : null;
  const data = view?.hasValue ? block?.data : null;

  const toggle = (
    <div
      role="group"
      aria-label={t("wni.heliport.toggleLabel")}
      className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
    >
      {(["departure", "arrival"] as const).map((s) => {
        const c = s === "departure" ? departureCode : arrivalCode;
        return (
          <button
            key={s}
            type="button"
            data-testid={`wni-heliport-toggle-${s}`}
            aria-pressed={side === s}
            onClick={() => setSide(s)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              side === s
                ? "bg-card text-foreground shadow-sm dark:bg-accent"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(s === "departure" ? "wni.route.roleDeparture" : "wni.route.roleArrival")}
            {c && <span className="ml-1.5 font-mono">{c}</span>}
          </button>
        );
      })}
    </div>
  );

  return (
    <WniSection
      testId="wni-heliport-lowlevel"
      title={t("wni.heliport.title")}
      description={t("wni.heliport.description")}
      badge={code && view && <WniStateBadge view={view} />}
      actions={toggle}
    >
      {!code ? (
        <WniEmpty>{t("wni.common.selectFlight")}</WniEmpty>
      ) : query.isError ? (
        <WniQueryError onRetry={() => query.refetch()} />
      ) : query.isPending || !block ? (
        <WniLoading className="min-h-[280px]" hint={t("wni.heliport.loadingHint")} />
      ) : !data ? (
        <WniBlockNotice status={block.status} reason={block.reason} source={block.source} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <span className="text-sm font-semibold text-foreground">
              {data.heliport.heliportName ?? data.heliport.heliportCode}
              <span className="ml-2 font-mono font-medium text-muted-foreground">
                {data.heliport.heliportCode}
                {data.heliport.icaoCode ? ` · ${data.heliport.icaoCode}` : ""}
              </span>
            </span>
            <span>
              {t("wni.common.baseTime")}: {baseTimeUtcLabel(data.baseTimeUtc)}
            </span>
          </div>
          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-2">
              <h4 className="text-sm font-semibold">{t("wni.heliport.seriesTitle")}</h4>
              {data.series.length ? (
                <SeriesTable data={data} />
              ) : (
                <WniBlockNotice status="NO_DATA" compact />
              )}
            </div>
            {data.profile.length ? (
              <ProfileChart data={data} />
            ) : (
              <WniBlockNotice status="NO_DATA" compact />
            )}
          </div>
          <p className="text-xs text-muted-foreground">{t("wni.common.referenceNote")}</p>
        </div>
      )}
    </WniSection>
  );
}
