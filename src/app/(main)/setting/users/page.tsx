import { Suspense } from "react";
import UsersPageClient from "./users-page-client";

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <UsersPageClient />
    </Suspense>
  );
}
