"use client";

// fpl-list-panel.tsx 가 내부적으로 setRightPanel 을 통해 FplDetailPanel 을 주입하는 구조.
// page.tsx 는 리스트 패널만 렌더링 — Daily Flight Log 패턴과 동일한 분할 레이아웃.
import { FplListPanel } from "@/components/documentation/fpl/fpl-list-panel";

export default function OperationalFPLPage() {
  return (
    <div className="h-full border-r border-border">
      <FplListPanel />
    </div>
  );
}
