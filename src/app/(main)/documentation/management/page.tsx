"use client";

import * as React from "react";
import { ManagementContent } from "@/components/documentation/management/management-content";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useIsMobileView } from "@/hooks/use-mobile";

export default function ManagementPage() {
  const { setRightPanel } = useDocumentationStore();
  const isMobileView = useIsMobileView();

  // Management 페이지는 전체 폭 단일 컨테이너 — 분할 패널 우측 영역 비움.
  // 모바일에서는 null 로 두어 mobileShow="left" 로 ManagementContent 가 보이도록 함.
  // 데스크톱/undefined(초기) 는 빈 div 유지 → 우측에 defaultRightPanel 노출 방지.
  React.useEffect(() => {
    setRightPanel(isMobileView === true ? null : <div className="h-full" />);
    return () => setRightPanel(null);
  }, [setRightPanel, isMobileView]);

  return (
    <div className="h-full border-r border-border">
      <ManagementContent />
    </div>
  );
}
