"use client";

import type { Msg } from "@/lib/i18n";
import type { ReactNode } from "react";
import Link from "@/components/common/link";
import { usePathname } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  CloudSun,
  Calendar,
  CalendarClock,
  Kanban,
  UserCheck,
  Package,
  FileText,
  Settings,
  BookMarked,
  ChevronRight,
  SquareChartGantt,
  Building2,
  MapPin,
  IdCard,
  ShieldCheck,
  KeyRound,
  SlidersHorizontal,
  Helicopter,
  Scale,
  ClipboardList,
  ClipboardPen,
  Notebook,
  UsersRound,
  UserCog,
  History,
  Waypoints,
  FileCheck,
  Ticket,
  Activity,
  Award,
  Scroll,
  BadgeCheck,
  Crown,
  Fuel,
  PersonStanding,
  Users,
  MonitorDot,
  Megaphone,
  Gauge,
  Volume2,
  FileBadge,
  RadioTower,
  MapPinCheck,
  ClipboardCheck,
  Presentation,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { usePermissions, resolveModuleFromHref } from "@/hooks/use-permissions";
import { useLanguage } from "@/components/layout/language-provider";
import { BrandMark } from "@/components/common/brand-mark";

// 한영 번역 맵 타입
type LangMap = Msg;

type NavItemChild = {
  title: LangMap;
  href: string;
  icon: ReactNode;
};

type NavItem = {
  title: LangMap;
  href: string;
  icon: ReactNode;
  children?: NavItemChild[];
};

const navItems: NavItem[] = [
  {
    title: { key: "layout.app-lnb.title" },
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_2" },
    href: "/charter-reservation",
    icon: <Calendar className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_3" },
    href: "/schedule",
    icon: <CalendarClock className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_4" },
    href: "/fleet-schedule",
    icon: <Kanban className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_5" },
    href: "/crew-schedule",
    icon: <UserCheck className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_6" },
    href: "/notam",
    icon: <Megaphone className="w-5 h-5" />,
  },
  {
    title: { key: "wni.menu.title" },
    href: "/wni-weather",
    icon: <CloudSun className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_7" },
    href: "/resource/clients",
    icon: <Package className="w-5 h-5" />,
    children: [
      {
        title: { key: "layout.app-lnb.title_8" },
        href: "/resource/clients",
        icon: <Building2 className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_9" },
        href: "/resource/crew",
        icon: <IdCard className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_10" },
        href: "/resource/fleet",
        icon: <Helicopter className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_11" },
        href: "/resource/heliports",
        icon: <MapPin className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_12" },
        href: "/resource/heliport-clearances",
        icon: <ClipboardCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_13" },
        href: "/resource/waypoints",
        icon: <Waypoints className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_14" },
        href: "/resource/military-permits",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_15" },
        href: "/resource/ops-clearances",
        icon: <FileCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_16" },
        href: "/resource/passengers",
        icon: <PersonStanding className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_17" },
        href: "/resource/vip-types",
        icon: <Crown className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_18" },
        href: "/resource/fuel-defaults",
        icon: <Fuel className="h-4 w-4" />,
      },
    ],
  },
  {
    title: { key: "layout.app-lnb.title_19" },
    href: "/documentation/management",
    icon: <FileText className="w-5 h-5" />,
    children: [
      {
        title: { key: "layout.app-lnb.title_20" },
        href: "/documentation/daily-flight-log",
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_21" },
        href: "/documentation/operational-fpl",
        icon: <SquareChartGantt className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_22" },
        href: "/documentation/wb",
        icon: <Scale className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_23" },
        href: "/documentation/briefing",
        icon: <ClipboardPen className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_24" },
        href: "/documentation/logbook",
        icon: <Notebook className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_25" },
        href: "/documentation/airworthiness-certificate",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_26" },
        href: "/documentation/operating-limitations",
        icon: <Gauge className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_27" },
        href: "/documentation/noise-certificate",
        icon: <Volume2 className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_28" },
        href: "/documentation/registration-certificate",
        icon: <FileBadge className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_29" },
        href: "/documentation/radio-station-license",
        icon: <RadioTower className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_30" },
        href: "/documentation/passenger-manifest",
        icon: <UsersRound className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_31" },
        href: "/documentation/takeoff-landing-permit",
        icon: <Ticket className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_32" },
        href: "/documentation/off-airport-landing-permit",
        icon: <MapPinCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_33" },
        href: "/documentation/flight-experience-certificate",
        icon: <Award className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_34" },
        href: "/documentation/flight-career-certificate",
        icon: <Scroll className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_35" },
        href: "/documentation/flight-experience-retention",
        icon: <BadgeCheck className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_36" },
        href: "/documentation/management",
        icon: <BookMarked className="h-4 w-4" />,
      },
    ],
  },
  {
    title: { key: "layout.app-lnb.title_37" },
    href: "/event-logs",
    icon: <History className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_38" },
    href: "/transaction-logs",
    icon: <Activity className="w-5 h-5" />,
  },
  {
    title: { key: "layout.app-lnb.title_39" },
    href: "/setting/system",
    icon: <Settings className="w-5 h-5" />,
    children: [
      {
        title: { key: "layout.app-lnb.title_40" },
        href: "/setting/users",
        icon: <Users className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_41" },
        href: "/setting/roles",
        icon: <KeyRound className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_42" },
        href: "/setting/system",
        icon: <SlidersHorizontal className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_43" },
        href: "/setting/user-settings",
        icon: <UserCog className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_44" },
        href: "/setting/sessions",
        icon: <MonitorDot className="h-4 w-4" />,
      },
      {
        title: { key: "layout.app-lnb.title_45" },
        href: "/setting/demo",
        icon: <Presentation className="h-4 w-4" />,
      },
    ],
  },
];

export function AppLNB() {
  const pathname = usePathname();
  const { canRead } = usePermissions();
  const { t } = useLanguage();

  const visibleNavItems = navItems
    .map((item) => {
      // 자식이 있는 메뉴: 보이는 자식 기준으로 게이팅. 부모 모듈로 하드 숨김하지 않고
      // (예: 설정 메뉴의 개인 설정은 전 역할 노출되어야 함) 부모 링크는 첫 visible 자식으로 보정.
      if (item.children) {
        const visibleChildren = item.children.filter((child) => {
          const childModule = resolveModuleFromHref(child.href);
          return !childModule || canRead(childModule);
        });
        if (visibleChildren.length === 0) return null;
        return {
          ...item,
          href: visibleChildren[0].href,
          children: visibleChildren,
        };
      }
      const itemModule = resolveModuleFromHref(item.href);
      if (itemModule && !canRead(itemModule)) return null;
      return item;
    })
    .filter((item): item is NavItem => item !== null);

  return (
    <Sidebar className="border-r border-border bg-card print:hidden">
      <SidebarHeader className="border-b border-border h-16">
        <Link
          href="/dashboard"
          aria-label={t("layout.app-lnb.goToDashboard")}
          className="flex h-12 items-center gap-3 px-6 whitespace-nowrap transition-opacity hover:opacity-80"
        >
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <BrandMark className="w-5 h-5 text-primary-foreground" />
          </div>
          {/* 브랜드 워드마크는 글자 크기 설정(--font-scale)에 비례 확대되면 고정폭 헤더에서
              깨지므로, 스케일 토큰(text-base) 대신 고정 크기(text-[1rem])로 스케일에서 제외한다.
              두 단어를 wrapper 로 묶어 ACROSS↔AIRDECK 간격만 gap-1(4px)로 좁힌다. */}
          <span className="flex flex-col leading-tight">
            <span className="flex items-baseline gap-1">
              <span className="text-[1rem] font-semibold">ACROSS</span>
              <span className="text-[1rem]">
                <span className="font-semibold">AIR</span>
                <span className="font-medium text-muted-foreground">DECK</span>
              </span>
            </span>
            {/* 기상 자료 협업사 표기 — 공식 로고 파일을 받으면 이 글자를 로고 이미지로 바꾼다. */}
            <span className="text-[0.625rem] font-medium tracking-wide text-muted-foreground">
              with <span className="text-foreground">Weathernews</span>
            </span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="p-4">
        <nav className="space-y-1">
          {visibleNavItems.map((item) => {
            const hasChildren =
              Array.isArray(item.children) && item.children.length > 0;
            const children: NavItemChild[] = hasChildren
              ? (item.children ?? [])
              : [];
            const isChildActive = children.some((child) =>
              pathname.startsWith(child.href),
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
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                  aria-expanded={hasChildren ? isExpanded : undefined}
                >
                  {item.icon}
                  <span className="flex-1">{t(item.title)}</span>
                  {hasChildren && (
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 transition-transform",
                        isExpanded ? "rotate-90" : "rotate-0",
                      )}
                    />
                  )}
                </Link>
                {hasChildren && (
                  <div
                    className={cn(
                      "ml-11 flex flex-col gap-1 overflow-hidden  border-l border-border/60 pl-4 transition-all",
                      isExpanded ? "max-h-[2000px] py-2" : "max-h-0 py-0",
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
                              : "text-muted-foreground hover:text-foreground dark:text-foreground/80 dark:hover:text-foreground",
                          )}
                        >
                          <span className="flex items-center gap-2">
                            {child.icon}
                            {t(child.title)}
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
      <SidebarFooter className="items-center border-t border-border py-4">
        {/* 라이트: 원본 색상 그대로. 다크: brightness-0 로 단색 검정화 후 invert 로 흰색 전환
            (대한항공 로고는 단색 fill 이라 invert 단독 사용 시 원색이 반전된 엉뚱한 색이 됨). */}
        <img
          src="/logo__koreanair.svg"
          alt="Korean Air"
          width={205}
          height={40}
          className="h-[30px] w-auto max-w-full dark:brightness-0 dark:invert"
        />
      </SidebarFooter>
    </Sidebar>
  );
}
