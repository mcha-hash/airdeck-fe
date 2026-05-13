"use client";

import { usePersistentToastStore } from "@/store/use-persistent-toast-store";

export function PersistentToastBadge() {
  const count = usePersistentToastStore((s) => s.count);
  if (count === 0) return null;
  return (
    <div
      role="status"
      aria-label={`${count}개의 수동 닫기 알림 대기중`}
      className="pointer-events-none fixed top-3 right-4 z-[99999] flex h-6 min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-destructive-foreground shadow-md ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </div>
  );
}
