"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookMarked,
  SquareChartGantt,
  Diameter,
  FileText,
  ClipboardList,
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
    name: { ko: "문서 관리", en: "Documents Management" },
    href: "/documentation/management",
    icon: BookMarked,
  },
];

export function DocumentSubnav() {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <div className="border-b border-border">
      <nav className="flex gap-1 overflow-x-auto scrollbar-thin">
        {tabs.map((tab) => {
          const isActive =
            pathname === tab.href || pathname.startsWith(tab.href);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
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
    </div>
  );
}
