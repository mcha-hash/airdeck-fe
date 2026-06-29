"use client";

import { useEffect } from "react";
import { LogbookListPanel } from "@/components/documentation/logbook/logbook-list-panel";
import { LogbookDetailPanel } from "@/components/documentation/logbook/logbook-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useLogbookStore } from "@/store/use-logbook-store";

export default function LogbookPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useLogbookStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<LogbookDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <LogbookListPanel />
    </div>
  );
}
