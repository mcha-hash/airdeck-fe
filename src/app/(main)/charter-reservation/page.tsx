import { PageHeader } from "@/components/common/page-header";

export default function PageNamePage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="정기편 예약 관리"
        description="정기편/전세 예약 관련 통합 관리"
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
      </div>
    </div>
  );
}
