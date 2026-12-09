"use client";

import { useRef, useEffect } from "react";
import Link from "@/components/common/link";
import { usePathname } from "@/lib/navigation";
import {
  Users,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  MonitorDot,
  Presentation,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 한영 병기 — sidebar(app-lnb) 매핑과 동일 기준
const tabs = [
  { name: { key: "setting.setting-subnav.name" }, href: "/setting/users", icon: Users },
  { name: { key: "setting.setting-subnav.name_2" }, href: "/setting/roles", icon: ShieldCheck },
  { name: { key: "setting.setting-subnav.name_3" }, href: "/setting/system", icon: SlidersHorizontal },
  { name: { key: "setting.setting-subnav.name_4" }, href: "/setting/user-settings", icon: UserCog },
  { name: { key: "setting.setting-subnav.name_5" }, href: "/setting/sessions", icon: MonitorDot },
  { name: { key: "setting.setting-subnav.name_6" }, href: "/setting/demo", icon: Presentation },
] as const;

export function SettingSubnav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [pathname]);

  return (
    <div className="border-b border-border">
      <div className="relative bg-[color:color-mix(in_oklab,var(--muted)_40%,var(--background))]">
      <nav className="flex gap-1 overflow-x-auto scrollbar-thin-themed">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              ref={isActive ? activeRef : undefined}
              className={cn(
                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                isActive
                  ? "border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border dark:text-muted-foreground/70 dark:hover:text-foreground dark:hover:border-border/80 hover:bg-muted/40 dark:hover:bg-muted/20"
              )}
            >
              <Icon className="h-4 w-4" />
              {t(tab.name)}
            </Link>
          );
        })}
      </nav>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[color:color-mix(in_oklab,var(--muted)_40%,var(--background))] to-transparent md:hidden" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[color:color-mix(in_oklab,var(--muted)_40%,var(--background))] to-transparent md:hidden" aria-hidden />
      </div>
    </div>
  );
}
