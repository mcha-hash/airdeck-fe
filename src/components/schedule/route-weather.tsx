"use client";

// 운항 노선 미리보기(route-map) 날씨 오버레이.
// 데이터 소스: Open-Meteo 시간별 예보. 마커 위 기상 정보 카드(칩) + 예보 시각 바 + 색 레전드.

import * as React from "react";
import Link from "@/components/common/link";
import {
  ArrowUp,
  ArrowRight,
  AlertTriangle,
  Clock,
  Loader2,
  Play,
  Pause,
  Info,
  PlaneTakeoff,
  PlaneLanding,
  Waypoints,
  ScrollText,
  Megaphone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/components/layout/language-provider";
import { ktToKmh } from "@/lib/units";
import {
  useAirportWeather,
  useAipNotamLocation,
  useAipSources,
  aipErrorReason,
  type HourlyWeatherPoint,
  type WindLevel,
  type WindLevelId,
} from "@/services/weather";
import { StatusBadge } from "@/components/common/status-badge";
import { AIP_SOURCE_STATUS } from "@/lib/status";
import {
  summarizeAipNotam,
  inForceNotams,
  isNotamActive,
  notamActiveWindow,
  type NotamWindow,
} from "@/lib/notam-geo";
import type { WindColorBand } from "@/lib/wind-particles";
import type { PrecipBand } from "@/lib/precip";
import {
  windComponents,
  windOpacity,
  WIND_GUST_DELTA_KT,
} from "@/lib/weather-format";
import {
  windSpeedLevel,
  gustLevel,
  crosswindLevel,
  precipLevel,
  tempLevel,
  worstLevel,
  impactDotClass,
  impactTextClass,
  impactLabel,
  assessPoint,
  IMPACT_CRITERIA,
  type ImpactLevel,
  type ImpactKey,
} from "@/lib/flight-weather-impact";

// 지점 식별 아이콘 — 출발=이륙/도착=착륙/항로=경로. 상태(둥근 dot)와 시각 채널 분리.
export function PointKindIcon({
  kind,
  className,
  style,
}: {
  kind: "dep" | "arr" | "mid";
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon =
    kind === "dep" ? PlaneTakeoff : kind === "arr" ? PlaneLanding : Waypoints;
  return <Icon className={className} style={style} aria-hidden />;
}

// ── 지도 마커 위에 떠 있는 기상 정보 카드 ───────────────────────────────────
// 돌풍 스프레드(gust−mean)가 노이즈 임계(WIND_GUST_DELTA_KT) 이상이면 " (+N)" 으로 병기.
// 절대 gust 값만으로는 변동폭을 못 잡으므로 평균 풍속 대비 차이를 함께 노출한다.
function gustSpreadSuffix(gust: number, windSpeed: number): string {
  const spread = Math.round(gust - windSpeed);
  return spread >= WIND_GUST_DELTA_KT ? ` (+${spread})` : "";
}

// 헤더(라벨 + 기준 시각) + 바람(방향·풍속·돌풍) + 기온·강수 + 측풍/정풍.
// 기준 시각 = 해당 데이터의 정시(wx.hour) — ETD/ETA 에 가장 가까운 시간.
export function RouteWeatherChip({
  wx,
  label,
  kind,
  dotColor,
  routeBearing,
  summaryOnly = false,
}: {
  wx: HourlyWeatherPoint;
  /** 지점 라벨 (출발/도착/항로) */
  label?: string;
  /** 지점 종류 — 식별 아이콘(이륙/착륙/경로) */
  kind?: "dep" | "arr" | "mid";
  /** 식별 아이콘 색 */
  dotColor?: string;
  /** 노선 방위(측풍/정풍 분해용). null 이면 측풍 줄 생략 */
  routeBearing?: number | null;
  /** true 면 정상 항목 숨기고 주의/경고 항목만 (경고 카드 요약) */
  summaryOnly?: boolean;
}) {
  const { t } = useLanguage();
  const pad = (n: number) => String(n).padStart(2, "0");
  const comp =
    routeBearing != null
      ? windComponents(wx.windDirection, wx.windSpeed, routeBearing)
      : null;

  // 항목별 운항 영향 판정 + 표시값.
  const factors: {
    name: string;
    value: React.ReactNode;
    level: ImpactLevel;
  }[] = [
    {
      name: t({ ko: "풍속", en: "Wind" }),
      value: (
        <span className="flex items-center gap-1">
          <ArrowUp
            className="h-3 w-3 shrink-0"
            style={{
              transform: `rotate(${wx.windDirection + 180}deg)`,
              opacity: windOpacity(wx.windSpeed),
            }}
          />
          {Math.round(wx.windDirection)}° {Math.round(wx.windSpeed)}kt{" "}
          <span className="text-muted-foreground">
            ({ktToKmh(wx.windSpeed)} km/h)
          </span>
        </span>
      ),
      level: windSpeedLevel(wx.windSpeed),
    },
    {
      name: t({ ko: "돌풍", en: "Gust" }),
      value: (
        <span>
          {/* km/h 를 돌풍값 바로 뒤에 두어 스프레드(+N)와 변환값 혼동 방지 */}
          G{Math.round(wx.windGust)}{" "}
          <span className="text-muted-foreground">
            ({ktToKmh(wx.windGust)} km/h)
          </span>
          {gustSpreadSuffix(wx.windGust, wx.windSpeed)}
        </span>
      ),
      level: gustLevel(wx.windGust, wx.windSpeed),
    },
    ...(comp
      ? [
          {
            name: t({ ko: "측풍", en: "X-wind" }),
            value: (
              <span>
                {Math.round(comp.crosswind)}
                {comp.crossSide ?? ""}kt{" "}
                <span className="text-muted-foreground">
                  ({ktToKmh(comp.crosswind)} km/h)
                </span>
              </span>
            ),
            level: crosswindLevel(comp.crosswind),
          },
        ]
      : []),
    {
      name: t({ ko: "강수", en: "Precip" }),
      value: `${wx.precipitation.toFixed(1)}mm`,
      level: precipLevel(wx.precipitation),
    },
    {
      name: t({ ko: "기온", en: "Temp" }),
      value: `${wx.temperature.toFixed(1)}℃`,
      level: tempLevel(wx.temperature, wx.precipitation),
    },
  ];
  const overall = worstLevel(factors.map((f) => f.level));
  const shown = summaryOnly ? factors.filter((f) => f.level !== "ok") : factors;

  return (
    <div className="pointer-events-none w-max rounded-md border border-border bg-background/10 px-1.5 py-1 text-xs shadow-sm backdrop-blur-sm">
      {/* 헤더 — 라벨 + 기준 시각 + 종합 판정 */}
      <div className="mb-1 flex items-center gap-1">
        {kind && (
          <PointKindIcon
            kind={kind}
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: dotColor }}
          />
        )}
        {label && <span className="font-medium">{label}</span>}
        <span className="font-mono tabular-nums text-muted-foreground">
          {pad(wx.hour)}:00
        </span>
        <span
          className={cn("ml-auto pl-2 font-semibold", impactTextClass(overall))}
        >
          {t(impactLabel(overall))}
        </span>
      </div>
      {/* 항목별 판정 표 (요약 모드면 주의/경고만) */}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-0.5">
        {shown.map((f) => (
          <React.Fragment key={f.name}>
            <span className="text-muted-foreground">{f.name}</span>
            <span className="font-mono tabular-nums text-foreground">
              {f.value}
            </span>
            <span
              className={cn(
                "h-2 w-2 justify-self-end rounded-full",
                impactDotClass(f.level),
              )}
            />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

// ── 예보 시각 바 — 바람 파티클 예보 시각(스크럽) + 고도 레벨 선택 ─────────────
interface RouteForecastTimeBarProps {
  date: string;
  hour: number;
  onHourChange: (h: number) => void;
  etdHour: number | null;
  etaHour: number | null;
  loading: boolean;
  error: boolean;
  /** 고도 Select 노출 (바람 켜짐 시에만; 강수 전용일 땐 숨김) */
  showLevel: boolean;
  levels: WindLevel[];
  level: WindLevelId;
  onLevelChange: (id: WindLevelId) => void;
  /** 고도 Select 드롭다운 Portal 대상 — 전체화면 시 맵 루트로 보내 화면에 보이게. */
  portalContainer?: HTMLElement | null;
  /** 맵 타일 명도(밝은 basemap). Portal 콘텐츠 토큰을 맵 명도에 맞추는 데 사용. */
  light?: boolean;
}

// 출발/도착 틱 색 — route-map DEP_COLOR/ARR_COLOR 와 동일값 유지.
// primary(oklch 0.268 0.1265 270.34) 기준 낮은 채도(≤0.12) 인디고 원톤.
const DEP_DOT = "#4458a1"; // 출발 — oklch(0.48 0.12 270), 중간 명도 인디고
const ARR_DOT = "#212f75"; // 도착 — oklch(0.34 0.12 270), 진한 인디고(primary 근처)

// 커스텀 시각 트랙 — 0~23h. 현재시각 thumb·ETD/ETA 틱·운항 구간 밴드를 한 트랙에 통합.
// native input 대신 div 로 그려 모든 마커를 thumb 와 같은 선에 정밀 배치(드래그·클릭·키보드).
function ForecastTrack({
  hour,
  onHourChange,
  etdHour,
  etaHour,
}: {
  hour: number;
  onHourChange: (h: number) => void;
  etdHour: number | null;
  etaHour: number | null;
}) {
  const { t } = useLanguage();
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const pad = (n: number) => String(n).padStart(2, "0");
  const pct = (h: number) => (h / 23) * 100;

  const hourFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return hour;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(23, Math.round(ratio * 23)));
  };
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    onHourChange(hourFromClientX(e.clientX));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.buttons !== 1) return; // 누른 상태에서만 드래그
    onHourChange(hourFromClientX(e.clientX));
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onHourChange(Math.max(0, hour - 1));
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onHourChange(Math.min(23, hour + 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onHourChange(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onHourChange(23);
    }
  };

  const hasBand = etdHour != null && etaHour != null;
  const bandL = hasBand ? Math.min(etdHour, etaHour) : 0;
  const bandR = hasBand ? Math.max(etdHour, etaHour) : 0;

  // 틱 — 트랙을 가로지르는 짧은 세로 막대 (색으로 ETD=녹/ETA=적 구분, 숫자 미표시)
  const tick = (h: number, color: string, label: string) => (
    <span
      className="pointer-events-none absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full"
      style={{ left: `${pct(h)}%`, backgroundColor: color }}
      aria-label={label}
    />
  );

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={t({ ko: "예보 시각", en: "Forecast hour" })}
      aria-valuemin={0}
      aria-valuemax={23}
      aria-valuenow={hour}
      aria-valuetext={`${pad(hour)}:00`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
      className="relative flex-1 cursor-pointer touch-none select-none rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative h-4">
        {/* 트랙 라인 (수직 중앙) */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted">
          {/* 운항 구간 밴드 */}
          {hasBand && (
            <div
              className="absolute inset-y-0 rounded-full bg-primary/30"
              style={{
                left: `${pct(bandL)}%`,
                width: `${pct(bandR) - pct(bandL)}%`,
              }}
            />
          )}
          {/* 0→현재 채움 */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary/60"
            style={{ width: `${pct(hour)}%` }}
          />
          {/* ETD/ETA 틱 */}
          {etdHour != null && tick(etdHour, DEP_DOT, `ETD ${pad(etdHour)}:00`)}
          {etaHour != null && tick(etaHour, ARR_DOT, `ETA ${pad(etaHour)}:00`)}
          {/* 현재 시각 thumb */}
          <span
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary shadow"
            style={{ left: `${pct(hour)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function RouteForecastTimeBar({
  date,
  hour,
  onHourChange,
  etdHour,
  etaHour,
  loading,
  error,
  showLevel,
  levels,
  level,
  onLevelChange,
  portalContainer,
  light = false,
}: RouteForecastTimeBarProps) {
  const { t } = useLanguage();
  const pad = (n: number) => String(n).padStart(2, "0");
  // 재생 — 0~23h 를 800ms 간격으로 순환. 매 시각 변경마다 다음 setTimeout 재설정.
  const [playing, setPlaying] = React.useState(false);
  React.useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => onHourChange((hour + 1) % 24), 1500);
    return () => window.clearTimeout(id);
  }, [playing, hour, onHourChange]);
  return (
    <div className="absolute inset-x-2 bottom-2 z-30 rounded-lg border border-border bg-popover/10 px-3 py-1.5 text-popover-foreground shadow-lg backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
          <Clock className="h-3.5 w-3.5 text-primary" />
          <span className="text-muted-foreground">
            {t({ ko: "예보", en: "Forecast" })}
          </span>
          <span className="font-mono font-semibold tabular-nums">
            {date} {pad(hour)}:00
          </span>
          {/* 기상 격자 상태 — 지도 오버레이 로딩 표시 규약(아이콘 + 짧은 텍스트)에 맞춘다. */}
          <span role="status" aria-live="polite" className="flex items-center">
            {loading && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t({ ko: "갱신 중", en: "Updating" })}
              </span>
            )}
            {!loading && error && (
              <span
                className="flex items-center gap-0.5 text-warning" // rate-limit 경고 → warning
                title={t({
                  ko: "기상 데이터 일시 제한(요청 한도). 잠시 후 다시 시도됩니다.",
                  en: "Weather data rate-limited. Will retry shortly.",
                })}
              >
                <AlertTriangle className="h-3 w-3" />
                {t({ ko: "한도", en: "Limit" })}
              </span>
            )}
          </span>
        </div>
        {/* 고도 레벨 선택 (바람 전용) */}
        {showLevel && (
          <Select
            value={level}
            onValueChange={(v) => onLevelChange(v as WindLevelId)}
          >
            <SelectTrigger
              className="h-7 w-fit shrink-0 gap-1 px-2 text-xs"
              aria-label={t({ ko: "바람 고도", en: "Wind altitude" })}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              // Portal 콘텐츠라 맵 rootRef 스코프 밖 → 맵 명도 토큰을 직접 강제.
              className={cn(light ? "map-overlay-light" : "dark", "min-w-0")}
              side="top"
              container={portalContainer}
            >
              {levels.map((l) => (
                <SelectItem key={l.id} value={l.id} className="pr-3 text-xs">
                  {t(l.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {/* 재생/일시정지 — 예보 시각 자동 순환 */}
        <Button
          type="button"
          variant={playing ? "default" : "secondary"}
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => setPlaying((v) => !v)}
          aria-pressed={playing}
          aria-label={
            playing
              ? t({ ko: "일시정지", en: "Pause" })
              : t({ ko: "재생", en: "Play" })
          }
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </Button>
        {/* 커스텀 트랙 — 현재시각 thumb + ETD/ETA 틱 + 운항 구간 밴드를 한 트랙에 통합 */}
        <ForecastTrack
          hour={hour}
          onHourChange={onHourChange}
          etdHour={etdHour}
          etaHour={etaHour}
        />
      </div>
    </div>
  );
}

// ── 바람 색 레전드 (풍속 kt 구간별 색) — 세로·컴팩트 ─────────────────────────
export function WindColorLegend({
  bands,
  light = false,
}: {
  bands: WindColorBand[];
  /** 밝은 basemap 위에선 진한(lightColor) 칩으로 — 지도 파티클 색과 일치 */
  light?: boolean;
}) {
  const { t } = useLanguage();
  // 강풍이 위로 오도록 역순.
  const rows = [...bands].reverse();
  return (
    <div className="pointer-events-none flex flex-col gap-0.5 rounded-md border border-border bg-background/10 px-1.5 py-1 text-xs shadow-sm backdrop-blur-sm">
      <span className="font-medium text-muted-foreground leading-none">
        {t({ ko: "바람 kt", en: "Wind kt" })}
      </span>
      {rows.map((b) => (
        <span key={b.label} className="flex items-center gap-1 leading-none">
          <span
            className="h-2 w-2.5 shrink-0 rounded-[2px]"
            style={{ backgroundColor: light ? b.lightColor : b.color }}
          />
          <span className="font-mono text-muted-foreground">{b.label}</span>
        </span>
      ))}
    </div>
  );
}

// ── 강수 색 레전드 (mm/h 구간별 색) — 세로·컴팩트, 바람 레전드와 동일 형식 ────
export function PrecipColorLegend({ bands }: { bands: PrecipBand[] }) {
  const { t } = useLanguage();
  // 강한 강수가 위로 오도록 역순.
  const rows = [...bands].reverse();
  return (
    <div className="pointer-events-none flex flex-col gap-0.5 rounded-md border border-border bg-background/10 px-1.5 py-1 text-xs shadow-sm backdrop-blur-sm">
      <span className="font-medium leading-none text-muted-foreground">
        {t({ ko: "강수 mm/h", en: "Rain mm/h" })}
      </span>
      {rows.map((b) => (
        <span key={b.label} className="flex items-center gap-1 leading-none">
          <span
            className="h-2 w-2.5 shrink-0 rounded-[2px]"
            style={{
              backgroundColor: `rgba(${b.rgb[0]},${b.rgb[1]},${b.rgb[2]},0.85)`,
            }}
          />
          <span className="font-mono text-muted-foreground">{b.label}</span>
        </span>
      ))}
    </div>
  );
}

// ── 운항 영향 판정 기준 표 (팝오버) ─────────────────────────────────────────
export function FlightImpactCriteria({
  light = false,
}: {
  /** 맵 타일 명도(밝은 basemap). Portal 팝오버 토큰을 맵 명도에 맞춤. */
  light?: boolean;
} = {}) {
  const { t } = useLanguage();
  const head = (level: ImpactLevel, dot: string) => (
    <span className="inline-flex items-center gap-1">
      <span className={cn("h-2 w-2 rounded-full", dot)} />
      {t(impactLabel(level))}
    </span>
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={t({ ko: "판정 기준", en: "Impact criteria" })}
          className="h-8 w-8 border border-border/50 bg-background/10 shadow-md backdrop-blur-sm"
        >
          <Info className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        // 열릴 때 첫 포커스 요소(풍속 행 ⓘ)로 auto-focus 되며 툴팁이 저절로 뜨는 것 방지.
        onOpenAutoFocus={(e) => e.preventDefault()}
        // Portal 콘텐츠라 맵 rootRef 스코프 밖 → 맵 명도 토큰을 직접 강제.
        className={cn(
          light ? "map-overlay-light" : "dark",
          "w-auto bg-background/10 text-xs backdrop-blur-sm",
        )}
      >
        <p className="mb-1.5 font-semibold">
          {t({ ko: "운항 영향 판정 기준", en: "Operational impact criteria" })}
        </p>
        <table className="border-collapse">
          <thead>
            <tr className="text-muted-foreground">
              <th className="pb-1 pr-2 text-center font-medium">
                {t({ ko: "항목", en: "Factor" })}
              </th>
              <th className="px-1.5 pb-1 font-medium">
                {head("ok", "bg-success")}       {/* 판정 dot: ok → success */}
              </th>
              <th className="px-1.5 pb-1 font-medium">
                {head("caution", "bg-warning")}  {/* 판정 dot: caution → warning */}
              </th>
              <th className="px-1.5 pb-1 font-medium">
                {head("warn", "bg-destructive")} {/* 판정 dot: warn → destructive */}
              </th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {IMPACT_CRITERIA.map((c) => (
              <tr key={c.key} className="border-t border-border/50">
                <td className="py-0.5 pr-2 text-center font-sans">
                  <span className="inline-flex items-center gap-1">
                    {t(c.label)}{" "}
                    <span className="text-muted-foreground">{c.unit}</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={t({
                            ko: `${t(c.label)} 임계값 근거 보기`,
                            en: `View source for ${t(c.label)}`,
                          })}
                          className="inline-flex items-center justify-center rounded text-muted-foreground opacity-60 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          <Info className="h-3 w-3" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="right"
                        hideArrow
                        className="max-w-[18rem] bg-popover text-popover-foreground border border-border shadow-md text-xs leading-relaxed"
                      >
                        {t(c.source)}
                      </TooltipContent>
                    </Tooltip>
                  </span>
                </td>
                <td className="px-1.5 text-center">{c.ok}</td>
                <td className="px-1.5 text-center">{c.caution}</td>
                <td className="px-1.5 text-center">{c.warn}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 max-w-[20rem] text-muted-foreground">
          {t({
            ko: "참고용 자동 판정 — 최종 운항 판단은 PIC/디스패처 책임. 공식 항공기상(METAR/TAF) 아님.",
            en: "Advisory only — final go/no-go is the PIC/dispatcher's responsibility. Not official aviation weather.",
          })}
        </p>
      </PopoverContent>
    </Popover>
  );
}

// ── METAR/TAF 원문 병기 팝오버 ────────────────────────────────────────────────
// Open-Meteo 격자 예보(칩·매트릭스)는 "공식 항공기상 아님"이라, 권위 있는 관측/예보
// 원문(기상청 KMA METAR/TAF)을 출발/도착 지점 기준으로 병기한다. 팝오버 열 때만 조회.
export interface MetarTafStation {
  code: string; // ICAO/헬리포트 코드
  label: string; // 출발/도착 라벨
}

// 지점 1개의 METAR·TAF 원문 블록. enabled=팝오버 열림 시에만 fetch.
function StationWeatherText({
  station,
  enabled,
}: {
  station: MetarTafStation;
  enabled: boolean;
}) {
  const { t } = useLanguage();
  const metar = useAirportWeather(enabled ? station.code : null, "METAR");
  const taf = useAirportWeather(enabled ? station.code : null, "TAF");

  const line = (
    label: string,
    q: ReturnType<typeof useAirportWeather>,
  ) => {
    const raw = q.data?.rawText?.trim();
    // BE 는 수집본이 없으면 200+null 이 아니라 503(AIP_503) + 사유 문장으로 응답한다
    // (sync-api 2026-07-30). 사유를 버리지 않고 "정보 없음" 옆에 병기해 소스 장애인지
    // '해당 공항 미발행'인지 화면에서 구분되게 한다.
    // ApiError.message 는 503 에서 게이트웨이 고정 문구로 덮이므로 body 에서 읽는다.
    const reason = aipErrorReason(q.error);
    return (
      <div className="grid grid-cols-[2.6rem_1fr] gap-x-2">
        <span className="pt-0.5 text-muted-foreground">{label}</span>
        {q.isLoading ? (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t({ ko: "조회 중", en: "Loading" })}
          </span>
        ) : raw ? (
          <span className="whitespace-pre-wrap break-words font-mono leading-snug">
            {raw}
          </span>
        ) : (
          <span className="text-muted-foreground">
            {t({ ko: "정보 없음", en: "No data" })}
            {reason && (
              <span className="mt-0.5 block break-words text-xs leading-snug text-warning">
                {reason}
              </span>
            )}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-1">
      <p className="font-semibold">
        {station.label}{" "}
        <span className="font-mono text-muted-foreground">{station.code}</span>
      </p>
      {line("METAR", metar)}
      {line("TAF", taf)}
    </div>
  );
}

/**
 * 외부 수집원(KMA/NOAA) 상태 — 기상 원문이 비었을 때 "코드 문제 vs 소스 장애" 를 가르는 진단 블록.
 * 팝오버가 열릴 때만 조회한다. 조회 실패/빈 목록이면 구분선까지 통째로 감춘다.
 */
function AipSourceHealthBlock({ enabled }: { enabled: boolean }) {
  const { t } = useLanguage();
  const { data: sources = [], isLoading } = useAipSources(enabled);

  if (isLoading) {
    return (
      <p className="inline-flex items-center gap-1 border-t border-border/50 pt-2 text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        {t({ ko: "수집원 상태 확인 중", en: "Checking sources" })}
      </p>
    );
  }
  if (sources.length === 0) return null;

  return (
    <div className="space-y-1 border-t border-border/50 pt-2">
      <p className="font-semibold">
        {t({ ko: "수집원 상태", en: "Source status" })}
      </p>
      {sources.map((s, i) => (
        <div key={s.source ?? i} className="flex items-center gap-1.5">
          <StatusBadge
            config={AIP_SOURCE_STATUS}
            value={s.status}
            className="h-5 px-1.5"
          />
          <span className="font-mono text-muted-foreground">
            {s.source ?? "-"}
          </span>
          {s.status === "DOWN" && s.lastFailureReason && (
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {s.lastFailureReason}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** 출발/도착 METAR·TAF 원문 팝오버 — 좌측 상단 컨트롤(FlightImpactCriteria 옆). */
export function RouteMetarTaf({
  stations,
  light = false,
}: {
  stations: MetarTafStation[];
  light?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  if (stations.length === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={t({ ko: "METAR/TAF 원문", en: "METAR/TAF report" })}
          className="h-8 w-8 border border-border/50 bg-background/10 shadow-md backdrop-blur-sm"
        >
          <ScrollText className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          light ? "map-overlay-light" : "dark",
          "w-auto max-w-[24rem] space-y-2 bg-background/10 text-xs backdrop-blur-sm",
        )}
      >
        <p className="font-semibold">
          {t({ ko: "관측·예보 원문 (METAR/TAF)", en: "Observation & forecast (METAR/TAF)" })}
        </p>
        {stations.map((s) => (
          <StationWeatherText key={s.code} station={s} enabled={open} />
        ))}
        <AipSourceHealthBlock enabled={open} />
        <p className="max-w-[22rem] text-muted-foreground">
          {t({
            ko: "출처: 기상청(KMA) 항공기상. 공항 코드 기준 최신 관측/예보 원문.",
            en: "Source: KMA aviation weather. Latest raw report by airport code.",
          })}
        </p>
      </PopoverContent>
    </Popover>
  );
}

// ── NOTAM(항공고시보) 목록 팝오버 ───────────────────────────────────────────────
// 출발/도착 공항의 수집 NOTAM(AIP — 원문·분류·고도·유효기간)을 지도 팝업과 동일 소스로 병기.
// 다건 목록이라 ScrollArea 로 감싼다. (항로 구간/FIR NOTAM 은 BE 필터 엔드포인트 대기.)

// 지점 1개의 NOTAM 목록 블록. enabled=팝오버 열림 시에만 fetch.
// activeWindow 주면 유효(active)한 NOTAM 만 — 만료·미래분 제외.
function StationNotamList({
  station,
  enabled,
  activeWindow,
}: {
  station: MetarTafStation;
  enabled: boolean;
  activeWindow: NotamWindow | null;
}) {
  const { t } = useLanguage();
  const q = useAipNotamLocation(enabled ? station.code : null);
  // 현재 유효(in-force)분만 — 취소·교체 통지와 그 원본 제거 → active(etd~eta) 필터.
  const items = inForceNotams(q.data ?? [])
    .filter(
      (n) =>
        !activeWindow ||
        isNotamActive(n.fullText ?? "", activeWindow.fromMs, activeWindow.toMs),
    )
    .map(summarizeAipNotam);

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 font-semibold">
        {station.label}{" "}
        <span className="font-mono text-muted-foreground">{station.code}</span>
        {!q.isLoading && (
          <span className="ml-auto rounded bg-muted px-1.5 text-xs font-normal text-muted-foreground">
            {items.length}
            {t({ ko: "건", en: "" })}
          </span>
        )}
      </p>
      {q.isLoading ? (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          {t({ ko: "조회 중", en: "Loading" })}
        </span>
      ) : items.length === 0 ? (
        <span className="text-muted-foreground">
          {t({ ko: "정보 없음", en: "No data" })}
        </span>
      ) : (
        <ul className="space-y-2">
          {items.map((n, i) => (
            <li
              key={`${n.notamId}-${i}`}
              className={cn(i > 0 && "border-t border-border/50 pt-2")}
            >
              {/* 경고 아이콘(위험 공역) + 번호(강조) + 분류(muted) */}
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                {n.level === "warn" && (
                  <AlertTriangle className="h-3 w-3 shrink-0 self-center text-destructive" />
                )}
                <span className="font-mono font-semibold text-foreground">
                  {n.notamId}
                </span>
                {n.category && (
                  <span className="text-muted-foreground">{n.category}</span>
                )}
              </div>
              {/* 본문(가독) */}
              {n.text && (
                <p className="mt-0.5 whitespace-pre-wrap break-words leading-snug">
                  {n.text.trim()}
                </p>
              )}
              {/* 고도·유효기간(메타) */}
              {(n.altitude || n.effective) && (
                <p className="mt-0.5 text-muted-foreground">
                  {[n.altitude ? `ALT ${n.altitude}` : "", n.effective]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 출발/도착 NOTAM(항공고시보) 팝오버 — METAR/TAF 팝오버 옆. 열 때만 조회. */
export function RouteNotam({
  stations,
  light = false,
  flightDate,
  etd,
  eta,
}: {
  stations: MetarTafStation[];
  light?: boolean;
  /** 운항일·이착륙 예정시각 — active(유효) NOTAM 필터 구간 산출용. */
  flightDate?: string;
  etd?: string;
  eta?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const activeWindow = notamActiveWindow(flightDate, etd, eta);
  if (stations.length === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={t({
            ko: "출발·도착 NOTAM 목록",
            en: "Dep/Arr NOTAM list",
          })}
          className="h-8 w-8 border border-border/50 bg-background/10 shadow-md backdrop-blur-sm"
        >
          <Megaphone className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        onOpenAutoFocus={(e) => e.preventDefault()}
        // 지도 전체화면(requestFullscreen) 시 body 포털은 화면에 렌더되지 않는다 →
        // 전체화면 요소 안으로 포털해야 팝오버가 보인다.
        container={
          typeof document !== "undefined"
            ? (document.fullscreenElement ?? undefined)
            : undefined
        }
        className={cn(
          light ? "map-overlay-light" : "dark",
          // 지도 컨트롤(z-10~20)·출발/도착 마커(inline z-index 10·11)·mapbox 팝업 위로 올린다.
          "z-[100] w-[22rem] max-w-[calc(100vw-1rem)] bg-background/95 text-xs backdrop-blur-sm",
        )}
      >
        <p className="mb-1.5 font-semibold">
          {t({ ko: "출발·도착 NOTAM 목록", en: "Dep/Arr NOTAM list" })}
        </p>
        <ScrollArea className="pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-72">
          <div className="space-y-2">
            {stations.map((s) => (
              <StationNotamList
                key={s.code}
                station={s}
                enabled={open}
                activeWindow={activeWindow}
              />
            ))}
          </div>
        </ScrollArea>
        <p className="mt-2 text-muted-foreground">
          {t({
            ko: "출처: 항공정보(AIS) NOTAM. 출발·도착 공항 기준. 수집 범위 2026-06-26 이후 약 39일치·14개 공항(PERM 누락 가능). 참고용 — 공식 브리핑 대체 아님.",
            en: "Source: AIS NOTAM by departure/arrival airport. Coverage ~39 days since 2026-06-26, 14 airports (PERM may be missing). Advisory — not an official briefing.",
          })}
        </p>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="mt-1 h-6 px-0 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setOpen(false)}
        >
          <Link href="/notam">
            {t({ ko: "NOTAM 전체 보기", en: "View all NOTAMs" })}
            <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </PopoverContent>
    </Popover>
  );
}

// ── 운항 영향 종합 매트릭스 (좌하단) — 항목 × 출발/도착/항로, 셀=값(상태색) ──
export interface ImpactMatrixPoint {
  key: "dep" | "arr" | "mid";
  label: string;
  dotColor: string;
  wx: HourlyWeatherPoint | null;
}
export function RouteImpactMatrix({
  points,
  routeBearing,
  className,
}: {
  points: ImpactMatrixPoint[];
  routeBearing: number | null;
  className?: string;
}) {
  const { t } = useLanguage();

  const crosswindOf = (wx: HourlyWeatherPoint): number | null =>
    routeBearing != null
      ? windComponents(wx.windDirection, wx.windSpeed, routeBearing).crosswind
      : null;

  // 항목별 셀 {표시값, 판정}.
  const cell = (
    wx: HourlyWeatherPoint | null,
    key: ImpactKey,
  ): { value: string; level: ImpactLevel } | null => {
    if (!wx) return null;
    switch (key) {
      case "windSpeed":
        return {
          value: `${Math.round(wx.windSpeed)}`,
          level: windSpeedLevel(wx.windSpeed),
        };
      case "gust":
        return {
          value: `${Math.round(wx.windGust)}${gustSpreadSuffix(wx.windGust, wx.windSpeed)}`,
          level: gustLevel(wx.windGust, wx.windSpeed),
        };
      case "crosswind": {
        const c = crosswindOf(wx);
        if (c == null) return null;
        const side = windComponents(
          wx.windDirection,
          wx.windSpeed,
          routeBearing as number,
        ).crossSide;
        return {
          value: `${Math.round(c)}${side ?? ""}`,
          level: crosswindLevel(c),
        };
      }
      case "precip":
        return {
          value: wx.precipitation.toFixed(1),
          level: precipLevel(wx.precipitation),
        };
      case "temp":
        return {
          value: `${Math.round(wx.temperature)}`,
          level: tempLevel(wx.temperature, wx.precipitation),
        };
    }
  };
  const overallOf = (wx: HourlyWeatherPoint | null): ImpactLevel | null =>
    wx
      ? assessPoint({
          windSpeed: wx.windSpeed,
          windGust: wx.windGust,
          precip: wx.precipitation,
          temp: wx.temperature,
          crosswind: crosswindOf(wx),
        }).overall
      : null;

  return (
    <div
      className={cn(
        "absolute z-30 rounded-lg border border-border bg-popover/10 px-2 py-1.5 text-xs text-popover-foreground shadow-lg backdrop-blur-sm",
        className,
      )}
    >
      <p className="mb-1 font-semibold">
        {t({ ko: "운항 영향", en: "Impact" })}{" "}
        <span className="font-normal text-muted-foreground">
          ({t({ ko: "참고", en: "advisory" })})
        </span>
      </p>
      <table className="border-collapse">
        <thead>
          <tr className="text-muted-foreground">
            <th className="pr-2 text-center font-medium"> </th>
            {points.map((p) => (
              <th key={p.key} className="px-1.5 pb-0.5 font-medium">
                <span className="inline-flex items-center gap-1">
                  <PointKindIcon
                    kind={p.key}
                    className="h-3 w-3 shrink-0"
                    style={{ color: p.dotColor }}
                  />
                  {p.label}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {IMPACT_CRITERIA.map((cri) => (
            <tr key={cri.key}>
              <td className="pr-2 text-center font-sans text-muted-foreground">
                {t(cri.label)}
              </td>
              {points.map((p) => {
                const c = cell(p.wx, cri.key);
                return (
                  <td
                    key={p.key}
                    className={cn(
                      "px-1.5 text-center font-semibold",
                      c ? impactTextClass(c.level) : "text-muted-foreground",
                    )}
                  >
                    {c ? c.value : "-"}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="border-t border-border/50">
            <td className="pr-2 text-center font-sans font-medium">
              {t({ ko: "종합", en: "Overall" })}
            </td>
            {points.map((p) => {
              const o = overallOf(p.wx);
              return (
                <td
                  key={p.key}
                  className={cn(
                    "px-1.5 text-center font-sans font-semibold",
                    o ? impactTextClass(o) : "text-muted-foreground",
                  )}
                >
                  {o ? t(impactLabel(o)) : "-"}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
