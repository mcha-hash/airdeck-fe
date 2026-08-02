"use client";

import { useEffect } from "react";
import { GenericDocumentListPanel } from "@/components/documentation/generic/generic-document-list-panel";
import { GenericDocumentDetailPanel } from "@/components/documentation/generic/generic-document-detail-panel";
import { useDocumentSelection } from "@/components/documentation/generic/document-panel-config";
import { offAirportLandingPermitConfig as config } from "@/components/documentation/off-airport-landing-permit/config";
import { useDocumentationStore } from "@/store/use-documentation-store";

export default function OffAirportLandingPermitPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useDocumentSelection(config.docType);

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<GenericDocumentDetailPanel config={config} />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <GenericDocumentListPanel config={config} />
    </div>
  );
}
