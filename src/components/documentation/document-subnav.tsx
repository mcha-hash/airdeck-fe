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
    name: { ko: "운항일지", en: "Daily Flight Log" },
    href: "/documentation/daily-flight-log",
    icon: ClipboardList,
  },
  {
    name: { ko: "운항 FPL", en: "Operational FPL" },
    href: "/documentation/operational-fpl",
    icon: SquareChartGantt,
  },
  { name: { ko: "중량/평형", en: "W&B" }, href: "/documentation/wb", icon: Diameter },
  { name: { ko: "브리핑 시트", en: "Briefing Sheet" }, href: "/documentation/briefing", icon: FileText },
  {
    name: { ko: "로그북", en: "Logbook" },
    href: "/documentation/logbook",
    icon: Notebook,
  },
  {
    name: { ko: "감항증명서", en: "Airworthiness Cert." },
    href: "/documentation/airworthiness-certificate",
    icon: ShieldCheck,
  },
  {
    name: { ko: "운용한계지정서", en: "Operating Limitations" },
    href: "/documentation/operating-limitations",
    icon: Gauge,
  },
  {
    name: { ko: "소음증명서", en: "Noise Cert." },
    href: "/documentation/noise-certificate",
    icon: Volume2,
  },
  {
    name: { ko: "등록증명서", en: "Registration Cert." },
    href: "/documentation/registration-certificate",
    icon: FileBadge,
  },
  {
    name: { ko: "무선국 허가증", en: "Radio Station License" },
    href: "/documentation/radio-station-license",
    icon: RadioTower,
  },
  {
    name: { ko: "탑승객 명단", en: "Passenger Manifest" },
    href: "/documentation/passenger-manifest",
    icon: UsersRound,
  },
  {
    name: { ko: "이착륙 허가", en: "Takeoff/Landing Permit" },
    href: "/documentation/takeoff-landing-permit",
    icon: Stamp,
  },
  {
    name: { ko: "장외 이착륙장 허가", en: "Off-Airport Landing Permit" },
    href: "/documentation/off-airport-landing-permit",
    icon: MapPinCheck,
  },
  {
    name: { ko: "비행 경험 증명", en: "Flight Experience Cert." },
    href: "/documentation/flight-experience-certificate",
    icon: Award,
  },
  {
    name: { ko: "비행 경력 증명", en: "Flight Career Cert." },
    href: "/documentation/flight-career-certificate",
    icon: ScrollText,
  },
  {
    name: { ko: "비행 경험 보유", en: "Flight Experience Retention" },
    href: "/documentation/flight-experience-retention",
    icon: Briefcase,
  },
  {
    name: { ko: "문서 관리", en: "Document Management" },
    href: "/documentation/management",
    icon: BookMarked,
  },
];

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
