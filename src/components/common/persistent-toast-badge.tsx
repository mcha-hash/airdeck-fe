"use client";

import { usePersistentToastStore } from "@/store/use-persistent-toast-store";
import { useLanguage } from "@/components/layout/language-provider";

export function PersistentToastBadge() {
  const { t } = useLanguage();
  const count = usePersistentToastStore((s) => s.count);
  if (count === 0) return null;
  return (
    <div
      role="status"
      aria-label={t("common.persistent-toast-badge.pendingManualCloseToasts", { count })}
      className="pointer-events-none fixed top-3 right-4 z-[99999] flex h-6 min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-destructive-foreground shadow-md ring-2 ring-background"
    >
      {count > 99 ? "99+" : count}
    </div>
  );
}
