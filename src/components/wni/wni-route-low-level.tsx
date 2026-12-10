"use client";

// 항로 저고도 바람 — 선택한 편의 briefing.lowLevel: 지점별 순항 고도 바람과 정풍·측풍 성분,
// 출발·도착 지상 기상. 값이 없는 지점·블록은 상태와 사유를 그대로 보여준다.
import type { UseQueryResult } from "@tanstack/react-query";
import { useLanguage } from "@/components/layout/language-provider";
import type { MessageKey } from "@/lib/i18n";
import {
  alongTrack,
  baseTimeUtcLabel,
  blockView,
  crossTrack,
  EMPTY,
  fmt,
  fmtDirection,
  pointStatusLabel,
  routePointImpact,
  surfaceImpact,
  timeHHmm,
} from "@/lib/wni-format";
import type {
  WniBlock,
  WniBriefing,
  WniPointRole,
  WniSurfaceWx,
} from "@/services/wni";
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

const ROLE_LABEL: Record<WniPointRole, MessageKey> = {
  DEPARTURE: "wni.route.roleDeparture",
  WAYPOINT: "wni.route.roleWaypoint",
  ARRIVAL: "wni.route.roleArrival",
};

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-3.5 py-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{value}</dd>
      {sub && <dd className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</dd>}
    </div>
  );
}

function SurfaceCard({
  title,
  code,
  block,
}: {
  title: string;
  code: string | null | undefined;
  block: WniBlock<WniSurfaceWx> | null | undefined;
}) {
  const { t } = useLanguage();
  const wx = block && blockView(block.status).hasValue ? block.data : null;
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold">
          {title}
          {code && <span className="ml-2 font-mono text-muted-foreground">{code}</span>}
        </div>
        {wx && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {t("wni.common.forecastAt", { time: timeHHmm(wx.time) })}
          </span>
        )}
      </div>
      {!block ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("wni.state.noReason")}</p>
      ) : !wx ? (
        <div className="mt-3">
          <WniBlockNotice status={block.status} reason={block.reason} source={block.source} compact />
        </div>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] text-muted-foreground">{t("wni.wx.wind")}</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-medium tabular-nums">
                <WindArrow direction={wx.windDirection} />
                {fmtDirection(wx.windDirection)} / {fmt(wx.windSpeed, 1)} kt
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">{t("wni.wx.temperature")}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {fmt(wx.temperature, 1)} ℃
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">{t("wni.wx.lowCloud")}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {fmt(wx.lowCloudPercent, 0)} %
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">{t("wni.wx.precipitation")}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {wx.precipitation == null ? (
                  <span className="font-normal text-muted-foreground">
                    {t("wni.wx.precipNotProvided")}
                  </span>
                ) : (
                  `${fmt(wx.precipitation, 1)} mm`
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
            {t("wni.common.reference")}
            <ImpactMark level={surfaceImpact(wx)} />
          </div>
        </>
      )}
    </div>
  );
}

export function WniRouteLowLevel({
  query,
  hasSelection,
}: {
  query: UseQueryResult<WniBriefing>;
  hasSelection: boolean;
}) {
  const { t } = useLanguage();
  const briefing = query.data;
  const block = briefing?.lowLevel;
  const view = block ? blockView(block.status) : null;
  const data = view?.hasValue ? block?.data : null;
  const routeNames = new Map(
    (briefing?.route?.points ?? []).map((p) => [p.seq, p.name] as const),
  );

  const alongText = (kt: number | null) => {
    const a = alongTrack(kt);
    if (!a) return EMPTY;
    if (a.kind === "none") return "0";
    return t(a.kind === "head" ? "wni.wind.headwindValue" : "wni.wind.tailwindValue", {
      value: fmt(a.magnitude, 1),
    });
  };
  const crossText = (kt: number | null) => {
    const c = crossTrack(kt);
    if (!c) return EMPTY;
    if (c.side === "none") return "0";
    return t(c.side === "right" ? "wni.wind.fromRightValue" : "wni.wind.fromLeftValue", {
      value: fmt(c.magnitude, 1),
    });
  };

  return (
    <WniSection
      testId="wni-route-lowlevel"
      title={t("wni.route.title")}
      description={t("wni.route.description")}
      badge={view && <WniStateBadge view={view} />}
    >
      {!hasSelection ? (
        <WniEmpty>{t("wni.common.selectFlight")}</WniEmpty>
      ) : query.isError ? (
        <WniQueryError onRetry={() => query.refetch()} />
      ) : query.isPending || !briefing || !block ? (
        <WniLoading className="min-h-[220px]" />
      ) : !data ? (
        <WniBlockNotice status={block.status} reason={block.reason} source={block.source} />
      ) : (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Fact
              label={t("wni.route.cruiseAltitude")}
              value={
                data.cruiseAltitudeM == null
                  ? EMPTY
                  : `${fmt(data.cruiseAltitudeM, 0)} m ${data.altitudeReference ?? ""}`
              }
              sub={
                data.cruiseAltitudeSource
                  ? t("wni.route.altitudeSource", { source: data.cruiseAltitudeSource })
                  : undefined
              }
            />
            <Fact
              label={t("wni.route.cruiseSpeed")}
              value={
                briefing.aircraft?.cruiseSpeedKt == null
                  ? EMPTY
                  : `${fmt(briefing.aircraft.cruiseSpeedKt, 0)} kt`
              }
              sub={briefing.aircraft?.registrationNo ?? undefined}
            />
            <Fact
              label={t("wni.route.totalDistance")}
              value={
                briefing.route?.totalDistanceNm == null
                  ? EMPTY
                  : `${fmt(briefing.route.totalDistanceNm, 1)} NM`
              }
            />
            <Fact label={t("wni.common.baseTime")} value={baseTimeUtcLabel(data.baseTimeUtc)} />
          </dl>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-border bg-muted/50">
                <tr className="text-left text-xs font-semibold text-muted-foreground">
                  <th className="px-3 py-2">{t("wni.route.colPoint")}</th>
                  <th className="px-3 py-2">{t("wni.route.colEstimated")}</th>
                  <th className="px-3 py-2">{t("wni.route.colWind")}</th>
                  <th className="px-3 py-2">{t("wni.route.colAlong")}</th>
                  <th className="px-3 py-2">{t("wni.route.colCross")}</th>
                  <th className="px-3 py-2 text-right">{t("wni.wx.temperature")}</th>
                  <th className="px-3 py-2">{t("wni.common.reference")}</th>
                </tr>
              </thead>
              <tbody>
                {data.points.map((p) => (
                  <tr key={p.seq} className="border-b border-border last:border-b-0">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground dark:text-foreground">
                          {t(ROLE_LABEL[p.role] ?? "wni.route.roleWaypoint")}
                        </span>
                        <span className="font-mono font-medium">{p.code ?? EMPTY}</span>
                      </div>
                      {routeNames.get(p.seq) && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {routeNames.get(p.seq)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{timeHHmm(p.estimatedTime)}</td>
                    {p.status === "OK" ? (
                      <>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-1.5 font-medium tabular-nums">
                            <WindArrow direction={p.windDirection} />
                            {fmtDirection(p.windDirection)} / {fmt(p.windSpeed, 1)} kt
                          </span>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          {alongText(p.headwindKt)}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">{crossText(p.crosswindKt)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {fmt(p.temperature, 1)} ℃
                        </td>
                        <td className="px-3 py-2.5">
                          <ImpactMark level={routePointImpact(p)} />
                        </td>
                      </>
                    ) : (
                      <td colSpan={5} className="px-3 py-2.5 text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t(pointStatusLabel(p.status))}
                        </span>
                        {p.reason && <span className="ml-2">{p.reason}</span>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <SurfaceCard
              title={t("wni.route.departureSurface")}
              code={data.points.find((p) => p.role === "DEPARTURE")?.code}
              block={data.departureSurface}
            />
            <SurfaceCard
              title={t("wni.route.arrivalSurface")}
              code={data.points.find((p) => p.role === "ARRIVAL")?.code}
              block={data.arrivalSurface}
            />
          </div>

          <p className="text-xs text-muted-foreground">{t("wni.common.referenceNote")}</p>
        </div>
      )}
    </WniSection>
  );
}
