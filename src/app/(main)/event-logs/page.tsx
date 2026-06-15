import { Suspense } from "react";
import { RequirePermission } from "@/components/common/require-permission";
import EventLogsPageClient from "./event-logs-page-client";

export default function EventLogsPage() {
  return (
    <Suspense fallback={null}>
      <RequirePermission module="logs">
        <EventLogsPageClient />
      </RequirePermission>
    </Suspense>
  );
}
