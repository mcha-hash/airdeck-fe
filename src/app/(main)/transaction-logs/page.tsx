import { Suspense } from "react";
import { RequirePermission } from "@/components/common/require-permission";
import TransactionLogsPageClient from "./transaction-logs-page-client";

export default function TransactionLogsPage() {
  return (
    <Suspense fallback={null}>
      <RequirePermission module="logs">
        <TransactionLogsPageClient />
      </RequirePermission>
    </Suspense>
  );
}
