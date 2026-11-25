"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, X, Trash2, Save, MapPin, Navigation, Layers, Check, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import { usePermissions } from "@/hooks/use-permissions";
import type { Waypoint, WaypointRequest } from "@/services/waypoint";
import { L } from "@/lib/i18n/common";
import type { MessageKey } from "@/lib/i18n";

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

const DEFAULT_LAT = 37.5665;
const DEFAULT_LNG = 126.978;

const MAP_STYLES: { id: string; label: MessageKey; url: string }[] = [
  { id: "streets", label: "resource.waypoints.waypoints-detail-panel.mapStyleStreets", url: "mapbox://styles/mapbox/streets-v12" },
  {
    id: "satellite",
    label: "resource.waypoints.waypoints-detail-panel.mapStyleSatellite",
    url: "mapbox://styles/mapbox/satellite-streets-v12",
  },
  { id: "light", label: "resource.waypoints.waypoints-detail-panel.mapStyleLight", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "resource.waypoints.waypoints-detail-panel.mapStyleDark", url: "mapbox://styles/mapbox/dark-v11" },
];

// 앱 테마 연동 기본 스타일 (라이트→light / 다크→dark) — schedule RouteMap 과 동일.
const STYLE_LIGHT = MAP_STYLES.find((s) => s.id === "light") ?? MAP_STYLES[0];
const STYLE_DARK = MAP_STYLES.find((s) => s.id === "dark") ?? MAP_STYLES[0];

const createWaypointMarkerElement = () => {
  const el = document.createElement("div");
  el.className = "waypoint-custom-marker";
  el.style.cursor = "pointer";
  el.innerHTML = `
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="16" fill="#3b82f6" stroke="white" stroke-width="2.5" />
      <circle cx="18" cy="18" r="5" fill="white" />
      <line x1="18" y1="2" x2="18" y2="10" stroke="white" stroke-width="2" stroke-linecap="round" />
      <line x1="18" y1="26" x2="18" y2="34" stroke="white" stroke-width="2" stroke-linecap="round" />
      <line x1="2" y1="18" x2="10" y2="18" stroke="white" stroke-width="2" stroke-linecap="round" />
      <line x1="26" y1="18" x2="34" y2="18" stroke="white" stroke-width="2" stroke-linecap="round" />
    </svg>
  `;
  return el;
};

interface WaypointsDetailPanelProps {
  waypoint: Waypoint | null;
  onClose: () => void;
  onSave: (request: WaypointRequest, code?: string) => Promise<void> | void;
  onDelete: (code: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(w: Waypoint | null): WaypointRequest {
  if (!w) {
    return {
      waypointCode: "",
      waypointName: "",
    };
  }
  return {
    waypointCode: w.waypointCode ?? "",
    waypointName: w.waypointName ?? "",
    latitude: w.latitude,
    longitude: w.longitude,
  };
}

function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

type FormErrors = Partial<{
  waypointCode: string;
  waypointName: string;
  latitude: string;
  longitude: string;
}>;

export function WaypointsDetailPanel({
  waypoint,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: WaypointsDetailPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { theme } = useTheme();
  const [formData, setFormData] = React.useState<WaypointRequest>(() =>
    toRequest(waypoint)
  );
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [mapError, setMapError] = React.useState<MessageKey | null>(null);
  const [currentStyle, setCurrentStyle] = React.useState(
    theme === "dark" ? STYLE_DARK : STYLE_LIGHT
  );
  // 지도 컨벤션(schedule RouteMap) 정렬 — 줌/각도 표시·전체화면·높이 조절.
  const [view, setView] = React.useState({ zoom: 13, pitch: 0 });
  const [height, setHeight] = React.useState(300);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const appliedThemeRef = React.useRef(theme);

  const [mapContainer, setMapContainer] =
    React.useState<HTMLDivElement | null>(null);
  const mapRef = React.useRef<mapboxgl.Map | null>(null);
  const markerRef = React.useRef<mapboxgl.Marker | null>(null);
  const lastWaypointCodeRef = React.useRef<string | null>(null);

  const formDataRef = React.useRef(formData);
  React.useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  React.useEffect(() => {
    setFormData(toRequest(waypoint));
    setErrors({});
  }, [waypoint]);

  const isCreating = waypoint === null;
  const isBusy = isSaving || isDeleting;

  const update = <K extends keyof WaypointRequest>(
    field: K,
    value: WaypointRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Initialize Mapbox once per container mount
  React.useEffect(() => {
    if (!mapContainer || mapRef.current) return;

    if (!MAPBOX_ACCESS_TOKEN) {
      setMapError("resource.waypoints.waypoints-detail-panel.mapboxTokenMissing");
      return;
    }

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      try {
        const mapboxglRuntime = (await import("mapbox-gl")).default;
        if (cancelled || !mapContainer || mapRef.current) return;

        mapboxglRuntime.accessToken = MAPBOX_ACCESS_TOKEN;

        const initLat = formDataRef.current.latitude ?? DEFAULT_LAT;
        const initLng = formDataRef.current.longitude ?? DEFAULT_LNG;

        const map = new mapboxglRuntime.Map({
          container: mapContainer,
          style: currentStyle.url,
          center: [initLng, initLat],
          zoom: 13,
          pitch: 0,
          trackResize: true,
          attributionControl: false,
        });

        const marker = new mapboxglRuntime.Marker({
          element: createWaypointMarkerElement(),
          draggable: true,
        })
          .setLngLat([initLng, initLat])
          .addTo(map);

        mapRef.current = map;
        markerRef.current = marker;

        map.on("move", () =>
          setView({ zoom: map.getZoom(), pitch: map.getPitch() })
        );

        map.on("style.load", () => {
          map.resize();
        });

        marker.on("dragend", () => {
          const lngLat = marker.getLngLat();
          setFormData((prev) => ({
            ...prev,
            latitude: lngLat.lat,
            longitude: lngLat.lng,
          }));
        });

        map.on("click", (e) => {
          const { lat, lng } = e.lngLat;
          marker.setLngLat([lng, lat]);
          setFormData((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        });

        const resizeObserver = new ResizeObserver(() => map.resize());
        resizeObserver.observe(mapContainer);

        setTimeout(() => map.resize(), 300);

        cleanup = () => {
          resizeObserver.disconnect();
          if (mapRef.current) {
            mapRef.current.remove();
            mapRef.current = null;
          }
        };
      } catch (err) {
        console.error("Mapbox Init Error:", err);
        setMapError("resource.waypoints.waypoints-detail-panel.failedToLoadMap");
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [mapContainer, currentStyle.url]);

  // Sync Map Position (flyTo for new waypoint selection, easeTo for edits)
  React.useEffect(() => {
    if (!mapRef.current) return;
    const lat = formData.latitude;
    const lng = formData.longitude;

    const effectiveLat = typeof lat === "number" ? lat : DEFAULT_LAT;
    const effectiveLng = typeof lng === "number" ? lng : DEFAULT_LNG;

    const currentCode = waypoint?.waypointCode ?? null;
    const isNewWaypoint = currentCode !== lastWaypointCodeRef.current;

    if (isNewWaypoint && currentCode) {
      mapRef.current.flyTo({
        center: [effectiveLng, effectiveLat],
        zoom: 13,
        speed: 1.5,
        essential: true,
      });
      lastWaypointCodeRef.current = currentCode;
    } else {
      const current = mapRef.current.getCenter();
      const distance = Math.sqrt(
        Math.pow(current.lat - effectiveLat, 2) +
          Math.pow(current.lng - effectiveLng, 2)
      );
      if (distance > 0.0001) {
        mapRef.current.easeTo({ center: [effectiveLng, effectiveLat], duration: 500 });
      }
    }

    if (markerRef.current) {
      markerRef.current.setLngLat([effectiveLng, effectiveLat]);
    }
  }, [formData.latitude, formData.longitude, waypoint?.waypointCode]);

  const handleStyleChange = (style: (typeof MAP_STYLES)[number]) => {
    if (mapRef.current) {
      setCurrentStyle(style);
      mapRef.current.setStyle(style.url);
    }
  };

  // 앱 테마 변경 시 라이트/다크 스타일 자동 전환 (사용자가 Layers 로 바꾸기 전 기본).
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (appliedThemeRef.current === theme) return;
    appliedThemeRef.current = theme;
    const style = theme === "dark" ? STYLE_DARK : STYLE_LIGHT;
    setCurrentStyle(style);
    map.setStyle(style.url);
  }, [theme]);

  // 전체화면 토글 (Fullscreen API) — 진입/이탈 시 캔버스 크기 재계산.
  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === rootRef.current);
      mapRef.current?.resize();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void rootRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  // 하단 핸들 드래그 → 지도 높이 조절(180~720px). ResizeObserver 가 map.resize() 자동 호출.
  const onResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = height;
    const onMove = (ev: PointerEvent) => {
      setHeight(Math.min(Math.max(startH + (ev.clientY - startY), 180), 720));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: FormErrors = {};
    if (!formData.waypointCode?.trim()) {
      nextErrors.waypointCode = t("resource.waypoints.waypoints-detail-panel.thisFieldIsRequired");
    }
    if (!formData.waypointName?.trim()) {
      nextErrors.waypointName = t("resource.waypoints.waypoints-detail-panel.thisFieldIsRequired");
    }
    if (
      typeof formData.latitude === "number" &&
      (formData.latitude < -90 || formData.latitude > 90)
    ) {
      nextErrors.latitude = t("resource.waypoints.waypoints-detail-panel.latitudeMustBeBetween");
    }
    if (
      typeof formData.longitude === "number" &&
      (formData.longitude < -180 || formData.longitude > 180)
    ) {
      nextErrors.longitude = t("resource.waypoints.waypoints-detail-panel.longitudeMustBeBetween");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t("resource.waypoints.waypoints-detail-panel.pleaseFillRequiredFields"));
      return;
    }

    setErrors({});
    await onSave(formData, waypoint?.waypointCode);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.waypoints.waypoints-detail-panel.deleteWaypoint")}
        description={t("resource.waypoints.waypoints-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          await onDelete(waypoint!.waypointCode as string);
          onClose();
        }}
      />

      {/* 헤더 */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            {isCreating
              ? t("resource.waypoints.waypoints-detail-panel.newWaypoint")
              : t("resource.waypoints.waypoints-detail-panel.editWaypoint")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.waypoints.waypoints-detail-panel.registerNewWaypoint")
              : t("resource.waypoints.waypoints-detail-panel.codeValue", { code: waypoint?.waypointCode ?? "-" })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && waypoint?.waypointCode ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy || !canWrite("resource")}
              onClick={() => setDeleteOpen(true)}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="info"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="info">
                {t("resource.waypoints.waypoints-detail-panel.info")}
              </TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">
                  {t("resource.waypoints.waypoints-detail-panel.system")}
                </TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">

              {/* ── Info 탭 ── */}
              <TabsContent value="info" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.waypoints.waypoints-detail-panel.identification")}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    {/* waypointCode — 신규: 입력 가능 / 수정: disabled */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="waypointCode"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.waypointCode && "text-destructive"
                        )}
                      >
                        {t("resource.waypoints.waypoints-detail-panel.waypointCode")}
                      </Label>
                      <Input
                        id="waypointCode"
                        value={formData.waypointCode ?? ""}
                        onChange={(e) => update("waypointCode", e.target.value)}
                        disabled={!isCreating}
                        required
                        aria-invalid={!!errors.waypointCode}
                        className={cn(
                          "h-9 text-sm font-mono",
                          !isCreating && "bg-muted text-muted-foreground cursor-not-allowed",
                          errors.waypointCode &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder={t("resource.waypoints.waypoints-detail-panel.eGWp001")}
                      />
                      {errors.waypointCode ? (
                        <p className="text-destructive text-xs">
                          {errors.waypointCode}
                        </p>
                      ) : null}
                    </div>

                    {/* waypointName */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="waypointName"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.waypointName && "text-destructive"
                        )}
                      >
                        {t("resource.waypoints.waypoints-detail-panel.waypointName")}
                      </Label>
                      <Input
                        id="waypointName"
                        value={formData.waypointName ?? ""}
                        onChange={(e) => update("waypointName", e.target.value)}
                        required
                        aria-invalid={!!errors.waypointName}
                        className={cn(
                          "h-9 text-sm",
                          errors.waypointName &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder={t("resource.waypoints.waypoints-detail-panel.eGAguda")}
                      />
                      {errors.waypointName ? (
                        <p className="text-destructive text-xs">
                          {errors.waypointName}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* 좌표 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">
                    {t("resource.waypoints.waypoints-detail-panel.coordinatesOptional")}
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="latitude"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.latitude && "text-destructive"
                        )}
                      >
                        {t("resource.waypoints.waypoints-detail-panel.latitude9090")}
                      </Label>
                      <Input
                        id="latitude"
                        type="number"
                        step="0.000001"
                        min={-90}
                        max={90}
                        value={
                          typeof formData.latitude === "number"
                            ? formData.latitude
                            : ""
                        }
                        onChange={(e) =>
                          update("latitude", numberValue(e.target.value))
                        }
                        aria-invalid={!!errors.latitude}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.latitude &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder={t("resource.waypoints.waypoints-detail-panel.eG375535")}
                      />
                      {errors.latitude ? (
                        <p className="text-destructive text-xs">
                          {errors.latitude}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="longitude"
                        className={cn(
                          "text-xs font-medium text-muted-foreground",
                          errors.longitude && "text-destructive"
                        )}
                      >
                        {t("resource.waypoints.waypoints-detail-panel.longitude180180")}
                      </Label>
                      <Input
                        id="longitude"
                        type="number"
                        step="0.000001"
                        min={-180}
                        max={180}
                        value={
                          typeof formData.longitude === "number"
                            ? formData.longitude
                            : ""
                        }
                        onChange={(e) =>
                          update("longitude", numberValue(e.target.value))
                        }
                        aria-invalid={!!errors.longitude}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.longitude &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder={t("resource.waypoints.waypoints-detail-panel.eG1267969")}
                      />
                      {errors.longitude ? (
                        <p className="text-destructive text-xs">
                          {errors.longitude}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* 지도 카드 */}
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-primary" />
                    {t("resource.waypoints.waypoints-detail-panel.mapPreview")}
                  </h3>

                  <div
                    ref={rootRef}
                    className="relative w-full overflow-hidden rounded-md border bg-muted"
                    style={{ height }}
                  >
                    <div ref={setMapContainer} className="h-full w-full" />

                    {/* 우측 상단 — 줌/각도 표시 */}
                    {!mapError && (
                      <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
                        <div className="pointer-events-none flex items-center gap-2 rounded-md border border-border bg-background/10 px-2 py-1 font-mono text-xs text-muted-foreground shadow-sm backdrop-blur-sm">
                          <span>{t("resource.waypoints.waypoints-detail-panel.zoom")} {view.zoom.toFixed(1)}</span>
                          <span className="text-border">|</span>
                          <span>{t("resource.waypoints.waypoints-detail-panel.tilt")} {Math.round(view.pitch)}°</span>
                        </div>
                      </div>
                    )}

                    {/* 우측 — 전체화면 + Layers (줌/각도 아래) */}
                    {!mapError && (
                      <div className="absolute top-12 right-2 z-10 flex flex-col items-end gap-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          onClick={toggleFullscreen}
                          aria-label={
                            isFullscreen
                              ? t("resource.waypoints.waypoints-detail-panel.exitFullscreen")
                              : t("resource.waypoints.waypoints-detail-panel.fullscreen")
                          }
                          aria-pressed={isFullscreen}
                          title={
                            isFullscreen
                              ? t("resource.waypoints.waypoints-detail-panel.exitFullscreen")
                              : t("resource.waypoints.waypoints-detail-panel.fullscreen")
                          }
                          className="h-8 w-8 shadow-md bg-background/10 backdrop-blur-sm border border-border/50"
                        >
                          {isFullscreen ? (
                            <Minimize2 className="h-4 w-4" />
                          ) : (
                            <Maximize2 className="h-4 w-4" />
                          )}
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={t("resource.waypoints.waypoints-detail-panel.layers")}
                              className="h-8 w-8 shadow-md bg-background/10 backdrop-blur-sm border border-border/50"
                            >
                              <Layers className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-auto min-w-0 bg-background/10 backdrop-blur-sm"
                          >
                            {MAP_STYLES.map((style) => (
                              <DropdownMenuItem
                                key={style.id}
                                onClick={() => handleStyleChange(style)}
                                className="text-xs flex justify-between items-center"
                              >
                                {t(style.label)}
                                {currentStyle.id === style.id && (
                                  <Check className="h-3.5 w-3.5 text-primary" />
                                )}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}

                    {mapError ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-sm text-destructive">
                        {t(mapError)}
                      </div>
                    ) : null}

                    {/* 하단 세로 리사이즈 핸들 — 드래그로 지도 높이 조절 */}
                    <div
                      onPointerDown={onResizeStart}
                      className="absolute inset-x-0 bottom-0 z-20 flex h-3 cursor-ns-resize items-center justify-center"
                      title={t("resource.waypoints.waypoints-detail-panel.dragToResizeHeight")}
                    >
                      <div className="h-1 w-10 rounded-full bg-foreground/30" />
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground italic text-center">
                    {t("resource.waypoints.waypoints-detail-panel.dragTheMarkerOr")}
                  </p>
                </div>
              </TabsContent>

              {/* ── System 탭 ── */}
              {!isCreating && waypoint ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">
                      {t("resource.waypoints.waypoints-detail-panel.systemInfo")}
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">
                        {t(L.createdAt)}
                      </dt>
                      <dd className="font-mono">
                        {waypoint.createdAt
                          ? new Date(waypoint.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">
                        {t(L.updatedAt)}
                      </dt>
                      <dd className="font-mono">
                        {waypoint.updatedAt
                          ? new Date(waypoint.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}

            </div>
          </ScrollArea>
        </Tabs>

        {/* Footer */}
        <div className="border-t border-border p-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isBusy || !canWrite("resource")}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("resource.waypoints.waypoints-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.waypoints.waypoints-detail-panel.saveWaypoint")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
