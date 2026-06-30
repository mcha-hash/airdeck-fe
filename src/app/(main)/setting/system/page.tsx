"use client";

import * as React from "react";
import { SystemSettingsForm } from "@/components/setting/system/system-settings-form";
import { AboutSection } from "@/components/setting/system/about-section";
import { RequirePermission } from "@/components/common/require-permission";

export default function SystemPage() {
  return (
    <RequirePermission module="setting">
      <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <SystemSettingsForm />
        </div>
        <div className="flex-none border-t border-border bg-background p-4">
          <AboutSection />
        </div>
      </div>
    </RequirePermission>
  );
}
