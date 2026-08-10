import { cn } from "@/lib/utils";

/**
 * 실적 지표 칩 — 라벨(상) + 값(하). 실적 조회 탭(기단·승무원) 공용.
 * 두 화면의 지표 카드가 시각적으로 어긋나지 않도록 한 곳에서 관리한다.
 */
export function StatCell({
  label,
  value,
  emphasis = false,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  /** 핵심 지표(총 편수·총 비행시간)를 보조 지표보다 크게 강조. */
  emphasis?: boolean;
  /** 취소 건수처럼 0 이 아닐 때 주의를 끌어야 하는 값. */
  tone?: "default" | "danger";
}) {
  return (
    <div
      className={cn(
        "rounded-md border px-2.5 py-2",
        tone === "danger"
          ? "border-destructive/20 bg-destructive/10"
          : emphasis
            ? "border-primary/20 bg-primary/5"
            : "border-border/60 bg-muted/30",
      )}
    >
      <div
        className={cn(
          "text-xs truncate",
          tone === "danger" ? "text-destructive/80" : "text-muted-foreground",
        )}
        title={label}
      >
        {label}
      </div>
      <div
        className={cn(
          "font-semibold tabular-nums",
          emphasis ? "text-lg" : "text-sm",
          tone === "danger"
            ? "text-destructive"
            : emphasis
              ? "text-primary"
              : "text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}
