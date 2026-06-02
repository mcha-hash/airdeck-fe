"use client";

import { useId, useState } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowUp,
  CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Sunset,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import type {
  HourlyWeatherPoint,
  HourlyWeatherResult,
} from "@/services/weather";
import {
  TIMELINE_END_HOUR,
  TIMELINE_HOURS,
  TIMELINE_START_HOUR,
  localTimeToMinutes,
  todayInTz,
} from "./_constants";

type LangMap = { ko: string; en: string };

export interface Airport {
  code: string;
  lat: number;
  lon: number;
  ko: string;
  en: string;
}

export const AIRPORTS: Airport[] = [
  { code: "RKSS", lat: 37.5583, lon: 126.7906, ko: "김포", en: "Gimpo" },
  { code: "RKSI", lat: 37.4602, lon: 126.4407, ko: "인천", en: "Incheon" },
  { code: "RKPK", lat: 35.1795, lon: 128.9382, ko: "김해", en: "Gimhae" },
  { code: "RKPC", lat: 33.5113, lon: 126.493, ko: "제주", en: "Jeju" },
  { code: "RKTU", lat: 36.7166, lon: 127.499, ko: "청주", en: "Cheongju" },
  { code: "RKTN", lat: 35.8941, lon: 128.6587, ko: "대구", en: "Daegu" },
  { code: "RKJB", lat: 34.9913, lon: 126.3826, ko: "무안", en: "Muan" },
  { code: "RKNY", lat: 38.0612, lon: 128.6694, ko: "양양", en: "Yangyang" },
];

const PRECIP: LangMap = { ko: "강수", en: "Precip" };
const TEMP: LangMap = { ko: "기온", en: "Temp" };
const WIND: LangMap = { ko: "바람", en: "Wind" };
const WIND_WARNING: LangMap = { ko: "강풍 경고", en: "Strong wind" };
const WIND_CAUTION: LangMap = { ko: "강풍 주의", en: "Wind caution" };
const ERROR: LangMap = {
  ko: "기상 정보를 불러올 수 없습니다",
  en: "Weather unavailable",
};
const CHART_LABEL: LangMap = {
  ko: "시간별 기상 차트",
  en: "Hourly weather chart",
};
const PICK_DATE: LangMap = { ko: "날짜 선택", en: "Pick a date" };
const PREV_DAY: LangMap = { ko: "이전 날짜", en: "Previous day" };
const NEXT_DAY: LangMap = { ko: "다음 날짜", en: "Next day" };
const TODAY_BTN: LangMap = { ko: "오늘", en: "Today" };
const GO_TODAY: LangMap = { ko: "오늘로 이동", en: "Go to today" };
const SUNRISE: LangMap = { ko: "일출", en: "Sunrise" };
const SUNSET: LangMap = { ko: "일몰", en: "Sunset" };

const STRIP_HEIGHT = 48;
const PAD_TOP = 4;
const PAD_BOTTOM = 4;
const CHART_H = STRIP_HEIGHT - PAD_TOP - PAD_BOTTOM;
const SLOT_PCT = 100 / TIMELINE_HOURS;
const BAR_WIDTH_PCT = SLOT_PCT * 0.6;
const PRECIP_AREA_H = CHART_H * 0.65;
// 차트 하단 풍향 화살표 레인 높이. (화살표 12px + 풍속 숫자 12px + 돌풍 G## 줄 + 간격)
const WIND_LANE_H = 44;
// 돌풍 표기 임계 — 평균 풍속보다 이만큼 이상 클 때만 G## 노출 (노이즈 억제).
const WIND_GUST_DELTA_KT = 5;
// calm 판정(kt) — 이하면 화살표 대신 점.
const WIND_CALM_KT = 1;
// 헬기 운항 기준 주의/경고 풍속 임계값(kt).
const WIND_CAUTION_KT = 25;
const WIND_WARNING_KT = 35;

// 풍속(kt) → 화살표 불투명도. 약풍 흐릿 → 강풍 진하게(0kt 0.3 → ≥20kt 1.0).
function windOpacity(kt: number): number {
  return 0.3 + Math.min(1, kt / 20) * 0.7;
}

// 풍속·돌풍 최댓값 기준 심각도 판정.
function windSeverity(speed: number, gust: number): "warn" | "caution" | "none" {
  const max = Math.max(speed, gust);
  if (max >= WIND_WARNING_KT) return "warn";
  if (max >= WIND_CAUTION_KT) return "caution";
  return "none";
}

// 일출=주황, 일몰=인디고. NowLine 빨강과 구분.
const SUNRISE_COLOR = "oklch(0.78 0.16 70)";
const SUNSET_COLOR = "oklch(0.55 0.16 280)";

interface ChartScales {
  precipMax: number;
  tempMin: number;
  tempMax: number;
}

function computeScales(points: HourlyWeatherPoint[]): ChartScales {
  const temps = points.map((p) => p.temperature);
  const precs = points.map((p) => p.precipitation);
  const precipMax = Math.max(5, ...precs);
  return {
    precipMax,
    tempMin: Math.min(...temps) - 2,
    tempMax: Math.max(...temps) + 2,
  };
}

// 정시 위치 매핑 — 11시 데이터는 11:00 마커 바로 위(왼쪽 경계).
function toX(hour: number): number {
  return ((hour - TIMELINE_START_HOUR) / TIMELINE_HOURS) * 100;
}

function tempToY(temp: number, scales: ChartScales): number {
  const range = scales.tempMax - scales.tempMin || 1;
  const norm = (temp - scales.tempMin) / range;
  return PAD_TOP + (1 - norm) * CHART_H;
}

// 온도 → OKLCH 색상. 0°C(blue) → 30°C(red) 절대 기준 매핑.
// OKLCH hue: 240=blue → 200=cyan → 160=green → 100=yellow → 50=orange → 25=red
// Lightness/chroma 는 styleguide §2 chart-1 (oklch 0.76/0.09) 톤에 맞춰 차분하게.
const TEMP_COLOR_MIN = 0;
const TEMP_COLOR_MAX = 30;
function tempToHue(temp: number): number {
  const norm = Math.max(
    0,
    Math.min(1, (temp - TEMP_COLOR_MIN) / (TEMP_COLOR_MAX - TEMP_COLOR_MIN))
  );
  return 240 - norm * 215; // 240 → 25
}
function tempToColor(temp: number, alpha = 1): string {
  const hue = tempToHue(temp).toFixed(0);
  return alpha < 1
    ? `oklch(0.68 0.16 ${hue} / ${alpha})`
    : `oklch(0.68 0.16 ${hue})`;
}

// Catmull-Rom 스플라인을 cubic Bezier 로 변환해 부드러운 path 문자열 생성.
function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  }
  const tension = 0.5; // 낮을수록 평평. 기상 그래프 대시보드용으로 부드러우면서 차분한 0.5
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i - 1] ?? coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] ?? p2;
    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(
      2
    )} ${cp2y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function toIsoLocalDate(d: Date): string {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toIsoLocalDate(d);
}

// "HH:mm" → 시간축(06–22) 내 시간 단위 소수. 범위 밖이면 null.
function clockToHour(clock: string | null): number | null {
  if (!clock) return null;
  const min = localTimeToMinutes(clock);
  if (min === undefined) return null;
  const hour = min / 60;
  if (hour < TIMELINE_START_HOUR || hour > TIMELINE_END_HOUR) return null;
  return hour;
}

interface TodayWeatherStripProps {
  date: string;
  onDateChange: (date: string) => void;
  airport: Airport;
  onAirportChange: (airport: Airport) => void;
  weather: HourlyWeatherResult | undefined;
  isLoading: boolean;
  isError: boolean;
}

export function TodayWeatherStrip({
  date,
  onDateChange,
  airport,
  onAirportChange,
  weather,
  isLoading,
  isError,
}: TodayWeatherStripProps) {
  const { t } = useLanguage();
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const points = (weather?.points ?? []).filter(
    (p) => p.hour >= TIMELINE_START_HOUR && p.hour <= TIMELINE_END_HOUR
  );

  const sunriseHour = clockToHour(weather?.sunrise ?? null);
  const sunsetHour = clockToHour(weather?.sunset ?? null);

  const hovered =
    hoveredHour === null ? null : points.find((p) => p.hour === hoveredHour);

  return (
    <div className="flex flex-col gap-1 pb-1">
      <div className="grid grid-cols-[120px_1fr] items-center gap-2">
        <Select
          value={airport.code}
          onValueChange={(code) => {
            const next = AIRPORTS.find((a) => a.code === code);
            if (next) onAirportChange(next);
          }}
        >
          <SelectTrigger className="h-7 w-full px-2 text-xs font-medium">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AIRPORTS.map((a) => (
              <SelectItem key={a.code} value={a.code} className="text-xs">
                {`${t({ ko: a.ko, en: a.en })} (${a.code})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center justify-end gap-2">
          {(weather?.sunrise || weather?.sunset) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {weather?.sunrise && (
                <span
                  className="flex items-center gap-1 tabular-nums"
                  aria-label={t(SUNRISE)}
                >
                  <Sunrise
                    className="h-3.5 w-3.5"
                    style={{ color: SUNRISE_COLOR }}
                  />
                  {weather.sunrise}
                </span>
              )}
              {weather?.sunset && (
                <span
                  className="flex items-center gap-1 tabular-nums"
                  aria-label={t(SUNSET)}
                >
                  <Sunset
                    className="h-3.5 w-3.5"
                    style={{ color: SUNSET_COLOR }}
                  />
                  {weather.sunset}
                </span>
              )}
            </div>
          )}
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onDateChange(shiftDate(date, -1))}
              aria-label={t(PREV_DAY)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onDateChange(todayInTz())}
              disabled={date === todayInTz()}
              aria-label={t(GO_TODAY)}
            >
              {t(TODAY_BTN)}
            </Button>
            <CompactDatePicker
              value={date}
              onChange={onDateChange}
              label={t(PICK_DATE)}
            />
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onDateChange(shiftDate(date, 1))}
              aria-label={t(NEXT_DAY)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[120px_1fr] gap-2">
        <div className="flex min-w-0 flex-col justify-center gap-0.5 px-1 text-xs">
          {hovered ? (
            <>
              <span className="font-semibold tabular-nums text-foreground">
                {`${String(hovered.hour).padStart(2, "0")}:00`}
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <span className="h-1.5 w-2 rounded-sm bg-sky-500/70" />
                <span className="tabular-nums text-foreground">
                  {hovered.precipitation.toFixed(1)}
                </span>
                mm
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: tempToColor(hovered.temperature),
                  }}
                />
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: tempToColor(hovered.temperature) }}
                >
                  {hovered.temperature.toFixed(1)}
                </span>
                °C
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <ArrowUp
                  className="h-3 w-3 shrink-0"
                  style={{
                    transform: `rotate(${hovered.windDirection + 180}deg)`,
                    opacity: windOpacity(hovered.windSpeed),
                  }}
                />
                <span className="tabular-nums text-foreground">
                  {Math.round(hovered.windDirection)}°
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    windSeverity(hovered.windSpeed, hovered.windGust) === "warn"
                      ? "text-red-600 dark:text-red-400"
                      : windSeverity(hovered.windSpeed, hovered.windGust) === "caution"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-foreground"
                  )}
                >
                  {Math.round(hovered.windSpeed)}
                </span>
                kt
                {/* 돌풍이 평균보다 임계 이상 강할 때만 표기 (레인과 동일 기준) */}
                {hovered.windGust >= hovered.windSpeed + WIND_GUST_DELTA_KT && (
                  <span className="tabular-nums text-amber-600 dark:text-amber-400">
                    G{Math.round(hovered.windGust)}
                  </span>
                )}
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1 text-muted-foreground">
                <span className="h-1.5 w-2 rounded-sm bg-sky-500/70" />
                {t(PRECIP)}
                <span className="text-foreground/70">(mm)</span>
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <span
                  className="h-1 w-3 rounded-sm"
                  style={{
                    background:
                      "linear-gradient(to right, oklch(0.68 0.16 240), oklch(0.68 0.16 160), oklch(0.68 0.16 90), oklch(0.68 0.16 25))",
                  }}
                />
                {t(TEMP)}
                <span className="text-foreground/70">(°C)</span>
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <ArrowUp className="h-3 w-3 shrink-0 opacity-70" />
                {t(WIND)}
                <span className="text-foreground/70">(kt)</span>
              </span>
            </>
          )}
        </div>
        <div
          className="flex flex-col"
          onMouseLeave={() => setHoveredHour(null)}
        >
          <div className="relative" style={{ height: STRIP_HEIGHT }}>
            {isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : isError || points.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-md bg-muted/20 text-xs text-muted-foreground">
                {t(ERROR)}
              </div>
            ) : (
              <WeatherChart
                points={points}
                ariaLabel={t(CHART_LABEL)}
                hoveredHour={hoveredHour}
                onHover={setHoveredHour}
                sunriseHour={sunriseHour}
                sunsetHour={sunsetHour}
              />
            )}
          </div>
          {!isLoading && !isError && points.length > 0 && (
            <WindLane points={points} hoveredHour={hoveredHour} />
          )}
        </div>
      </div>
    </div>
  );
}

function WeatherChart({
  points,
  ariaLabel,
  hoveredHour,
  onHover,
  sunriseHour,
  sunsetHour,
}: {
  points: HourlyWeatherPoint[];
  ariaLabel: string;
  hoveredHour: number | null;
  onHover: (hour: number | null) => void;
  sunriseHour: number | null;
  sunsetHour: number | null;
}) {
  const scales = computeScales(points);

  const lineCoords = points.map((p) => ({
    x: toX(p.hour),
    y: tempToY(p.temperature, scales),
  }));
  const linePath = buildSmoothPath(lineCoords);

  const hovered = points.find((p) => p.hour === hoveredHour) ?? null;
  const gradId = useId();

  return (
    <>
      {/*
        SVG 는 viewBox + preserveAspectRatio="none" 으로 가로/세로가 비대칭으로 늘어난다.
        path/line/rect 는 vectorEffect 또는 가로 직사각형 형태라 큰 문제 없지만,
        circle 은 가로로 stretched ellipse 가 되어 dot 들이 두꺼운 띠처럼 보였다.
        해결: 선/막대만 SVG, dot 은 HTML span 으로 절대 배치 → 픽셀 단위 정원.
      */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 100 ${STRIP_HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            {points.map((p) => (
              <stop
                key={p.hour}
                offset={(toX(p.hour) / 100).toFixed(4)}
                stopColor={tempToColor(p.temperature)}
              />
            ))}
          </linearGradient>
        </defs>

        {sunriseHour !== null && (
          <line
            x1={toX(sunriseHour)}
            x2={toX(sunriseHour)}
            y1={0}
            y2={STRIP_HEIGHT}
            stroke={SUNRISE_COLOR}
            strokeWidth={1}
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}
        {sunsetHour !== null && (
          <line
            x1={toX(sunsetHour)}
            x2={toX(sunsetHour)}
            y1={0}
            y2={STRIP_HEIGHT}
            stroke={SUNSET_COLOR}
            strokeWidth={1}
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}

        {hovered && (
          <line
            x1={toX(hovered.hour)}
            x2={toX(hovered.hour)}
            y1={0}
            y2={STRIP_HEIGHT}
            className="stroke-foreground/30"
            strokeWidth={1}
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}

        {points.map((p) => {
          if (p.precipitation <= 0) return null;
          const h = Math.max(
            1,
            (p.precipitation / scales.precipMax) * PRECIP_AREA_H
          );
          const x = toX(p.hour) - BAR_WIDTH_PCT / 2;
          const y = STRIP_HEIGHT - PAD_BOTTOM - h;
          const isHover = hoveredHour === p.hour;
          return (
            <rect
              key={`bar-${p.hour}`}
              x={x}
              y={y}
              width={BAR_WIDTH_PCT}
              height={h}
              className={cn(
                "transition-colors",
                isHover ? "fill-sky-500" : "fill-sky-500/70"
              )}
              pointerEvents="none"
            />
          );
        })}

        <path
          d={linePath}
          stroke={`url(#${gradId})`}
          fill="none"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />

        {points.map((p) => {
          const x = toX(p.hour) - SLOT_PCT / 2;
          return (
            <rect
              key={`hit-${p.hour}`}
              x={x}
              y={0}
              width={SLOT_PCT}
              height={STRIP_HEIGHT}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => onHover(p.hour)}
            />
          );
        })}
      </svg>

      {/* 기온 데이터 포인트 — HTML 절대 배치 (정원, 온도 색 매핑) */}
      {points.map((p) => {
        const x = toX(p.hour);
        const y = tempToY(p.temperature, scales);
        const isHover = hoveredHour === p.hour;
        const color = tempToColor(p.temperature);
        const ringColor = tempToColor(p.temperature, 0.3);
        return (
          <span
            key={`pt-${p.hour}`}
            className={cn(
              "pointer-events-none absolute rounded-full transition-all",
              isHover ? "h-2.5 w-2.5" : "h-1.5 w-1.5"
            )}
            style={{
              left: `${x}%`,
              top: `${y}px`,
              transform: "translate(-50%, -50%)",
              backgroundColor: color,
              boxShadow: isHover ? `0 0 0 4px ${ringColor}` : undefined,
            }}
          />
        );
      })}
    </>
  );
}

// 차트 하단 풍향·풍속 레인 — 시간별 화살표(회전) + 숫자(kt). hover 는 차트 hit-rect 가 담당.
function WindLane({
  points,
  hoveredHour,
}: {
  points: HourlyWeatherPoint[];
  hoveredHour: number | null;
}) {
  const { t } = useLanguage();
  return (
    <div className="relative" style={{ height: WIND_LANE_H }}>
      {points.map((p) => {
        const x = toX(p.hour);
        const isHover = hoveredHour === p.hour;
        const severity = windSeverity(p.windSpeed, p.windGust);
        const isCalm = p.windSpeed < WIND_CALM_KT;

        // aria-label: 경고·주의 셀만 의미 있는 레이블, 나머지는 장식
        const ariaLabel =
          severity === "warn"
            ? t(WIND_WARNING)
            : severity === "caution"
              ? t(WIND_CAUTION)
              : undefined;

        // 색상 클래스: 심각도에 따라 결정
        const colorClass =
          severity === "warn"
            ? "text-red-600 dark:text-red-400"
            : severity === "caution"
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground";

        return (
          <span
            key={`wind-${p.hour}`}
            className="pointer-events-none absolute flex flex-col items-center gap-0.5"
            style={{
              left: `${x}%`,
              top: 0,
              transform: "translateX(-50%)",
              height: WIND_LANE_H,
            }}
            aria-label={ariaLabel}
            aria-hidden={ariaLabel === undefined ? true : undefined}
          >
            {/* 화살표 슬롯 (상단) */}
            {isCalm ? (
              <span className="mt-0.5 h-1 w-1 rounded-full bg-muted-foreground/40" />
            ) : (
              <ArrowUp
                className={cn("h-3 w-3 shrink-0 transition-transform", colorClass)}
                aria-hidden
                style={{
                  transform: `rotate(${p.windDirection + 180}deg) scale(${isHover ? 1.3 : 1})`,
                  opacity: severity === "none" ? windOpacity(p.windSpeed) : 1,
                }}
              />
            )}
            {/* 숫자 슬롯 (하단) */}
            <span
              className={cn(
                "tabular-nums leading-none",
                "text-xs",
                isCalm ? "text-muted-foreground/40" : colorClass
              )}
            >
              {isCalm ? "0" : Math.round(p.windSpeed)}
              {/* 경고 시 AlertTriangle 아이콘을 숫자 우측에 인라인으로 표시 */}
              {severity === "warn" && (
                <AlertTriangle
                  className="ml-px inline h-2.5 w-2.5 align-middle"
                  aria-hidden
                />
              )}
            </span>
            {/* 돌풍 슬롯 — 평균보다 5kt 이상 강할 때만 G## (METAR 관례), amber 강조 */}
            {!isCalm && p.windGust >= p.windSpeed + WIND_GUST_DELTA_KT && (
              <span className="text-[10px] leading-none tabular-nums text-amber-600 dark:text-amber-400">
                G{Math.round(p.windGust)}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function CompactDatePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (date: string) => void;
  label: string;
}) {
  const date = value ? new Date(`${value}T00:00:00`) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-7 px-2 text-xs font-normal tabular-nums",
            !date && "text-muted-foreground"
          )}
          aria-label={label}
        >
          <CalendarIcon className="mr-1 h-3 w-3" />
          {date ? format(date, "yyyy-MM-dd") : label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            if (d) onChange(toIsoLocalDate(d));
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
