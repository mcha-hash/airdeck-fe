import { Suspense } from "react";
import TransactionLogsPageClient from "./transaction-logs-page-client";

export default function TransactionLogsPage() {
  return (
    <Suspense fallback={null}>
      <TransactionLogsPageClient />
    </Suspense>
  );
}
