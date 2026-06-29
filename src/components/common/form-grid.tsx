/**
 * FormGrid — 반응형 폼 레이아웃 래퍼 (컨테이너 쿼리 기반)
 *
 * 사용 예:
 *   <FormGrid cols={2}>
 *     <LabeledField label="출발지" .../>
 *     <LabeledField label="도착지" .../>
 *     <div className="col-span-full">
 *       <Textarea placeholder="메모" />
 *     </div>
 *   </FormGrid>
 *
 * - cols=2: 480px 이상에서 2열
 * - cols=3: 480px→2열, 720px→3열
 * - cols=4: 480px→2열, 720px→3열, 960px→4열
 * - col-span-full 자식은 항상 풀너비(Textarea, 설명 영역 등)
 */

import { cn } from "@/lib/utils";

interface FormGridProps {
  cols?: 2 | 3 | 4;
  gap?: "sm" | "md" | "lg";
  className?: string;
  children: React.ReactNode;
}

const gapClass = {
  sm: "gap-3",
  md: "gap-4",
  lg: "gap-6",
} as const;

const colsClass = {
  2: "@[480px]:grid-cols-2",
  3: "@[480px]:grid-cols-2 @[720px]:grid-cols-3",
  4: "@[480px]:grid-cols-2 @[720px]:grid-cols-3 @[960px]:grid-cols-4",
} as const;

export function FormGrid({
  cols = 2,
  gap = "md",
  className,
  children,
}: FormGridProps) {
  return (
    <div className={cn("@container", className)}>
      <div className={cn("grid grid-cols-1", colsClass[cols], gapClass[gap])}>
        {children}
      </div>
    </div>
  );
}
