"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { type LucideIcon } from "lucide-react";

interface PhotoAvatarProps {
  /** GET /photo 응답 blob. undefined/null → fallback. */
  blob: Blob | null | undefined;
  /** placeholder 표시용 (initials 추출). 빈 문자열이면 fallbackIcon 사용. */
  name?: string | null;
  /** name 미제공 시 표시할 아이콘. */
  fallbackIcon?: LucideIcon;
  /** 직경 px. 기본 40 (list card 용). detail 헤더는 32 권장. */
  size?: number;
  className?: string;
  /** name 이 있으면 빈 fallback 대신 initials 표시 (기본 true). */
  showInitials?: boolean;
  /** 클릭 핸들러. 있으면 button 으로 wrapping + cursor-pointer. 보통 lightbox 열기에 사용. */
  onClick?: (e: React.MouseEvent) => void;
  /** onClick 의 title (a11y). */
  clickLabel?: string;
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  // 한글 한 글자도 그대로 표시. 영문은 첫 글자 두 단어.
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PhotoAvatar({
  blob,
  name,
  fallbackIcon: FallbackIcon,
  size = 40,
  className,
  showInitials = true,
  onClick,
  clickLabel,
}: PhotoAvatarProps) {
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  const initials = showInitials && name ? getInitials(name) : "";
  const iconSize = Math.max(12, Math.floor(size * 0.5));

  const wrapperClass = cn(
    "shrink-0 rounded-full overflow-hidden bg-muted flex items-center justify-center border border-border",
    onClick &&
      "cursor-pointer hover:ring-2 hover:ring-primary/40 transition-shadow",
    className
  );

  const inner = (
    <>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={name ?? ""}
          className="w-full h-full object-cover"
          draggable={false}
        />
      ) : initials ? (
        <span
          className="font-semibold text-muted-foreground tabular-nums"
          style={{ fontSize: Math.max(10, Math.floor(size * 0.4)) }}
        >
          {initials}
        </span>
      ) : FallbackIcon ? (
        <FallbackIcon
          className="text-muted-foreground"
          style={{ width: iconSize, height: iconSize }}
        />
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(wrapperClass, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2")}
        style={{ width: size, height: size }}
        aria-label={clickLabel ?? name ?? undefined}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={wrapperClass}
      style={{ width: size, height: size }}
      aria-label={name ?? undefined}
    >
      {inner}
    </div>
  );
}
