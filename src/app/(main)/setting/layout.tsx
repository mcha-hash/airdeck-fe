import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { SettingSubnav } from "@/components/setting/setting-subnav";

export default function SettingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col p-4 w-full h-full">
      <PageHeader
        title="Settings"
        description="Area for securely managing users, permissions, and system environments"
      />
      <SettingSubnav />
      <div className="flex-1 overflow-auto rounded-xl mt-2 border bg-card text-card-foreground shadow-sm p-6">
        <div className="mx-auto w-full">{children}</div>
      </div>
    </div>
  );
}
