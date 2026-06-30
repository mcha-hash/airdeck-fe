import { ListSkeleton } from "@/components/common/page-skeleton";

// 문서 도메인 내부 이동(문서 양식 간 전환) 시의 Instant Loading UI.
// PageHeader·서브내비·우측 디테일 패널은 documentation 레이아웃에 있어 유지되고,
// 좌측 리스트 패널(leftPanel=children)만 스켈레톤으로 교체된다.
export default function Loading() {
  return <ListSkeleton />;
}
