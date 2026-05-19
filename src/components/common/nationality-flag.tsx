"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

// 둥근 국기 SVG — public/flags/{cc}.svg (hatscripts/circle-flags MIT 자산을 로컬 호스팅).
// 신규 국가 지원은 ① public/flags/{cc}.svg 추가 ② 아래 map 에 한 줄 추가로 끝.
const FLAG_BY_NAT: Record<string, string> = {
  KR: "/flags/kr.svg",
  US: "/flags/us.svg",
  JP: "/flags/jp.svg",
  CN: "/flags/cn.svg",
  GB: "/flags/gb.svg",
  FR: "/flags/fr.svg",
  DE: "/flags/de.svg",
  AU: "/flags/au.svg",
};

interface NationalityFlagProps {
  nationality: string | null | undefined;
  /** 아이콘 픽셀 사이즈 (정사각). 기본 16. */
  size?: number;
  /** 국가 코드 텍스트 숨김 (아이콘만 렌더). 기본 false. */
  iconOnly?: boolean;
  className?: string;
}

/**
 * 국적 코드(2자리, e.g. "KR") → 둥근 국기 아이콘 + 코드 텍스트.
 * - nationality 가 비어있으면 "-" muted 표시
 * - map 에 없는 코드는 텍스트만 표시 (아이콘 생략)
 * - 대소문자 무관 (자동 toUpperCase)
 */
export function NationalityFlag({
  nationality,
  size = 16,
  iconOnly = false,
  className,
}: NationalityFlagProps) {
  if (!nationality) {
    return <span className={cn("text-muted-foreground", className)}>-</span>;
  }
  const code = nationality.trim().toUpperCase();
  const src = FLAG_BY_NAT[code];
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {src && (
        <Image
          src={src}
          alt=""
          width={size}
          height={size}
          className="shrink-0"
        />
      )}
      {!iconOnly && code}
    </span>
  );
}
