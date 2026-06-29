"use client";

import { useEffect } from "react";
import { BriefingListPanel } from "@/components/documentation/briefing/briefing-list-panel";
import { BriefingDetailPanel } from "@/components/documentation/briefing/briefing-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useBriefingStore } from "@/store/use-briefing-store";

export default function BriefingPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useBriefingStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<BriefingDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <BriefingListPanel />
    </div>
  );
}
