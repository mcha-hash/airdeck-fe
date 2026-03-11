"use client";

import * as React from "react";
import { SystemSettingsForm } from "@/components/setting/system/system-settings-form";

export default function SystemPage() {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <SystemSettingsForm />
      </div>
    </div>
  );
}
