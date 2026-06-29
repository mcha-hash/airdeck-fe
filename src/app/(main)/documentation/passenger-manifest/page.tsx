"use client";

import { useEffect } from "react";
import { PassengerManifestListPanel } from "@/components/documentation/passenger-manifest/passenger-manifest-list-panel";
import { PassengerManifestDetailPanel } from "@/components/documentation/passenger-manifest/passenger-manifest-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { usePassengerManifestStore } from "@/store/use-passenger-manifest-store";

export default function PassengerManifestPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selectedDoc } = usePassengerManifestStore();

  useEffect(() => {
    if (selectedDoc) {
      setRightPanel(<PassengerManifestDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selectedDoc]);

  return (
    <div className="h-full border-r border-border">
      <PassengerManifestListPanel />
    </div>
  );
}
