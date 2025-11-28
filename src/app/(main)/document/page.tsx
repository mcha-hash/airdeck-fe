import { PageHeader } from "@/components/common/page-header";

export default function PageNamePage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="Document management"
        description="Create and manage documents such as briefing sheets, ATC FPL, and W&B sheets."
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
      </div>
    </div>
  );
}
