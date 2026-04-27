import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { ResourceSubnav } from "@/components/resource/resource-subnav";

export default function ResourceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "리소스 관리", en: "Resource Management" }}
        description={{
          ko: "거래처·크루·기체·헬리포트·승객 등 운항에 필요한 모든 리소스를 관리합니다",
          en: "This is the page that manages all other resources.",
        }}
      />
      <ResourceSubnav />
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
