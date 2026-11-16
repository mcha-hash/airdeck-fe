"use client";

import { useRef, useEffect } from "react";
import Link from "@/components/common/link";
import { usePathname } from "@/lib/navigation";
import {
  Users,
  Plane,
  Building2,
  MapPin,
  Briefcase,
  Navigation,
  Shield,
  Stamp,
  Crown,
  Fuel,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 한영 병기 — sidebar(app-lnb) 매핑과 동일 기준
const tabs = [
  { name: { ko: "거래처", en: "Clients" }, href: "/resource/clients", icon: Building2 },
  { name: { ko: "크루", en: "Crew" }, href: "/resource/crew", icon: Briefcase },
  { name: { ko: "기체", en: "Fleet" }, href: "/resource/fleet", icon: Plane },
  { name: { ko: "헬리포트", en: "Heliports" }, href: "/resource/heliports", icon: MapPin },
  { name: { ko: "웨이포인트", en: "Waypoints" }, href: "/resource/waypoints", icon: Navigation },
  { name: { ko: "군 허가", en: "Military Permits" }, href: "/resource/military-permits", icon: Shield },
  { name: { ko: "운항 허가", en: "Ops Clearances" }, href: "/resource/ops-clearances", icon: Stamp },
  { name: { ko: "승객", en: "Passengers" }, href: "/resource/passengers", icon: Users },
  { name: { ko: "VIP 유형", en: "VIP Types" }, href: "/resource/vip-types", icon: Crown },
  { name: { ko: "연료 기본값", en: "Fuel Defaults" }, href: "/resource/fuel-defaults", icon: Fuel },
];

export function ResourceSubnav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [pathname]);

  return (
    <div className="border-b border-border ">
      <div className="relative bg-[color:color-mix(in_oklab,var(--muted)_40%,var(--background))]">
      <nav className="flex gap-1 px-0 overflow-x-auto scrollbar-thin">
        {tabs.map((tab) => {
          const isActive =
            pathname === tab.href || pathname.startsWith(tab.href);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              ref={isActive ? activeRef : undefined}
              className={cn(
                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ",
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
