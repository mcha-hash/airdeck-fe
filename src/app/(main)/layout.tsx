import { AppLNB } from "@/components/layout/app-lnb";
import { AppHeader } from "@/components/layout/app-header";
import { SidebarProvider } from "@/components/ui/sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <div className="min-h-screen w-full">
        <AppLNB />
        <div className="ml-64 flex flex-col">
          <AppHeader />
          <main className="flex-1 bg-muted/40 p-4 md:p-8">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
