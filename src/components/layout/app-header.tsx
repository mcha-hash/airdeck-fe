"use client";

import { useRouter } from "@/lib/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme-toggle";
import { useTheme } from "./theme-provider";
import { LanguageToggle } from "./language-toggle";
import { useLanguage } from "./language-provider";
import { BackendStatus } from "./backend-status";
import { EventLogsPopover } from "./event-logs-popover";
import { ToastHistoryPopover } from "./toast-history-popover";
import { SessionCountdown } from "./session-countdown";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useWhatsNewStore } from "@/store/use-whats-new-store";
import { cn } from "@/lib/utils";

export function AppHeader() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { canRead } = usePermissions();
  const { lang, t } = useLanguage();
  const { toggleTheme } = useTheme();
  const hasUnseen = useWhatsNewStore((s) => s.hasUnseen);
  const openWhatsNew = useWhatsNewStore((s) => s.openDialog);
  // UserInfoResponse 필드: fullName(표시명), loginId(아이디)
  const displayName = user?.fullName || user?.loginId || "User";
  const initials = displayName.slice(0, 3).toUpperCase();
  // 역할 — 표기는 user-card 와 동일하게 BE enum 원문 대문자(ADMIN/OPERATOR).
  // department·position 은 /auth/me 에만 있고 사용자 CRUD 스키마에 없어 항상 null 이라 쓰지 않는다.
  const roleLabel = (user?.roles ?? []).join(", ");

  const handleProfile = () => {
    if (user?.loginId) {
      router.push(`/setting/users?loginId=${encodeURIComponent(user.loginId)}`);
    } else {
      router.push("/setting/users");
    }
  };

  const handleSystem = () => {
    router.push("/setting/system");
  };

  const handleUserSettings = () => {
    router.push("/setting/user-settings");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 print:hidden">
      <div className="flex h-full w-full items-center justify-between px-3 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-4">
          <SidebarTrigger />

          <time className="hidden sm:block text-sm font-medium text-foreground">
            {(() => {
              // 현재 날짜를 "yyyy.M.d EEE" 형태(예: 2025.12.2 Tue)로 포맷하기 위한 함수
              const date = new Date();
              const year = date.getFullYear();
              const month = date.getMonth() + 1;
              const day = date.getDate();
              // 현재 언어에 따라 요일 locale 전환 (ko: 월/화/수, en: MON/TUE...)
              const weekday =
                lang === "ko"
                  ? date.toLocaleDateString("ko-KR", { weekday: "short" })
                  : date
                      .toLocaleDateString("en-US", { weekday: "short" })
                      .toUpperCase();
              return `${year}.${month}.${day} ${weekday}`;
            })()}
          </time>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-4">
          <SessionCountdown />

          <BackendStatus />

          {/* 버전 칩 — 모바일(sm 미만)에서 숨김 */}
          <div className="hidden sm:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={openWhatsNew}
                  aria-label={t({ ko: "업데이트 내역", en: "What's New" })}
                  className={cn(
                    "relative inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 h-9 text-xs font-mono transition-colors",
                    "text-muted-foreground border-border bg-transparent hover:bg-accent hover:text-foreground",
                  )}
                >
                  v{process.env.NEXT_PUBLIC_APP_VERSION ?? ""}
                  {hasUnseen && (
                    <span
                      className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-info ring-2 ring-background"
                      aria-label="new update"
                    />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "업데이트 내역", en: "What's New" })}
              </TooltipContent>
            </Tooltip>
          </div>

          {/* 보조 아이콘 — 모바일(sm 미만)에서 숨겨 우상단 잘림 방지 */}
          <div className="hidden sm:flex items-center gap-1.5">
            <ThemeToggle />
            {canRead("logs") && <EventLogsPopover />}
            <ToastHistoryPopover />
          </div>

          <LanguageToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                aria-label={t({ ko: "사용자 메뉴", en: "User menu" })}
              >
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold">
                  {initials}
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                <div>{displayName}</div>
                {roleLabel && (
                  <div className="text-xs font-normal uppercase text-muted-foreground">
                    {roleLabel}
                  </div>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {/* 테마 전환 — 모바일 전용 (데스크톱은 헤더의 ThemeToggle 아이콘 사용) */}
              <DropdownMenuItem className="sm:hidden" onClick={toggleTheme}>
                {t({ ko: "테마 전환", en: "Toggle theme" })}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="sm:hidden" />
              {canRead("setting") ? (
                <>
                  <DropdownMenuItem onClick={handleProfile}>
                    {t({ ko: "프로필", en: "Profile" })}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSystem}>
                    {t({ ko: "시스템", en: "System" })}
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onClick={handleUserSettings}>
                  {t({ ko: "사용자 설정", en: "User Settings" })}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => logout()}>
                {t({ ko: "로그아웃", en: "Logout" })}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
