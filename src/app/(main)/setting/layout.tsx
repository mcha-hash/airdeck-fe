"use client";
import * as React from "react";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { SettingSubnav } from "@/components/setting/setting-subnav";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function SettingLayout({ children }: { children: ReactNode }) {
  const [rightPanel, setRightPanel] = React.useState<React.ReactNode | null>(
    null
  );
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(60);

  const handleCreate = () => {
    // This is a placeholder. Each setting page will need its own implementation.
    console.log("Create new setting item");
  };

  const defaultRightPanel = (
    <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
      <div className="text-center text-muted-foreground">
        <p className="text-sm font-medium mb-2">No item selected</p>
        <p className="text-xs mb-4">
          Select an item from the list to view details
        </p>
        <Button onClick={handleCreate} variant="outline" size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Create New Setting
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Settings"
        description="Area for securely managing users, permissions, and system environments"
      />
      <SettingSubnav />
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={children}
          rightPanel={rightPanel || defaultRightPanel}
        />
      </div>
    </div>
  );
}
