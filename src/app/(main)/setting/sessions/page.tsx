"use client";

import { useState } from "react";
import { AlertCircle, Loader2, LogOut, MonitorDot, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RequirePermission } from "@/components/common/require-permission";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import {
  useActiveSessions,
  useForceLogout,
  type AdminSession,
} from "@/services/admin-sessions";
import { useLanguage } from "@/components/layout/language-provider";
import { formatDateTimeByLang } from "@/lib/tz";
import { cn } from "@/lib/utils";
import { L } from "@/lib/i18n/common";

export default function SessionsPage() {
  return (
    <RequirePermission module="sessions">
      <SessionsContent />
    </RequirePermission>
  );
}

function SessionsContent() {
  const { t, lang } = useLanguage();
  const {
    data: sessions = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useActiveSessions();
  const forceLogout = useForceLogout();
  // 강제 종료 확인 대상 세션 (null = 다이얼로그 닫힘)
  const [target, setTarget] = useState<AdminSession | null>(null);

  const handleForceLogout = async () => {
    if (!target?.sessionId) return;
    try {
      await forceLogout.mutateAsync(target.sessionId);
      toast.success(t({ ko: "세션을 종료했습니다.", en: "Session terminated." }));
    } catch {
      toast.error(
        t({ ko: "세션 종료에 실패했습니다.", en: "Failed to terminate session." }),
      );
    } finally {
      setTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
        <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
        <p className="text-sm">
          {t({ ko: "세션 목록을 불러오는 중...", en: "Loading sessions..." })}
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-3">
            {t({
              ko: "세션 목록을 불러오지 못했습니다.",
              en: "Failed to load sessions.",
            })}
          </p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            {t(L.retry)}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-4 gap-4">
      <ConfirmationModal
        open={target !== null}
        onOpenChange={(o) => {
          if (!o) setTarget(null);
        }}
        title={t({ ko: "세션 강제 종료", en: "Force sign out" })}
        description={
          target?.current
            ? t({
                ko: "본인 세션입니다. 종료하면 다시 로그인해야 합니다. 계속하시겠습니까?",
                en: "This is your own session. You will need to sign in again. Continue?",
              })
            : t({
                ko: `${target?.fullName ?? target?.userId ?? "사용자"} 의 세션을 강제 종료합니다. 계속하시겠습니까?`,
                en: `Force sign out the session of ${target?.fullName ?? target?.userId ?? "this user"}? Continue?`,
              })
        }
        type="danger"
        confirmText={t({ ko: "강제 종료", en: "Sign out" })}
        onConfirm={handleForceLogout}
      />

      {/* 상단 컨트롤 */}
      <div className="flex items-center justify-between flex-none gap-2">
        <p className="text-xs text-muted-foreground min-w-0 flex-1 truncate">
          {t({
            ko: `접속 세션 ${sessions.length}건 · 30초마다 자동 갱신`,
            en: `${sessions.length} active session(s) · Auto-refreshes every 30s`,
          })}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex-none"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5 mr-1.5", isFetching && "animate-spin")}
          />
          {t({ ko: "새로고침", en: "Refresh" })}
        </Button>
      </div>

      {/* 세션 표 */}
      <ScrollArea className="flex-1 min-h-0">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <MonitorDot className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm">
              {t({
                ko: "접속 중인 세션이 없습니다.",
                en: "No active sessions.",
              })}
            </p>
          </div>
        ) : (
          <>
            {/* 모바일 카드 리스트 (md 미만에서만 표시) */}
            <div className="md:hidden space-y-2">
              {sessions.map((session) => {
                const roles = (session.roles ?? []).filter(
                  (r): r is string => r !== null && r !== undefined
                );
                return (
                  <div
                    key={session.sessionId ?? session.userId}
                    className="border border-border rounded-lg p-3 bg-background space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm">
                            {session.fullName ?? session.userId ?? "-"}
                          </span>
                          {session.current && (
                            <Badge
                              variant="outline"
                              className="text-xs px-1.5 py-0 h-4 border-primary text-primary"
                            >
                              {t({ ko: "나", en: "Me" })}
                            </Badge>
                          )}
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {session.employeeNo ?? "-"}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 flex-none text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setTarget(session)}
                        disabled={!session.sessionId || forceLogout.isPending}
                      >
                        <LogOut className="h-3.5 w-3.5 mr-1" />
                        {t({ ko: "강제 종료", en: "Sign out" })}
                      </Button>
                    </div>
                    {roles.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {roles.map((role) => (
                          <Badge
                            key={role}
                            variant="outline"
                            className="text-xs px-2 py-0 h-5 uppercase"
                          >
                            {role}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div className="text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t({ ko: "IP", en: "IP" })}
                        </span>{" "}
                        <span className="font-mono">{session.ipAddress ?? "-"}</span>
                      </div>
                      <div className="text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t({ ko: "로그인", en: "Login" })}
                        </span>{" "}
                        {formatDateTimeByLang(session.started, lang)}
                      </div>
                      <div className="col-span-2 text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t({ ko: "마지막 활동", en: "Last Activity" })}
                        </span>{" "}
                        {formatDateTimeByLang(session.lastAccess, lang)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 데스크톱 표 (md 이상에서만 표시) */}
            <div className="hidden md:block border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "사번", en: "Emp. No." })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "이름", en: "Name" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "역할", en: "Roles" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "IP", en: "IP" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "로그인", en: "Login" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "마지막 활동", en: "Last Activity" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "작업", en: "Actions" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((session) => {
                      // roles 에서 null 제거
                      const roles = (session.roles ?? []).filter(
                        (r): r is string => r !== null && r !== undefined
                      );

                      return (
                        <tr
                          key={session.sessionId ?? session.userId}
                          className="border-b border-border last:border-0 hover:bg-muted/40 transition-colors"
                        >
                          {/* 사번 */}
                          <td className="px-3 py-2 text-center align-middle font-mono text-xs">
                            {session.employeeNo ?? "-"}
                          </td>
                          {/* 이름 + '나' 배지 */}
                          <td className="px-3 py-2 text-center align-middle">
                            <span className="flex items-center justify-center gap-1.5">
                              <span>{session.fullName ?? session.userId ?? "-"}</span>
                              {session.current && (
                                <Badge
                                  variant="outline"
                                  className="text-xs px-1.5 py-0 h-4 border-primary text-primary"
                                >
                                  {t({ ko: "나", en: "Me" })}
                                </Badge>
                              )}
                            </span>
                          </td>
                          {/* 역할 배지 */}
                          <td className="px-3 py-2 text-center align-middle">
                            {roles.length > 0 ? (
                              <span className="flex flex-wrap gap-1 justify-center">
                                {roles.map((role) => (
                                  <Badge
                                    key={role}
                                    variant="outline"
                                    className="text-xs px-2 py-0 h-5 uppercase"
                                  >
                                    {role}
                                  </Badge>
                                ))}
                              </span>
                            ) : (
                              "-"
                            )}
                          </td>
                          {/* IP */}
                          <td className="px-3 py-2 text-center align-middle font-mono text-xs">
                            {session.ipAddress ?? "-"}
                          </td>
                          {/* 로그인 시각 */}
                          <td className="px-3 py-2 text-center align-middle text-xs whitespace-nowrap">
                            {formatDateTimeByLang(session.started, lang)}
                          </td>
                          {/* 마지막 활동 시각 */}
                          <td className="px-3 py-2 text-center align-middle text-xs whitespace-nowrap">
                            {formatDateTimeByLang(session.lastAccess, lang)}
                          </td>
                          {/* 강제 종료 */}
                          <td className="px-3 py-2 text-center align-middle">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setTarget(session)}
                              disabled={!session.sessionId || forceLogout.isPending}
                            >
                              <LogOut className="h-3.5 w-3.5 mr-1" />
                              {t({ ko: "강제 종료", en: "Sign out" })}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </ScrollArea>
    </div>
  );
}
