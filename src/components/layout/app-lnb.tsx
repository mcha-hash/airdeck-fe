"use client";

import type { ReactNode } from "react";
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
  Navigation2,
  ChevronRight,
  Plane,
  Building2,
  MapPin,
  Briefcase,
  ShieldCheck,
  SlidersHorizontal,
  Helicopter,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";

type NavItemChild = {
  title: string;
  href: string;
  icon: ReactNode;
};

type NavItem = {
  title: string;
  href: string;
  icon: ReactNode;
  children?: NavItemChild[];
};

const navItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    title: "Charter Reservation",
    href: "/charter-reservation",
    icon: <Calendar className="w-5 h-5" />,
  },
  {
    title: "Schedule",
    href: "/schedule",
    icon: <Clock className="w-5 h-5" />,
  },
  {
    title: "Crew Management",
    href: "/crew",
    icon: <Users className="w-5 h-5" />,
  },
  {
    title: "Fleet Management",
    href: "/aircraft",
    icon: <Helicopter className="w-5 h-5" />,
  },
  {
    title: "Resource Management",
    href: "/resource/clients",
    icon: <Package className="w-5 h-5" />,
    children: [
      {
        title: "Clients",
        href: "/resource/clients",
        icon: <Building2 className="h-4 w-4" />,
      },
      {
        title: "Crew",
        href: "/resource/crew",
        icon: <Briefcase className="h-4 w-4" />,
      },
      {
        title: "Fleet",
        href: "/resource/fleet",
        icon: <Helicopter className="h-4 w-4" />,
      },
      {
        title: "Heliports",
        href: "/resource/heliports",
        icon: <MapPin className="h-4 w-4" />,
      },
      {
        title: "Passengers",
        href: "/resource/passengers",
        icon: <Users className="h-4 w-4" />,
      },
    ],
  },
  {
    title: "Document Management",
    href: "/document",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    title: "Settings",
    href: "/setting/system",
    icon: <Settings className="w-5 h-5" />,
    children: [
      {
        title: "Users",
        href: "/setting/users",
        icon: <Users className="h-4 w-4" />,
      },
      {
        title: "Roles & Permissions",
        href: "/setting/roles",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        title: "System Settings",
        href: "/setting/system",
        icon: <SlidersHorizontal className="h-4 w-4" />,
      },
    ],
  },
];

export function AppLNB() {
  const pathname = usePathname();

  return (
    <Sidebar className="border-r border-border bg-card">
      <SidebarHeader className="border-b border-border h-16">
        <div className="flex h-12 items-center gap-3 px-6">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Navigation2 className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold">ACROSS-HELI</span>
        </div>
      </SidebarHeader>
      <SidebarContent className="p-4">
        <nav className="space-y-1">
          {navItems.map((item) => {
            const hasChildren =
              Array.isArray(item.children) && item.children.length > 0;
            const children: NavItemChild[] = hasChildren
              ? item.children ?? []
              : [];
            const isChildActive = children.some((child) =>
              pathname.startsWith(child.href)
            );
            const isActive = pathname === item.href || isChildActive;
            const isExpanded = hasChildren ? isActive : false;

            return (
              <div key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                  aria-expanded={hasChildren ? isExpanded : undefined}
                >
                  {item.icon}
                  <span className="flex-1">{item.title}</span>
                  {hasChildren && (
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 transition-transform",
                        isExpanded ? "rotate-90" : "rotate-0"
                      )}
                    />
                  )}
                </Link>
                {hasChildren && (
                  <div
                    className={cn(
                      "ml-11 flex flex-col gap-1 overflow-hidden  border-l border-border/60 pl-4 transition-all",
                      isExpanded ? "max-h-64 py-2" : "max-h-0 py-0"
                    )}
                  >
                    {children.map((child) => {
                      const childActive = pathname.startsWith(child.href);
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            "text-sm transition-colors my-1 block rounded-md px-2 py-1",
                            childActive
                              ? "bg-primary/10 text-primary font-semibold dark:bg-primary/40 dark:text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground dark:text-foreground/80 dark:hover:text-foreground"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            {child.icon}
                            {child.title}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
