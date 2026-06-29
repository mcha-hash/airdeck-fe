"use client";

import { useEffect } from "react";
import { FlightExperienceCertificateListPanel } from "@/components/documentation/flight-experience-certificate/flight-experience-certificate-list-panel";
import { FlightExperienceCertificateDetailPanel } from "@/components/documentation/flight-experience-certificate/flight-experience-certificate-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useFlightExperienceCertificateStore } from "@/store/use-flight-experience-certificate-store";

export default function FlightExperienceCertificatePage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useFlightExperienceCertificateStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<FlightExperienceCertificateDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <FlightExperienceCertificateListPanel />
    </div>
  );
}
