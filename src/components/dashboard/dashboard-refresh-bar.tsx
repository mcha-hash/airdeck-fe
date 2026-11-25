"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import { RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";
import { scheduleKeys } from "@/services/schedule";
import { aircraftKeys } from "@/services/aircraft";
import { crewKeys } from "@/services/crew";
import { heliportKeys } from "@/services/heliport";

type LangMap = Msg;

const LABEL_UPDATED: LangMap = { key: "dashboard.dashboard-refresh-bar.labelUpdated" };
const LABEL_REFRESH: LangMap = { key: "dashboard.dashboard-refresh-bar.labelRefresh" };

const AUTO_REFRESH_MS = 60_000;

export function DashboardRefreshBar() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  // 초기값 null — SSR/첫 CSR 렌더에서 시각 텍스트를 출력하지 않아 hydration 불일치(React #418) 방지.
  // 마운트 후 클라이언트 시각으로 채운다.
  const [lastRefreshed, setLastRefreshed] = React.useState<Date | null>(null);

  // 수동 새로고침 — 사용자가 명시적으로 누르므로 마스터 포함 전체 무효화.
  const invalidate = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: scheduleKeys.all });
    void qc.invalidateQueries({ queryKey: aircraftKeys.all });
    void qc.invalidateQueries({ queryKey: crewKeys.all });
    void qc.invalidateQueries({ queryKey: heliportKeys.all });
    setLastRefreshed(new Date());
  }, [qc]);

  // 자동 무효화 — 실제로 자주 변하는 운항 스케줄만. 마스터(aircraft/crew/heliport)는
  // 준정적이라 staleTime 캐시로 관리되므로 60초마다 깨우지 않는다(불필요 왕복 제거).
  const autoInvalidate = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: scheduleKeys.all });
    setLastRefreshed(new Date());
  }, [qc]);

  // 마운트 시 클라이언트 시각으로 초기화
  React.useEffect(() => {
    setLastRefreshed(new Date());
  }, []);

  // 60초 자동 무효화 — 숨은 탭에서는 건너뛰고(트래픽 절약), 다시 보이면 1회 catch-up 하여 신선도 유지.
  React.useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      autoInvalidate();
    }, AUTO_REFRESH_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") autoInvalidate();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoInvalidate]);

  const timeLabel = lastRefreshed
    ? `${lastRefreshed.getHours().toString().padStart(2, "0")}:${lastRefreshed
        .getMinutes()
        .toString()
        .padStart(2, "0")}:${lastRefreshed.getSeconds().toString().padStart(2, "0")}`
    : "--:--:--";

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>
        {t(LABEL_UPDATED)} {timeLabel}
      </span>
      <Button
        size="sm"
        variant="outline"
        className="h-6 gap-1 px-2 text-xs"
        onClick={invalidate}
      >
        <RefreshCw className="h-3 w-3" />
        {t(LABEL_REFRESH)}
      </Button>
    </div>
  );
}
