"use client";

import { useEffect } from "react";
import { AirworthinessListPanel } from "@/components/documentation/airworthiness/airworthiness-list-panel";
import { AirworthinessDetailPanel } from "@/components/documentation/airworthiness/airworthiness-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useAirworthinessStore } from "@/store/use-airworthiness-store";

export default function AirworthinessCertificatePage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useAirworthinessStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<AirworthinessDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <AirworthinessListPanel />
    </div>
  );
}
