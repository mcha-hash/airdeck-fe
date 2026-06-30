import { PageSkeleton } from "@/components/common/page-skeleton";

// 최상위 페이지(dashboard·schedule·charter-reservation·fleet/crew-schedule·logs 등) 및
// 도메인 레이아웃(resource/setting/documentation) 최초 진입 시의 Instant Loading UI.
// LNB·헤더는 (main) 레이아웃에 있어 유지되고, 콘텐츠 영역만 스켈레톤으로 즉시 교체된다.
export default function Loading() {
  return <PageSkeleton />;
}
