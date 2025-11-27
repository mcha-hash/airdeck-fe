import { PageHeader } from "@/components/common/page-header";

export default function PageNamePage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="시스템 세팅"
        description="관리자 시스템 관리 페이지"
      ></PageHeader>
    </div>
  );
}
