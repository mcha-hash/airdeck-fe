"use client";

// daily-flight-log-list-panel.tsx 가 내부적으로 setRightPanel 을 통해
// DailyFlightLogDetailPanel 을 주입하는 구조.
// page.tsx 는 리스트 패널만 렌더링 — FPL 패턴과 동일한 분할 레이아웃.
import { DailyFlightLogListPanel } from "@/components/documentation/daily-flight-log/daily-flight-log-list-panel";

export default function DailyFlightLogPage() {
  return (
    <div className="h-full border-r border-border">
      <DailyFlightLogListPanel />
    </div>
  );
}
