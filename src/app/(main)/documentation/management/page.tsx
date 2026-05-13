"use client";

import * as React from "react";
import { ManagementContent } from "@/components/documentation/management/management-content";
import { useDocumentationStore } from "@/store/use-documentation-store";

export default function ManagementPage() {
  const { setRightPanel } = useDocumentationStore();

  // Management 페이지는 전체 폭 단일 컨테이너 — 분할 패널 우측 영역 비움.
  React.useEffect(() => {
    setRightPanel(<div className="h-full" />);
    return () => setRightPanel(null);
  }, [setRightPanel]);

  return (
    <div className="h-full border-r border-border">
      <ManagementContent />
    </div>
  );
}
