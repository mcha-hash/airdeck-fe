"use client";

import * as React from "react";
import mapboxgl, { type ExpressionSpecification } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import * as THREE from "three";
import {
  Layers,
  Check,
  LocateFixed,
  CloudSun,
  CloudRain,
  Wind,
  Maximize2,
  Minimize2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/components/layout/language-provider";
import type { MessageKey } from "@/lib/i18n";
import { useTheme } from "@/components/layout/theme-provider";
import {
  useHourlyWeather,
  useForecastGrid,
  useAipNotamFir,
  useNotamRoute,
  kstDateTime,
  WIND_LEVELS,
  type WindLevelId,
  type HourlyWeatherPoint,
  type AipNotam,
  type NotamRoutePoint,
} from "@/services/weather";
import { pickHourPoint, bearingDeg, windComponents } from "@/lib/weather-format";
import {
  buildNotamFeatures,
  buildNotamLabelFeatures,
  notamActiveWindow,
  parseAirspaceKey,
  NOTAM_WARN_COLOR,
  NOTAM_PROHIBITED_COLOR,
  NOTAM_PROHIBITED_COLOR_DARK,
  NOTAM_SERIES_LABEL_COLORS_DARK,
  NOTAM_LABEL_HALO_DARK,
  NOTAM_SERIES_FALLBACK_COLOR,
  SERIES_PRIORITY,
  seriesColor,
  pickSeries,
} from "@/lib/notam-geo";
import {
  decodeNotam,
  decodeSeries,
  NOTAM_FIELD_LABELS,
  NOTAM_SERIES_LEGEND,
} from "@/lib/notam-decode";
import { assessPoint } from "@/lib/flight-weather-impact";
import { localTimeToMinutes } from "@/lib/tz";
import {
  WindField,
  windToUV,
  windParticleColor,
  WIND_COLOR_BANDS,
  MS_TO_KT,
  type WindCell,
  type WindParticle,
} from "@/lib/wind-particles";
import {
  precipColor,
  PRECIP_COLOR_BANDS,
  PRECIP_MIN_MM,
  type PrecipCell,
} from "@/lib/precip";
import {
  RouteWeatherChip,
  RouteForecastTimeBar,
  WindColorLegend,
  PrecipColorLegend,
  FlightImpactCriteria,
  RouteMetarTaf,
  RouteNotam,
  RouteImpactMatrix,
  type MetarTafStation,
} from "./route-weather";

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
// 선택 전 기본 중심 (대한민국 인근)
const DEFAULT_CENTER: [number, number] = [127.5, 36.2];
// 노선 없이 열렸을 때의 기본 줌 (한반도 전역). initialZoom 으로 재정의 가능.
const DEFAULT_ZOOM = 5.5;
// 3D 튜브가 아크로 보이도록 카메라를 기울이는 각도. fitBounds/easeTo 가 pitch 를
// 명시하지 않으면 0(top-down)으로 리셋하므로 카메라 이동마다 이 값을 함께 지정한다.
const DEFAULT_PITCH = 40;
// 날씨 카드 기본 띄움 높이(px) — 마커 중심에서 카드 하단까지.
const CHIP_OFFSET_Y = 46;
// 카드 기본 가로 오프셋(px) — 마커 중심에서 오른쪽으로.
const CHIP_OFFSET_X = 30;
// 출발/도착/항로 식별 색 — 판정 상태색(정상=녹/주의=황/경고=적)과 겹치지 않도록
// primary(oklch 0.268 0.1265 270.34) 기준 낮은 채도(≤0.13) 인디고 원톤으로 통일.
// 채도를 0.12~0.13 이하로 억제해 비비드 바이올렛이 아닌 차분한 인디고로 읽히게 한다.
const DEP_COLOR = "#4458a1"; // 출발 — oklch(0.48 0.12 270), 중간 명도 인디고
const ARR_COLOR = "#212f75"; // 도착 — oklch(0.34 0.12 270), 진한 인디고(primary 근처)

// waypoints/heliports 패널과 동일한 스타일 세트.
const MAP_STYLES: { id: string; label: MessageKey; url: string }[] = [
  {
    id: "streets",
    label: "schedule.route-map.styleStreets",
    url: "mapbox://styles/mapbox/streets-v12",
  },
  {
    id: "satellite",
    label: "schedule.route-map.styleSatellite",
    url: "mapbox://styles/mapbox/satellite-streets-v12",
  },
  { id: "light", label: "schedule.route-map.styleLight", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "schedule.route-map.styleDark", url: "mapbox://styles/mapbox/dark-v11" },
];

// 앱 테마와 연동되는 기본 스타일 (라이트→light / 다크→dark).
const STYLE_LIGHT = MAP_STYLES.find((s) => s.id === "light") ?? MAP_STYLES[0];
const STYLE_DARK = MAP_STYLES.find((s) => s.id === "dark") ?? MAP_STYLES[0];

export interface RoutePoint {
  code: string;
  name?: string;
  lat: number;
  lon: number;
}

interface RouteMapProps {
  departure: RoutePoint | null;
  arrival: RoutePoint | null;
  /** 날씨 조회용 운항일 (YYYY-MM-DD). 없으면 날씨 버튼 비활성. */
  flightDate?: string;
  /** 출발 예정시각 "HH:mm" — 출발 지점 날씨를 이 시각으로 정렬. */
  etd?: string;
  /** 도착 예정시각 "HH:mm" — 도착 지점 날씨를 이 시각으로 정렬. */
  eta?: string;
  /**
   * 경유 웨이포인트 순서 배열 — 지정 시 dep→wp1→…→arr 을 GeoJSON LineString 폴리라인으로
   * 연결하고 각 웨이포인트에 소형 마커를 추가한다. 미지정 시 기존 동작(3D 아크만)과 동일.
   */
  waypoints?: RoutePoint[];
  /**
   * true 면 출발→도착 3D 아크(corridor)를 그리지 않고 모든 지점을 폴리라인으로만 연결한다.
   * (waypoints 유무와 무관하게 dep→…→arr 직선 경로. 군 허가 노선 등 단순 경로 표시용)
   */
  lineOnly?: boolean;
  /** 초기 지도 높이(px). 기본 452. 하단 핸들로 드래그 조절 가능. */
  initialHeight?: number;
  /**
   * true 면 루트 컨테이너 높이를 고정 px 대신 부모를 100% 채우도록 하고 하단 드래그
   * 리사이즈 핸들을 숨긴다. 미지정(false) 시 기존 동작(initialHeight px + 핸들) 그대로.
   */
  fill?: boolean;
  /**
   * 노선(출발·도착)이 없을 때의 초기 줌. 미지정 시 5.5(한반도 전역).
   * 노선이 있으면 fitBounds 가 우선하므로 무시된다.
   */
  initialZoom?: number;
  /** 초기 기울기(pitch, 도). 미지정 시 40. 0 이면 정사 뷰. */
  initialPitch?: number;
  /** NOTAM 공역 원 오버레이 초기 상태. 미지정 시 꺼진 채로 시작(기존 동작). */
  defaultNotamOn?: boolean;
  /** 운항 기상(칩 + 하단 패널) 초기 상태. 운항일·헬리포트가 없으면 무시된다. */
  defaultWeatherOpen?: boolean;
  /** 강수 히트맵 오버레이 초기 상태. 미지정 시 꺼진 채로 시작(기존 동작). */
  defaultRainOn?: boolean;
  /** 바람 파티클 오버레이 초기 상태. 미지정 시 꺼진 채로 시작(기존 동작). */
  defaultWindOn?: boolean;
  /**
   * NOTAM 공역 원으로 그릴 목록을 외부에서 주입한다. 지정 시 지도는 자체 fetch·시간
   * 필터를 하지 않고 이 배열만 그린다(호출부가 이미 필터링한 결과라는 전제).
   * 미지정 시 기존 동작 — FIR 전체를 받아 운항일 etd~eta 유효분만 그린다.
   * 매 렌더 새 배열을 넘기면 오버레이가 재생성되므로 호출부에서 메모이즈할 것.
   */
  notamItems?: AipNotam[];
  /** NOTAM 공역 원 클릭 시 호출. 지도 팝업은 그대로 뜬다. */
  onNotamSelect?: (payload: { location: string; notamIds: string[] }) => void;
  /**
   * 외부(목록)에서 확정 선택한 공역 key 목록 — 강조하고, 대상이 화면 밖이면 카메라를
   * 그쪽으로 옮긴다. key 는 `notamAirspaceKey()` 로 계산한다.
   * 매 렌더 새 배열이면 카메라가 계속 움직이므로 호출부에서 메모이즈할 것.
   */
  highlightKeys?: string[];
  /** 외부 임시 미리보기(목록 호버) — 있으면 이걸 강조한다. 카메라는 움직이지 않는다. */
  previewKeys?: string[];
  className?: string;
}

// 두 좌표 거리(m) — Haversine. 아크 정점 고도를 거리에 비례시키는 데 사용.
function distanceMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// heliports 지도와 동일한 마커 모양(흰 테두리 원 + 점선 링 + H 심볼). 색상으로 출발/도착 구분 +
// 출발=상단 ▲(이륙)/도착=하단 ▼(착륙) 흰색 쉐브론으로 모양 구별(색만 의존하지 않게).
const createRouteMarkerElement = (
  color: string,
  kind: "dep" | "arr",
): HTMLDivElement => {
  const el = document.createElement("div");
  el.style.cursor = "pointer";
  // 칩 오버레이(z-10) 위로 올려 연결 점선이 마커 뒤로 가도록(중심~가장자리 구간 가려짐).
  el.style.zIndex = "11";
  const chevron =
    kind === "dep"
      ? `<path d="M15 9 L20 5 L25 9" stroke="white" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />`
      : `<path d="M15 31 L20 35 L25 31" stroke="white" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />`;
  el.innerHTML = `
    <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18" fill="${color}" stroke="white" stroke-width="2.5" />
      <circle cx="20" cy="20" r="14" stroke="white" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8" />
      <path d="M14 14V26M26 14V26M14 20H26" stroke="white" stroke-width="4" stroke-linecap="round" />
      ${chevron}
    </svg>
  `;
  return el;
};

// three Object3D(그룹 포함) 의 모든 geometry/material 해제.
function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const c = child as THREE.Mesh;
    if (c.geometry) c.geometry.dispose();
    const mat = c.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) (mat as THREE.Material).dispose();
  });
}

// 진행방향(T)에 수직인 "수평 가로축 R + 세로축 U=R×T" 프레임으로 정사각 단면 튜브를 직접 생성.
// ExtrudeGeometry 의 Frenet 프레임은 곡률 따라 임의 회전(단면이 diamond 로 기울어짐)하는데,
// 이 방식은 R 을 항상 수평으로 고정 → 순항(수평) 구간에서 단면이 똑바로 선 정사각형이 된다.
function buildSquareTubeGeometry(
  points: THREE.Vector3[],
  r: number,
): THREE.BufferGeometry {
  const up = new THREE.Vector3(0, 1, 0);
  const n = points.length;
  const verts: number[] = [];
  const uvs: number[] = []; // u=길이방향(0→1, 흐름 애니메이션용), v=단면 둘레
  const T = new THREE.Vector3();
  const R = new THREE.Vector3();
  const U = new THREE.Vector3();
  const cornerR = [-1, 1, 1, -1];
  const cornerU = [-1, -1, 1, 1];
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    T.subVectors(next, prev).normalize();
    R.crossVectors(up, T);
    if (R.lengthSq() < 1e-8) R.set(1, 0, 0); // 접선이 수직이면 폴백
    R.normalize();
    U.crossVectors(T, R).normalize();
    const P = points[i];
    const uLen = i / (n - 1);
    for (let k = 0; k < 4; k++) {
      verts.push(
        P.x + R.x * r * cornerR[k] + U.x * r * cornerU[k],
        P.y + R.y * r * cornerR[k] + U.y * r * cornerU[k],
        P.z + R.z * r * cornerR[k] + U.z * r * cornerU[k],
      );
      uvs.push(uLen, k / 4);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const a0 = i * 4 + j;
      const a1 = i * 4 + ((j + 1) % 4);
      const b0 = (i + 1) * 4 + j;
      const b1 = (i + 1) * 4 + ((j + 1) % 4);
      indices.push(a0, b0, a1, a1, b0, b1);
    }
  }
  // 양끝 단면 캡.
  indices.push(0, 2, 1, 0, 3, 2);
  const last = (n - 1) * 4;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

// 출발→도착 흐름 애니메이션용 텍스처 — 밝은 머리 → 투명 꼬리(혜성)가 반복.
// repeat 만큼 길이방향으로 타일링하고, 매 프레임 offset 을 이동시켜 흐르게 한다.
function createFlowTexture(repeat: number, dark = false): THREE.CanvasTexture {
  const w = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = 1;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    if (dark) {
      // 다크 basemap 용 저채도 slate(회색빛 블루) — 비비드 블루는 유치하므로, 채도를 낮춘
      // 중성 slate 로 프로페셔널하게. 스타일가이드 다크 muted-foreground(oklch 0.7 0.015 240) 계열.
      // 명도는 충분히 높여 다크 배경에서 가독 확보. seamless(0.0==1.0) 유지.
      g.addColorStop(0.0, "rgba(232,236,243,1)"); // 밝은 머리(코어) — near-white slate
      g.addColorStop(0.06, "rgba(198,206,219,0.92)"); // 글로우 — slate-300
      g.addColorStop(0.28, "rgba(148,160,180,0.6)"); // 본체 — slate-400 회색빛 블루
      g.addColorStop(0.6, "rgba(100,112,134,0.2)"); // 꼬리 골 — slate-500
      g.addColorStop(0.9, "rgba(178,188,204,0.6)"); // 꼬리가 다음 머리로 차오름
      g.addColorStop(1.0, "rgba(232,236,243,1)"); // = 0.0 머리, 타일 경계 seamless
    } else {
      // primary 인디고 계열 — 비비드 보라가 아니라 저채도 인디고(블루 레닝, hue≈267).
      // 마커 인디고 팔레트(#4458a1 등)와 통일. 꼬리(1.0)=머리(0.0) 동일색으로 타일 seamless,
      // 중간 골(0.6)로 "이어지는 빛 흐름 + 밝은 크레스트". 머리는 near-white(살짝 푸른) 코어.
      g.addColorStop(0.0, "rgba(226,230,248,1)"); // 밝은 머리(코어) — near-white 인디고 틴트
      g.addColorStop(0.06, "rgba(124,142,212,0.95)"); // 글로우 — oklch≈0.65 0.11 267
      g.addColorStop(0.28, "rgba(74,92,165,0.55)"); // 본체 — 마커 DEP(#4458a1) 근처 인디고
      g.addColorStop(0.6, "rgba(44,58,120,0.16)"); // 꼬리 골 — 진한 인디고 baseline
      g.addColorStop(0.9, "rgba(104,122,190,0.6)"); // 꼬리가 다음 머리로 다시 차오름
      g.addColorStop(1.0, "rgba(226,230,248,1)"); // = 0.0 머리, 타일 경계 seamless
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeat, 1);
  return tex;
}

// 출발→도착을 잇는 3D 아크 튜브(정사각 단면) 메시 생성.
// three 좌표계: x=동(east m), y=상(altitude m), z=남(south m). 원점은 출발점(고도 0).
function buildTubeMesh(
  departure: RoutePoint,
  arrival: RoutePoint,
  dark = false,
): {
  object: THREE.Group;
  transform: { x: number; y: number; z: number; scale: number };
  flowTexture: THREE.CanvasTexture;
} {
  const origin = mapboxgl.MercatorCoordinate.fromLngLat(
    [departure.lon, departure.lat],
    0,
  );
  const scale = origin.meterInMercatorCoordinateUnits();
  const a: [number, number] = [departure.lon, departure.lat];
  const b: [number, number] = [arrival.lon, arrival.lat];
  // 헬리콥터 비행 프로파일(사다리꼴 고도): 수평+수직 이륙 → 순항고도 유지 → 수평+수직 하강.
  const dist = distanceMeters(a, b);
  const cruiseAlt = Math.min(Math.max(dist * 0.12, 1500), 14000);
  // 상승/하강은 거리 비율이 아니라 고정 거리(약 3km) 안에서 순항고도 확보.
  // 짧은 노선은 절반까지로 cap(상승·하강이 겹치지 않게).
  const climbFrac = Math.min(3000 / Math.max(dist, 1), 0.45);
  const climbEnd = climbFrac; // 0 ~ climbFrac 구간 상승
  const descentStart = 1 - climbFrac; // (1-climbFrac) ~ 1 구간 하강
  const altAt = (f: number): number => {
    if (f <= climbEnd) return cruiseAlt * (f / climbEnd);
    if (f >= descentStart) return cruiseAlt * ((1 - f) / (1 - descentStart));
    return cruiseAlt; // 순항: 고도 유지
  };
  const steps = 120;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const lng = a[0] + (b[0] - a[0]) * f;
    const lat = a[1] + (b[1] - a[1]) * f;
    const alt = altAt(f);
    const m = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], alt);
    pts.push(
      new THREE.Vector3(
        (m.x - origin.x) / scale, // east m
        alt, // up m
        (m.y - origin.y) / scale, // south m
      ),
    );
  }
  // centripetal Catmull-Rom — 사다리꼴 코너를 과도한 overshoot 없이 부드럽게 연결.
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  // 정사각 단면 반치수(m) — 순항고도 비례.
  const r = Math.min(Math.max(cruiseAlt * 0.04, 60), 800);
  // 곡선을 촘촘히 샘플 후, 수평축 고정 프레임으로 정사각 튜브 생성(단면 회전 방지).
  const samples = curve.getPoints(200);
  const geometry = buildSquareTubeGeometry(samples, r);
  // 출발→도착 흐름 텍스처 — 거리에 비례한 수의 혜성이 길이방향으로 흐른다.
  const repeat = Math.min(Math.max(Math.round(dist / 3000), 5), 40);
  const flowTexture = createFlowTexture(repeat, dark);
  const material = new THREE.MeshBasicMaterial({
    map: flowTexture,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  // 가장자리(사각 단면 모서리) 강조 — EdgesGeometry(코너만) + 밝은 라인.
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 30),
    // 라이트: 연한 인디고(oklch≈0.74 0.08 267). 다크: 저채도 slate(회색빛, flow 본체와 통일).
    new THREE.LineBasicMaterial({ color: dark ? 0xc4ccd8 : 0x9fb0e0 }),
  );
  const object = new THREE.Group();
  object.add(mesh);
  object.add(edges);
  return {
    object,
    transform: { x: origin.x, y: origin.y, z: origin.z, scale },
    flowTexture,
  };
}

/**
 * 출발·도착 헬리포트 좌표로 마커 2개 + 3D 아크 튜브(three.js 커스텀 레이어)를 그리는 지도.
 * heliports/waypoints 패널과 동일하게 mapbox-gl + NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN 사용,
 * Layers 스타일 전환 컨트롤러·앱 테마 연동. Mapbox 로고는 .route-map-mapbox 스코프 CSS 로 숨김.
 */
// 웨이포인트 폴리라인 색 — primary 인디고 계열 저채도(기존 DEP/ARR 색과 동일 팔레트).
const WP_LINE_COLOR = "#6174b8"; // oklch≈0.55 0.11 267, DEP/ARR 중간 명도
const WP_MARKER_COLOR = "#4458a1"; // DEP_COLOR 재사용

// 웨이포인트 소형 마커 (번호 표시 원형).
function createWaypointMarkerElement(seq: number): HTMLDivElement {
  const el = document.createElement("div");
  el.style.zIndex = "10";
  el.innerHTML = `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="${WP_MARKER_COLOR}" stroke="white" stroke-width="2"/>
      <text x="12" y="16" text-anchor="middle" font-size="10" font-family="monospace" font-weight="bold" fill="white">${seq}</text>
    </svg>
  `;
  return el;
}

export function RouteMap({
  departure,
  arrival,
  flightDate,
  etd,
  eta,
  waypoints,
  lineOnly = false,
  initialHeight = 452,
  fill = false,
  initialZoom = DEFAULT_ZOOM,
  initialPitch = DEFAULT_PITCH,
  defaultNotamOn = false,
  defaultWeatherOpen = false,
  defaultRainOn = false,
  defaultWindOn = false,
  notamItems,
  onNotamSelect,
  highlightKeys,
  previewKeys,
  className,
}: RouteMapProps) {
  const { t, lang } = useLanguage();
  const { theme } = useTheme();
  const initialStyleRef = React.useRef(
    theme === "dark" ? STYLE_DARK : STYLE_LIGHT,
  );
  const appliedThemeRef = React.useRef(theme);
  // 지도 생성 시점에만 쓰는 값 — 이후 prop 이 바뀌어도 지도를 다시 만들지 않는다
  // (initialStyleRef 와 같은 이유). 리셋 버튼은 현재 prop 값을 그대로 쓴다.
  const initialViewRef = React.useRef({ zoom: initialZoom, pitch: initialPitch });

  const [mapContainer, setMapContainer] = React.useState<HTMLDivElement | null>(
    null,
  );
  // 전체화면 토글 대상(루트 컨테이너) + 현재 전체화면 여부.
  // rootEl state — 렌더 중 ref.current 접근 금지(react-compiler 에러) 해소.
  // ref callback 으로 DOM 노드를 state 에 동기화, ref 는 effect/핸들러 전용.
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [rootEl, setRootEl] = React.useState<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const mapRef = React.useRef<mapboxgl.Map | null>(null);
  const depMarkerRef = React.useRef<mapboxgl.Marker | null>(null);
  const arrMarkerRef = React.useRef<mapboxgl.Marker | null>(null);
  // 웨이포인트 마커 배열 — waypoints prop 변경 시 이전 마커를 정리하고 재생성.
  const wpMarkersRef = React.useRef<mapboxgl.Marker[]>([]);
  const [mapError, setMapError] = React.useState<MessageKey | null>(null);
  const [currentStyle, setCurrentStyle] = React.useState(
    theme === "dark" ? STYLE_DARK : STYLE_LIGHT,
  );
  // style.load 마다 증가 — setStyle 시 커스텀 레이어가 소실되므로 재적용 트리거.
  const [styleNonce, setStyleNonce] = React.useState(0);
  // 사용자가 하단 핸들로 조절하는 지도 높이(px). 기본값은 initialHeight prop.
  const [height, setHeight] = React.useState(initialHeight);
  // 우측 하단 표시용 현재 카메라 zoom / pitch(각도).
  const [view, setView] = React.useState({
    zoom: initialZoom,
    pitch: initialPitch,
  });
  // 날씨 오버레이(칩 + 하단 패널) 토글. 열기 전에는 Open-Meteo fetch 안 함.
  // 초기 열림은 canWeather 와 같은 조건으로 걸러야 한다 — 토글 버튼이 disabled 인데
  // 패널만 열려 있는 상태를 만들지 않기 위함.
  const [weatherOpen, setWeatherOpen] = React.useState(
    defaultWeatherOpen && !!flightDate && (!!departure || !!arrival),
  );
  // 면(field) 오버레이 토글 — 강수 히트맵 / 바람 파티클 (둘 다 Open-Meteo 예보 격자).
  const [rainOn, setRainOn] = React.useState(defaultRainOn);
  const [windOn, setWindOn] = React.useState(defaultWindOn);
  // NOTAM 공역 원 오버레이 토글 (AIP 수집 NOTAM Q라인 좌표 → 지도 원). 켤 때만 fetch.
  const [notamOn, setNotamOn] = React.useState(defaultNotamOn);
  // 범례 체크박스로 끈 NOTAM 시리즈 — 기본은 비어 있음(전 시리즈 표시).
  const [hiddenSeries, setHiddenSeries] = React.useState<Set<string>>(
    () => new Set(),
  );
  const toggleSeries = (code: string, checked: boolean) =>
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (checked) next.delete(code);
      else next.add(code);
      return next;
    });
  // 실제로 그려진 공역 수 — 0이면 "표시할 공역 없음" 을 알린다(강수의 noPrecipInView 와 같은 성격).
  // null = 아직 계산 전. 0 과 구분해야 지도 마운트 직후 문구가 잘못 번쩍이지 않는다.
  const [notamDrawnCount, setNotamDrawnCount] = React.useState<number | null>(null);
  // 현재 강조 중인 NOTAM 공역 — 팝업이 가리키는 원을 굵게 표시한다.
  // owner: 강조를 켠 팝업(다른 원을 연달아 클릭할 때 close 순서 경합 방지용).
  // keys: 강조 대상 공역 key. 테마 전환으로 레이어가 재생성돼도 여기서 복원한다.
  const notamHlRef = React.useRef<{
    owner: mapboxgl.Popup | null;
    keys: string[];
  }>({ owner: null, keys: [] });
  // 외부(목록) 확정 선택 — 팝업이 닫힐 때 여기로 되돌아간다(선택이 팝업보다 오래 산다).
  const externalHlRef = React.useRef<string[]>([]);
  // 면 오버레이가 보여주는 예보 시각(0~23h, 로컬). null = ETD 기본값을 따름.
  const [displayHour, setDisplayHour] = React.useState<number | null>(null);
  // 바람 고도 레벨 (지상 10m ~ 700hPa).
  const [windLevel, setWindLevel] = React.useState<WindLevelId>("agl10");
  // 격자를 받을 현재 화면 bbox (0.5° 양자화, moveend 디바운스로 갱신).
  const [windViewBbox, setWindViewBbox] = React.useState<
    [number, number, number, number] | null
  >(null);
  const windCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const rainCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  // 바람 벡터장 — windCells 변경(강수 토글·시각 스크럽 등)을 애니메이션 재시작 없이
  // 반영하기 위해 ref 로 보관. 파티클 effect 는 이 ref 만 읽는다.
  const windFieldRef = React.useRef<WindField | null>(null);
  // 칩의 화면 픽셀 좌표 — render 중 mapRef 접근 금지 규칙 때문에 effect 에서 project 후 보관.
  const [chipXY, setChipXY] = React.useState<{
    dep: { x: number; y: number } | null;
    arr: { x: number; y: number } | null;
    mid: { x: number; y: number } | null;
  }>({ dep: null, arr: null, mid: null });
  // 날씨 카드 수동 드래그 오프셋(마커 기준 px) — 카드가 겹칠 때 사용자가 옮길 수 있게.
  const [chipDrag, setChipDrag] = React.useState<{
    dep: { x: number; y: number };
    arr: { x: number; y: number };
    mid: { x: number; y: number };
  }>({ dep: { x: 0, y: 0 }, arr: { x: 0, y: 0 }, mid: { x: 0, y: 0 } });
  const chipDragRef = React.useRef<{
    key: "dep" | "arr" | "mid";
    sx: number;
    sy: number;
    bx: number;
    by: number;
  } | null>(null);

  // ── 날씨 (Open-Meteo 시간별, lazy: weatherOpen 시에만) ──────────────────────
  const date = flightDate ?? "";
  const depWxQuery = useHourlyWeather(
    departure?.lat ?? 0,
    departure?.lon ?? 0,
    date,
    weatherOpen && !!departure && !!date,
  );
  const arrWxQuery = useHourlyWeather(
    arrival?.lat ?? 0,
    arrival?.lon ?? 0,
    date,
    weatherOpen && !!arrival && !!date,
  );
  // 항로(enroute) — 노선 중점. 출발·도착 둘 다 있을 때만. 시각은 ETD(없으면 ETA) 기준.
  const midPoint: RoutePoint | null =
    departure && arrival
      ? {
          code: "ENR",
          lat: (departure.lat + arrival.lat) / 2,
          lon: (departure.lon + arrival.lon) / 2,
        }
      : null;
  const midWxQuery = useHourlyWeather(
    midPoint?.lat ?? 0,
    midPoint?.lon ?? 0,
    date,
    weatherOpen && !!midPoint && !!date,
  );
  // ETD/ETA 시각에 가장 가까운 시간별 포인트 (칩이 표시하는 기준 시각).
  const depWxPoint = pickHourPoint(depWxQuery.data?.points ?? [], etd);
  const arrWxPoint = pickHourPoint(arrWxQuery.data?.points ?? [], eta);
  // 항로(ENR)는 ETD~ETA 의 중간 시각 기준 (둘 다 있을 때 평균, 아니면 있는 쪽).
  const midTime = (() => {
    const a = etd ? localTimeToMinutes(etd) : undefined;
    const b = eta ? localTimeToMinutes(eta) : undefined;
    if (a != null && b != null) {
      const m = Math.round((a + b) / 2);
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    }
    return etd ?? eta;
  })();
  const midWxPoint = pickHourPoint(midWxQuery.data?.points ?? [], midTime);
  const routeBearing =
    departure && arrival ? bearingDeg(departure, arrival) : null;
  const canWeather = !!date && (!!departure || !!arrival);
  // METAR/TAF 원문 병기 대상 — 출발/도착 지점(코드 중복 제거). 항로 중점(ENR)은 ICAO 없어 제외.
  const metarTafStations: MetarTafStation[] = [
    departure && { code: departure.code, label: t("schedule.route-map.dep") },
    arrival && { code: arrival.code, label: t("schedule.route-map.arr") },
  ].filter(
    (s, i, arr): s is MetarTafStation =>
      !!s && arr.findIndex((x) => x && x.code === s.code) === i,
  );
  // 지점 종합 판정 — 주의/경고일 때만 마커 카드 노출(정상은 좌하단 매트릭스에만).
  const overallOf = (p: HourlyWeatherPoint | null) =>
    p
      ? assessPoint({
          windSpeed: p.windSpeed,
          windGust: p.windGust,
          precip: p.precipitation,
          temp: p.temperature,
          crosswind:
            routeBearing != null
              ? windComponents(p.windDirection, p.windSpeed, routeBearing)
                  .crosswind
              : null,
        }).overall
      : "ok";

  // 밝은 basemap(light/streets) 여부 — 약풍 파티클·레전드를 진한 색으로 전환해 가시성 확보.
  // 앱 테마가 아니라 실제 지도 스타일 기준(Layers 로 따로 바꿀 수 있으므로).
  const lightBasemap =
    currentStyle.id === "light" || currentStyle.id === "streets";

  // ── 면 오버레이 (Open-Meteo 격자: 바람+강수, windOn/rainOn 시 현재 화면 bbox 조회) ──
  const gridActive = windOn || rainOn;
  const hourOf = (hhmm?: string): number | null => {
    const m = hhmm ? /^(\d{2}):/.exec(hhmm) : null;
    return m ? Number.parseInt(m[1], 10) : null;
  };
  const defaultHour = hourOf(etd) ?? hourOf(eta) ?? 12;
  const displayHourEff = displayHour ?? defaultHour;
  // 줌에 따라 격자수(N×N) 가변. Open-Meteo 무료 한도(좌표 수로 비용 가중)를
  // 고려해 최대 7×7=49 로 제한(과도하면 429). 화면 넓을수록 촘촘히.
  const gridN = (() => {
    if (!windViewBbox) return 5;
    const span = Math.max(
      windViewBbox[2] - windViewBbox[0],
      windViewBbox[3] - windViewBbox[1],
    );
    if (span <= 1.5) return 5;
    if (span <= 4) return 6;
    return 7;
  })();
  // 바람+강수를 한 격자 요청으로 (둘 다 켜지면 호출 1회).
  const forecastGridQuery = useForecastGrid(
    windViewBbox,
    date,
    windOn ? windLevel : null,
    rainOn,
    gridN,
    gridActive && !!windViewBbox,
  );
  // NOTAM 공역 원 — FIR(RKRR) 수집 NOTAM. notamOn 만으로 fetch (Flight Weather 와 무관).
  // notamItems 주입 시엔 호출부가 이미 목록을 갖고 있으므로 자체 fetch 를 하지 않는다.
  // 경로 저촉 조회용 지점 — 출발 → 경유 → 도착 순. 중간 지점은 시각이 없어 date 만으로
  // 판정된다(BE 명세). A안: 이 지도는 레그 1개만 그리므로 trip 전체가 아니라 이 레그만 보낸다.
  const notamRoutePoints: NotamRoutePoint[] = [];
  if (departure) {
    notamRoutePoints.push({
      code: departure.code,
      latitude: departure.lat,
      longitude: departure.lon,
      takeoffTime: kstDateTime(date, etd),
    });
  }
  for (const wp of waypoints ?? []) {
    notamRoutePoints.push({
      code: wp.code,
      latitude: wp.lat,
      longitude: wp.lon,
    });
  }
  if (arrival) {
    notamRoutePoints.push({
      code: arrival.code,
      latitude: arrival.lat,
      longitude: arrival.lon,
      landingTime: kstDateTime(date, eta),
    });
  }
  // 좌표·운항일이 갖춰지면 경로 저촉 조회를 쓴다(회랑 밖은 응답에 없음).
  const canNotamRoute = notamRoutePoints.length >= 2 && !!date;
  const notamRouteQuery = useNotamRoute(
    date,
    notamRoutePoints,
    notamOn && !notamItems && canNotamRoute,
  );
  // 좌표·운항일이 없어(신규 폼 등) 경로 조회를 못 하면 FIR 전체로 폴백 — 구 동작.
  const aipNotamQuery = useAipNotamFir(
    "RKRR",
    notamOn && !notamItems && !canNotamRoute,
  );
  // 오버레이가 그릴 원본 목록 — 주입분 → 경로 저촉 → FIR 폴백 순.
  // 팝업의 원문(fullText) 역참조도 이걸 쓴다.
  const notamSource =
    notamItems ?? (canNotamRoute ? notamRouteQuery.data : aipNotamQuery.data);
  // 상단 sweep 바·범례 로딩 표시는 실제로 도는 쪽을 따른다.
  const notamFetching = canNotamRoute
    ? notamRouteQuery.isFetching
    : aipNotamQuery.isFetching;
  const notamError = canNotamRoute
    ? notamRouteQuery.isError
    : aipNotamQuery.isError;
  // 클릭 콜백은 ref 로 잡아 오버레이 effect 의존성에서 뺀다. 호출부가 인라인 함수를
  // 넘겨도 매 렌더 레이어가 재생성되지 않게 한다(dev 는 React Compiler 미적용).
  const onNotamSelectRef = React.useRef(onNotamSelect);
  React.useEffect(() => {
    onNotamSelectRef.current = onNotamSelect;
  });
  // 선택 시각의 격자 셀 → 바람 (u,v). (off 면 speed 빈 배열 → 0, wind effect 가 게이팅)
  const windCells: WindCell[] = (forecastGridQuery.data?.cells ?? []).map((c) => {
    const { u, v } = windToUV(
      c.speed[displayHourEff] ?? 0,
      c.dir[displayHourEff] ?? 0,
    );
    return { lat: c.lat, lon: c.lon, u, v };
  });
  // 선택 시각의 격자 셀 → 강수 (mm). (off 면 precip 빈 배열 → 0, rain effect 가 게이팅)
  const precipCells: PrecipCell[] = (forecastGridQuery.data?.cells ?? []).map(
    (c) => ({ lat: c.lat, lon: c.lon, mm: c.precip[displayHourEff] ?? 0 }),
  );
  // 격자는 받았는데 임계값 이상인 셀이 없는 상태 — 화면에 아무것도 안 그려진다.
  // (로딩·실패와 구분해야 하므로 성공 응답 + 셀 존재를 함께 본다)
  // 갱신 중에는 직전 격자가 남아 있으므로(keepPreviousData) 판정을 보류한다.
  const noPrecipInView =
    rainOn &&
    forecastGridQuery.isSuccess &&
    !forecastGridQuery.isFetching &&
    precipCells.length > 0 &&
    precipCells.every((c) => c.mm < PRECIP_MIN_MM);
  // 오버레이 3종(바람·강수·NOTAM)의 공통 로딩 신호. 셋 다 직전 데이터를 남긴 채
  // 재조회하므로 갱신 여부를 화면만 봐선 알 수 없다 → 지도 상단 sweep 바로 알린다.
  const overlayFetching =
    ((rainOn || windOn) && forecastGridQuery.isFetching) ||
    (notamOn && notamFetching);

  // three.js 커스텀 레이어 리소스.
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = React.useRef<THREE.Scene | null>(null);
  const cameraRef = React.useRef<THREE.Camera | null>(null);
  const groupRef = React.useRef<THREE.Group | null>(null);
  const transformRef = React.useRef<{
    x: number;
    y: number;
    z: number;
    scale: number;
  } | null>(null);
  // 마지막으로 메시·뷰를 갱신한 경로 키 — 동일 경로의 불필요한 fitBounds(뷰 리셋) 방지.
  const routeKeyRef = React.useRef<string>("");
  // 흐름 애니메이션용 텍스처 + rAF 핸들.
  const flowTexRef = React.useRef<THREE.CanvasTexture | null>(null);
  const rafRef = React.useRef<number | null>(null);

  // ── 지도 init (컨테이너 mount 당 1회) ──────────────────────────────────────
  React.useEffect(() => {
    if (!mapContainer || mapRef.current) return;
    if (!MAPBOX_ACCESS_TOKEN) {
      setMapError("schedule.route-map.mapboxTokenMissing");
      return;
    }

    let map: mapboxgl.Map;
    try {
      mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;
      map = new mapboxgl.Map({
        container: mapContainer,
        style: initialStyleRef.current.url,
        center: DEFAULT_CENTER,
        zoom: initialViewRef.current.zoom,
        pitch: initialViewRef.current.pitch,
        // mapbox v3 는 낮은 줌에서 globe 투영을 쓰는데, three.js 튜브는 Mercator 좌표
        // 수학으로 위치를 잡으므로 globe 구간(낮은 줌)에서 좌표가 어긋나 사라진다.
        // mercator 로 고정해 모든 줌에서 커스텀 레이어 위치를 일관되게 유지.
        projection: "mercator",
        attributionControl: false,
      });
    } catch (err) {
      console.error("RouteMap init error", err);
      setMapError("schedule.route-map.failedToLoadMap");
      return;
    }

    mapRef.current = map;
    map.on("style.load", () => {
      // setStyle(테마/Layers 전환) 가 투영을 globe 로 되돌릴 수 있어 매번 재확인.
      map.setProjection({ name: "mercator" });
      map.resize();
      setStyleNonce((n) => n + 1);
    });
    // 카메라 이동(pan/zoom/pitch) 시 우측 하단 표시값 갱신.
    map.on("move", () => setView({ zoom: map.getZoom(), pitch: map.getPitch() }));

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(mapContainer);
    const resizeTimer = window.setTimeout(() => map.resize(), 300);

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      depMarkerRef.current?.remove();
      arrMarkerRef.current?.remove();
      depMarkerRef.current = null;
      arrMarkerRef.current = null;
      wpMarkersRef.current.forEach((m) => m.remove());
      wpMarkersRef.current = [];
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      flowTexRef.current?.dispose();
      flowTexRef.current = null;
      if (groupRef.current) {
        sceneRef.current?.remove(groupRef.current);
        disposeObject3D(groupRef.current);
        groupRef.current = null;
      }
      rendererRef.current?.dispose();
      rendererRef.current = null;
      map.remove();
      mapRef.current = null;
      setStyleNonce(0);
    };
  }, [mapContainer]);

  // ── 선택 변경 / style.load 시: 커스텀 레이어 보장 + 튜브/마커/bounds 갱신 ──
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || styleNonce === 0) return;

    // 3D 빌딩: streets-v12 등은 내장 "building-extrusion" 레이어(zoom 15 + extrude=true 만)가
    // 실제로 보이는 건물이라, 커스텀 레이어만 손대면 효과가 없다. 내장 레이어가 있으면
    // 직접 zoom 하한을 13 으로 낮추고 filter 를 풀어 height 없는 footprint 도 추정 높이로 돌출.
    // 내장이 없는 스타일(light/dark 등)은 composite 로 커스텀 레이어를 추가한다.
    if (map.getLayer("building-extrusion")) {
      map.setLayerZoomRange("building-extrusion", 13, 24);
      map.setFilter("building-extrusion", null);
      map.setPaintProperty("building-extrusion", "fill-extrusion-height", [
        "coalesce",
        ["get", "height"],
        8,
      ]);
      map.setPaintProperty("building-extrusion", "fill-extrusion-base", [
        "coalesce",
        ["get", "min_height"],
        0,
      ]);
    } else if (map.getSource("composite") && !map.getLayer("3d-buildings")) {
      map.addLayer({
        id: "3d-buildings",
        source: "composite",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 13,
        paint: {
          "fill-extrusion-color": "#aaa",
          "fill-extrusion-height": ["coalesce", ["get", "height"], 8],
          "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
          "fill-extrusion-opacity": 0.6,
        },
      });
    }

    // three.js 커스텀 3D 레이어 (setStyle 시 소실 → 재추가).
    if (!map.getLayer("route-3d")) {
      map.addLayer({
        id: "route-3d",
        type: "custom",
        renderingMode: "3d",
        onAdd(m, gl) {
          cameraRef.current = new THREE.Camera();
          sceneRef.current = new THREE.Scene();
          const renderer = new THREE.WebGLRenderer({
            canvas: m.getCanvas(),
            context: gl,
            antialias: true,
          });
          renderer.autoClear = false;
          rendererRef.current = renderer;
          if (groupRef.current) sceneRef.current.add(groupRef.current);
        },
        // setStyle(테마/Layers 전환) 으로 레이어가 제거될 때 호출. onRemove 가 없으면
        // 직후 재추가(onAdd)가 rendererRef 를 새 WebGLRenderer 로 덮어써 이전 renderer 가
        // dispose 없이 누수된다(셰이더 프로그램·GPU 버퍼). 여기서 정리.
        // groupRef 는 onAdd 가 새 scene 에 재투입하므로 건드리지 않는다.
        onRemove() {
          rendererRef.current?.dispose();
          rendererRef.current = null;
          sceneRef.current = null;
          cameraRef.current = null;
        },
        render(_gl, matrix) {
          const t = transformRef.current;
          const scene = sceneRef.current;
          const camera = cameraRef.current;
          const renderer = rendererRef.current;
          if (!t || !scene || !camera || !renderer) return;
          const l = new THREE.Matrix4()
            .makeTranslation(t.x, t.y, t.z)
            .scale(new THREE.Vector3(t.scale, -t.scale, t.scale))
            .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
          camera.projectionMatrix = new THREE.Matrix4()
            .fromArray(matrix as number[])
            .multiply(l);
          renderer.resetState();
          renderer.render(scene, camera);
        },
      });
      map.triggerRepaint();
    }

    // ── 웨이포인트/직선 폴리라인 (GeoJSON) ────────────────────────────────────
    // setStyle(테마·Layers 전환) 시 source/layer 가 소실되므로 routeKey 가드보다 위에서
    // styleNonce 마다 재적용한다(가드 아래면 좌표 동일 시 재추가 안 돼 선이 사라지는 버그).
    if (map.getLayer("wp-line-layer")) map.removeLayer("wp-line-layer");
    if (map.getSource("wp-line-source")) map.removeSource("wp-line-source");
    {
      const wpsLine = waypoints ?? [];
      // lineOnly: waypoints 유무 무관 dep→arr 직선. 아니면 waypoints 있을 때만 dep→wp→arr.
      if (departure && arrival && (lineOnly || wpsLine.length > 0)) {
        const lineCoords: [number, number][] = [
          [departure.lon, departure.lat],
          ...wpsLine.map((w): [number, number] => [w.lon, w.lat]),
          [arrival.lon, arrival.lat],
        ];
        map.addSource("wp-line-source", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates: lineCoords },
          },
        });
        map.addLayer({
          id: "wp-line-layer",
          type: "line",
          source: "wp-line-source",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": WP_LINE_COLOR,
            "line-width": 2.5,
            "line-dasharray": [3, 2],
            "line-opacity": 0.85,
          },
        });
      }
    }

    // 실제 경로(좌표)가 바뀔 때만 메시·마커·뷰 갱신 — 부모 리렌더로 prop 참조만
    // 바뀌는 경우엔 건너뛰어 사용자 인터랙션(팬/줌/틸트) 뷰가 리셋되지 않게 한다.
    const keyOf = (p: RoutePoint | null) =>
      p ? `${p.lon.toFixed(6)},${p.lat.toFixed(6)}` : "";
    const wpKey = (waypoints ?? []).map((w) => `${w.code}:${w.lon.toFixed(6)},${w.lat.toFixed(6)}`).join(";");
    // 맵 명도(L/D)도 키에 포함 — 스타일 전환 시 corridor 색이 재빌드되도록.
    const routeKey = `${keyOf(departure)}|${keyOf(arrival)}|${wpKey}|${lightBasemap ? "L" : "D"}`;
    if (routeKey === routeKeyRef.current) return;
    routeKeyRef.current = routeKey;

    // 기존 애니메이션·텍스처·튜브 정리.
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    flowTexRef.current?.dispose();
    flowTexRef.current = null;
    if (groupRef.current) {
      sceneRef.current?.remove(groupRef.current);
      disposeObject3D(groupRef.current);
      groupRef.current = null;
    }
    if (departure && arrival && !lineOnly) {
      const { object, transform, flowTexture } = buildTubeMesh(
        departure,
        arrival,
        !lightBasemap,
      );
      transformRef.current = transform;
      groupRef.current = object;
      flowTexRef.current = flowTexture;
      sceneRef.current?.add(object);
      // 출발→도착 방향으로 흐르는 애니메이션 — 매 프레임 텍스처 offset 이동 + repaint.
      const animate = () => {
        const tex = flowTexRef.current;
        const m = mapRef.current;
        if (!tex || !m) return;
        tex.offset.x -= 0.006; // 음수 = 출발→도착 방향
        m.triggerRepaint();
        rafRef.current = requestAnimationFrame(animate);
      };
      rafRef.current = requestAnimationFrame(animate);
    } else {
      transformRef.current = null;
    }
    map.triggerRepaint();

    // 마커.
    // HTML 특수문자 이스케이프 — code/name 을 setHTML 에 직접 삽입할 때 XSS 방지.
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const upsertMarker = (
      ref: React.MutableRefObject<mapboxgl.Marker | null>,
      point: RoutePoint | null,
      color: string,
      kind: "dep" | "arr",
    ) => {
      if (!point) {
        ref.current?.remove();
        ref.current = null;
        return;
      }
      const nameHtml = point.name
        ? `<span class="route-popup-name">${esc(point.name)}</span>`
        : "";
      const popup = new mapboxgl.Popup({
        offset: 24,
        closeButton: false,
        className: "route-popup",
      }).setHTML(
        `<span class="route-popup-code">${esc(point.code)}</span>${nameHtml}`,
      );
      if (!ref.current) {
        ref.current = new mapboxgl.Marker({
          element: createRouteMarkerElement(color, kind),
        })
          .setLngLat([point.lon, point.lat])
          .setPopup(popup)
          .addTo(map);
      } else {
        ref.current.setLngLat([point.lon, point.lat]).setPopup(popup);
      }
    };
    upsertMarker(depMarkerRef, departure, DEP_COLOR, "dep");
    upsertMarker(arrMarkerRef, arrival, ARR_COLOR, "arr");

    // ── 웨이포인트 마커 (번호) ──────────────────────────────────────────────
    // Marker(DOM 오버레이)는 setStyle 에도 유지되므로 좌표 변경 시(가드 통과)에만 재생성.
    // 폴리라인 source/layer 는 위(가드 밖)에서 styleNonce 마다 재적용한다.
    wpMarkersRef.current.forEach((m) => m.remove());
    wpMarkersRef.current = [];
    const wps = waypoints ?? [];
    wps.forEach((wp, idx) => {
      const popup = new mapboxgl.Popup({
        offset: 14,
        closeButton: false,
        className: "route-popup",
      }).setHTML(
        `<span class="route-popup-code">${esc(wp.code)}</span>${wp.name ? `<span class="route-popup-name">${esc(wp.name)}</span>` : ""}`,
      );
      const marker = new mapboxgl.Marker({ element: createWaypointMarkerElement(idx + 1) })
        .setLngLat([wp.lon, wp.lat])
        .setPopup(popup)
        .addTo(map);
      wpMarkersRef.current.push(marker);
    });

    // bounds — dep/arr + waypoints 모두 포함.
    const pts = [departure, arrival].filter((p): p is RoutePoint => p !== null);
    const allPts: RoutePoint[] = [...pts, ...wps];
    if (allPts.length >= 2) {
      const bounds = new mapboxgl.LngLatBounds();
      allPts.forEach((p) => bounds.extend([p.lon, p.lat]));
      map.fitBounds(bounds, {
        padding: 64,
        maxZoom: 11,
        duration: 600,
        pitch: DEFAULT_PITCH, // fitBounds 기본값은 pitch 0 → 명시해 기울기 유지
      });
    } else if (allPts.length === 1) {
      map.easeTo({
        center: [allPts[0].lon, allPts[0].lat],
        zoom: 11,
        duration: 600,
        pitch: DEFAULT_PITCH,
      });
    }
  }, [departure, arrival, waypoints, lineOnly, styleNonce, lightBasemap]);

  // ── NOTAM 공역 원 오버레이 (GeoJSON fill+line) ────────────────────────────────
  // AIP 수집 NOTAM Q라인 좌표 → 원 폴리곤. setStyle 시 소실되므로 styleNonce 마다 재적용.
  // 토글 즉시 전 공역을 그린다 — 유효(active)분만 남기면 원이 30개 이하라 bbox·minzoom
  // 으로 추가로 숨길 이유가 없다. mapbox 가 화면 밖 지오메트리는 알아서 컬링한다.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || styleNonce === 0) return;

    const removeNotamLayers = () => {
      // 언마운트 시 지도 파괴 effect(선언 1번째) cleanup 이 먼저 돌아 map.remove() 가
      // 끝난 뒤 이 cleanup 이 실행된다. 그때 map.style 은 undefined 라 getLayer 가
      // style.getOwnLayer 접근에서 throw 한다. map 을 지역 변수로 캡처해 두므로
      // mapRef.current = null 로도 걸러지지 않아 여기서 직접 생존 여부를 본다.
      if (!mapRef.current || !map.style) return;
      if (map.getLayer("notam-hl-line")) map.removeLayer("notam-hl-line");
      if (map.getLayer("notam-hl-fill")) map.removeLayer("notam-hl-fill");
      if (map.getLayer("notam-line-lowalt")) map.removeLayer("notam-line-lowalt");
      if (map.getLayer("notam-line")) map.removeLayer("notam-line");
      if (map.getLayer("notam-fill")) map.removeLayer("notam-fill");
      if (map.getSource("notam-src")) map.removeSource("notam-src");
      if (map.getLayer("notam-label-cluster"))
        map.removeLayer("notam-label-cluster");
      if (map.getLayer("notam-label")) map.removeLayer("notam-label");
      if (map.getSource("notam-label-src")) map.removeSource("notam-label-src");
    };
    removeNotamLayers();

    if (!notamOn) return;
    // 운항일 etd~eta 구간에 유효(active)한 NOTAM 만 — 만료·미래분 제외.
    // 주입분(notamItems)은 호출부가, 경로 저촉 조회분은 BE 판정 ②(시각 겹침)가 이미
    // 걸러 왔으므로 시간 필터를 이중으로 걸지 않는다. FIR 폴백일 때만 FE 가 거른다.
    const notamWin =
      notamItems || canNotamRoute ? null : notamActiveWindow(date, etd, eta);
    // bbox 필터 없음 — 토글 즉시 전 공역을 그린다. 화면 bbox 로 거르면 지도를 한 번
    // 움직여 bbox 가 갱신될 때까지 원이 안 보였다. 유효분 기준 원 30개 이하라 부담 없음.
    const visibleNotams = (notamSource ?? []).filter(
      (n) => !hiddenSeries.has((n.series ?? "").trim()),
    );
    const features = buildNotamFeatures(visibleNotams, null, notamWin);
    // 그릴 공역이 0개인 상태를 화면이 알려야 한다 — 취소·교체분 제거로 전건이 빠지는
    // 편이 실제로 있어(RKPC 등), 안내가 없으면 고장인지 정상인지 구분이 안 된다.
    setNotamDrawnCount(features.length);
    if (features.length === 0) return;

    map.addSource("notam-src", {
      type: "geojson",
      data: { type: "FeatureCollection", features },
    });
    // 항로(라인·3D 튜브) 아래에 삽입 → NOTAM 원이 노선을 가리지 않게 한다.
    const beforeId = map.getLayer("wp-line-layer")
      ? "wp-line-layer"
      : map.getLayer("route-3d")
        ? "route-3d"
        : undefined;
    map.addLayer(
      {
        id: "notam-fill",
        type: "fill",
        source: "notam-src",
        // 옅은 fill — 큰 원/중첩이 맵·항로를 덮지 않게. 주 인지는 경계선(line).
        // 반경이 크면(레이더 커버리지 등 20NM+) 더 옅게 — 화면 상당 부분을 덮어
        // 공역이 아니라 배경 틴트처럼 읽히는 것을 막는다. 경계선은 그대로 유지한다.
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["to-number", ["get", "radiusM"], 0],
            20 * 1852,
            0.08,
            60 * 1852,
            0.02,
          ],
        },
      },
      beforeId,
    );
    // 일반(전고도) 공역 — 실선. 저고도(lowAlt) 는 아래 점선 레이어로 분리.
    map.addLayer(
      {
        id: "notam-line",
        type: "line",
        source: "notam-src",
        filter: ["!=", ["get", "lowAlt"], "1"],
        paint: {
          "line-color": ["get", "color"],
          "line-width": 1.4,
          "line-opacity": 0.7,
        },
      },
      beforeId,
    );
    // 저고도 제한 공역(상한 < FL100, 드론 등) — 점선으로 구분 강조.
    map.addLayer(
      {
        id: "notam-line-lowalt",
        type: "line",
        source: "notam-src",
        filter: ["==", ["get", "lowAlt"], "1"],
        paint: {
          "line-color": ["get", "color"],
          "line-width": 1.6,
          "line-opacity": 0.85,
          "line-dasharray": [2, 1.5],
        },
      },
      beforeId,
    );
    // 선택 공역 하이라이트 — 원본 원 위(항로 아래)에 덧그리는 굵은 실선 + 진한 fill.
    // 같은 소스를 filter 로 걸러 쓴다. e.features 기하는 타일 클리핑된 사본이라 복제하면
    // 원본과 어긋날 수 있어서다. 초기 filter 는 빈 배열 → 아무것도 그리지 않음.
    const hlFilter = (keys: string[]) =>
      ["in", ["get", "key"], ["literal", keys]] as unknown as ExpressionSpecification;
    map.addLayer(
      {
        id: "notam-hl-fill",
        type: "fill",
        source: "notam-src",
        filter: hlFilter([]),
        // 아래 원본 fill 위에 겹쳐져 합성된다 — 소반경(0.08)이면 약 0.19,
        // 대반경(60NM, 0.02)이면 약 0.14. 주 시인성은 아래 hl-line(굵기 3·불투명)이 담당.
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.12 },
      },
      beforeId,
    );
    map.addLayer(
      {
        id: "notam-hl-line",
        type: "line",
        source: "notam-src",
        filter: hlFilter([]),
        // 저고도 점선 구분은 아래 원본 레이어에 남으므로 강조선은 실선 하나로 충분.
        paint: {
          "line-color": ["get", "color"],
          "line-width": 3,
          "line-opacity": 1,
        },
      },
      beforeId,
    );

    // 시리즈 문자 라벨 — 줌 제한 없이 항상 시도하고, 자리가 없으면 mapbox collision 이
    // 알아서 뺀다(text-allow-overlap:false). 처음엔 minzoom 으로 잠갔는데 축소뷰에서
    // "기능이 안 켜진 것"처럼 보여서 걷어냈다 — 축소할수록 글자가 성기게 남고 확대하면
    // 채워지는 편이 자연스럽다. 원 색·경계선은 어차피 줌 무관으로 항상 보인다.
    // 동심원(같은 중심, 반경만 다름)은 buildNotamLabelFeatures 가 좌표 병합해 대표 1글자만 낸다.
    // 라벨 소스는 클러스터링한다 — 화면에서 가까운 라벨끼리 하나로 합쳐 "겹치면 사라지는"
    // 것을 막는다. 합쳐진 라벨은 그 안에 든 시리즈를 모두 병기한다(예 "E,D,A").
    // clusterProperties 는 accumulate 만 가능하므로 시리즈별 존재 여부를 boolean 으로 모으고,
    // 아래 text-field 에서 우선순위 순으로 이어 붙인다. series 는 "E,A" 형태 문자열이라
    // 부분일치(in)로 판정한다 — 시리즈 문자가 1글자라 오탐이 없다.
    map.addSource("notam-label-src", {
      type: "geojson",
      cluster: true,
      // 라벨 글자 폭 기준 — 이보다 가까우면 어차피 서로 겹쳐 하나만 살아남는다.
      clusterRadius: 28,
      clusterMaxZoom: 16,
      clusterProperties: Object.fromEntries([
        ["hasProh", ["any", ["==", ["get", "prohibited"], "1"]]],
        ...SERIES_PRIORITY.map((s) => [
          `has${s}`,
          ["any", ["in", s, ["get", "series"]]],
        ]),
      ]),
      data: {
        type: "FeatureCollection",
        features: buildNotamLabelFeatures(features),
      },
    });
    // 다크 계열 베이스맵(dark/satellite) 전용 글자색 — 원색 그대로는 대비가 부족한
    // D·E·G·금지구역만 밝힌 변형으로 바꾸고, 나머지(A/C/Z)는 원색(원·경계선과 동일)을 쓴다.
    // lightBasemap 은 effect 실행 시점의 값을 그대로 캡처 — 베이스맵 전환은 항상 styleNonce
    // 를 올려 이 effect 를 다시 태우므로(아래 deps) 전환 직후에도 최신값으로 재생성된다.
    const notamLabelTextColor: ExpressionSpecification = lightBasemap
      ? (["get", "color"] as unknown as ExpressionSpecification)
      : ([
          "case",
          ["==", ["get", "prohibited"], "1"],
          NOTAM_PROHIBITED_COLOR_DARK,
          [
            "match",
            ["get", "rep"],
            "D",
            NOTAM_SERIES_LABEL_COLORS_DARK.D,
            "E",
            NOTAM_SERIES_LABEL_COLORS_DARK.E,
            "G",
            NOTAM_SERIES_LABEL_COLORS_DARK.G,
            ["get", "color"],
          ],
        ] as unknown as ExpressionSpecification);
    map.addLayer(
      {
        id: "notam-label",
        type: "symbol",
        source: "notam-label-src",
        // 클러스터로 묶이지 않은 낱개 라벨만 — 묶인 것은 아래 notam-label-cluster 가 그린다.
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "series"],
          "text-size": 12,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          // 겹치면 어느 라벨이 사라질지 고정 — 무작위 소실은 재현이 안 된다. 금지구역이
          // 최우선(가장 오래 생존), 나머지는 대표 시리즈 우선순위(pickSeries 와 동일 기준)를 따른다.
          "symbol-sort-key": [
            "case",
            ["==", ["get", "prohibited"], "1"],
            0,
            [
              "match",
              ["get", "rep"],
              "E",
              1,
              "D",
              2,
              "A",
              3,
              "C",
              4,
              "Z",
              5,
              "G",
              6,
              7,
            ],
          ],
        },
        paint: {
          // 글자색 = 시리즈·금지 구분(라이트는 원·경계선과 동일색, 다크는 위 대비 보정색).
          // halo 는 라이트(streets/light)에서만 흰색 — 밝은 배경엔 자연히 옅게 묻히고
          // 채도 높은 글자색 자체가 대비를 만든다. 다크(dark)·위성(satellite)에서 흰
          // halo 를 그대로 쓰면 글자마다 밝은 알약처럼 튀어 공역 원보다 라벨이 더 강해지므로
          // (라벨은 도형을 보조하는 2차 정보여야 한다), 배경에 가까운 어두운 halo + 얇은
          // 폭으로 최소한의 경계 구분만 남긴다. satellite 는 사진이라 배경이 잡다하지만
          // dark 와 같은 어두운 톤 계열이라 별도 분기 없이 lightBasemap 판정(streets/light만
          // true)을 그대로 재사용한다.
          "text-color": notamLabelTextColor,
          "text-halo-color": lightBasemap ? "#ffffff" : NOTAM_LABEL_HALO_DARK,
          "text-halo-width": lightBasemap ? 1.6 : 1,
        },
      },
      beforeId,
    );

    // 합쳐진 라벨 — 클러스터에 든 시리즈를 우선순위 순으로 이어 붙인다.
    // 각 조각을 ",X" 로 만들고 통째로 이은 뒤 맨 앞 쉼표만 잘라낸다("E,D,A").
    // 표현식에는 join 이 없어 이 방식이 가장 단순하다.
    map.addLayer(
      {
        id: "notam-label-cluster",
        type: "symbol",
        source: "notam-label-src",
        filter: ["has", "point_count"],
        layout: {
          "text-field": [
            "slice",
            [
              "concat",
              ...SERIES_PRIORITY.map((s) => [
                "case",
                ["get", `has${s}`],
                `,${s}`,
                "",
              ]),
            ],
            1,
          ] as unknown as ExpressionSpecification,
          "text-size": 12,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          // 금지구역이 섞인 클러스터가 가장 오래 살아남는다.
          "symbol-sort-key": ["case", ["get", "hasProh"], 0, 1],
        },
        paint: {
          // 여러 시리즈가 섞였으므로 우선순위상 가장 앞선 것의 색을 쓴다(금지 우선).
          "text-color": [
            "case",
            ["get", "hasProh"],
            lightBasemap ? NOTAM_PROHIBITED_COLOR : NOTAM_PROHIBITED_COLOR_DARK,
            ...SERIES_PRIORITY.flatMap((s) => [
              ["get", `has${s}`],
              lightBasemap
                ? seriesColor(s)
                : (NOTAM_SERIES_LABEL_COLORS_DARK[s] ?? seriesColor(s)),
            ]),
            NOTAM_SERIES_FALLBACK_COLOR,
          ] as unknown as ExpressionSpecification,
          "text-halo-color": lightBasemap ? "#ffffff" : NOTAM_LABEL_HALO_DARK,
          "text-halo-width": lightBasemap ? 1.6 : 1,
        },
      },
      beforeId,
    );

    // 강조 대상 갱신 — 레이어 filter 만 바꾼다(소스·기하 불변).
    const applyHighlight = (keys: string[]) => {
      if (!mapRef.current || !map.style) return;
      if (map.getLayer("notam-hl-fill"))
        map.setFilter("notam-hl-fill", hlFilter(keys));
      if (map.getLayer("notam-hl-line"))
        map.setFilter("notam-hl-line", hlFilter(keys));
    };
    // 팝업이 소유하는 강조 상태를 확정 — 호버 미리보기와 달리 ref 에도 기록한다.
    const setHighlight = (owner: mapboxgl.Popup | null, keys: string[]) => {
      notamHlRef.current = { owner, keys };
      applyHighlight(keys);
    };
    // 테마 전환 등으로 레이어가 재생성된 경우, 열려 있던 팝업의 강조를 복원한다.
    applyHighlight(notamHlRef.current.keys);

    // 클릭 → NOTAM 목록↔상세 2단계 팝업. mouseenter/leave 로 커서 피드백.
    const esc = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const onClick = (e: mapboxgl.MapLayerMouseEvent) => {
      // 클릭 지점에 겹친 모든 원(feature)의 NOTAM 을 병합 — 맨 위 원만이 아니라 아래 원까지.
      const feats = e.features ?? [];
      if (feats.length === 0) return;
      const seen = new Set<string>();
      const items: Array<Record<string, string>> = [];
      const locs = new Set<string>();
      // 클릭으로 걸린 공역들의 시리즈 — 팝업 헤더 스와치를 지도 도형 색과 맞추는 데 쓴다.
      const hitSeries = new Set<string>();
      let hitProhibited = false;
      // 클릭으로 걸린 공역 key(목록 뷰 강조 대상) + NOTAM 1건이 속한 공역(상세 뷰 강조 대상).
      const hitKeys: string[] = [];
      const keyByNotamId = new Map<string, string>();
      for (const f of feats) {
        const props = (f.properties ?? {}) as Record<string, string>;
        if (props.location) locs.add(props.location);
        if (props.series) hitSeries.add(props.series);
        if (props.prohibited === "1") hitProhibited = true;
        if (props.key && !hitKeys.includes(props.key)) hitKeys.push(props.key);
        let arr: Array<Record<string, string>> = [];
        try {
          arr = JSON.parse(props.items ?? "[]");
        } catch {
          arr = [];
        }
        for (const it of arr) {
          const key = it.notamId || JSON.stringify(it);
          if (seen.has(key)) continue; // notamId 중복 제거
          seen.add(key);
          if (it.notamId && props.key) keyByNotamId.set(it.notamId, props.key);
          items.push(it);
        }
      }
      if (items.length === 0) return;

      // notamId → 원문(AipNotam) 역참조 — NotamItemSummary 엔 fullText 가 없어 상세표엔 필수.
      const rawById = new Map<string, AipNotam>(
        (notamSource ?? []).map((n) => [n.notamNo ?? "", n]),
      );

      // 호출부(NOTAM 화면)가 공항 선택을 따라오게 한다. 팝업은 그대로 띄운다.
      onNotamSelectRef.current?.({
        location: [...locs][0] ?? "",
        notamIds: items.map((it) => it.notamId).filter(Boolean),
      });

      const warnDotHtml = (level: string) =>
        level === "warn"
          ? `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;flex-shrink:0;background:${NOTAM_WARN_COLOR};"></span>`
          : "";
      const firstLine = (s: string) => (s.split(/\r?\n/)[0] ?? "").trim();

      // 목록 뷰 — NOTAM 1건당 한 줄(번호+분류+본문 첫 줄) + 우측 › 어포던스. 클릭·키보드(Enter/Space) 가능.
      // 실제 <button> 대신 role=button+tabindex 를 쓰는 이유는 내부에 span 레이아웃(flex)이
      // 있어 button 기본 스타일 리셋보다 div 가 기존 마크업과 자연스럽게 맞기 때문 — 대신
      // 키보드 활성화는 아래 onPopupKeydown 위임 리스너에서 직접 처리한다.
      const listRow = (it: Record<string, string>) =>
        `<div data-notam-id="${esc(it.notamId ?? "")}" role="button" tabindex="0" style="display:flex;align-items:center;gap:6px;padding:6px 2px;border-top:1px solid var(--border);cursor:pointer;">` +
        warnDotHtml(it.level) +
        `<div style="flex:1;min-width:0;">` +
        `<div style="display:flex;align-items:baseline;gap:6px;">` +
        `<span class="route-popup-code">${esc(it.notamId ?? "")}</span>` +
        (it.category
          ? `<span style="font-size:12px;color:var(--muted-foreground);">${esc(it.category)}</span>`
          : "") +
        `</div>` +
        (it.text
          ? `<span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--foreground);">${esc(firstLine(it.text))}</span>`
          : "") +
        `</div>` +
        `<span style="color:var(--muted-foreground);flex-shrink:0;">›</span>` +
        `</div>`;
      const listHtml = () => {
        // 겹친 지점이 여러 공항이면 코드 생략(개수만), 단일이면 코드 병기.
        const locLabel = locs.size === 1 ? `${esc([...locs][0])} · ` : "";
        const header = `${locLabel}${esc(t("schedule.route-map.notamCount", { count: items.length }))}`;
        // 헤더 스와치 — 클릭한 공역 도형과 같은 색. 여러 공역이 겹쳐 걸리면 도형과
        // 같은 규칙으로 고른다(금지구역 우선 → 아니면 pickSeries 대표 시리즈).
        const swatch = hitProhibited
          ? NOTAM_PROHIBITED_COLOR
          : seriesColor(pickSeries(hitSeries));
        return (
          // 행의 role=button 포커스 표시 — 팝업 스코프 내로 한정한 인라인 스타일 태그.
          `<style>[data-notam-id]:focus-visible{outline:2px solid var(--ring);outline-offset:-2px;border-radius:2px;}</style>` +
          // 우측 여백(닫기 × 버튼 자리) 확보.
          `<div style="display:flex;align-items:center;gap:6px;padding-right:16px;">` +
          `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;flex-shrink:0;background:${swatch};"></span>` +
          `<span class="route-popup-code" style="font-size:13px;">${header}</span>` +
          `</div>` +
          // 스크롤바는 ScrollArea 와 시각 일치하는 공용 유틸(globals.css) 사용.
          `<div class="scrollbar-thin-themed" style="max-height:240px;overflow-y:auto;margin-top:2px;padding-right:4px;">${items.map(listRow).join("")}</div>`
        );
      };

      // 항목표 행 — 라벨 84px 고정, 값은 줄바꿈 허용. 값 없으면 행 생략.
      const tableRow = (label: string, value: string) =>
        value
          ? `<tr><td style="padding:3px 6px 3px 0;font-size:12px;color:var(--muted-foreground);vertical-align:top;">${esc(label)}</td><td style="padding:3px 0;font-size:12px;color:var(--foreground);white-space:normal;word-break:break-word;vertical-align:top;">${value}</td></tr>`
          : "";
      // Q라인 3축(비행방식·목적·적용범위) 값 — 원문 글자를 muted 로 앞세우고 해석문을 잇는다.
      // /notam 상세 패널과 같은 표기. (팝업엔 실제 mono 폰트가 없어 색으로만 구분한다.)
      const codedCell = (code: string, meaning: string) =>
        `<span style="color:var(--muted-foreground);">${esc(code)}</span> · ${esc(meaning)}`;
      // 상세 뷰 — 원문 blockquote(등폭·줄바꿈 유지) + 항목표(2열). items.length>1 이면 상단에 뒤로 버튼.
      const detailHtml = (it: Record<string, string>) => {
        const raw = rawById.get(it.notamId ?? "");
        const decoded = decodeNotam(raw?.fullText, raw?.qcodeMean ?? it.category, lang);
        const backBtn =
          items.length > 1
            ? `<button type="button" data-notam-back style="display:flex;align-items:center;gap:2px;font-size:12px;color:var(--muted-foreground);background:none;border:0;padding:0 0 4px;margin:0;cursor:pointer;">‹ ${esc(t("schedule.route-map.back"))}</button>`
            : "";
        const header =
          `<div style="display:flex;align-items:center;gap:6px;padding-right:16px;">` +
          warnDotHtml(it.level) +
          `<span class="route-popup-code" style="font-size:13px;">${esc(decoded.notamNo || it.notamId || "")}</span>` +
          (it.category
            ? `<span style="font-size:12px;color:var(--muted-foreground);">${esc(it.category)}</span>`
            : "") +
          `</div>`;
        const blockquote = raw?.fullText
          ? `<blockquote class="scrollbar-thin-themed" style="margin:6px 0 0;padding:6px;font-family:var(--font-mono),monospace;font-size:12px;line-height:1.4;color:var(--foreground);white-space:pre-wrap;word-break:break-word;background:color-mix(in oklab, var(--foreground) 5%, transparent);border-left:2px solid var(--border);border-radius:2px;max-height:160px;overflow-y:auto;">${esc(raw.fullText)}</blockquote>`
          : "";
        const validRange =
          decoded.from || decoded.to
            ? esc([decoded.from, decoded.to].filter(Boolean).join(" ~ "))
            : "";
        const rows =
          tableRow(
            t(NOTAM_FIELD_LABELS.notamNo),
            decoded.notamNo
              ? `${esc(decoded.notamNo)}${decoded.kind ? ` (${esc(decoded.kind)})` : ""}`
              : "",
          ) +
          // 공역 색이 시리즈를 뜻하므로, 클릭한 건의 시리즈를 항목표에서 바로 확인할 수 있게 한다.
          tableRow(
            t(NOTAM_FIELD_LABELS.series),
            it.series
              ? codedCell(
                  it.series,
                  decodeSeries(it.series)
                    ? t(decodeSeries(it.series)!)
                    : t("schedule.route-map.unclassified"),
                )
              : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.fir),
            decoded.fir ? esc(decoded.fir) : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.qcode),
            decoded.qcode
              ? `${esc(decoded.qcode)}${decoded.qcodeMean ? ` (${esc(decoded.qcodeMean)})` : ""}`
              : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.traffic),
            decoded.traffic
              ? codedCell(decoded.trafficCode, decoded.traffic)
              : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.purpose),
            decoded.purpose
              ? codedCell(decoded.purposeCode, decoded.purpose)
              : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.scope),
            decoded.scope ? codedCell(decoded.scopeCode, decoded.scope) : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.altitude),
            decoded.altitude ? esc(decoded.altitude) : "",
          ) +
          tableRow(t(NOTAM_FIELD_LABELS.effective), validRange) +
          tableRow(
            t(NOTAM_FIELD_LABELS.schedule),
            decoded.schedule ? esc(decoded.schedule) : "",
          ) +
          tableRow(
            t(NOTAM_FIELD_LABELS.body),
            decoded.body ? esc(decoded.body) : "",
          );
        const table = rows
          ? `<table style="width:100%;border-collapse:collapse;table-layout:fixed;"><colgroup><col style="width:84px;" /><col /></colgroup><tbody>${rows}</tbody></table>`
          : "";
        return (
          backBtn +
          header +
          `<div class="scrollbar-thin-themed" style="max-height:260px;overflow-y:auto;margin-top:4px;padding-right:4px;">${blockquote}${table}</div>`
        );
      };

      // NOTAM 1건뿐이면 목록을 건너뛰고 바로 상세를 보여준다.
      let currentId: string | null = items.length === 1 ? (items[0].notamId ?? null) : null;
      const render = (): string =>
        currentId != null
          ? detailHtml(items.find((it) => it.notamId === currentId) ?? items[0])
          : listHtml();
      // 현재 뷰가 가리키는 공역 — 목록이면 걸린 원 전부, 상세면 그 NOTAM 의 원 하나.
      const viewKeys = (): string[] => {
        if (currentId == null) return hitKeys;
        const k = keyByNotamId.get(currentId);
        return k ? [k] : hitKeys;
      };

      const popup = new mapboxgl.Popup({
        offset: 8,
        closeButton: true,
        className: "route-popup",
        maxWidth: "320px",
      })
        .setLngLat(e.lngLat)
        .setHTML(render())
        .addTo(map);
      setHighlight(popup, viewKeys());
      // 다른 원을 연달아 클릭하면 새 팝업이 열린 뒤에 이전 팝업의 close 가 온다
      // (closeOnClick 리스너가 우리 클릭 핸들러보다 늦게 등록된 탓). 방금 켠 강조가
      // 지워지지 않도록 강조 소유자가 자기 자신일 때만 해제한다.
      popup.on("close", () => {
        // 목록에서 고른 선택은 팝업보다 오래 산다 — 팝업만 닫히면 그 강조로 되돌린다.
        if (notamHlRef.current.owner === popup)
          setHighlight(null, externalHlRef.current);
      });

      // 뷰 전환은 setHTML 로 DOM 을 다시 그리므로, 팝업 루트 1개에 이벤트 위임한다
      // (다시 그려도 루트 엘리먼트 자체는 유지되어 재부착이 필요 없다).
      const root = popup.getElement();
      if (root) {
        const onPopupClick = (ev: MouseEvent) => {
          const target = ev.target as HTMLElement;
          if (target.closest("[data-notam-back]")) {
            currentId = null;
            popup.setHTML(render());
            setHighlight(popup, viewKeys());
            return;
          }
          const row = target.closest<HTMLElement>("[data-notam-id]");
          if (row) {
            currentId = row.getAttribute("data-notam-id");
            popup.setHTML(render());
            setHighlight(popup, viewKeys());
          }
        };
        // 키보드(Enter/Space) 로도 목록 행을 열 수 있게 — role=button 행은 실제 <button>
        // 이 아니라 네이티브 활성화가 없으므로 위임 리스너에서 직접 처리한다.
        const onPopupKeydown = (ev: KeyboardEvent) => {
          if (ev.key !== "Enter" && ev.key !== " " && ev.key !== "Spacebar") return;
          const target = ev.target as HTMLElement;
          const row = target.closest<HTMLElement>("[data-notam-id]");
          if (row) {
            ev.preventDefault();
            currentId = row.getAttribute("data-notam-id");
            popup.setHTML(render());
            setHighlight(popup, viewKeys());
          }
        };
        // 목록 행 호버 → 그 NOTAM 의 공역만 미리 강조. 겹친 원이 여럿일 때 어느 항목이
        // 어느 원인지 훑어볼 수 있다. 확정이 아니므로 ref 는 건드리지 않는다.
        const onPopupOver = (ev: MouseEvent) => {
          if (currentId != null) return; // 상세 뷰는 이미 원 1개만 강조 중
          const row = (ev.target as HTMLElement).closest<HTMLElement>(
            "[data-notam-id]",
          );
          const k = row
            ? keyByNotamId.get(row.getAttribute("data-notam-id") ?? "")
            : undefined;
          applyHighlight(k ? [k] : hitKeys);
        };
        const onPopupOut = () => applyHighlight(viewKeys());
        root.addEventListener("click", onPopupClick);
        root.addEventListener("keydown", onPopupKeydown);
        root.addEventListener("mouseover", onPopupOver);
        root.addEventListener("mouseleave", onPopupOut);
        popup.on("close", () => {
          root.removeEventListener("click", onPopupClick);
          root.removeEventListener("keydown", onPopupKeydown);
          root.removeEventListener("mouseover", onPopupOver);
          root.removeEventListener("mouseleave", onPopupOut);
        });
      }
    };
    const onEnter = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = "";
    };
    map.on("click", "notam-fill", onClick);
    map.on("mouseenter", "notam-fill", onEnter);
    map.on("mouseleave", "notam-fill", onLeave);

    return () => {
      map.off("click", "notam-fill", onClick);
      map.off("mouseenter", "notam-fill", onEnter);
      map.off("mouseleave", "notam-fill", onLeave);
      removeNotamLayers();
    };
  }, [
    notamOn,
    notamSource,
    hiddenSeries,
    notamItems,
    canNotamRoute,
    styleNonce,
    lightBasemap,
    date,
    etd,
    eta,
    t,
    lang,
  ]);

  // ── 외부(목록) 선택 → 공역 강조 + 화면 밖이면 카메라 이동 ────────────────────
  // 위 오버레이 effect 가 만든 하이라이트 레이어를 공유한다. 지도 팝업과 같은 레이어를
  // 쓰므로 나중에 일어난 쪽이 이긴다(팝업이 닫히면 여기 선택으로 복귀).
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.style || styleNonce === 0) return;
    externalHlRef.current = highlightKeys ?? [];
    if (!map.getLayer("notam-hl-fill")) return;

    // 호버 미리보기가 있으면 그것만 그린다(확정 선택은 ref 에 남아 있다가 복귀).
    const shown = previewKeys?.length ? previewKeys : (highlightKeys ?? []);
    const filter = [
      "in",
      ["get", "key"],
      ["literal", shown],
    ] as unknown as ExpressionSpecification;
    map.setFilter("notam-hl-fill", filter);
    map.setFilter("notam-hl-line", filter);
    // 팝업이 소유하던 강조를 외부 선택이 넘겨받는다(테마 전환 복원도 이 값을 쓴다).
    if (!previewKeys?.length)
      notamHlRef.current = { owner: null, keys: highlightKeys ?? [] };

    // 카메라 — 확정 선택 대상이 현재 화면에 하나도 안 보일 때만 옮긴다.
    // 미리보기(호버)로는 절대 움직이지 않는다.
    if (previewKeys?.length || !highlightKeys?.length) return;
    const targets = highlightKeys
      .map(parseAirspaceKey)
      .filter((g): g is NonNullable<typeof g> => g !== null);
    if (targets.length === 0) return;
    const viewBounds = map.getBounds();
    const visible =
      viewBounds != null &&
      targets.some((g) => viewBounds.contains([g.lon, g.lat]));
    if (visible) return;
    const bounds = new mapboxgl.LngLatBounds();
    for (const g of targets) {
      const dLat = g.radiusM / 111_320;
      const dLon = g.radiusM / (111_320 * Math.cos((g.lat * Math.PI) / 180));
      bounds.extend([g.lon - dLon, g.lat - dLat]);
      bounds.extend([g.lon + dLon, g.lat + dLat]);
    }
    map.fitBounds(bounds, {
      padding: 80,
      maxZoom: 10,
      duration: 600,
      pitch: map.getPitch(), // 현재 기울기 유지 — fitBounds 기본값은 0 이라 명시 필요
      bearing: 0,
    });
  }, [highlightKeys, previewKeys, styleNonce, notamOn, notamSource]);

  // ── 앱 테마 변경 시 라이트/다크 스타일로 전환 ─────────────────────────────
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (appliedThemeRef.current === theme) return;
    appliedThemeRef.current = theme;
    const style = theme === "dark" ? STYLE_DARK : STYLE_LIGHT;
    setCurrentStyle(style);
    map.setStyle(style.url);
  }, [theme]);

  // 날씨 칩 픽셀 위치 — weatherOpen/카메라 이동(view)/노선 변경 시 좌표를 project.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !weatherOpen) {
      setChipXY({ dep: null, arr: null, mid: null });
      return;
    }
    const proj = (lon: number, lat: number) => {
      const q = map.project([lon, lat]);
      return { x: q.x, y: q.y };
    };
    setChipXY({
      dep: departure ? proj(departure.lon, departure.lat) : null,
      arr: arrival ? proj(arrival.lon, arrival.lat) : null,
      // 항로 중점은 departure/arrival 로부터 inline 계산 (effect 의존성 객체 churn 방지).
      mid:
        departure && arrival
          ? proj(
              (departure.lon + arrival.lon) / 2,
              (departure.lat + arrival.lat) / 2,
            )
          : null,
    });
  }, [weatherOpen, departure, arrival, view]);

  // ── 바람 격자용 화면 bbox 추적 (windOn 시, moveend 디바운스 + 0.25° 양자화) ──
  // 작은 팬은 같은 양자화 bbox → query 캐시 hit(refetch 없음). 이동 종료 후에만 갱신.
  React.useEffect(() => {
    const map = mapRef.current;
    // 바람/강수 격자 fetch 전용 bbox (NOTAM 원은 bbox 로 거르지 않는다).
    // styleNonce 를 의존성에 둬야 처음부터 켜진 상태(defaultRainOn/defaultWindOn)에서도
    // 지도 생성 이후 한 번 더 돌아 bbox 가 잡힌다. 토글 변화만 보면 첫 렌더에서
    // mapRef.current 가 null 이라 조기 반환한 뒤 영영 다시 돌지 않는다.
    if (!map || styleNonce === 0 || (!windOn && !rainOn)) {
      setWindViewBbox(null);
      return;
    }
    const STEP = 0.5; // 양자화 칸 — 클수록 캐시 재사용↑·요청↓ (429 완화)
    const snap = (v: number) => Math.round(v / STEP) * STEP;
    const same = (
      a: [number, number, number, number] | null,
      b: [number, number, number, number],
    ) =>
      !!a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    const update = () => {
      const b = map.getBounds();
      if (!b) return;
      const west = snap(b.getWest());
      const south = snap(b.getSouth());
      // 줌인으로 east/north 가 west/south 와 같은 칸에 스냅되면 최소 1칸 확보.
      const east = Math.max(snap(b.getEast()), west + STEP);
      const north = Math.max(snap(b.getNorth()), south + STEP);
      const next: [number, number, number, number] = [west, south, east, north];
      setWindViewBbox((prev) => (same(prev, next) ? prev : next));
    };
    update(); // 켜질 때 즉시 1회
    let timer: number | undefined;
    const onMoveEnd = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(update, 700);
    };
    map.on("moveend", onMoveEnd);
    return () => {
      if (timer) window.clearTimeout(timer);
      map.off("moveend", onMoveEnd);
    };
  }, [windOn, rainOn, styleNonce]);

  // ── 강수 히트맵 오버레이 (Open-Meteo 격자 → canvas 2D 라디얼 blob) ──────────
  // 격자 강수(mm)를 셀별 라디얼 그라데이션 blob 으로 그려 부드러운 히트맵. 매 프레임
  // map.project 로 셀 중심·반경을 픽셀에 갱신(팬/줌/틸트 추종). 시각 스크럽/재생으로 변화.
  // styleNonce 는 바람 effect 와 같은 이유로 필요하다. precipCells 가 매 렌더 새 배열이라
  // 지금은 우연히 재실행되지만, prod 의 React Compiler 가 이를 메모이즈하면 참조가 안정되어
  // 첫 렌더 조기 반환 이후 멈춘다(dev 정상·prod 만 깨지는 형태).
  React.useEffect(() => {
    const map = mapRef.current;
    const canvas = rainCanvasRef.current;
    if (!map || !canvas || !rainOn || precipCells.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    let raf = 0;
    const frame = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const bw = Math.round(cw * dpr);
      const bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      // 셀 픽셀 반경 추정 — 첫 두 셀(인접 경도) 투영 거리 × 0.9, blob 겹침으로 부드럽게.
      let radius = 48;
      if (precipCells.length >= 2) {
        const a = map.project([precipCells[0].lon, precipCells[0].lat]);
        const b = map.project([precipCells[1].lon, precipCells[1].lat]);
        radius = Math.max(24, Math.hypot(b.x - a.x, b.y - a.y) * 0.9);
      }
      for (const c of precipCells) {
        if (c.mm < PRECIP_MIN_MM) continue;
        const p = map.project([c.lon, c.lat]);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        // 강할수록 중심 alpha↑ (최대 0.55).
        const a0 = Math.min(0.55, 0.18 + c.mm * 0.05);
        g.addColorStop(0, precipColor(c.mm, a0));
        g.addColorStop(1, precipColor(c.mm, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [rainOn, precipCells, styleNonce]);

  // 바람 벡터장 갱신 — windCells 가 바뀔 때 ref 만 교체(애니메이션 루프는 건드리지 않음).
  // 강수 토글/시각 스크럽으로 windCells 참조가 새로 생겨도 입자가 재생성되지 않는다.
  React.useEffect(() => {
    windFieldRef.current = windCells.length ? new WindField(windCells) : null;
  }, [windCells]);

  // ── 바람 파티클 오버레이 (Open-Meteo 격자 → canvas 2D 파티클 적분) ──────────
  // 격자 (u,v)[m/s] 를 IDW 보간한 벡터장 위로 입자를 lon/lat 공간에서 적분하고
  // 매 프레임 map.project 로 픽셀에 그린다(팬/줌 추종). 꼬리는 destination-in 페이드.
  // 벡터장은 windFieldRef 로 읽어, windOn/lightBasemap 변화 때만 루프를 재시작한다.
  // styleNonce 를 의존성에 둬야 defaultWindOn 으로 처음부터 켜진 경우에도 지도 생성
  // 이후 한 번 더 돌아 루프가 시작된다. 컨테이너가 콜백 ref(setMapContainer)라 첫
  // 렌더에서는 mapRef.current 가 null → 조기 반환하고, windOn 은 계속 true 라 영영
  // 재실행되지 않는다(bbox 추적 effect 와 동일한 처방).
  React.useEffect(() => {
    const map = mapRef.current;
    const canvas = windCanvasRef.current;
    if (!map || !canvas || !windOn) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const COUNT = 500;
    // deg/frame 기준 배율(물리값 아님). 화면상 속도가 줌과 무관하도록 매 프레임
    // 줌 보정(px/deg ∝ 2^zoom 이므로 deg step 을 2^-zoom 으로 스케일). ref zoom=8.
    const ADVECT = 0.0012;
    const REF_ZOOM = 8;
    // 입자는 화면(viewport) 전체에 뿌린다 — unproject(random px) → lon/lat.
    // 데이터 격자(bbox) 밖이어도 IDW 가 외삽하므로 보이는 지도 전역을 덮는다.
    const spawn = (p: WindParticle, cw: number, ch: number) => {
      const ll = map.unproject([Math.random() * cw, Math.random() * ch]);
      p.lon = ll.lng;
      p.lat = ll.lat;
      p.age = 0;
      p.hasPx = false;
    };
    const cw0 = canvas.clientWidth || 320;
    const ch0 = canvas.clientHeight || 200;
    const particles: WindParticle[] = Array.from({ length: COUNT }, () => {
      const p: WindParticle = {
        lon: 0,
        lat: 0,
        px: 0,
        py: 0,
        hasPx: false,
        age: Math.floor(Math.random() * 100),
        maxAge: 60 + Math.floor(Math.random() * 80),
      };
      spawn(p, cw0, ch0);
      return p;
    });
    let raf = 0;
    const frame = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const bw = Math.round(cw * dpr);
      const bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 직전 트레일 페이드.
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = "rgba(0,0,0,0.92)";
      ctx.fillRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = "source-over";
      // 격자가 아직 없으면(데이터 로딩/강수만 켠 상태) 페이드만 하고 다음 프레임 대기.
      const field = windFieldRef.current;
      if (!field) {
        raf = requestAnimationFrame(frame);
        return;
      }
      ctx.lineWidth = 1.1;
      // 줌 보정: 화면상 속도를 ref zoom 기준으로 일정하게 (0.0625~16 클램프).
      const advect =
        ADVECT *
        Math.min(16, Math.max(0.0625, Math.pow(2, REF_ZOOM - map.getZoom())));
      for (const p of particles) {
        const w = field.sample(p.lon, p.lat);
        const nLon = p.lon + w.u * advect;
        const nLat = p.lat + w.v * advect;
        const cur = map.project([nLon, nLat]);
        if (p.hasPx && w.speed > 0.2) {
          ctx.strokeStyle = windParticleColor(w.speed * MS_TO_KT, lightBasemap);
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
        }
        p.lon = nLon;
        p.lat = nLat;
        p.px = cur.x;
        p.py = cur.y;
        p.hasPx = true;
        p.age++;
        // 화면 밖으로 나가거나 수명 다하면 viewport 어딘가에 재생성.
        const out =
          cur.x < -10 || cur.x > cw + 10 || cur.y < -10 || cur.y > ch + 10;
        if (p.age > p.maxAge || out || w.speed < 0.15) {
          spawn(p, cw, ch);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [windOn, lightBasemap, styleNonce]);

  const handleStyleChange = (style: (typeof MAP_STYLES)[number]) => {
    setCurrentStyle(style);
    mapRef.current?.setStyle(style.url);
  };

  // ── 전체화면 토글 (Fullscreen API) ─────────────────────────────────────────
  // 루트 컨테이너를 전체화면화. 진입/이탈 시 mapbox 캔버스 크기를 재계산.
  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === rootRef.current);
      // 전체화면 전환으로 컨테이너 크기가 바뀌므로 캔버스 재계산.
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

  // ── 날씨 카드 드래그 (마커 기준 오프셋 갱신) ───────────────────────────────
  const onChipDown = (key: "dep" | "arr" | "mid", e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation(); // 지도 팬 방지
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = chipDrag[key];
    chipDragRef.current = {
      key,
      sx: e.clientX,
      sy: e.clientY,
      bx: b.x,
      by: b.y,
    };
  };
  const onChipMove = (e: React.PointerEvent) => {
    const d = chipDragRef.current;
    if (!d || e.buttons !== 1) return;
    const nx = d.bx + (e.clientX - d.sx);
    const ny = d.by + (e.clientY - d.sy);
    setChipDrag((prev) => ({ ...prev, [d.key]: { x: nx, y: ny } }));
  };
  const onChipUp = () => {
    chipDragRef.current = null;
  };

  // 초기 시점으로 이동 — 현재 선택된 노선(있으면)에 맞춰 fitBounds, 없으면 기본 중심.
  // bearing/pitch 도 기본값으로 되돌려 사용자가 회전·틸트한 뷰를 리셋한다.
  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = [departure, arrival].filter((p): p is RoutePoint => p !== null);
    if (pts.length === 2) {
      const bounds = new mapboxgl.LngLatBounds();
      pts.forEach((p) => bounds.extend([p.lon, p.lat]));
      map.fitBounds(bounds, {
        padding: 64,
        maxZoom: 11,
        duration: 600,
        pitch: DEFAULT_PITCH,
        bearing: 0,
      });
    } else if (pts.length === 1) {
      map.easeTo({
        center: [pts[0].lon, pts[0].lat],
        zoom: 11,
        duration: 600,
        pitch: DEFAULT_PITCH,
        bearing: 0,
      });
    } else {
      // 노선이 없는 화면(NOTAM 조회 등) — 호출부가 지정한 초기 시점 그대로 복귀.
      map.easeTo({
        center: DEFAULT_CENTER,
        zoom: initialZoom,
        duration: 600,
        pitch: initialPitch,
        bearing: 0,
      });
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

  return (
    <div
      ref={(el) => {
        rootRef.current = el;
        setRootEl(el);
      }}
      className={cn(
        "relative w-full overflow-hidden rounded-md border border-border bg-muted/20",
        // 오버레이(버튼·글자·레전드)를 앱 테마가 아닌 선택된 맵 타일 명도에 맞춤.
        // 밝은 맵(streets/light) → 라이트 토큰, 어두운 맵(satellite/dark) → 다크 토큰 강제.
        lightBasemap ? "map-overlay-light" : "dark",
        fill && "h-full",
        className,
      )}
      style={fill ? undefined : { height }}
    >
      {mapError ? (
        <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
          {t(mapError)}
        </div>
      ) : (
        <>
          {/* route-map-mapbox: globals.css 에서 이 스코프의 Mapbox 로고만 숨김 */}
          <div
            ref={setMapContainer}
            className="route-map-mapbox h-full w-full"
          />

          {/* 강수 히트맵 canvas — 바람 파티클 아래(z-[4]) */}
          {rainOn && (
            <canvas
              ref={rainCanvasRef}
              className="pointer-events-none absolute inset-0 z-[4] h-full w-full"
            />
          )}

          {/* 바람 파티클 canvas — Open-Meteo 격자 벡터장 위 입자 애니메이션 */}
          {windOn && (
            <canvas
              ref={windCanvasRef}
              // canvas 는 replaced 요소라 inset-0 만으로는 안 늘어남 → h-full w-full 로
              // CSS 크기를 컨테이너에 맞춰야 clientWidth/backing store 가 일치한다.
              className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
            />
          )}

          {/* 좌측 상단 컨트롤 — 초기 시점 이동 / 날씨 */}
          <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={handleResetView}
                  aria-label={t("schedule.route-map.resetView")}
                  className="h-8 w-8 shadow-md bg-background/10 backdrop-blur-sm border border-border/50"
                >
                  <LocateFixed className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t("schedule.route-map.resetView")}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={weatherOpen ? "default" : "secondary"}
                  size="icon"
                  onClick={() => {
                    // 토글 시 카드 드래그 위치 초기화 (껐다 켜면 원위치).
                    setChipDrag({
                      dep: { x: 0, y: 0 },
                      arr: { x: 0, y: 0 },
                      mid: { x: 0, y: 0 },
                    });
                    setWeatherOpen((v) => !v);
                  }}
                  disabled={!canWeather}
                  aria-label={t("schedule.route-map.weather")}
                  aria-pressed={weatherOpen}
                  className={cn(
                    "h-8 w-8 shadow-md backdrop-blur-sm border",
                    weatherOpen
                      ? "border-primary/50"
                      : "bg-background/10 border-border/50",
                  )}
                >
                  <CloudSun className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {canWeather
                  ? t("schedule.route-map.flightWeather")
                  : t("schedule.route-map.selectDateHeliportFirst")}
              </TooltipContent>
            </Tooltip>
            {/* 운항 영향 판정 기준 표 (Flight Weather 켜졌을 때) */}
            {weatherOpen && <FlightImpactCriteria light={lightBasemap} />}
            {/* METAR/TAF 원문 (출발/도착 지점) — 권위 있는 공식 항공기상 병기 */}
            {weatherOpen && (
              <RouteMetarTaf light={lightBasemap} stations={metarTafStations} />
            )}
            {/* NOTAM 항공고시보 (출발/도착 공항 기준) — 운항일 etd~eta 유효분만 */}
            {weatherOpen && (
              <RouteNotam
                light={lightBasemap}
                stations={metarTafStations}
                flightDate={date}
                etd={etd}
                eta={eta}
              />
            )}
            {/* 강수 히트맵 (Open-Meteo 예보) 토글 */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={rainOn ? "default" : "secondary"}
                  size="icon"
                  onClick={() => setRainOn((v) => !v)}
                  aria-label={t("schedule.route-map.precipitation")}
                  aria-pressed={rainOn}
                  className={cn(
                    "h-8 w-8 shadow-md backdrop-blur-sm border",
                    rainOn
                      ? "border-primary/50"
                      : "bg-background/10 border-border/50",
                  )}
                >
                  <CloudRain className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t("schedule.route-map.precipitationForecast")}
              </TooltipContent>
            </Tooltip>
            {/* 바람 파티클 (예보) 토글 */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={windOn ? "default" : "secondary"}
                  size="icon"
                  onClick={() => setWindOn((v) => !v)}
                  aria-label={t("schedule.route-map.windParticles")}
                  aria-pressed={windOn}
                  className={cn(
                    "h-8 w-8 shadow-md backdrop-blur-sm border",
                    windOn
                      ? "border-primary/50"
                      : "bg-background/10 border-border/50",
                  )}
                >
                  <Wind className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t("schedule.route-map.windParticlesForecast")}
              </TooltipContent>
            </Tooltip>
            {/* NOTAM 공역 원 (AIP 수집) 토글 */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={notamOn ? "default" : "secondary"}
                  size="icon"
                  onClick={() => setNotamOn((v) => !v)}
                  aria-label={t("schedule.route-map.enRouteAirspaceNotam")}
                  aria-pressed={notamOn}
                  className={cn(
                    "h-8 w-8 shadow-md backdrop-blur-sm border",
                    notamOn
                      ? "border-primary/50"
                      : "bg-background/10 border-border/50",
                  )}
                >
                  <AlertTriangle className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t("schedule.route-map.enRouteAirspaceNotam")}
              </TooltipContent>
            </Tooltip>
          </div>

          {/* 우측 컨트롤러 — 전체화면 + Layers 스타일 전환 (줌/각도 아래) */}
          <div className="absolute top-12 right-2 z-10 flex flex-col items-end gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={toggleFullscreen}
                  aria-label={
                    isFullscreen
                      ? t("schedule.route-map.exitFullscreen")
                      : t("schedule.route-map.fullscreen")
                  }
                  aria-pressed={isFullscreen}
                  className="h-8 w-8 shadow-md bg-background/10 backdrop-blur-sm border border-border/50"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="left"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {isFullscreen
                  ? t("schedule.route-map.exitFullscreen")
                  : t("schedule.route-map.fullscreen")}
              </TooltipContent>
            </Tooltip>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={t("schedule.route-map.layers")}
                  className="h-8 w-8 shadow-md bg-background/10 backdrop-blur-sm border border-border/50"
                >
                  <Layers className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                // Portal 콘텐츠라 맵 rootRef 스코프 밖 → 맵 명도 토큰을 직접 강제.
                className={cn(
                  lightBasemap ? "map-overlay-light" : "dark",
                  "w-auto min-w-0 bg-background/10 backdrop-blur-sm",
                )}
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

          {/* 오버레이 3종 공통 로딩 바 — 좌→우 sweep. 응답이 1초 안팎이라 방향성 있는
              sweep 이 pulse 보다 빨리 인지된다. 어느 소스인지는 각 레전드·하단 바가 알린다. */}
          {overlayFetching && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-1 overflow-hidden bg-primary/20"
            >
              <div className="route-map-sweep h-full w-1/4 bg-primary" />
              <span className="sr-only">
                {t("schedule.route-map.loadingMapData")}
              </span>
            </div>
          )}
          {/* 면 오버레이 출처 표기 — 둘 다 Open-Meteo. 로딩 표시는 위 sweep 바가 맡으므로
              여기는 상태와 무관한 정적 라벨이며, 좌측 레전드와 같은 톤으로 맞춘다. */}
          {(rainOn || windOn) && (
            <div
              className={cn(
                lightBasemap ? "map-overlay-light" : "dark",
                "pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-md border border-border/50 bg-background/10 px-2 py-0.5 text-xs text-muted-foreground shadow-md backdrop-blur-sm",
              )}
            >
              {t("schedule.route-map.sourceOpenMeteoForecast")}
            </div>
          )}

          {/* 좌측 상단 색 레전드 (강수/바람/NOTAM, 켜짐 시).
              items-start 필수 — 기본 stretch 면 가장 넓은 카드(NOTAM)에 강수·바람 카드까지
              같이 늘어나 빈 공간만 커진다. 각 카드가 자기 내용 폭을 갖게 한다. */}
          {(rainOn || windOn || notamOn) && (
            <div className="absolute top-12 left-2 z-10 flex flex-col items-start gap-1">
              {rainOn && <PrecipColorLegend bands={PRECIP_COLOR_BANDS} />}
              {/* 강수를 켰는데 그릴 셀이 하나도 없으면 고장인지 무강수인지 알 수 없다 → 명시. */}
              {noPrecipInView && (
                <div
                  className={cn(
                    lightBasemap ? "map-overlay-light" : "dark",
                    "rounded-md border border-border/50 bg-background/10 px-2 py-1 text-xs text-muted-foreground shadow-md backdrop-blur-sm",
                  )}
                >
                  {t("schedule.route-map.noPrecipitationAtThis")}
                </div>
              )}
              {windOn && (
                <WindColorLegend bands={WIND_COLOR_BANDS} light={lightBasemap} />
              )}
              {notamOn && (
                <div
                  className={cn(
                    lightBasemap ? "map-overlay-light" : "dark",
                    // 폭 상한 — 없으면 아래 안내 문장이 한 줄로 뻗어 카드가 지도를 가린다.
                    // 19rem = 체크박스 포함 시리즈 범례가 가장 긴 영어("Temp. restricted")에서도 한 줄에 드는 폭.
                    "max-w-[19rem] rounded-md border border-border/50 bg-background/10 px-2 py-1.5 text-xs shadow-md backdrop-blur-sm",
                  )}
                >
                  <p className="mb-1 font-medium text-muted-foreground">
                    {t("schedule.route-map.enRouteAirspaceNotam_2")}
                  </p>
                  {/* 원이 안 보일 때 로딩·실패·0건을 구분할 수 없어 여기서 알린다.
                      notamItems 주입 시엔 자체 fetch 를 안 하므로 둘 다 안 뜬다. */}
                  {(notamFetching || notamError) && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="mb-1 flex items-center gap-1 text-muted-foreground"
                    >
                      {notamFetching ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {t("schedule.route-map.loading")}
                        </>
                      ) : (
                        <span className="flex items-center gap-1 text-warning">
                          <AlertTriangle className="h-3 w-3" />
                          {t("schedule.route-map.failed")}
                        </span>
                      )}
                    </p>
                  )}
                  {/* 공역 색 = NOTAM 시리즈(한국 AIP GEN 3.1 배분). 혼재 공역은 운항 영향이
                      큰 시리즈를 대표색으로 쓴다. 위험 여부는 색이 아니라 팝업의 경고 점으로 읽는다. */}
                  <div className="grid grid-cols-[auto_auto] justify-start gap-x-2 gap-y-0.5">
                    {/* 체크 해제한 시리즈는 지도에서 숨긴다(기본 전체 체크). */}
                    {NOTAM_SERIES_LEGEND.map((s) => (
                      <label
                        key={s.code}
                        className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap"
                      >
                        <Checkbox
                          checked={!hiddenSeries.has(s.code)}
                          onCheckedChange={(v) => toggleSeries(s.code, v === true)}
                          className="h-3.5 w-3.5"
                          data-testid={`notam-series-${s.code}`}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: seriesColor(s.code) }}
                        />
                        <span className="font-mono">{s.code}</span>
                        {t(s.label)}
                      </label>
                    ))}
                  </div>
                  <div className="mt-0.5 flex flex-col gap-0.5">
                    {/* 금지구역은 시리즈 분류색을 덮는 예외라 6색 그리드와 분리해 적는다. */}
                    <span className="flex items-center gap-1.5 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: NOTAM_PROHIBITED_COLOR }}
                      />
                      {t("schedule.route-map.prohibitedArea")}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-muted-foreground" />
                      {t("schedule.route-map.lowAltDashed")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">
                    {t("schedule.route-map.lettersAreSeriesCodes")}
                  </p>
                  {/* 조회는 됐는데 그릴 공역이 없는 상태 — 취소·교체분 제거로 전건이 빠지는
                      편이 실제로 있다. 로딩·실패와 구분해 알린다(강수 "이 시각 강수 없음" 과 동일 성격).
                      notamItems 주입 경로(/notam)는 로딩·실패를 호출부가 알고 있고 이 지도의
                      notamFetching/notamError 는 항상 false 라, 로딩 중에 오표시된다 → 제외한다. */}
                  {!notamItems &&
                    !notamFetching &&
                    !notamError &&
                    notamDrawnCount === 0 && (
                      <p className="mt-1 text-muted-foreground">
                        {t("schedule.route-map.noAirspaceToShow")}
                      </p>
                    )}
                </div>
              )}
            </div>
          )}

          {/* 날씨 정보 카드 — 출발/도착/항로 마커 위 (Flight Weather 토글).
              좌표는 effect 에서 project 한 chipXY 사용. 헤더에 기준 시각 표시. */}
          {weatherOpen && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {(
                [
                  {
                    key: "dep",
                    xy: chipXY.dep,
                    wx: depWxPoint,
                    label: t("schedule.route-map.dep"),
                    color: DEP_COLOR,
                  },
                  {
                    key: "arr",
                    xy: chipXY.arr,
                    wx: arrWxPoint,
                    label: t("schedule.route-map.arr"),
                    color: ARR_COLOR,
                  },
                  {
                    key: "mid",
                    xy: chipXY.mid,
                    wx: midWxPoint,
                    label: t("schedule.route-map.route"),
                    color: "#8596ca", // 항로 — oklch(0.68 0.08 270), 연/뮤트 인디고
                  },
                ] as const
              ).map((c) => {
                // 주의/경고 지점만 카드 노출 (정상은 좌하단 매트릭스에만).
                if (!c.xy || !c.wx || overallOf(c.wx) === "ok") return null;
                const off = chipDrag[c.key];
                return (
                  // 마커 지점(xy)에 앵커. 카드는 띄우고(드래그 가능), 마커까지 연결선으로 잇는다.
                  <div
                    key={c.key}
                    className="absolute"
                    style={{ left: c.xy.x, top: c.xy.y }}
                  >
                    {/* 연결선 — 마커에서 카드 하단까지 (드래그 따라 대각선). 항로는 생략. */}
                    {c.key !== "mid" && (
                      <svg
                        className="absolute left-0 top-0 overflow-visible"
                        width="1"
                        height="1"
                        aria-hidden
                      >
                        <line
                          x1={0}
                          y1={0}
                          x2={CHIP_OFFSET_X + off.x}
                          y2={-CHIP_OFFSET_Y + off.y}
                          className="stroke-muted-foreground/50"
                          strokeWidth={1}
                          strokeDasharray="3 3"
                        />
                      </svg>
                    )}
                    {/* 카드 (드래그 가능) */}
                    <div
                      className="pointer-events-auto absolute left-0 top-0 cursor-move"
                      style={{
                        transform: `translate(calc(-50% + ${CHIP_OFFSET_X + off.x}px), calc(-100% - ${CHIP_OFFSET_Y}px + ${off.y}px))`,
                      }}
                      onPointerDown={(e) => onChipDown(c.key, e)}
                      onPointerMove={onChipMove}
                      onPointerUp={onChipUp}
                    >
                      <RouteWeatherChip
                        wx={c.wx}
                        label={c.label}
                        kind={c.key}
                        dotColor={c.color}
                        routeBearing={routeBearing}
                        summaryOnly
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 우측 상단 — 줌/각도(맨 위, Layers 위) */}
          <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
            <div className="pointer-events-none flex items-center gap-2 rounded-md border border-border bg-background/10 px-2 py-1 font-mono text-xs text-muted-foreground shadow-sm backdrop-blur-sm">
              <span>{t("schedule.route-map.zoom")} {view.zoom.toFixed(1)}</span>
              <span className="text-border">|</span>
              <span>{t("schedule.route-map.tilt")} {Math.round(view.pitch)}°</span>
            </div>
          </div>

          {/* 운항 영향 종합 매트릭스 — 좌하단 (시각 바 위로 올림) */}
          {weatherOpen && (depWxPoint || arrWxPoint || midWxPoint) && (
            <RouteImpactMatrix
              points={[
                {
                  key: "dep" as const,
                  label: t("schedule.route-map.dep"),
                  dotColor: DEP_COLOR,
                  wx: depWxPoint,
                },
                {
                  key: "mid" as const,
                  label: t("schedule.route-map.route"),
                  dotColor: "#8596ca", // 항로 — oklch(0.68 0.08 270), 연/뮤트 인디고
                  wx: midWxPoint,
                },
                {
                  key: "arr" as const,
                  label: t("schedule.route-map.arr"),
                  dotColor: ARR_COLOR,
                  wx: arrWxPoint,
                },
              ]}
              routeBearing={routeBearing}
              className={gridActive ? "bottom-14 left-2" : "bottom-2 left-2"}
            />
          )}

          {/* 예보 시각 바 — 강수·바람 공통 예보 시각(스크럽/재생) + 바람 고도 선택 */}
          {gridActive && (
            <RouteForecastTimeBar
              date={date}
              hour={displayHourEff}
              onHourChange={setDisplayHour}
              etdHour={hourOf(etd)}
              etaHour={hourOf(eta)}
              loading={forecastGridQuery.isFetching}
              error={forecastGridQuery.isError}
              showLevel={windOn}
              levels={WIND_LEVELS}
              level={windLevel}
              onLevelChange={setWindLevel}
              portalContainer={isFullscreen ? rootEl : undefined}
              light={lightBasemap}
            />
          )}
        </>
      )}

      {/* 하단 세로 리사이즈 핸들 — 드래그로 지도 높이 조절. fill 모드에선 숨김. */}
      {!fill && (
        <div
          onPointerDown={onResizeStart}
          className="absolute inset-x-0 bottom-0 z-20 flex h-3 cursor-ns-resize items-center justify-center"
          title={t("schedule.route-map.dragToResizeHeight")}
        >
          <div className="h-1 w-10 rounded-full bg-foreground/30" />
        </div>
      )}
    </div>
  );
}
