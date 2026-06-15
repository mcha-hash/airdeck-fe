import { Suspense } from "react";
import { RequirePermission } from "@/components/common/require-permission";
import UsersPageClient from "./users-page-client";

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <RequirePermission module="setting">
        <UsersPageClient />
      </RequirePermission>
    </Suspense>
  );
}
