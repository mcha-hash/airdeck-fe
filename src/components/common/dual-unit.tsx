"use client";

import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { formatSpeedKt, formatAltitudeFt } from "@/lib/units";

// 표준 단위(primary)와 변환 단위(secondary)를 함께 보여주는 표시 컴포넌트.
// - inline: "150 kt (278 km/h)" — 공간 여유 있는 곳
// - tooltip: 화면엔 "150 kt", 마우스오버 시 "278 km/h" — 칩 등 밀집 영역
// 운항관리사 피드백("Knots(km/h)·Feet(m) 병기, 공간 부족 시 툴팁")의 공용 구현.

export type DualUnitMode = "inline" | "tooltip";

interface DualUnitProps {
  /** 표준 단위 표기 (예: "150 kt") */
  primary: string;
  /** 변환 단위 표기 (예: "278 km/h") */
  secondary: string;
  mode?: DualUnitMode;
  className?: string;
}

export function DualUnit({
  primary,
  secondary,
  mode = "inline",
  className,
}: DualUnitProps) {
  if (mode === "tooltip") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              "cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-2",
              className,
            )}
          >
            {primary}
          </span>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          hideArrow
          className="bg-popover text-popover-foreground border border-border shadow-md"
        >
          <span className="font-mono text-xs">{secondary}</span>
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <span className={className}>
      {primary} <span className="text-muted-foreground">({secondary})</span>
    </span>
  );
}

interface UnitValueProps {
  value: number;
  mode?: DualUnitMode;
  className?: string;
  /** primary 표기 커스텀 (예: 밀집 칩의 "25kt"). 미지정 시 표준 포맷. */
  primaryOverride?: string;
}

/** 속도(kt) 표시 — units.formatSpeedKt 포맷 + DualUnit 위임. */
export function SpeedKt({
  value,
  mode,
  className,
  primaryOverride,
}: UnitValueProps) {
  const { primary, secondary } = formatSpeedKt(value);
  return (
    <DualUnit
      primary={primaryOverride ?? primary}
      secondary={secondary}
      mode={mode}
      className={className}
    />
  );
}

/** 고도(ft) 표시 — units.formatAltitudeFt 포맷 + DualUnit 위임. */
export function AltitudeFt({
  value,
  mode,
  className,
  primaryOverride,
}: UnitValueProps) {
  const { primary, secondary } = formatAltitudeFt(value);
  return (
    <DualUnit
      primary={primaryOverride ?? primary}
      secondary={secondary}
      mode={mode}
      className={className}
    />
  );
}
