import { PageHeader } from "@/components/common/page-header";

export default function PageNamePage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="자원 관리"
        description="K-Aviation 운항 관련 자원 통합 관리"
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
      </div>
    </div>
  );
}
