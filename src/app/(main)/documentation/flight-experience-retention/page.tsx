"use client";

import { useEffect } from "react";
import { FlightExperienceRetentionListPanel } from "@/components/documentation/flight-experience-retention/flight-experience-retention-list-panel";
import { FlightExperienceRetentionDetailPanel } from "@/components/documentation/flight-experience-retention/flight-experience-retention-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useFlightExperienceRetentionStore } from "@/store/use-flight-experience-retention-store";

export default function FlightExperienceRetentionPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useFlightExperienceRetentionStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<FlightExperienceRetentionDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <FlightExperienceRetentionListPanel />
    </div>
  );
}
