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
  Maximize2,
  Minimize2,
  FileBadge,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ftToM } from "@/lib/units";
import type mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  useClearances,
  useAddClearance,
  useUpdateClearance,
  useDeleteClearance,
  type Heliport,
  type HeliportRequest,
  type ClearanceRequest,
} from "@/services/heliport";
import { useDocumentList } from "@/services/documents";
import { DocumentAttachmentRow } from "@/components/common/document-attachment-row";
import { Badge } from "@/components/ui/badge";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { useEnumOptions } from "@/services/enums";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { HELIPORT_STATUS, statusLabel } from "@/lib/status";
import { StatusBadge } from "@/components/common/status-badge";
import { HeliportCategoryBadge } from "./heliport-category-badge";
import { todayInTz } from "@/lib/tz";
import { FormGrid } from "@/components/common/form-grid";
import { L } from "@/lib/i18n/common";
import type { MessageKey } from "@/lib/i18n";

// 운영 목적 (heliportSubtype). OFFSHORE 는 형태(heliportForm) 값이라 제외.
const HELIPORT_SUBTYPE_OPTIONS = [
  "PUBLIC",
  "PRIVATE",
  "HOSPITAL",
  "MILITARY",
] as const;

// 물리적 형태 (heliportForm).
const HELIPORT_FORM_OPTIONS = ["SURFACE", "ROOFTOP", "OFFSHORE"] as const;

// 장외 이착륙장 허가 공문서 — PK 가 heliportCode (getDocumentKeyField 의 heliportCode 축).
const HELIPORT_PERMIT_DOC_TYPE = "off-airport-landing-permit" as const;

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

const DEFAULT_LAT = 37.5665;
const DEFAULT_LNG = 126.978;

const MAP_STYLES: { id: string; label: MessageKey; url: string }[] = [
  { id: "streets", label: "resource.heliports.heliports-detail-panel.mapStyleStreets", url: "mapbox://styles/mapbox/streets-v12" },
  {
    id: "satellite",
    label: "resource.heliports.heliports-detail-panel.mapStyleSatellite",
    url: "mapbox://styles/mapbox/satellite-streets-v12",
  },
  { id: "light", label: "resource.heliports.heliports-detail-panel.mapStyleLight", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "resource.heliports.heliports-detail-panel.mapStyleDark", url: "mapbox://styles/mapbox/dark-v11" },
];

// 앱 테마 연동 기본 스타일 (라이트→light / 다크→dark) — schedule RouteMap 과 동일.
const STYLE_LIGHT = MAP_STYLES.find((s) => s.id === "light") ?? MAP_STYLES[0];
const STYLE_DARK = MAP_STYLES.find((s) => s.id === "dark") ?? MAP_STYLES[0];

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

// 만료일까지 남은 일수. 날짜 파싱 실패 또는 undefined 는 null.
function daysUntilExpiry(dateStr: string | undefined | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const ms = d.getTime() - Date.now();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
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
    heliportSubtype: h.heliportSubtype,
    heliportForm: h.heliportForm,
    region: h.region,
    address: h.address,
    latitude: h.latitude ?? DEFAULT_LAT,
    longitude: h.longitude ?? DEFAULT_LNG,
    elevationFt: h.elevationFt,
    contactPhone: h.contactPhone,
    operatingHours: h.operatingHours ?? undefined,
    status: h.status ?? "ACTIVE",
    icaoCode: h.icaoCode,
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
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { theme } = useTheme();
  // ICAO 코드 enum (Type A 코드 선택용) — GET /enums 카탈로그.
  const icaoCodeOptions = useEnumOptions("icaoCode");
  const [mapError, setMapError] = React.useState<MessageKey | null>(null);
  const [currentStyle, setCurrentStyle] = React.useState(
    theme === "dark" ? STYLE_DARK : STYLE_LIGHT
  );
  const [isClipMode, setIsClipMode] = React.useState(false);
  // 지도 컨벤션(schedule RouteMap) 정렬 — 줌/각도 표시·전체화면·높이 조절.
  const [view, setView] = React.useState({ zoom: 13, pitch: 45 });
  const [height, setHeight] = React.useState(370);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const appliedThemeRef = React.useRef(theme);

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

  // heliportType 파생 플래그 (REGISTERED=Type A, OFF_AIRPORT=Type B)
  const isTypeB = formData.heliportType === "OFF_AIRPORT";
  const isTypeA = formData.heliportType === "REGISTERED";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: typeof errors = {};
    if (!formData.heliportCode?.trim()) {
      nextErrors.heliportCode = t("resource.heliports.heliports-detail-panel.required");
    }
    if (!formData.heliportName?.trim()) {
      nextErrors.heliportName = t("resource.heliports.heliports-detail-panel.required");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t("resource.heliports.heliports-detail-panel.pleaseFillRequiredFields"));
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
      setMapError("resource.heliports.heliports-detail-panel.mapboxTokenMissing");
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
          pitch: 45,
          trackResize: true,
          attributionControl: false,
        });

        const marker = new mapboxglRuntime.Marker({
          element: createHeliportMarkerElement(),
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

        cleanup = () => {
          resizeObserver.disconnect();
          if (mapRef.current) {
            mapRef.current.remove();
            mapRef.current = null;
          }
        };
      } catch (err) {
        console.error("Mapbox Init Error:", err);
        setMapError("resource.heliports.heliports-detail-panel.failedToLoadMap");
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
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

  // Clearances
  const clearancesQuery = useClearances(heliport?.id ?? null);

  // ─── 장외 이착륙장 허가 공문서 (heliportCode 단위) ──────────────────────────
  // 반드시 **저장된** heliportCode 를 쓴다. formData.heliportCode 는 편집 가능한 Input 이라,
  // 사용자가 코드를 고치고 저장하지 않은 상태에서 업로드하면 존재하지 않는 키로 저장된다.
  // 신규 생성 중에는 코드가 확정 전이라 빈 문자열 → 업로드·조회가 자동 비활성된다.
  const savedHeliportCode = heliport?.heliportCode ?? "";
  const permitDocQuery = useDocumentList(
    HELIPORT_PERMIT_DOC_TYPE,
    savedHeliportCode || null,
  );
  // 조회 중엔 undefined — 0 으로 두면 실제로 있는 문서가 잠깐 "없음" 으로 보인다.
  const permitDocCount = permitDocQuery.isPending
    ? undefined
    : (permitDocQuery.data?.length ?? 0);

  // Type B: 허가 유효기간으로 status 자동 도출 후 formData.status 동기화
  React.useEffect(() => {
    if (!isTypeB) return;
    const today = todayInTz();
    const hasActive = (clearancesQuery.data ?? []).some(
      (c) =>
        typeof c.validFrom === "string" &&
        typeof c.validTo === "string" &&
        c.validFrom <= today &&
        today <= c.validTo
    );
    const derived = hasActive ? "ACTIVE" : "INACTIVE";
    setFormData((prev) => {
      if (prev.status === derived) return prev;
      return { ...prev, status: derived };
    });
  }, [isTypeB, clearancesQuery.data]);

  const addClearance = useAddClearance(heliport?.id ?? "");
  const updateClearance = useUpdateClearance(heliport?.id ?? "");
  const deleteClearance = useDeleteClearance(heliport?.id ?? "");
  const [newClearance, setNewClearance] = React.useState<Partial<ClearanceRequest>>({});
  const [showClearanceForm, setShowClearanceForm] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [selectedClearanceId, setSelectedClearanceId] = React.useState<string | null>(null);
  const [editingClearance, setEditingClearance] = React.useState<Partial<ClearanceRequest>>({});

  React.useEffect(() => {
    if (!selectedClearanceId) {
      setEditingClearance({});
      return;
    }
    const found = clearancesQuery.data?.find((c) => c.id === selectedClearanceId);
    if (found) {
      setEditingClearance({
        clearanceType: found.clearanceType,
        clearanceNo: found.clearanceNo,
        issuerCompany: found.issuerCompany,
        validFrom: found.validFrom,
        validTo: found.validTo,
        aircraftType: found.aircraftType,
        documentPath: found.documentPath,
        memo: found.memo,
      });
    }
  }, [selectedClearanceId, clearancesQuery.data]);

  const resetClearanceForm = () => {
    setNewClearance({});
    setShowClearanceForm(false);
  };

  const handleAddClearance = async () => {
    if (!heliport?.id || !newClearance.clearanceType?.trim()) return;
    try {
      await addClearance.mutateAsync({
        clearanceType: newClearance.clearanceType.trim(),
        clearanceNo: newClearance.clearanceNo?.trim() || undefined,
        issuerCompany: newClearance.issuerCompany?.trim() || undefined,
        validFrom: newClearance.validFrom || undefined,
        validTo: newClearance.validTo || undefined,
        aircraftType: newClearance.aircraftType?.trim() || undefined,
        documentPath: newClearance.documentPath?.trim() || undefined,
        memo: newClearance.memo?.trim() || undefined,
      });
      resetClearanceForm();
      toast.success(t("resource.heliports.heliports-detail-panel.clearanceAddedSuccessfully"));
    } catch {
      // noop
    }
  };

  const updateNewClearance = <K extends keyof ClearanceRequest>(
    field: K,
    value: ClearanceRequest[K] | undefined
  ) => {
    setNewClearance((prev) => ({ ...prev, [field]: value }));
  };

  const updateEditingClearance = <K extends keyof ClearanceRequest>(
    field: K,
    value: ClearanceRequest[K] | undefined
  ) => {
    setEditingClearance((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveClearance = async () => {
    if (!selectedClearanceId || !editingClearance.clearanceType?.trim()) return;
    try {
      await updateClearance.mutateAsync({
        clearanceId: selectedClearanceId,
        body: {
          clearanceType: editingClearance.clearanceType.trim(),
          clearanceNo: editingClearance.clearanceNo?.trim() || undefined,
          issuerCompany: editingClearance.issuerCompany?.trim() || undefined,
          validFrom: editingClearance.validFrom || undefined,
          validTo: editingClearance.validTo || undefined,
          aircraftType: editingClearance.aircraftType?.trim() || undefined,
          documentPath: editingClearance.documentPath?.trim() || undefined,
          memo: editingClearance.memo?.trim() || undefined,
        },
      });
      toast.success(t("resource.heliports.heliports-detail-panel.clearanceUpdatedSuccessfully"));
    } catch {
      // noop
    }
  };

  const handleDeleteSelectedClearance = () => {
    if (!selectedClearanceId) return;
    deleteClearance.mutate(selectedClearanceId);
    setSelectedClearanceId(null);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.heliports.heliports-detail-panel.deleteHeliport")}
        description={t("resource.heliports.heliports-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={async () => {
          await onDelete(heliport!.id as string);
          onClose();
        }}
      />
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            {isCreating
              ? t("resource.heliports.heliports-detail-panel.newHeliport")
              : t("resource.heliports.heliports-detail-panel.editHeliport")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.heliports.heliports-detail-panel.registerNewHeliport")
              : t("resource.heliports.heliports-detail-panel.heliportIdValue", { id: heliport?.id ?? "-" })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && heliport?.id ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="max-md:h-10 max-md:w-10"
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
          <Button type="button" variant="ghost" size="sm" className="max-md:h-10 max-md:w-10" onClick={onClose}>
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
            {/* 탭 개수: 프로필+위치+시설(3) + 허가(조건부) + 시스템(조건부) */}
            {(() => {
              const showClearancesTab = !isCreating && !isTypeA;
              const showSystemTab = !isCreating;
              return (
                <TabsList className={cn(
                  "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                  showClearancesTab && showSystemTab ? "md:grid md:grid-cols-5" :
                  showClearancesTab || showSystemTab ? "md:grid md:grid-cols-4" :
                  "md:grid md:grid-cols-3"
                )}>
                  <TabsTrigger value="profile">{t("resource.heliports.heliports-detail-panel.profile")}</TabsTrigger>
                  <TabsTrigger value="geographic">{t("resource.heliports.heliports-detail-panel.geographic")}</TabsTrigger>
                  <TabsTrigger value="facilities">{t("resource.heliports.heliports-detail-panel.facilities")}</TabsTrigger>
                  {showClearancesTab ? (
                    <TabsTrigger value="clearances">
                      {clearancesQuery.isPending
                        ? t("resource.heliports.heliports-detail-panel.clearances")
                        : `${t("resource.heliports.heliports-detail-panel.clearances")} (${clearancesQuery.data?.length ?? 0})`}
                    </TabsTrigger>
                  ) : null}
                  {showSystemTab ? (
                    <TabsTrigger value="system">{t("resource.heliports.heliports-detail-panel.system")}</TabsTrigger>
                  ) : null}
                </TabsList>
              );
            })()}
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="px-4 pb-4 space-y-4">

              {/* ── Profile 탭 ── */}
              <TabsContent value="profile" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.heliports.heliports-detail-panel.identification")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="heliportCode"
                        className={cn("text-xs font-medium text-muted-foreground", errors.heliportCode && "text-destructive")}
                      >
                        {t("resource.heliports.heliports-detail-panel.heliportCode")}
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
                        placeholder={t("resource.heliports.heliports-detail-panel.eGRkss")}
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
                        className={cn("text-xs font-medium text-muted-foreground", errors.heliportName && "text-destructive")}
                      >
                        {t("resource.heliports.heliports-detail-panel.name")}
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
                      <Label htmlFor="region" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.region")}</Label>
                      <Input
                        id="region"
                        value={formData.region ?? ""}
                        onChange={(e) => update("region", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="heliportSubtype" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.type")}</Label>
                      <Select
                        value={formData.heliportSubtype ?? ""}
                        onValueChange={(v) => update("heliportSubtype", v || undefined)}
                      >
                        <SelectTrigger id="heliportSubtype" className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.heliports.heliports-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          {HELIPORT_SUBTYPE_OPTIONS.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="heliportForm" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.form")}</Label>
                      <Select
                        value={formData.heliportForm ?? ""}
                        onValueChange={(v) => update("heliportForm", v || undefined)}
                      >
                        <SelectTrigger id="heliportForm" className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.heliports.heliports-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          {HELIPORT_FORM_OPTIONS.map((f) => (
                            <SelectItem key={f} value={f}>{f}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="heliportType" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.category")}</Label>
                      <Select
                        value={formData.heliportType ?? ""}
                        onValueChange={(v) => update("heliportType", v || undefined)}
                      >
                        <SelectTrigger id="heliportType" className="h-9 text-sm">
                          <SelectValue placeholder={t("resource.heliports.heliports-detail-panel.select")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="REGISTERED">
                            <span className="flex items-center gap-1.5">
                              <HeliportCategoryBadge heliportType="REGISTERED" />
                              {t("resource.heliports.heliports-detail-panel.registeredIcao")}
                            </span>
                          </SelectItem>
                          <SelectItem value="OFF_AIRPORT">
                            <span className="flex items-center gap-1.5">
                              <HeliportCategoryBadge heliportType="OFF_AIRPORT" />
                              {t("resource.heliports.heliports-detail-panel.offAirport")}
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {isTypeA ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="icaoCode" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.icaoCode")}</Label>
                        <SearchableCombobox<string>
                          items={icaoCodeOptions}
                          value={formData.icaoCode ?? ""}
                          onChange={(key) => update("icaoCode", key || undefined)}
                          getKey={(c) => c}
                          getSearchText={(c) => c}
                          renderItem={(c) => c}
                          placeholder={t("resource.heliports.heliports-detail-panel.select")}
                          searchPlaceholder={t("resource.heliports.heliports-detail-panel.searchIcao")}
                          emptyMessage={t("resource.heliports.heliports-detail-panel.noMatches")}
                          className="font-mono"
                          data-testid="icaoCode"
                        />
                      </div>
                    ) : null}
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="address" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.address")}</Label>
                      <Input
                        id="address"
                        value={formData.address ?? ""}
                        onChange={(e) => update("address", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="status" className="text-xs font-medium text-muted-foreground">{t(L.status)}</Label>
                      {isTypeB ? (
                        <div className="flex h-9 items-center">
                          <StatusBadge config={HELIPORT_STATUS} value={formData.status ?? "INACTIVE"} />
                        </div>
                      ) : (
                        <Select
                          value={formData.status ?? "ACTIVE"}
                          onValueChange={(v) => update("status", v)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.keys(HELIPORT_STATUS).map((k) => (
                              <SelectItem key={k} value={k}>
                                {statusLabel(t, HELIPORT_STATUS[k].label)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contactPhone" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.contactPhone")}</Label>
                      <Input
                        id="contactPhone"
                        value={formData.contactPhone ?? ""}
                        onChange={(e) => update("contactPhone", e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="operatingHours" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.operatingHours")}</Label>
                      <Input
                        id="operatingHours"
                        value={formData.operatingHours ?? ""}
                        onChange={(e) =>
                          update("operatingHours", e.target.value || undefined)
                        }
                        placeholder={t("resource.heliports.heliports-detail-panel.eG09001800")}
                        className="h-9 text-sm"
                      />
                    </div>
                  </FormGrid>
                </div>
              </TabsContent>

              {/* ── Geographic 탭 ── */}
              <TabsContent value="geographic" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-primary" />
                    {t("resource.heliports.heliports-detail-panel.geographicPosition")}
                  </h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="latitude"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.heliports.heliports-detail-panel.latitudeN")}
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
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.heliports.heliports-detail-panel.longitudeE")}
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
                        className="text-xs font-medium text-muted-foreground"
                      >
                        {t("resource.heliports.heliports-detail-panel.elevationFt")}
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
                      {typeof formData.elevationFt === "number" && (
                        <p className="text-xs text-muted-foreground font-mono">
                          ≈ {ftToM(formData.elevationFt)} m
                        </p>
                      )}
                    </div>
                  </FormGrid>

                  <Separator className="my-2" />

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
                          <span>{t("resource.heliports.heliports-detail-panel.zoom")} {view.zoom.toFixed(1)}</span>
                          <span className="text-border">|</span>
                          <span>{t("resource.heliports.heliports-detail-panel.tilt")} {Math.round(view.pitch)}°</span>
                        </div>
                      </div>
                    )}

                    {/* 우측 — 전체화면 + Layers + Clip (줌/각도 아래) */}
                    {!mapError && (
                      <div className="absolute top-12 right-2 z-10 flex flex-col items-end gap-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          onClick={toggleFullscreen}
                          aria-label={
                            isFullscreen
                              ? t("resource.heliports.heliports-detail-panel.exitFullscreen")
                              : t("resource.heliports.heliports-detail-panel.fullscreen")
                          }
                          aria-pressed={isFullscreen}
                          title={
                            isFullscreen
                              ? t("resource.heliports.heliports-detail-panel.exitFullscreen")
                              : t("resource.heliports.heliports-detail-panel.fullscreen")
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
                              aria-label={t("resource.heliports.heliports-detail-panel.layers")}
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
                        <Button
                          type="button"
                          variant={isClipMode ? "default" : "secondary"}
                          size="icon"
                          onClick={() => setIsClipMode(!isClipMode)}
                          aria-label={t("resource.heliports.heliports-detail-panel.clipMode")}
                          aria-pressed={isClipMode}
                          title={t("resource.heliports.heliports-detail-panel.clipModeCut3d")}
                          className={cn(
                            "h-8 w-8 shadow-md backdrop-blur-sm border",
                            isClipMode
                              ? "border-primary/50"
                              : "bg-background/10 border-border/50"
                          )}
                        >
                          <BoxSelect className="h-4 w-4" />
                        </Button>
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
                      title={t("resource.heliports.heliports-detail-panel.dragToResizeHeight")}
                    >
                      <div className="h-1 w-10 rounded-full bg-foreground/30" />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground italic text-center">
                    {t("resource.heliports.heliports-detail-panel.dragTheMarkerOr")}
                  </p>
                </div>
              </TabsContent>

              {/* ── Facilities 탭 ── */}
              <TabsContent value="facilities" className="mt-0 space-y-4">
                <div className="rounded-lg border p-3 space-y-3 bg-card">
                  <h3 className="text-sm font-semibold">{t("resource.heliports.heliports-detail-panel.facilities")}</h3>
                  <FormGrid cols={2} gap="sm">
                    <div className="space-y-1.5">
                      <Label htmlFor="radiusNm" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.radiusNm")}</Label>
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
                      <Label htmlFor="maxWeightTon" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.maxWeightTon")}</Label>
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
                    <div className="col-span-full space-y-3 pt-1">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="fuelAvailable"
                          checked={formData.fuelAvailable ?? false}
                          onCheckedChange={(checked) =>
                            update("fuelAvailable", checked === true)
                          }
                        />
                        <Label htmlFor="fuelAvailable" className="cursor-pointer">
                          {t("resource.heliports.heliports-detail-panel.fuelAvailable")}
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
                          {t("resource.heliports.heliports-detail-panel.nightOps")}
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
                          {t("resource.heliports.heliports-detail-panel.obstacleFree")}
                        </Label>
                      </div>
                    </div>
                    <div className="space-y-1.5 col-span-full">
                      <Label htmlFor="memo" className="text-xs font-medium text-muted-foreground">{t("resource.heliports.heliports-detail-panel.memo")}</Label>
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
                  </FormGrid>
                </div>
              </TabsContent>

              {/* ── Clearances 탭 ── */}
              {!isCreating && !isTypeA && heliport?.id ? (
                <TabsContent value="clearances" className="mt-0 space-y-4">
                  {/* 장외 이착륙장 허가 공문서 — 아래 허가 레코드와 달리 heliportCode 단위 첨부라
                      개별 허가 건에 붙일 수 없다(BE 키가 heliportCode 하나). 목록이 길어 아래에
                      두면 안 보이므로 접힌 한 줄로 맨 위에 얹는다. */}
                  <div className="rounded-lg border px-3 bg-card">
                    <DocumentAttachmentRow
                      documentKey={savedHeliportCode}
                      docType={HELIPORT_PERMIT_DOC_TYPE}
                      Icon={FileBadge}
                      title={{ key: "resource.heliports.heliports-detail-panel.landingPermitDocumentsPdf" }}
                      emptyMessage={{ key: "resource.heliports.heliports-detail-panel.noLandingPermitDocuments" }}
                      uploadErrorMessage={{ key: "resource.heliports.heliports-detail-panel.failedToUploadLanding" }}
                      testIdPrefix="heliport-permit-doc"
                      count={permitDocCount}
                    />
                  </div>

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold flex items-center gap-2 text-foreground">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        {t("resource.heliports.heliports-detail-panel.clearances")}
                      </h3>
                      {canWrite("resource") && !showClearanceForm ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedClearanceId(null);
                            setShowClearanceForm(true);
                          }}
                          data-testid="clearance-add-toggle"
                        >
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                          {t("resource.heliports.heliports-detail-panel.addClearance")}
                        </Button>
                      ) : null}
                    </div>

                    {/* 허가 목록 */}
                    {clearancesQuery.isPending ? (
                      <p className="text-xs text-muted-foreground">
                        {t("resource.heliports.heliports-detail-panel.loadingClearances")}
                      </p>
                    ) : (
                      <div className="space-y-3" data-testid="clearance-list">
                        {(clearancesQuery.data ?? []).length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">
                            {t("resource.heliports.heliports-detail-panel.noClearancesRegisteredStart")}
                          </p>
                        ) : (
                          (clearancesQuery.data ?? []).map((c) => {
                            const days = daysUntilExpiry(c.validTo);
                            const isExpired = days !== null && days < 0;
                            const isExpiringSoon =
                              days !== null && days >= 0 && days <= 30;
                            const isSelected = selectedClearanceId === c.id;
                            return (
                              <div
                                key={c.id}
                                className={cn(
                                  "rounded-lg border bg-background p-3 text-sm space-y-2 transition-colors cursor-pointer",
                                  isSelected
                                    ? "border-primary bg-primary/5 shadow-md"
                                    : isExpired
                                    ? "border-destructive/30 bg-destructive/5 dark:bg-destructive/15" // 만료 행 — destructive 토큰
                                    : isExpiringSoon
                                    ? "border-warning/30 bg-warning/5 dark:bg-warning/15" // 임박 행 — warning 토큰
                                    : ""
                                )}
                                data-testid={`clearance-row-${c.id}`}
                                onClick={() => {
                                  if (!c.id) return;
                                  if (isSelected) {
                                    setSelectedClearanceId(null);
                                  } else {
                                    setShowClearanceForm(false);
                                    setSelectedClearanceId(c.id);
                                  }
                                }}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0 space-y-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-sm font-semibold text-foreground">
                                        {c.clearanceType}
                                      </span>
                                      {c.clearanceNo ? (
                                        <span className="text-xs font-mono text-muted-foreground">
                                          {c.clearanceNo}
                                        </span>
                                      ) : null}
                                      {c.aircraftType ? (
                                        <Badge
                                          variant="outline"
                                          className="text-xs h-5 bg-muted/50 text-muted-foreground border-border"
                                        >
                                          {c.aircraftType}
                                        </Badge>
                                      ) : null}
                                      {isExpired ? (
                                        <Badge
                                          variant="outline"
                                          className="text-xs h-5 bg-destructive/10 text-destructive border-destructive/20" // 만료 배지 — destructive 토큰
                                        >
                                          {t("resource.heliports.heliports-detail-panel.expired")}
                                        </Badge>
                                      ) : isExpiringSoon ? (
                                        <Badge
                                          variant="outline"
                                          className="text-xs h-5 bg-warning/10 text-warning border-warning/20" // 임박 배지 — warning 토큰
                                        >
                                          {t("resource.heliports.heliports-detail-panel.daysLeft", { days })}
                                        </Badge>
                                      ) : null}
                                    </div>
                                    {(c.issuerCompany || c.validFrom || c.validTo) ? (
                                      <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                                        {c.issuerCompany ? (
                                          <span>{t("resource.heliports.heliports-detail-panel.issuedBy", { issuer: c.issuerCompany })}</span>
                                        ) : null}
                                        {(c.validFrom || c.validTo) ? (
                                          <span className="font-mono">
                                            {c.validFrom ?? "-"} ~ {c.validTo ?? "-"}
                                          </span>
                                        ) : null}
                                      </div>
                                    ) : null}
                                    {c.memo ? (
                                      <p className="text-xs text-muted-foreground break-words">
                                        {c.memo}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                {/* 선택 시 편집 폼 */}
                                {isSelected ? (
                                  <div
                                    className="rounded-lg border p-3 space-y-3 bg-muted/30 mt-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <FormGrid cols={2} gap="sm">
                                      <div className="space-y-1.5">
                                        <Label
                                          htmlFor={`edit-clearance-type-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.clearanceType")}
                                        </Label>
                                        <Input
                                          id={`edit-clearance-type-${c.id}`}
                                          value={editingClearance.clearanceType ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("clearanceType", e.target.value || undefined)
                                          }
                                          className="h-9 text-sm"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <Label
                                          htmlFor={`edit-clearance-no-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.clearanceNo")}
                                        </Label>
                                        <Input
                                          id={`edit-clearance-no-${c.id}`}
                                          value={editingClearance.clearanceNo ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("clearanceNo", e.target.value || undefined)
                                          }
                                          className="h-9 text-sm font-mono"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <Label
                                          htmlFor={`edit-clearance-issuerCompany-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.issuer")}
                                        </Label>
                                        <Input
                                          id={`edit-clearance-issuerCompany-${c.id}`}
                                          value={editingClearance.issuerCompany ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("issuerCompany", e.target.value || undefined)
                                          }
                                          className="h-9 text-sm"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <Label
                                          htmlFor={`edit-clearance-aircraft-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.aircraftType")}
                                        </Label>
                                        <Input
                                          id={`edit-clearance-aircraft-${c.id}`}
                                          value={editingClearance.aircraftType ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("aircraftType", e.target.value || undefined)
                                          }
                                          className="h-9 text-sm"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <Label className="text-xs font-medium text-muted-foreground">
                                          {t("resource.heliports.heliports-detail-panel.issueDate")}
                                        </Label>
                                        <DatePickerHybrid
                                          value={editingClearance.validFrom ?? ""}
                                          onChange={(v) =>
                                            updateEditingClearance("validFrom", v || undefined)
                                          }
                                          className="h-9"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <Label className="text-xs font-medium text-muted-foreground">
                                          {t("resource.heliports.heliports-detail-panel.expiryDate")}
                                        </Label>
                                        <DatePickerHybrid
                                          value={editingClearance.validTo ?? ""}
                                          onChange={(v) =>
                                            updateEditingClearance("validTo", v || undefined)
                                          }
                                          className="h-9"
                                        />
                                      </div>
                                      <div className="space-y-1.5 col-span-full">
                                        <Label
                                          htmlFor={`edit-clearance-documentPath-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.permitDocumentPath")}
                                        </Label>
                                        <Input
                                          id={`edit-clearance-documentPath-${c.id}`}
                                          value={editingClearance.documentPath ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("documentPath", e.target.value || undefined)
                                          }
                                          className="h-9 text-sm font-mono"
                                          placeholder="/docs/clearances/CLR-2026-001.pdf"
                                        />
                                      </div>
                                      <div className="space-y-1.5 col-span-full">
                                        <Label
                                          htmlFor={`edit-clearance-memo-${c.id}`}
                                          className="text-xs font-medium text-muted-foreground"
                                        >
                                          {t("resource.heliports.heliports-detail-panel.memo_2")}
                                        </Label>
                                        <Textarea
                                          id={`edit-clearance-memo-${c.id}`}
                                          rows={2}
                                          value={editingClearance.memo ?? ""}
                                          onChange={(e) =>
                                            updateEditingClearance("memo", e.target.value || undefined)
                                          }
                                          className="text-sm resize-none"
                                        />
                                      </div>
                                    </FormGrid>

                                    {/* 읽기 전용 메타 */}
                                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs border-t pt-2">
                                      {c.id ? (
                                        <>
                                          <dt className="text-muted-foreground">{t("resource.heliports.heliports-detail-panel.id")}</dt>
                                          <dd className="font-mono truncate">{c.id}</dd>
                                        </>
                                      ) : null}
                                      {c.heliportId ? (
                                        <>
                                          <dt className="text-muted-foreground">{t("resource.heliports.heliports-detail-panel.heliportId")}</dt>
                                          <dd className="font-mono truncate">{c.heliportId}</dd>
                                        </>
                                      ) : null}
                                      {c.createdBy ? (
                                        <>
                                          <dt className="text-muted-foreground">{t("resource.heliports.heliports-detail-panel.createdBy")}</dt>
                                          <dd className="font-mono">{c.createdBy}</dd>
                                        </>
                                      ) : null}
                                      {c.createdAt ? (
                                        <>
                                          <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                                          <dd className="font-mono">{new Date(c.createdAt).toLocaleString()}</dd>
                                        </>
                                      ) : null}
                                      {c.updatedAt ? (
                                        <>
                                          <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
                                          <dd className="font-mono">{new Date(c.updatedAt).toLocaleString()}</dd>
                                        </>
                                      ) : null}
                                    </dl>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="text-destructive hover:text-destructive"
                                        onClick={handleDeleteSelectedClearance}
                                        disabled={deleteClearance.isPending || !canWrite("resource")}
                                      >
                                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                        {t(L.delete)}
                                      </Button>
                                      <div className="flex gap-2">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => setSelectedClearanceId(null)}
                                          disabled={updateClearance.isPending}
                                        >
                                          {t(L.cancel)}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          onClick={handleSaveClearance}
                                          disabled={
                                            !editingClearance.clearanceType?.trim() ||
                                            updateClearance.isPending ||
                                            !canWrite("resource")
                                          }
                                        >
                                          {updateClearance.isPending ? (
                                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Save className="mr-1.5 h-3.5 w-3.5" />
                                          )}
                                          {t("resource.heliports.heliports-detail-panel.save")}
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* 허가 생성 폼 */}
                    {showClearanceForm ? (
                      <div className="rounded-lg border p-3 space-y-3 bg-muted/30">
                        <h4 className="text-sm font-semibold text-foreground">
                          {t("resource.heliports.heliports-detail-panel.newClearance")}
                        </h4>
                        <FormGrid cols={2} gap="sm">
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="new-clearance-type"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.clearanceType")}
                            </Label>
                            <Input
                              id="new-clearance-type"
                              value={newClearance.clearanceType ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "clearanceType",
                                  e.target.value || undefined
                                )
                              }
                              placeholder={t("resource.heliports.heliports-detail-panel.eGLanding")}
                              className="h-9 text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="new-clearance-no"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.clearanceNo")}
                            </Label>
                            <Input
                              id="new-clearance-no"
                              value={newClearance.clearanceNo ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "clearanceNo",
                                  e.target.value || undefined
                                )
                              }
                              placeholder={t("resource.heliports.heliports-detail-panel.eGH2026")}
                              className="h-9 text-sm font-mono"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="new-clearance-issuerCompany"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.issuer")}
                            </Label>
                            <Input
                              id="new-clearance-issuerCompany"
                              value={newClearance.issuerCompany ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "issuerCompany",
                                  e.target.value || undefined
                                )
                              }
                              placeholder={t("resource.heliports.heliports-detail-panel.eGMolit")}
                              className="h-9 text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="new-clearance-aircraft"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.aircraftType")}
                            </Label>
                            <Input
                              id="new-clearance-aircraft"
                              value={newClearance.aircraftType ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "aircraftType",
                                  e.target.value || undefined
                                )
                              }
                              placeholder={t("resource.heliports.heliports-detail-panel.eGH135")}
                              className="h-9 text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              {t("resource.heliports.heliports-detail-panel.issueDate")}
                            </Label>
                            <DatePickerHybrid
                              value={newClearance.validFrom ?? ""}
                              onChange={(v) =>
                                updateNewClearance("validFrom", v || undefined)
                              }
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              {t("resource.heliports.heliports-detail-panel.expiryDate")}
                            </Label>
                            <DatePickerHybrid
                              value={newClearance.validTo ?? ""}
                              onChange={(v) =>
                                updateNewClearance("validTo", v || undefined)
                              }
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-1.5 col-span-full">
                            <Label
                              htmlFor="new-clearance-documentPath"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.permitDocumentPath")}
                            </Label>
                            <Input
                              id="new-clearance-documentPath"
                              value={newClearance.documentPath ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "documentPath",
                                  e.target.value || undefined
                                )
                              }
                              className="h-9 text-sm font-mono"
                              placeholder="/docs/clearances/CLR-2026-001.pdf"
                            />
                          </div>
                          <div className="space-y-1.5 col-span-full">
                            <Label
                              htmlFor="new-clearance-memo"
                              className="text-xs font-medium text-muted-foreground"
                            >
                              {t("resource.heliports.heliports-detail-panel.memo_2")}
                            </Label>
                            <Textarea
                              id="new-clearance-memo"
                              rows={2}
                              value={newClearance.memo ?? ""}
                              onChange={(e) =>
                                updateNewClearance(
                                  "memo",
                                  e.target.value || undefined
                                )
                              }
                              className="text-sm resize-none"
                            />
                          </div>
                        </FormGrid>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={resetClearanceForm}
                            disabled={addClearance.isPending}
                          >
                            {t(L.cancel)}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleAddClearance}
                            disabled={
                              !newClearance.clearanceType?.trim() ||
                              addClearance.isPending ||
                              !canWrite("resource")
                            }
                            data-testid="clearance-submit"
                          >
                            {addClearance.isPending ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Plus className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            {t("resource.heliports.heliports-detail-panel.add")}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </TabsContent>
              ) : null}

              {/* ── System 탭 ── */}
              {!isCreating && heliport ? (
                <TabsContent value="system" className="mt-0 space-y-4">
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <h3 className="text-sm font-semibold">{t("resource.heliports.heliports-detail-panel.systemInfo")}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                      <dd className="font-mono">
                        {heliport.createdAt
                          ? new Date(heliport.createdAt).toLocaleString()
                          : "-"}
                      </dd>
                      <dt className="text-muted-foreground">{t(L.updatedAt)}</dt>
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

        <div className="border-t border-border p-4 flex flex-wrap items-center justify-end gap-2">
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
                {t("resource.heliports.heliports-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("resource.heliports.heliports-detail-panel.saveHeliport")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
