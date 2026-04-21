"use client";

import { toast } from "sonner";
import { persistentToast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";

export default function ToastTestPage() {
  return (
    <div className="flex flex-col gap-6 p-4">
      <PageHeader
        title="Toast Test"
        description="Sonner 토스트 동작 확인용 개발 페이지 (LNB 미노출)"
      />

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">sonner 기본 토스트</h2>
          <p className="text-sm text-muted-foreground">
            기본 duration 후 자동 소멸 · 닫기 버튼 없음
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => toast("일반 메시지입니다")}>
            toast.message
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.success("성공적으로 저장되었습니다")}
          >
            toast.success
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.error("저장에 실패했습니다")}
          >
            toast.error
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.warning("세션이 곧 만료됩니다")}
          >
            toast.warning
          </Button>
          <Button
            variant="outline"
            onClick={() => toast.info("시스템 공지: 오늘 23시 정기점검")}
          >
            toast.info
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">persistentToast (수동 닫기)</h2>
          <p className="text-sm text-muted-foreground">
            duration: Infinity · 우측 X 버튼으로만 닫힘
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => persistentToast.message("직접 닫아야 하는 일반 메시지")}
          >
            persistentToast.message
          </Button>
          <Button
            onClick={() =>
              persistentToast.success("대용량 파일 업로드 완료 — 확인 후 닫아주세요")
            }
          >
            persistentToast.success
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              persistentToast.error("권한이 없어 저장할 수 없습니다 — 관리자 문의")
            }
          >
            persistentToast.error
          </Button>
          <Button
            onClick={() => persistentToast.warning("세션이 곧 만료됩니다")}
          >
            persistentToast.warning
          </Button>
          <Button
            onClick={() =>
              persistentToast.info("시스템 공지: 내일 새벽 2시 정기점검 예정")
            }
          >
            persistentToast.info
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">연속 호출 (스택 동작 확인)</h2>
          <p className="text-sm text-muted-foreground">
            여러 건이 쌓였을 때 순서·표시·개별 닫기가 정상 동작하는지
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              persistentToast.info("첫 번째 알림");
              persistentToast.warning("두 번째 알림");
              persistentToast.error("세 번째 알림");
            }}
          >
            3개 연속 persistent
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              toast.success("자동 닫힘 1");
              persistentToast.error("수동 닫힘 2");
              toast.info("자동 닫힘 3");
            }}
          >
            자동/수동 혼합
          </Button>
        </div>
      </section>
    </div>
  );
}
