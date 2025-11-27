import { PageHeader } from "@/components/common/page-header";

export default function PageNamePage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="문서 관리"
        description="브리핑 시트, ATC FPL, W&B Sheet 등 문서 생성 및 관리"
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
      </div>
    </div>
  );
}
