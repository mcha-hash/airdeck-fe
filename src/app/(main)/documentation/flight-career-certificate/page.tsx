"use client";

import { useEffect } from "react";
import { FlightCareerCertificateListPanel } from "@/components/documentation/flight-career-certificate/flight-career-certificate-list-panel";
import { FlightCareerCertificateDetailPanel } from "@/components/documentation/flight-career-certificate/flight-career-certificate-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useFlightCareerCertificateStore } from "@/store/use-flight-career-certificate-store";

export default function FlightCareerCertificatePage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useFlightCareerCertificateStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<FlightCareerCertificateDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <FlightCareerCertificateListPanel />
    </div>
  );
}
