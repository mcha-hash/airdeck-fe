import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/page-header";
import { ResourceSubnav } from "@/components/resource/resource-subnav";

export default function ResourceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col p-4 w-full h-full">
      <PageHeader
        title="Resource Management"
        description="This is the page that manages all other resources."
      />
      <ResourceSubnav />
      <div className="flex-1 overflow-auto rounded-xl mt-2 border bg-card text-card-foreground shadow-sm p-6">
        <div className="mx-auto w-full ">{children}</div>
      </div>
    </div>
  );
}
