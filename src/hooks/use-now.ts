"use client";

import * as React from "react";

// 일정 간격으로 갱신되는 현재 시각(Date) 훅.
// "실제 시간 기준" 판정(ETD 경과 등)을 화면에 자동 반영하기 위해 사용 — 기본 60초 tick.
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
