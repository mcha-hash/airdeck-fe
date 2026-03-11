"use client";

import * as React from "react";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Loader2,
  X,
  Trash2,
  Save,
  MapPin,
  Info,
  Navigation,
  AlertCircle,
  X as CloseIcon,
  Layers,
  Check,
  BoxSelect,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Heliport } from "@/types/mock-types";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css"; 

// 🟩 Mapbox Token
const MAPBOX_ACCESS_TOKEN = "pk.eyJ1IjoianVuZ2hvb24yMzA1IiwiYSI6ImNtMWZ0em41NjA4MjcycXNhbjFvNW1tb3MifQ.4vdb8rSK8WDMbb5qs-BahA"; 

const MAP_STYLES = [
  { id: "streets", label: "Streets", url: "mapbox://styles/mapbox/streets-v12" },
  { id: "satellite", label: "Satellite", url: "mapbox://styles/mapbox/satellite-streets-v12" },
  { id: "light", label: "Light", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "Dark", url: "mapbox://styles/mapbox/dark-v11" },
];

const generateClipPolygon = (lat: number, lng: number) => {
  const size = 0.001; 
  return {
    'type': 'FeatureCollection',
    'features': [{
      'type': 'Feature',
      'geometry': {
        'type': 'Polygon',
        'coordinates': [[
          [lng - size, lat - size],
          [lng + size, lat - size],
          [lng + size, lat + size],
          [lng - size, lat + size],
          [lng - size, lat - size]
        ]]
      }
    }]
  };
};

const createHeliportMarkerElement = () => {
  const el = document.createElement('div');
  el.className = 'heliport-custom-marker';
  el.style.cursor = 'pointer';
  el.innerHTML = `
    <svg width="42" height="42" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18" fill="#3b82f6" stroke="white" stroke-width="2.5" />
      <circle cx="20" cy="20" r="14" stroke="white" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8" />
      <path d="M14 13V27M26 13V27M14 20H26" stroke="white" stroke-width="4.5" stroke-linecap="round" />
    </svg>
  `;
  return el;
};

interface HeliportsDetailPanelProps {
  heliport: Heliport | null;
  onClose: () => void;
  onSave: (heliport: Partial<Heliport>) => void;
  onDelete: (heliportId: string) => void;
}

const typeColors: Record<string, string> = {
  heliport: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  hospital: "bg-red-500/10 text-red-600 border-red-500/20",
  private: "bg-green-500/10 text-green-600 border-green-500/20",
  offshore: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

export function HeliportsDetailPanel({
  heliport,
  onClose,
  onSave,
  onDelete,
}: HeliportsDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Heliport>>({});
  const [mapError, setMapError] = React.useState<string | null>(null);
  const [currentStyle, setCurrentStyle] = React.useState(MAP_STYLES[0]);
  const [isClipMode, setIsClipMode] = React.useState(false);
  
  const [mapContainer, setMapContainer] = React.useState<HTMLDivElement | null>(null);
  const mapRef = React.useRef<mapboxgl.Map | null>(null);
  const markerRef = React.useRef<mapboxgl.Marker | null>(null);
  const lastHeliportIdRef = React.useRef<string | null>(null);

  // 🟩 Sync formData with heliport prop (Manual update to avoid state lag)
  React.useEffect(() => {
    if (heliport) {
      setFormData(heliport);
    } else {
      setFormData({
        name: "",
        code: "",
        location: "",
        type: "heliport",
        coordinates: { lat: 37.5665, lng: 126.978 },
      });
    }
  }, [heliport]);

  // 🟩 Refs to bridge React state and Mapbox listeners without re-mounting
  const isClipModeRef = React.useRef(isClipMode);
  React.useEffect(() => { isClipModeRef.current = isClipMode; }, [isClipMode]);
  const formDataRef = React.useRef(formData);
  React.useEffect(() => { formDataRef.current = formData; }, [formData]);

  // 🟩 Initialize Mapbox only once per container mount
  React.useEffect(() => {
    if (!mapContainer || mapRef.current) return;

    try {
      mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;

      const map = new mapboxgl.Map({
        container: mapContainer,
        style: currentStyle.url,
        center: [formDataRef.current.coordinates?.lng || 126.978, formDataRef.current.coordinates?.lat || 37.5665],
        zoom: 13,
        pitch: 45,
        trackResize: true,
        attributionControl: false
      });

      const marker = new mapboxgl.Marker({ 
        element: createHeliportMarkerElement(),
        draggable: true 
      })
        .setLngLat([formDataRef.current.coordinates?.lng || 126.978, formDataRef.current.coordinates?.lat || 37.5665])
        .addTo(map);
      
      mapRef.current = map;
      markerRef.current = marker;

      // Handle style load (re-add layers)
      map.on('style.load', () => {
        const coords = formDataRef.current.coordinates || { lat: 37.5665, lng: 126.978 };
        
        // 3D Buildings
        if (!map.getLayer('3d-buildings')) {
          map.addLayer({
            'id': '3d-buildings',
            'source': 'composite',
            'source-layer': 'building',
            'filter': ['==', 'extrude', 'true'],
            'type': 'fill-extrusion',
            'minzoom': 15,
            'paint': {
              'fill-extrusion-color': '#aaa',
              'fill-extrusion-height': ['get', 'height'],
              'fill-extrusion-base': ['get', 'min_height'],
              'fill-extrusion-opacity': 0.6
            }
          });
        }

        // Clip Source & Layers
        if (!map.getSource('heliport-clip-src')) {
          map.addSource('heliport-clip-src', {
            'type': 'geojson',
            'data': generateClipPolygon(coords.lat, coords.lng) as any
          });
        }

        if (!map.getLayer('clip-highlight')) {
          map.addLayer({
            'id': 'clip-highlight',
            'type': 'fill',
            'source': 'heliport-clip-src',
            'layout': { 'visibility': isClipModeRef.current ? 'visible' : 'none' },
            'paint': {
              'fill-color': '#3b82f6',
              'fill-opacity': 0.2,
              'fill-outline-color': '#3b82f6'
            }
          });
        }

        if (!map.getLayer('heliport-clipper')) {
          map.addLayer({
            'id': 'heliport-clipper',
            'type': 'clip',
            'source': 'heliport-clip-src',
            'layout': {
              'clip-layer-types': ['symbol', 'model'],
              'visibility': isClipModeRef.current ? 'visible' : 'none'
            }
          });
        }

        map.resize();
      });

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        setFormData(prev => ({ ...prev, coordinates: { lat: lngLat.lat, lng: lngLat.lng } }));
      });

      map.on("click", (e) => {
        const { lat, lng } = e.lngLat;
        marker.setLngLat([lng, lat]);
        setFormData(prev => ({ ...prev, coordinates: { lat, lng } }));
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
  }, [mapContainer]); // 🟩 Critical: Only re-init if container changes

  // 🟩 Sync Map Position (flyTo for selection, easeTo for edits)
  React.useEffect(() => {
    if (!mapRef.current || !formData.coordinates) return;

    const { lat, lng } = formData.coordinates;
    const currentId = heliport?.id || null;
    const isNewHeliport = currentId !== lastHeliportIdRef.current;

    if (isNewHeliport && currentId) {
      // List Selection: Cinematic Fly
      mapRef.current.flyTo({
        center: [lng, lat],
        zoom: 13,
        speed: 1.5,
        essential: true
      });
      lastHeliportIdRef.current = currentId;
    } else {
      // Manual Edit or same heliport update: Smooth Ease
      const currentCenter = mapRef.current.getCenter();
      const distance = Math.sqrt(Math.pow(currentCenter.lat - lat, 2) + Math.pow(currentCenter.lng - lng, 2));
      
      if (distance > 0.0001) {
        mapRef.current.easeTo({ center: [lng, lat], duration: 500 });
      }
    }

    if (markerRef.current) {
      markerRef.current.setLngLat([lng, lat]);
    }
  }, [formData.coordinates?.lat, formData.coordinates?.lng, heliport?.id]);

  // Handle Clip Toggle and Data Update
  React.useEffect(() => {
    if (!mapRef.current || !mapRef.current.isStyleLoaded()) return;
    const visibility = isClipMode ? 'visible' : 'none';
    
    const source = mapRef.current.getSource('heliport-clip-src') as mapboxgl.GeoJSONSource;
    if (source && formData.coordinates) {
      source.setData(generateClipPolygon(formData.coordinates.lat, formData.coordinates.lng) as any);
    }

    if (mapRef.current.getLayer('heliport-clipper')) {
      mapRef.current.setLayoutProperty('heliport-clipper', 'visibility', visibility);
    }
    if (mapRef.current.getLayer('clip-highlight')) {
      mapRef.current.setLayoutProperty('clip-highlight', 'visibility', visibility);
    }

    if (isClipMode && formData.coordinates) {
      mapRef.current.flyTo({
        center: [formData.coordinates.lng, formData.coordinates.lat],
        zoom: 15.5,
        pitch: 60,
        bearing: -20,
        duration: 1500
      });
    }
  }, [isClipMode, formData.coordinates?.lat, formData.coordinates?.lng]);

  const handleStyleChange = (style: typeof MAP_STYLES[0]) => {
    if (mapRef.current) {
      setCurrentStyle(style);
      mapRef.current.setStyle(style.url);
    }
  };

  const updateField = (field: string, value: any) => {
    if (field.startsWith("coordinates.")) {
      const coordKey = field.split(".")[1] as "lat" | "lng";
      setFormData((prev) => ({
        ...prev,
        coordinates: { ...prev.coordinates!, [coordKey]: typeof value === "string" ? parseFloat(value) || 0 : value },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  const isCreating = heliport === null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            {isCreating ? "New Heliport" : "Edit Heliport"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Register a new heliport to the system" : `Heliport ID: ${heliport.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this heliport?")) {
                  onDelete(heliport.id);
                  onClose();
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Content Area */}
      <ScrollArea className="flex-1">
        <form onSubmit={(e) => { e.preventDefault(); onSave(formData); }} className="p-4 space-y-4">
          <div className="rounded-lg border p-3 space-y-3 bg-card shadow-sm">
            <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              General Information
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="name" className="text-sm">Heliport Name *</Label>
                <Input
                  id="name"
                  value={formData.name || ""}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="Enter name"
                  required
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="code" className="text-sm">ICAO/Code *</Label>
                <Input
                  id="code"
                  value={formData.code || ""}
                  onChange={(e) => updateField("code", e.target.value)}
                  placeholder="RKSS"
                  required
                  className="h-9 text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="type" className="text-sm">Type *</Label>
                <Select
                  value={formData.type || "heliport"}
                  onValueChange={(value) => updateField("type", value)}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue>
                      <Badge variant="outline" className={cn(typeColors[formData.type || "heliport"], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                        {formData.type}
                      </Badge>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {['heliport', 'hospital', 'private', 'offshore'].map((type) => (
                      <SelectItem key={type} value={type}>
                        <Badge variant="outline" className={cn(typeColors[type], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                          {type}
                        </Badge>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="location" className="text-sm">Location Address</Label>
                <Input
                  id="location"
                  value={formData.location || ""}
                  onChange={(e) => updateField("location", e.target.value)}
                  placeholder="Address details"
                  className="h-9 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border p-3 space-y-3 bg-card shadow-sm">
            <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
              <Navigation className="h-4 w-4 text-primary" />
              Geographic Position
            </h3>
            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lat" className="text-sm font-semibold text-muted-foreground uppercase tracking-tighter">Latitude (N)</Label>
                <Input
                  id="lat"
                  type="number"
                  step="0.000001"
                  value={formData.coordinates?.lat ?? 37.5665}
                  onChange={(e) => updateField("coordinates.lat", e.target.value)}
                  className="h-9 text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lng" className="text-sm font-semibold text-muted-foreground uppercase tracking-tighter">Longitude (E)</Label>
                <Input
                  id="lng"
                  type="number"
                  step="0.000001"
                  value={formData.coordinates?.lng ?? 126.978}
                  onChange={(e) => updateField("coordinates.lng", e.target.value)}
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
                      <Button variant="secondary" size="sm" className="h-8 px-2 gap-1.5 shadow-md bg-background/90 backdrop-blur-sm border-border/50">
                        <Layers className="h-3.5 w-3.5" />
                        <span className="text-[10px] font-bold uppercase tracking-tight">Layers</span>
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
                          {currentStyle.id === style.id && <Check className="h-3.5 w-3.5 text-primary" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button 
                    variant={isClipMode ? "secondary" : "outline"} 
                    size="sm" 
                    onClick={() => setIsClipMode(!isClipMode)}
                    className={cn(
                      "h-8 px-2 gap-1.5 shadow-md backdrop-blur-sm border-border/50",
                      isClipMode ? "bg-primary text-primary-foreground border-primary" : "bg-background/90"
                    )}
                  >
                    <BoxSelect className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-tight">Clip Mode</span>
                  </Button>
                </div>
              )}

              {!mapError && (
                <div className="absolute top-2 left-2 z-10 bg-background/90 backdrop-blur-md px-2 py-1 rounded border shadow-sm flex items-center gap-1.5 pointer-events-none">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  <span className="text-[9px] font-bold uppercase tracking-tight">{currentStyle.label} View</span>
                </div>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground italic text-center">
              * Drag the marker or click the map to sync coordinates automatically.
            </p>
          </div>
        </form>
      </ScrollArea>

      {/* 3. Footer */}
      <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2 shadow-lg">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button 
          onClick={() => onSave(formData)} 
          disabled={isLoading}
          className="px-8"
        >
          {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Update Heliport
        </Button>
      </div>
    </div>
  );
}
