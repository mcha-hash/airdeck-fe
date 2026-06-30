import { ListDetailSkeleton } from "@/components/common/page-skeleton";

// 리소스 도메인 내부 이동(크루↔기체↔헬리포트 등) 시의 Instant Loading UI.
// PageHeader·서브내비는 resource 레이아웃에 있어 유지되고, 콘텐츠만 스켈레톤으로 교체된다.
export default function Loading() {
  return <ListDetailSkeleton />;
}
