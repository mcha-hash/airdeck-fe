"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Users,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
} from "lucide-react";

import { cn } from "@/lib/utils";

const tabs = [
  { name: "Users", href: "/setting/users", icon: Users },
  { name: "Roles & Permissions", href: "/setting/roles", icon: ShieldCheck },
  { name: "System Settings", href: "/setting/system", icon: SlidersHorizontal },
  { name: "User Settings", href: "/setting/user-settings", icon: UserCog },
];

export function SettingSubnav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-border">
      <nav className="flex gap-1 overflow-x-auto scrollbar-thin">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                isActive
                  ? "border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border dark:text-muted-foreground/70 dark:hover:text-foreground dark:hover:border-border/80 hover:bg-muted/40 dark:hover:bg-muted/20"
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
