"use client";

import { useEffect } from "react";
import { WbListPanel } from "@/components/documentation/wb/wb-list-panel";
import { WbDetailPanel } from "@/components/documentation/wb/wb-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useWbStore } from "@/store/use-wb-store";

export default function WeightBalancePage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useWbStore();

  useEffect(() => {
    setRightPanel(<WbDetailPanel />);

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <WbListPanel />
    </div>
  );
}
