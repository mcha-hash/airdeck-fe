"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Loader2,
  X,
  Trash2,
  Save,
  MapPin,
  ShieldCheck,
  Plus,
  Navigation,
  Layers,
  Check,
  BoxSelect,
} from "lucide-react";
import { cn } from "@/lib/utils";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  useClearances,
  useAddClearance,
  useDeleteClearance,
  type Heliport,
  type HeliportRequest,
} from "@/services/heliport";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

const DEFAULT_LAT = 37.5665;
const DEFAULT_LNG = 126.978;

const MAP_STYLES = [
  { id: "streets", label: "Streets", url: "mapbox://styles/mapbox/streets-v12" },
  {
    id: "satellite",
    label: "Satellite",
    url: "mapbox://styles/mapbox/satellite-streets-v12",
  },
  { id: "light", label: "Light", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "Dark", url: "mapbox://styles/mapbox/dark-v11" },
];

const generateClipPolygon = (lat: number, lng: number) => {
  const size = 0.001;
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [lng - size, lat - size],
              [lng + size, lat - size],
              [lng + size, lat + size],
              [lng - size, lat + size],
              [lng - size, lat - size],
            ],
          ],
        },
      },
    ],
  };
};

const createHeliportMarkerElement = () => {
  const el = document.createElement("div");
  el.className = "heliport-custom-marker";
  el.style.cursor = "pointer";
  el.innerHTML = `
    <svg width="42" height="42" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18" fill="#3b82f6" stroke="white" stroke-width="2.5" />
      <circle cx="20" cy="20" r="14" stroke="white" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8" />
      <path d="M14 13V27M26 13V27M14 20H26" stroke="white" stroke-width="4.5" stroke-linecap="round" />
    </svg>
  `;
  return el;
};

function numberValue(s: string): number | undefined {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

interface HeliportsDetailPanelProps {
  heliport: Heliport | null;
  onClose: () => void;
  onSave: (request: HeliportRequest, id?: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  isSaving?: boolean;
  isDeleting?: boolean;
}

function toRequest(h: Heliport | null): HeliportRequest {
  if (!h) {
    return {
      heliportCode: "",
      heliportName: "",
      status: "ACTIVE",
      latitude: DEFAULT_LAT,
      longitude: DEFAULT_LNG,
      fuelAvailable: false,
      nightOps: false,
      obstacleFree: false,
    };
  }
  return {
    heliportCode: h.heliportCode ?? "",
    heliportName: h.heliportName ?? "",
    heliportType: h.heliportType,
    region: h.region,
    address: h.address,
    latitude: h.latitude ?? DEFAULT_LAT,
    longitude: h.longitude ?? DEFAULT_LNG,
    elevationFt: h.elevationFt,
    contactPhone: h.contactPhone,
    operatingHours: h.operatingHours ?? undefined,
    status: h.status ?? "ACTIVE",
    radiusNm: h.radiusNm,
    maxWeightTon: h.maxWeightTon,
    fuelAvailable: h.fuelAvailable ?? false,
    nightOps: h.nightOps ?? false,
    obstacleFree: h.obstacleFree ?? false,
    memo: h.memo,
  };
}

export function HeliportsDetailPanel({
  heliport,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: HeliportsDetailPanelProps) {
  const [formData, setFormData] = React.useState<HeliportRequest>(() =>
    toRequest(heliport)
  );
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof HeliportRequest, string>>
  >({});
  const [mapError, setMapError] = React.useState<string | null>(null);
  const [currentStyle, setCurrentStyle] = React.useState(MAP_STYLES[0]);
  const [isClipMode, setIsClipMode] = React.useState(false);

  const [mapContainer, setMapContainer] =
    React.useState<HTMLDivElement | null>(null);
  const mapRef = React.useRef<mapboxgl.Map | null>(null);
  const markerRef = React.useRef<mapboxgl.Marker | null>(null);
  const lastHeliportIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    setFormData(toRequest(heliport));
    setErrors({});
  }, [heliport]);

  const isCreating = heliport === null;
  const isBusy = isSaving || isDeleting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.heliportCode?.trim()) {
      nextErrors.heliportCode = "필수 항목입니다.";
    }
    if (!formData.heliportName?.trim()) {
      nextErrors.heliportName = "필수 항목입니다.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("필수 항목을 입력해주세요.");
      return;
    }

    setErrors({});
    await onSave(formData, heliport?.id);
  };

  const update = <K extends keyof HeliportRequest>(
    field: K,
    value: HeliportRequest[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Refs to bridge React state and Mapbox listeners without re-mounting
  const isClipModeRef = React.useRef(isClipMode);
  React.useEffect(() => {
    isClipModeRef.current = isClipMode;
  }, [isClipMode]);
  const formDataRef = React.useRef(formData);
  React.useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // Initialize Mapbox once per container mount
  React.useEffect(() => {
    if (!mapContainer || mapRef.current) return;

    if (!MAPBOX_ACCESS_TOKEN) {
      setMapError(
        "NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN 환경변수가 설정되지 않았습니다."
      );
      return;
    }

    try {
      mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;

      const initLat = formDataRef.current.latitude ?? DEFAULT_LAT;
      const initLng = formDataRef.current.longitude ?? DEFAULT_LNG;

      const map = new mapboxgl.Map({
        container: mapContainer,
        style: currentStyle.url,
        center: [initLng, initLat],
        zoom: 13,
        pitch: 45,
        trackResize: true,
        attributionControl: false,
      });

      const marker = new mapboxgl.Marker({
        element: createHeliportMarkerElement(),
        draggable: true,
      })
        .setLngLat([initLng, initLat])
        .addTo(map);

      mapRef.current = map;
      markerRef.current = marker;

      map.on("style.load", () => {
        const lat = formDataRef.current.latitude ?? DEFAULT_LAT;
        const lng = formDataRef.current.longitude ?? DEFAULT_LNG;

        if (!map.getLayer("3d-buildings")) {
          map.addLayer({
            id: "3d-buildings",
            source: "composite",
            "source-layer": "building",
            filter: ["==", "extrude", "true"],
            type: "fill-extrusion",
            minzoom: 15,
            paint: {
              "fill-extrusion-color": "#aaa",
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-base": ["get", "min_height"],
              "fill-extrusion-opacity": 0.6,
            },
          });
        }

        if (!map.getSource("heliport-clip-src")) {
          map.addSource("heliport-clip-src", {
            type: "geojson",
            data: generateClipPolygon(lat, lng) as never,
          });
        }

        if (!map.getLayer("clip-highlight")) {
          map.addLayer({
            id: "clip-highlight",
            type: "fill",
            source: "heliport-clip-src",
            layout: {
              visibility: isClipModeRef.current ? "visible" : "none",
            },
            paint: {
              "fill-color": "#3b82f6",
              "fill-opacity": 0.2,
              "fill-outline-color": "#3b82f6",
            },
          });
        }

        if (!map.getLayer("heliport-clipper")) {
          map.addLayer({
            id: "heliport-clipper",
            type: "clip",
            source: "heliport-clip-src",
            layout: {
              "clip-layer-types": ["symbol", "model"],
              visibility: isClipModeRef.current ? "visible" : "none",
            },
          });
        }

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

      return () => {
        resizeObserver.disconnect();
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }
      };
    } catch (err) {
      console.error("Mapbox Init Error:", err);
      setMapError("Failed to load map");
    }
  }, [mapContainer, currentStyle.url]);

  // Sync Map Position (flyTo for selection, easeTo for edits)
  React.useEffect(() => {
    if (!mapRef.current) return;
    const lat = formData.latitude;
    const lng = formData.longitude;
    if (typeof lat !== "number" || typeof lng !== "number") return;

    const currentId = heliport?.id ?? null;
    const isNewHeliport = currentId !== lastHeliportIdRef.current;

    if (isNewHeliport && currentId) {
      mapRef.current.flyTo({
        center: [lng, lat],
        zoom: 13,
        speed: 1.5,
        essential: true,
      });
      lastHeliportIdRef.current = currentId;
    } else {
      const current = mapRef.current.getCenter();
      const distance = Math.sqrt(
        Math.pow(current.lat - lat, 2) + Math.pow(current.lng - lng, 2)
      );
      if (distance > 0.0001) {
        mapRef.current.easeTo({ center: [lng, lat], duration: 500 });
      }
    }

    if (markerRef.current) {
      markerRef.current.setLngLat([lng, lat]);
    }
  }, [formData.latitude, formData.longitude, heliport?.id]);

  // Clip toggle + data update
  React.useEffect(() => {
    if (!mapRef.current || !mapRef.current.isStyleLoaded()) return;
    const visibility = isClipMode ? "visible" : "none";
    const lat = formData.latitude;
    const lng = formData.longitude;

    if (typeof lat === "number" && typeof lng === "number") {
      const source = mapRef.current.getSource(
        "heliport-clip-src"
      ) as mapboxgl.GeoJSONSource | undefined;
      if (source) {
        source.setData(generateClipPolygon(lat, lng) as never);
      }
    }

    if (mapRef.current.getLayer("heliport-clipper")) {
      mapRef.current.setLayoutProperty(
        "heliport-clipper",
        "visibility",
        visibility
      );
    }
    if (mapRef.current.getLayer("clip-highlight")) {
      mapRef.current.setLayoutProperty(
        "clip-highlight",
        "visibility",
        visibility
      );
    }

    if (
      isClipMode &&
      typeof lat === "number" &&
      typeof lng === "number"
    ) {
      mapRef.current.flyTo({
        center: [lng, lat],
        zoom: 15.5,
        pitch: 60,
        bearing: -20,
        duration: 1500,
      });
    }
  }, [isClipMode, formData.latitude, formData.longitude]);

  const handleStyleChange = (style: (typeof MAP_STYLES)[number]) => {
    if (mapRef.current) {
      setCurrentStyle(style);
      mapRef.current.setStyle(style.url);
    }
  };

  // Clearances
  const clearancesQuery = useClearances(heliport?.id ?? null);
  const addClearance = useAddClearance(heliport?.id ?? "");
  const deleteClearance = useDeleteClearance(heliport?.id ?? "");
  const [newClearanceType, setNewClearanceType] = React.useState("");
  const [newClearanceNo, setNewClearanceNo] = React.useState("");
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  const handleAddClearance = async () => {
    if (!heliport?.id || !newClearanceType.trim()) return;
    try {
      await addClearance.mutateAsync({
        clearanceType: newClearanceType,
        clearanceNo: newClearanceNo || undefined,
      });
      setNewClearanceType("");
      setNewClearanceNo("");
      toast.success("인가가 추가되었습니다.");
    } catch {
      // noop
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="헬기장 삭제"
        description="이 헬기장을 삭제하시겠습니까?"
        type="danger"
        confirmText="삭제"
        onConfirm={async () => {
          await onDelete(heliport!.id as string);
          onClose();
        }}
      />
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            {isCreating ? "New Heliport" : "Edit Heliport"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? "헬기장 신규 등록"
              : `Heliport ID: ${heliport?.id ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && heliport?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy}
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
          defaultValue="profile"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-none px-4 pt-3 pb-2">
            <TabsList
              className={cn("grid w-full", isCreating ? "grid-cols-3" : "grid-cols-5")}
            >
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="geographic">Geographic</TabsTrigger>
              <TabsTrigger value="facilities">Facilities</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="clearances">Clearances</TabsTrigger>
              ) : null}
              {!isCreating ? (
                <TabsTrigger value="system">System</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">

              {/* ── Profile 탭 ── */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-md font-semibold">Identification</h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="heliportCode"
                        className={cn(errors.heliportCode && "text-destructive")}
                      >
                        Heliport Code *
                      </Label>
                      <Input
                        id="heliportCode"
                        value={formData.heliportCode ?? ""}
                        onChange={(e) => update("heliportCode", e.target.value)}
                        required
                        aria-invalid={!!errors.heliportCode}
                        className={cn(
                          "h-9 text-sm font-mono",
                          errors.heliportCode &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                        placeholder="e.g. RKSS"
                      />
                      {errors.heliportCode && (
                        <p className="text-destructive text-xs">
                          {errors.heliportCode}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="heliportName"
                        className={cn(errors.heliportName && "text-destructive")}
                      >
                        Name *
                      </Label>
                      <Input
                        id="heliportName"
                        value={formData.heliportName ?? ""}
                        onChange={(e) => update("heliportName", e.target.value)}
                        required
                        aria-invalid={!!errors.heliportName}
                        className={cn(
                          "h-9 text-sm",
                          errors.heliportName &&
                            "border-destructive focus-visible:ring-destructive/50"
                        )}
                      />
                      {errors.heliportName && (
                        <p className="text-destructive text-xs">
                          {errors.heliportName}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="region">Region</Label>
                      <Input
                        id="region"
                        value={formData.region ?? ""}
                        onChange={(e) => update("region", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="heliportType">Type</Label>
                      <Input
                        id="heliportType"
                        value={formData.heliportType ?? ""}
                        onChange={(e) => update("heliportType", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Input
                        id="address"
                        value={formData.address ?? ""}
                        onChange={(e) => update("address", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status">Status</Label>
                      <Select
                        value={formData.status ?? "ACTIVE"}
                        onValueChange={(v) => update("status", v)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                          <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contactPhone">Contact Phone</Label>
                      <Input
                        id="contactPhone"
                        value={formData.contactPhone ?? ""}
                        onChange={(e) => update("contactPhone", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="operatingHours">Operating Hours</Label>
                      <Input
                        id="operatingHours"
                        value={formData.operatingHours ?? ""}
                        onChange={(e) =>
                          update("operatingHours", e.target.value || undefined)
                        }
                        placeholder="e.g. 09:00-18:00"
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ── Geographic 탭 ── */}
              <TabsContent value="geographic" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-md font-semibold flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-primary" />
                    Geographic Position
                  </h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="latitude"
                        className="text-sm font-semibold text-muted-foreground uppercase tracking-tighter"
                      >
                        Latitude (N)
                      </Label>
                      <Input
                        id="latitude"
                        type="number"
                        step="0.000001"
                        value={formData.latitude ?? DEFAULT_LAT}
                        onChange={(e) =>
                          update("latitude", parseFloat(e.target.value) || 0)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="longitude"
                        className="text-sm font-semibold text-muted-foreground uppercase tracking-tighter"
                      >
                        Longitude (E)
                      </Label>
                      <Input
                        id="longitude"
                        type="number"
                        step="0.000001"
                        value={formData.longitude ?? DEFAULT_LNG}
                        onChange={(e) =>
                          update("longitude", parseFloat(e.target.value) || 0)
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="elevationFt"
                        className="text-sm font-semibold text-muted-foreground uppercase tracking-tighter"
                      >
                        Elevation (ft)
                      </Label>
                      <Input
                        id="elevationFt"
                        type="number"
                        step="1"
                        value={formData.elevationFt ?? ""}
                        onChange={(e) =>
                          update("elevationFt", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <Separator className="my-2" />

                  <div className="relative">
                    <div
                      ref={setMapContainer}
                      className="w-full h-[350px] rounded-md border overflow-hidden bg-muted relative group"
                      style={{ zIndex: 1 }}
                    />

                    {!mapError && (
                      <div className="absolute top-2 right-2 z-10 flex flex-col gap-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="h-8 px-2 gap-1.5 shadow-md bg-background/90 backdrop-blur-sm border-border/50"
                            >
                              <Layers className="h-3.5 w-3.5" />
                              <span className="text-[10px] font-bold uppercase tracking-tight">
                                Layers
                              </span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            {MAP_STYLES.map((style) => (
                              <DropdownMenuItem
                                key={style.id}
                                onClick={() => handleStyleChange(style)}
                                className="text-xs flex justify-between items-center"
                              >
                                {style.label}
                                {currentStyle.id === style.id && (
                                  <Check className="h-3.5 w-3.5 text-primary" />
                                )}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                          type="button"
                          variant={isClipMode ? "secondary" : "outline"}
                          size="sm"
                          onClick={() => setIsClipMode(!isClipMode)}
                          className={cn(
                            "h-8 px-2 gap-1.5 shadow-md backdrop-blur-sm border-border/50",
                            isClipMode
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background/90"
                          )}
                        >
                          <BoxSelect className="h-3.5 w-3.5" />
                          <span className="text-[10px] font-bold uppercase tracking-tight">
                            Clip Mode
                          </span>
                        </Button>
                      </div>
                    )}

                    {!mapError && (
                      <div className="absolute top-2 left-2 z-10 bg-background/90 backdrop-blur-md px-2 py-1 rounded border shadow-sm flex items-center gap-1.5 pointer-events-none">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        <span className="text-[9px] font-bold uppercase tracking-tight">
                          {currentStyle.label} View
                        </span>
                      </div>
                    )}

                    {mapError ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-sm text-destructive">
                        {mapError}
                      </div>
                    ) : null}
                  </div>
                  <p className="text-[10px] text-muted-foreground italic text-center">
                    * 마커를 드래그하거나 지도를 클릭하면 좌표가 자동 동기화됩니다.
                  </p>
                </div>
              </TabsContent>

              {/* ── Facilities 탭 ── */}
              <TabsContent value="facilities" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-md font-semibold">Facilities</h3>
                  <div className="grid gap-3 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="radiusNm">Radius (NM)</Label>
                      <Input
                        id="radiusNm"
                        type="number"
                        step="0.1"
                        value={formData.radiusNm ?? ""}
                        onChange={(e) =>
                          update("radiusNm", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="maxWeightTon">Max Weight (ton)</Label>
                      <Input
                        id="maxWeightTon"
                        type="number"
                        step="0.1"
                        value={formData.maxWeightTon ?? ""}
                        onChange={(e) =>
                          update("maxWeightTon", numberValue(e.target.value))
                        }
                        className="h-9 text-sm font-mono"
                      />
                    </div>
                    <div className="col-span-2 space-y-3 pt-1">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="fuelAvailable"
                          checked={formData.fuelAvailable ?? false}
                          onCheckedChange={(checked) =>
                            update("fuelAvailable", checked === true)
                          }
                        />
                        <Label htmlFor="fuelAvailable" className="cursor-pointer">
                          연료 공급 가능
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="nightOps"
                          checked={formData.nightOps ?? false}
                          onCheckedChange={(checked) =>
                            update("nightOps", checked === true)
                          }
                        />
                        <Label htmlFor="nightOps" className="cursor-pointer">
                          야간 운영
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="obstacleFree"
                          checked={formData.obstacleFree ?? false}
                          onCheckedChange={(checked) =>
                            update("obstacleFree", checked === true)
                          }
                        />
                        <Label htmlFor="obstacleFree" className="cursor-pointer">
                          장애물 없음
                        </Label>
                      </div>
                    </div>
                    <div className="space-y-1.5 col-span-2">
                      <Label htmlFor="memo">Memo</Label>
                      <Textarea
                        id="memo"
                        rows={4}
                        value={formData.memo ?? ""}
                        onChange={(e) =>
                          update("memo", e.target.value || undefined)
                        }
                        className="text-sm resize-none"
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ── Clearances 탭 ── */}
              {!isCreating && heliport?.id ? (
                <TabsContent value="clearances" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      Clearances
                    </h3>
                    {clearancesQuery.isPending ? (
                      <p className="text-xs text-muted-foreground">
                        Loading clearances…
                      </p>
                    ) : (
                      <div className="space-y-2" data-testid="clearance-list">
                        {(clearancesQuery.data ?? []).length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            등록된 인가가 없습니다.
                          </p>
                        ) : (
                          (clearancesQuery.data ?? []).map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between rounded border p-2 text-sm"
                            >
                              <div>
                                <span className="font-medium">
                                  {c.clearanceType}
                                </span>
                                {c.clearanceNo ? (
                                  <span className="text-xs text-muted-foreground ml-2">
                                    ({c.clearanceNo})
                                  </span>
                                ) : null}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  c.id ? deleteClearance.mutate(c.id) : undefined
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <Input
                        placeholder="인가 종류"
                        value={newClearanceType}
                        onChange={(e) => setNewClearanceType(e.target.value)}
                        className="h-9 text-sm"
                      />
                      <Input
                        placeholder="인가 번호"
                        value={newClearanceNo}
                        onChange={(e) => setNewClearanceNo(e.target.value)}
                        className="h-9 text-sm"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddClearance}
                        disabled={
                          !newClearanceType.trim() || addClearance.isPending
                        }
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </TabsContent>
              ) : null}

              {/* ── System 탭 ── */}
              {!isCreating && heliport ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-md font-semibold">System Info</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">Created</dt>
                      <dd className="font-mono">
                        {heliport.createdAt
                          ? new Date(heliport.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">Updated</dt>
                      <dd className="font-mono">
                        {heliport.updatedAt
                          ? new Date(heliport.updatedAt).toLocaleString()
                          : "-"}
                      </dd>
                    </dl>
                  </div>
                </TabsContent>
              ) : null}

            </div>
          </ScrollArea>
        </Tabs>

        <div className="border-t border-border p-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Heliport
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
