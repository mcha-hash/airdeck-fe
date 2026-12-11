"use client";

// 강수 레이더 — /radar 프레임을 Mapbox raster 레이어로 올린다.
// 일본 기상청 레이더 기반이라 자료 범위(bounds) 밖과 레이더 관측 범위 밖(서울·수도권 포함)은
// 강수 유무를 알 수 없다. "비 없음"으로 읽히지 않도록 범위 밖을 가리고 안내를 항상 보여준다.
import * as React from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ChevronLeft, ChevronRight, Info, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import { getBaseUrl } from "@/lib/api/base-url";
import type { MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  blockView,
  boundsRing,
  dateTimeShort,
  isInsideBounds,
  latestObservedIndex,
  outsideMaskPolygon,
  rgbaCss,
} from "@/lib/wni-format";
import { useWniRadar, type WniRadarFrame, type WniRoutePoint } from "@/services/wni";
import {
  WniBlockNotice,
  WniLoading,
  WniQueryError,
  WniSection,
  WniStateBadge,
} from "@/components/wni/wni-common";

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
const STYLE_URL = {
  light: "mapbox://styles/mapbox/light-v11",
  dark: "mapbox://styles/mapbox/dark-v11",
} as const;
// 한국 남부 ~ 일본이 함께 보이는 시작 시점.
const DEFAULT_CENTER: [number, number] = [132, 35.5];
const DEFAULT_ZOOM = 4.3;
const TILE_PATH = "/aip/wni/radar/tiles/";

const RADAR = "wni-radar-tiles";
const OVERLAY = "wni-radar-overlay";
const LAYERS = [
  "wni-radar-route-label",
  "wni-radar-route-point",
  "wni-radar-route-line",
  "wni-radar-route-casing",
  "wni-radar-bounds-line",
  "wni-radar-mask",
  RADAR,
];

// 좌표가 있는 항로 지점만 [경도, 위도] 로. 입력은 briefing.route.points 그대로 받는다
// (react-query 가 참조를 유지해 주므로 effect 가 렌더마다 다시 돌지 않는다).
function routeCoords(points: WniRoutePoint[] | undefined) {
  return (points ?? []).flatMap((p) =>
    p.latitude == null || p.longitude == null
      ? []
      : [{ code: p.code ?? "", lon: p.longitude, lat: p.latitude }],
  );
}

function RadarMap({
  frame,
  tileSize,
  routePoints,
}: {
  frame: WniRadarFrame | null;
  tileSize: number;
  routePoints: WniRoutePoint[] | undefined;
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  const mapRef = React.useRef<mapboxgl.Map | null>(null);
  const styleReadyRef = React.useRef(false);
  const appliedThemeRef = React.useRef(theme);
  // style.load 마다 증가 — 스타일이 바뀌면 직접 올린 레이어가 사라지므로 다시 올린다.
  const [styleNonce, setStyleNonce] = React.useState(0);
  const [mapError, setMapError] = React.useState<MessageKey | null>(
    MAPBOX_ACCESS_TOKEN ? null : "wni.radar.mapTokenMissing",
  );

  // 지도 init (컨테이너 mount 당 1회)
  React.useEffect(() => {
    if (!container || mapRef.current || !MAPBOX_ACCESS_TOKEN) return;
    let map: mapboxgl.Map;
    try {
      mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;
      map = new mapboxgl.Map({
        container,
        style: STYLE_URL[appliedThemeRef.current],
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        projection: "mercator",
        attributionControl: false,
        // 페이지 스크롤 중에 지도가 휠을 가로채지 않게 한다(Ctrl+휠로 확대).
        cooperativeGestures: true,
        // 타일은 같은 출처의 백엔드 경유라 인증 쿠키가 실려야 한다.
        transformRequest: (url) =>
          url.includes(TILE_PATH) ? { url, credentials: "include" } : { url },
      });
    } catch (err) {
      console.error("WniRadarMap init error", err);
      setMapError("wni.radar.mapLoadFailed");
      return;
    }
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");
    map.on("style.load", () => {
      map.setProjection({ name: "mercator" });
      styleReadyRef.current = true;
      setStyleNonce((n) => n + 1);
    });
    // 범위 밖 타일(404)은 정상 상황이라 조용히 넘긴다. 그 밖의 오류만 남긴다.
    map.on("error", (e) => {
      if ((e as { sourceId?: string }).sourceId === RADAR) return;
      console.error("WniRadarMap error", e.error);
    });
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);
    return () => {
      resizeObserver.disconnect();
      styleReadyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [container]);

  // 앱 테마 ↔ 지도 바탕
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedThemeRef.current === theme) return;
    appliedThemeRef.current = theme;
    styleReadyRef.current = false;
    map.setStyle(STYLE_URL[theme]);
  }, [theme]);

  // 레이더 프레임 · 자료 범위 · 항로
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    for (const id of LAYERS) {
      if (map.getLayer(id)) map.removeLayer(id);
    }
    for (const id of [RADAR, OVERLAY]) {
      if (map.getSource(id)) map.removeSource(id);
    }

    const features: GeoJSON.Feature[] = [];
    if (frame) {
      map.addSource(RADAR, {
        type: "raster",
        tiles: [`${getBaseUrl()}${frame.tileUrl}`],
        tileSize,
        minzoom: frame.minZoom,
        maxzoom: frame.maxZoom,
        bounds: frame.bounds,
      });
      map.addLayer({
        id: RADAR,
        type: "raster",
        source: RADAR,
        paint: { "raster-opacity": 0.85, "raster-fade-duration": 0 },
      });
      features.push(
        {
          type: "Feature",
          properties: { kind: "mask" },
          geometry: { type: "Polygon", coordinates: outsideMaskPolygon(frame.bounds) },
        },
        {
          type: "Feature",
          properties: { kind: "bounds" },
          geometry: { type: "LineString", coordinates: boundsRing(frame.bounds) },
        },
      );
    }
    const route = routeCoords(routePoints);
    if (route.length >= 2) {
      features.push({
        type: "Feature",
        properties: { kind: "route" },
        geometry: {
          type: "LineString",
          coordinates: route.map((p) => [p.lon, p.lat]),
        },
      });
    }
    for (const p of route) {
      features.push({
        type: "Feature",
        properties: { kind: "point", code: p.code },
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      });
    }
    map.addSource(OVERLAY, {
      type: "geojson",
      data: { type: "FeatureCollection", features },
    });
    const kind = (k: string): mapboxgl.FilterSpecification => ["==", ["get", "kind"], k];
    map.addLayer({
      id: "wni-radar-mask",
      type: "fill",
      source: OVERLAY,
      filter: kind("mask"),
      paint: { "fill-color": "#64748b", "fill-opacity": 0.4 },
    });
    map.addLayer({
      id: "wni-radar-bounds-line",
      type: "line",
      source: OVERLAY,
      filter: kind("bounds"),
      paint: { "line-color": "#64748b", "line-width": 1.5, "line-dasharray": [3, 2] },
    });
    // 항로는 강수 색(파랑~보라)과 겹치지 않게 검정 선 + 흰 테두리로 그린다(밝은/어두운 지도 공통).
    map.addLayer({
      id: "wni-radar-route-casing",
      type: "line",
      source: OVERLAY,
      filter: kind("route"),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": 6 },
    });
    map.addLayer({
      id: "wni-radar-route-line",
      type: "line",
      source: OVERLAY,
      filter: kind("route"),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#111827", "line-width": 2.5 },
    });
    map.addLayer({
      id: "wni-radar-route-point",
      type: "circle",
      source: OVERLAY,
      filter: kind("point"),
      paint: {
        "circle-radius": 5,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#111827",
        "circle-stroke-width": 2.5,
      },
    });
    map.addLayer({
      id: "wni-radar-route-label",
      type: "symbol",
      source: OVERLAY,
      filter: kind("point"),
      layout: {
        "text-field": ["get", "code"],
        "text-size": 12,
        "text-offset": [0, 1.1],
        "text-anchor": "top",
        "text-allow-overlap": true,
      },
      paint: { "text-color": "#111827", "text-halo-color": "#ffffff", "text-halo-width": 2 },
    });
  }, [styleNonce, frame, tileSize, routePoints]);

  // 편이 바뀌면 항로가 다 보이게 맞춘다. 테마 전환(styleNonce 증가)으로는 시점을 되돌리지 않는다.
  const mapReady = styleNonce > 0;
  React.useEffect(() => {
    const map = mapRef.current;
    const route = routeCoords(routePoints);
    if (!map || !mapReady || route.length === 0) return;
    const bounds = new mapboxgl.LngLatBounds();
    for (const p of route) bounds.extend([p.lon, p.lat]);
    map.fitBounds(bounds, { padding: 90, maxZoom: 7, duration: 600 });
  }, [routePoints, mapReady]);

  return (
    <div className="relative h-[460px] overflow-hidden rounded-lg border border-border bg-muted">
      {/* mapbox 가 컨테이너에 position: relative 를 덮어쓰므로 absolute inset-0 대신 크기를 직접 준다. */}
      <div ref={setContainer} className="h-full w-full" />
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted px-6 text-center text-sm text-muted-foreground">
          {t(mapError)}
        </div>
      )}
    </div>
  );
}

export function WniRadar({ routePoints }: { routePoints: WniRoutePoint[] | undefined }) {
  const { t } = useLanguage();
  const query = useWniRadar();
  const [userIndex, setUserIndex] = React.useState<number | null>(null);

  const block = query.data;
  const view = block ? blockView(block.status) : null;
  const data = view?.hasValue ? block?.data : null;
  const frames = data?.frames ?? [];
  const latest = latestObservedIndex(frames);
  const index =
    userIndex != null && userIndex < frames.length ? userIndex : latest;
  const frame = index >= 0 ? frames[index] : null;
  const observedCount = frames.filter((f) => !f.forecast).length;
  const forecastCount = frames.length - observedCount;
  const outsideCodes = frame
    ? routeCoords(routePoints).filter((p) => !isInsideBounds(p.lon, p.lat, frame.bounds)).map((p) => p.code)
    : [];
  const legend = (data?.legend ?? []).filter((s) => s.rgba[3] > 0);

  return (
    <WniSection
      testId="wni-radar"
      title={t("wni.radar.title")}
      description={t("wni.radar.description")}
      badge={view && <WniStateBadge view={view} />}
    >
      {query.isError ? (
        <WniQueryError onRetry={() => query.refetch()} />
      ) : query.isPending || !block ? (
        <WniLoading className="min-h-[460px]" />
      ) : !data ? (
        <WniBlockNotice status={block.status} reason={block.reason} source={block.source} />
      ) : !frame ? (
        <WniBlockNotice status="NO_DATA" reason={block.reason} source={block.source} />
      ) : (
        <div className="space-y-4">
          {/* 범위 안내 — 항상 보인다 */}
          <div className="flex gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 space-y-1 text-sm">
              <p className="font-medium">{t("wni.radar.coverageTitle")}</p>
              <p className="text-muted-foreground">{t("wni.radar.coverageBody")}</p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {t("wni.radar.boundsLabel", {
                  west: frame.bounds[0],
                  east: frame.bounds[2],
                  south: frame.bounds[1],
                  north: frame.bounds[3],
                })}
              </p>
              {outsideCodes.length > 0 && (
                <p className="flex items-center gap-1.5 font-medium text-destructive">
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
                  {t("wni.radar.routeOutside", { codes: outsideCodes.join(", ") })}
                </p>
              )}
            </div>
          </div>

          <RadarMap frame={frame} tileSize={data.tileSize} routePoints={routePoints} />

          {/* 프레임 슬라이더 */}
          <div className="rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-base font-semibold tabular-nums">
                  {dateTimeShort(frame.time)}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-xs font-medium",
                    frame.forecast
                      ? "border-dashed border-foreground/50 text-foreground"
                      : "border-transparent bg-primary text-primary-foreground",
                  )}
                >
                  {t(frame.forecast ? "wni.radar.forecast" : "wni.radar.observed")}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {frame.dataName}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0"
                  aria-label={t("wni.radar.prevFrame")}
                  disabled={index <= 0}
                  onClick={() => setUserIndex(index - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0"
                  aria-label={t("wni.radar.nextFrame")}
                  disabled={index >= frames.length - 1}
                  onClick={() => setUserIndex(index + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={index === latest}
                  onClick={() => setUserIndex(null)}
                >
                  {t("wni.radar.latestObserved")}
                </Button>
              </div>
            </div>
            <input
              type="range"
              data-testid="wni-radar-slider"
              aria-label={t("wni.radar.sliderLabel")}
              aria-valuetext={`${dateTimeShort(frame.time)} ${t(
                frame.forecast ? "wni.radar.forecast" : "wni.radar.observed",
              )}`}
              min={0}
              max={frames.length - 1}
              step={1}
              value={index}
              onChange={(e) => setUserIndex(Number(e.target.value))}
              className="mt-3 block w-full cursor-pointer accent-primary dark:accent-foreground"
            />
            {/* 관측/예보 구간 — 슬라이더와 같은 폭, 프레임 수에 비례 */}
            <div className="mt-1.5 flex gap-3 text-[11px]">
              {observedCount > 0 && (
                <div style={{ flexGrow: observedCount }} className="min-w-0 basis-0">
                  <div className="h-1.5 rounded-sm bg-primary dark:bg-foreground" />
                  <div className="mt-1 flex justify-between gap-2 text-muted-foreground">
                    <span className="truncate tabular-nums">{dateTimeShort(frames[0].time)}</span>
                    <span className="truncate font-medium text-foreground">
                      {t("wni.radar.observedCount", { count: observedCount })}
                    </span>
                  </div>
                </div>
              )}
              {forecastCount > 0 && (
                <div style={{ flexGrow: forecastCount }} className="min-w-0 basis-0">
                  <div className="h-1.5 rounded-sm border border-dashed border-foreground/60" />
                  <div className="mt-1 flex justify-between gap-2 text-muted-foreground">
                    <span className="truncate font-medium text-foreground">
                      {t("wni.radar.forecastCount", { count: forecastCount })}
                    </span>
                    <span className="truncate tabular-nums">
                      {dateTimeShort(frames[frames.length - 1].time)}
                    </span>
                  </div>
                </div>
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {t("wni.radar.intervalNote")}
            </p>
          </div>

          {/* 범례 */}
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
            <div>
              <div className="text-xs font-medium">{t("wni.radar.legendTitle")}</div>
              <div className="mt-1.5 flex flex-wrap gap-0.5">
                {legend.map((s) => (
                  <div key={s.fromMmPerHour} className="w-9 text-center">
                    <div
                      className="h-3 rounded-[2px] ring-1 ring-inset ring-foreground/15"
                      style={{ backgroundColor: rgbaCss(s.rgba) }}
                    />
                    <div className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                      {s.fromMmPerHour}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="h-3 w-5 rounded-[2px] border border-dashed border-slate-500 bg-slate-500/40" />
                {t("wni.radar.legendOutsideBounds")}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-3 w-5 rounded-[2px] bg-slate-400/30 ring-1 ring-inset ring-foreground/15" />
                {t("wni.radar.legendOutsideRadar")}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1 w-5 rounded-full bg-[#111827] ring-2 ring-white" />
                {t("wni.radar.legendRoute")}
              </li>
            </ul>
          </div>
        </div>
      )}
    </WniSection>
  );
}
