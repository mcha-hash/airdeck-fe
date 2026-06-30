import { ListDetailSkeleton } from "@/components/common/page-skeleton";

// 설정 도메인 내부 이동(시스템↔권한↔사용자설정↔세션) 시의 Instant Loading UI.
// PageHeader·서브내비는 setting 레이아웃에 있어 유지되고, 콘텐츠만 스켈레톤으로 교체된다.
export default function Loading() {
  return <ListDetailSkeleton />;
}
