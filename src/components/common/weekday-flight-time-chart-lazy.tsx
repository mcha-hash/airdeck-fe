"use client";

import dynamic from "@/lib/dynamic";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// recharts 는 대시보드 초기 번들에서 무겁기 때문에 코드분할로 분리한다.
// 서버 컴포넌트인 dashboard/page.tsx 에서 dynamic 을 직접 쓸 수 없어
// 이 클라이언트 래퍼를 경계로 둔다.
export const WeekdayFlightTimeChart = dynamic(
  () =>
    import("./weekday-flight-time-chart").then(
      (mod) => mod.WeekdayFlightTimeChart
    ),
  {
    loading: () => (
      <Card>
        <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-48" />
        </CardHeader>
        <CardContent className="space-y-3 px-4 pb-4">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-[220px] w-full rounded-md" />
        </CardContent>
      </Card>
    ),
  }
);
