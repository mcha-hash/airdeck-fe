"use client";

import { useEffect } from "react";
import { TakeoffLandingPermitListPanel } from "@/components/documentation/takeoff-landing-permit/takeoff-landing-permit-list-panel";
import { TakeoffLandingPermitDetailPanel } from "@/components/documentation/takeoff-landing-permit/takeoff-landing-permit-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useTakeoffLandingPermitStore } from "@/store/use-takeoff-landing-permit-store";

export default function TakeoffLandingPermitPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = useTakeoffLandingPermitStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<TakeoffLandingPermitDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <TakeoffLandingPermitListPanel />
    </div>
  );
}
