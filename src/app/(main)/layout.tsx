import { AppLNB } from "@/components/layout/app-lnb";
import { AppHeader } from "@/components/layout/app-header";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppLNB />
      <SidebarInset>
        <AppHeader />
        <main className="flex-1 bg-muted/40 p-4 md:p-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
