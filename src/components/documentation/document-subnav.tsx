"use client";

import { useRef, useEffect } from "react";
import Link from "@/components/common/link";
import { usePathname } from "@/lib/navigation";
import {
  BookMarked,
  SquareChartGantt,
  Diameter,
  FileText,
  ClipboardList,
  Notebook,
  UsersRound,
  Stamp,
  Award,
  ScrollText,
  Briefcase,
  ShieldCheck,
  Gauge,
  Volume2,
  FileBadge,
  RadioTower,
  MapPinCheck,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 한영 병기 — sidebar(app-lnb) 매핑과 동일 기준
const tabs = [
  {
    name: { key: "documentation.document-subnav.name" },
    href: "/documentation/daily-flight-log",
    icon: ClipboardList,
  },
  {
    name: { key: "documentation.document-subnav.name_2" },
    href: "/documentation/operational-fpl",
    icon: SquareChartGantt,
  },
  { name: { key: "documentation.document-subnav.name_3" }, href: "/documentation/wb", icon: Diameter },
  { name: { key: "documentation.document-subnav.name_4" }, href: "/documentation/briefing", icon: FileText },
  {
    name: { key: "documentation.document-subnav.name_5" },
    href: "/documentation/logbook",
    icon: Notebook,
  },
  {
    name: { key: "documentation.document-subnav.name_6" },
    href: "/documentation/airworthiness-certificate",
    icon: ShieldCheck,
  },
  {
    name: { key: "documentation.document-subnav.name_7" },
    href: "/documentation/operating-limitations",
    icon: Gauge,
  },
  {
    name: { key: "documentation.document-subnav.name_8" },
    href: "/documentation/noise-certificate",
    icon: Volume2,
  },
  {
    name: { key: "documentation.document-subnav.name_9" },
    href: "/documentation/registration-certificate",
    icon: FileBadge,
  },
  {
    name: { key: "documentation.document-subnav.name_10" },
    href: "/documentation/radio-station-license",
    icon: RadioTower,
  },
  {
    name: { key: "documentation.document-subnav.name_11" },
    href: "/documentation/passenger-manifest",
    icon: UsersRound,
  },
  {
    name: { key: "documentation.document-subnav.name_12" },
    href: "/documentation/takeoff-landing-permit",
    icon: Stamp,
  },
  {
    name: { key: "documentation.document-subnav.name_13" },
    href: "/documentation/off-airport-landing-permit",
    icon: MapPinCheck,
  },
  {
    name: { key: "documentation.document-subnav.name_14" },
    href: "/documentation/flight-experience-certificate",
    icon: Award,
  },
  {
    name: { key: "documentation.document-subnav.name_15" },
    href: "/documentation/flight-career-certificate",
    icon: ScrollText,
  },
  {
    name: { key: "documentation.document-subnav.name_16" },
    href: "/documentation/flight-experience-retention",
    icon: Briefcase,
  },
  {
    name: { key: "documentation.document-subnav.name_17" },
    href: "/documentation/management",
    icon: BookMarked,
  },
] as const;

export function DocumentSubnav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [pathname]);

  return (
    <div className="border-b border-border">
      <div className="relative bg-[color:color-mix(in_oklab,var(--muted)_40%,var(--background))]">
      {/* data-demo-region: 시연 흐름 바(Shift+D)의 "문서 종류별 정리" 배지가
          이 탭 줄을 지목한다 — 문서 화면 어디에 있든 같은 줄이 보인다. */}
      <nav
        className="flex gap-1 overflow-x-auto scrollbar-thin-themed"
        data-demo-region="document-types"
      >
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
                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                isActive
                  ? "border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border dark:text-muted-foreground/70 dark:hover:text-foreground dark:hover:border-border/80 hover:bg-muted/40 dark:hover:bg-muted/20",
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
