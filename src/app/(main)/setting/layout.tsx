import * as React from "react";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { SettingSubnav } from "@/components/setting/setting-subnav";

export default function SettingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ key: "setting.layout.settings" }}
        description={{ key: "setting.layout.areaForSecurelyManaging" }}
      />
      <SettingSubnav />
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
