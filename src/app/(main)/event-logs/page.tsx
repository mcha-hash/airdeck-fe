import { Suspense } from "react";
import EventLogsPageClient from "./event-logs-page-client";

export default function EventLogsPage() {
  return (
    <Suspense fallback={null}>
      <EventLogsPageClient />
    </Suspense>
  );
}
