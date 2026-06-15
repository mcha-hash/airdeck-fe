"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";
import { useNow } from "@/hooks/use-now";
import { scheduleKeys } from "@/services/schedule";
import { aircraftKeys } from "@/services/aircraft";
import { crewKeys } from "@/services/crew";
import { heliportKeys } from "@/services/heliport";

type LangMap = { ko: string; en: string };

const LABEL_UPDATED: LangMap = { ko: "업데이트", en: "Updated" };
const LABEL_REFRESH: LangMap = { ko: "새로고침", en: "Refresh" };

const AUTO_REFRESH_MS = 60_000;

export function DashboardRefreshBar() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  // 초기값 null — SSR/첫 CSR 렌더에서 시각 텍스트를 출력하지 않아 hydration 불일치(React #418) 방지.
  // 마운트 후 클라이언트 시각으로 채운다.
  const [lastRefreshed, setLastRefreshed] = React.useState<Date | null>(null);
  // useNow 로 현재 시각 1초 tick — 표시 갱신용
  const now = useNow(1_000);

  const invalidate = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: scheduleKeys.all });
    void qc.invalidateQueries({ queryKey: aircraftKeys.all });
    void qc.invalidateQueries({ queryKey: crewKeys.all });
    void qc.invalidateQueries({ queryKey: heliportKeys.all });
    setLastRefreshed(new Date());
  }, [qc]);

  // 마운트 시 클라이언트 시각으로 초기화
  React.useEffect(() => {
    setLastRefreshed(new Date());
  }, []);

  // 60초 자동 무효화
  React.useEffect(() => {
    const id = window.setInterval(invalidate, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [invalidate]);

  const timeLabel = lastRefreshed
    ? `${lastRefreshed.getHours().toString().padStart(2, "0")}:${lastRefreshed
        .getMinutes()
        .toString()
        .padStart(2, "0")}:${lastRefreshed.getSeconds().toString().padStart(2, "0")}`
    : "--:--:--";
  // now 를 읽어서 리렌더 트리거(표시는 lastRefreshed 기준)
  void now;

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
