import * as React from "react";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { SettingSubnav } from "@/components/setting/setting-subnav";

export default function SettingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "설정", en: "Settings" }}
        description={{
          ko: "사용자·권한·시스템 환경을 안전하게 관리하는 영역",
          en: "Area for securely managing users, permissions, and system environments",
        }}
      />
      <SettingSubnav />
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
