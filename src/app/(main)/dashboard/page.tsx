import { PageHeader } from "@/components/common/page-header";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="Dashboard"
        description="K-Aviation Dashboard"
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
        <div>
          <p> test </p>
        </div>
      </div>
    </div>
  );
}
