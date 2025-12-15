import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { ResourceSubnav } from "@/components/resource/resource-subnav";

export default function ResourceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Resource Management"
        description="This is the page that manages all other resources."
      />
      <ResourceSubnav />
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
