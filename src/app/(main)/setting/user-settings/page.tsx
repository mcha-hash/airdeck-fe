"use client";

import * as React from "react";
import { UserSettingsForm } from "@/components/setting/user-settings/user-settings-form";

export default function UserSettingsPage() {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <UserSettingsForm />
      </div>
    </div>
  );
}
