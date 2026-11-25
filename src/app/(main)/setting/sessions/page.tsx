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
      toast.success(t("setting.sessions.page.sessionTerminated"));
    } catch {
      toast.error(
        t("setting.sessions.page.failedToTerminateSession"),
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
          {t("setting.sessions.page.loadingSessions")}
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
            {t("setting.sessions.page.failedToLoadSessions")}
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
        title={t("setting.sessions.page.forceSignOut")}
        description={
          target?.current
            ? t("setting.sessions.page.thisIsYourOwn")
            : t("setting.sessions.page.forceSignOutThe", { name: target?.fullName ?? target?.userId ?? t("setting.sessions.page.thisUser") })
        }
        type="danger"
        confirmText={t("setting.sessions.page.signOut")}
        onConfirm={handleForceLogout}
      />

      {/* 상단 컨트롤 */}
      <div className="flex items-center justify-between flex-none gap-2">
        <p className="text-xs text-muted-foreground min-w-0 flex-1 truncate">
          {t("setting.sessions.page.sessionscountActiveSessionS", { sessionsCount: sessions.length })}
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
          {t("setting.sessions.page.refresh")}
        </Button>
      </div>

      {/* 세션 표 */}
      <ScrollArea className="flex-1 min-h-0">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <MonitorDot className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm">
              {t("setting.sessions.page.noActiveSessions")}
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
                              {t("setting.sessions.page.me")}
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
                        {t("setting.sessions.page.signOut")}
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
                          {t("setting.sessions.page.ip")}
                        </span>{" "}
                        <span className="font-mono">{session.ipAddress ?? "-"}</span>
                      </div>
                      <div className="text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t("setting.sessions.page.login")}
                        </span>{" "}
                        {formatDateTimeByLang(session.started, lang)}
                      </div>
                      <div className="col-span-2 text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {t("setting.sessions.page.lastActivity")}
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
                        {t("setting.sessions.page.empNo")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.name")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.roles")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.ip")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.login")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.lastActivity")}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t("setting.sessions.page.actions")}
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
                                  {t("setting.sessions.page.me")}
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
                              {t("setting.sessions.page.signOut")}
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
