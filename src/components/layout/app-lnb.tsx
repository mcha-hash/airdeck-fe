"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Calendar,
  Clock,
  Users,
  PlaneTakeoff,
  Package,
  FileText,
  Settings,
} from "lucide-react";

const navItems = [
  {
    title: "대시보드",
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    title: "정기편 예약",
    href: "/charter-reservation",
    icon: <Calendar className="w-5 h-5" />,
  },
  {
    title: "운항스케줄",
    href: "/schedule",
    icon: <Clock className="w-5 h-5" />,
  },
  {
    title: "승무원 관리",
    href: "/crew",
    icon: <Users className="w-5 h-5" />,
  },
  {
    title: "기단 관리",
    href: "/aircraft",
    icon: <PlaneTakeoff className="w-5 h-5" />,
  },
  {
    title: "자원 관리",
    href: "/resource",
    icon: <Package className="w-5 h-5" />,
  },
  {
    title: "문서 관리",
    href: "/document",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    title: "시스템 세팅",
    href: "/setting",
    icon: <Settings className="w-5 h-5" />,
  },
];

export function AppLNB() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-border bg-card">
      <div className="flex h-16 items-center gap-3 border-b border-border px-6">
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
          <PlaneTakeoff className="w-5 h-5 text-primary-foreground" />
        </div>
        <span className="text-lg font-semibold">PLANNER-HELI</span>
      </div>
      <nav className="p-4 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
              pathname === item.href
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            {item.icon}
            {item.title}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
