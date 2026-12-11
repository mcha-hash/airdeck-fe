"use client";

// WNI 기상 화면 공용 조각 — 섹션 카드, 상태 배지, 값 대신 보여주는 상태 안내, 풍향 화살표, 참고 판정.
import type { ReactNode } from "react";
import {
  ArrowUp,
  Ban,
  CircleCheck,
  CircleDashed,
  FlaskConical,
  Hourglass,
  RefreshCw,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import {
  impactDotClass,
  impactLabel,
  type ImpactLevel,
} from "@/lib/flight-weather-impact";
import {
  blockView,
  toneClass,
  windArrowRotation,
  type WniBlockKind,
  type WniStateView,
} from "@/lib/wni-format";

const KIND_ICON: Record<WniBlockKind, typeof Ban> = {
  value: CircleCheck,
  sample: FlaskConical,
  unavailable: Ban,
  notConfigured: Settings2,
  noData: CircleDashed,
  specPending: Hourglass,
};

export function WniSection({
  title,
  description,
  testId,
  badge,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  testId?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={cn("rounded-xl border bg-card shadow-sm", className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold leading-tight">{title}</h3>
            {badge}
          </div>
          {description && (
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** 상태 배지 — 색과 함께 아이콘·글자로 구분한다. */
export function WniStateBadge({
  view,
  className,
}: {
  view: WniStateView;
  className?: string;
}) {
  const { t } = useLanguage();
  const Icon = KIND_ICON[view.kind];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        toneClass(view.tone),
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {t(view.label)}
    </span>
  );
}

/** 값이 없는 블록 — 상태와 서버가 준 사유를 그대로 보여준다. */
export function WniBlockNotice({
  status,
  reason,
  source,
  compact = false,
}: {
  status: string | null | undefined;
  reason?: string | null;
  source?: string | null;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const view = blockView(status);
  return (
    <div
      className={cn(
        "rounded-lg border border-dashed border-border bg-muted/40",
        compact ? "px-3 py-2.5" : "px-4 py-4",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <WniStateBadge view={view} />
        {source && (
          <span className="font-mono text-[11px] text-muted-foreground">{source}</span>
        )}
      </div>
      <p className="mt-2 break-words text-sm text-muted-foreground">
        {reason || t("wni.state.noReason")}
      </p>
    </div>
  );
}

/** 요청 자체가 실패했을 때(네트워크·서버 오류). */
export function WniQueryError({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-destructive">
        <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
        {t("wni.common.loadFailed")}
      </div>
      <Button type="button" variant="outline" size="sm" className="h-8" onClick={onRetry}>
        <RefreshCw className="mr-1 h-3.5 w-3.5" />
        {t("wni.common.retry")}
      </Button>
    </div>
  );
}

export function WniEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

/** 풍향 화살표 — 바람이 가는 쪽을 가리킨다. 무풍(null)은 점. */
export function WindArrow({
  direction,
  className,
}: {
  direction: number | null | undefined;
  className?: string;
}) {
  const { t } = useLanguage();
  const rotation = windArrowRotation(direction);
  if (rotation == null) {
    return (
      <span
        role="img"
        aria-label={t("wni.common.calm")}
        title={t("wni.common.calm")}
        className={cn("inline-flex h-4 w-4 items-center justify-center", className)}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
      </span>
    );
  }
  return (
    <ArrowUp
      aria-hidden
      className={cn("h-4 w-4 shrink-0", className)}
      style={{ transform: `rotate(${rotation}deg)` }}
    />
  );
}

/** 참고 판정(정상/주의/경고) — 점 + 글자. 판정할 값이 없으면 "—". */
export function ImpactMark({ level }: { level: ImpactLevel | null }) {
  const { t } = useLanguage();
  if (!level) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
      <span className={cn("h-2 w-2 rounded-full", impactDotClass(level))} aria-hidden />
      {t(impactLabel(level))}
    </span>
  );
}

// 조회 중 표시 — 살이 차례로 옅어지며 도는 동그란 활동 표시기(Apple 식).
// 살 12개를 30° 씩 돌려 놓고, 전체를 12단계로 끊어서 회전시킨다.
const SPOKES = Array.from({ length: 12 }, (_, i) => i);

export function WniSpinner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn(
        "h-7 w-7 animate-spin text-foreground [animation-duration:1s] [animation-timing-function:steps(12)] motion-reduce:animate-none",
        className,
      )}
    >
      {SPOKES.map((i) => (
        <rect
          key={i}
          x="11"
          y="1.5"
          width="2"
          height="6"
          rx="1"
          fill="currentColor"
          opacity={0.15 + (0.85 * (i + 1)) / 12}
          transform={`rotate(${i * 30} 12 12)`}
        />
      ))}
    </svg>
  );
}

/** 블록 하나가 조회 중일 때 — 자리(높이)를 유지한 채 가운데에 활동 표시기와 문구. */
export function WniLoading({ className, hint }: { className?: string; hint?: string }) {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg bg-muted/40 px-4 py-6 text-center",
        className,
      )}
    >
      <WniSpinner />
      <span className="text-sm text-muted-foreground">{t("wni.common.loading")}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}
