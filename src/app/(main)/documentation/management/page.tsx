"use client";

import { useEffect } from "react";
import { ManagementListPanel } from "@/components/documentation/management/management-list-panel";
import { ManagementDetailPanel } from "@/components/documentation/management/management-detail-panel";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useManagementStore } from "@/store/use-management-store";

export default function ManagementPage() {
  const { setRightPanel } = useDocumentationStore();
  const { selected } = useManagementStore();

  useEffect(() => {
    if (selected) {
      setRightPanel(<ManagementDetailPanel />);
    } else {
      setRightPanel(null);
    }

    return () => {
      setRightPanel(null);
    };
  }, [setRightPanel, selected]);

  return (
    <div className="h-full border-r border-border">
      <ManagementListPanel />
    </div>
  );
}
