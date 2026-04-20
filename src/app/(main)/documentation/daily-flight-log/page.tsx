"use client";

import { useEffect } from "react";
import { DailyFlightLogListPanel } from "@/components/documentation/daily-flight-log/daily-flight-log-list-panel";
import { DailyFlightLogDetailPanel } from "@/components/documentation/daily-flight-log/daily-flight-log-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useDailyFlightLogStore } from "@/store/use-daily-flight-log-store";

export default function DailyFlightLogPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedLog } = useDailyFlightLogStore();

  useEffect(() => {
    // Update right panel when selection changes
    setRightPanel(<DailyFlightLogDetailPanel />);
    
    return () => {
      // Clear right panel when leaving the page
      setRightPanel(null);
    };
  }, [setRightPanel, selectedLog]);

  return (
    <div className="h-full border-r border-border">
      <DailyFlightLogListPanel />
    </div>
  );
}
