"use client";

import { toast } from "sonner";
import { persistentToast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";
import { useLanguage } from "@/components/layout/language-provider";

export default function ToastTestPage() {
  const { t } = useLanguage();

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
          <Button
            variant="outline"
            onClick={() =>
              toast(t({ ko: "일반 메시지입니다", en: "General message." }))
            }
          >
            toast.message
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.success(
                t({ ko: "성공적으로 저장되었습니다", en: "Saved successfully." })
              )
            }
          >
            toast.success
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.error(
                t({ ko: "저장에 실패했습니다", en: "Failed to save." })
              )
            }
          >
            toast.error
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.warning(
                t({ ko: "세션이 곧 만료됩니다", en: "Session will expire soon." })
              )
            }
          >
            toast.warning
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.info(
                t({
                  ko: "시스템 공지: 오늘 23시 정기점검",
                  en: "System notice: Scheduled maintenance at 23:00 today.",
                })
              )
            }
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
            onClick={() =>
              persistentToast.message(
                t({
                  ko: "직접 닫아야 하는 일반 메시지",
                  en: "This message must be closed manually.",
                })
              )
            }
          >
            persistentToast.message
          </Button>
          <Button
            onClick={() =>
              persistentToast.success(
                t({
                  ko: "대용량 파일 업로드 완료 — 확인 후 닫아주세요",
                  en: "Large file upload complete — please review and close.",
                })
              )
            }
          >
            persistentToast.success
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              persistentToast.error(
                t({
                  ko: "권한이 없어 저장할 수 없습니다 — 관리자 문의",
                  en: "Insufficient permissions to save — please contact your administrator.",
                })
              )
            }
          >
            persistentToast.error
          </Button>
          <Button
            onClick={() =>
              persistentToast.warning(
                t({ ko: "세션이 곧 만료됩니다", en: "Session will expire soon." })
              )
            }
          >
            persistentToast.warning
          </Button>
          <Button
            onClick={() =>
              persistentToast.info(
                t({
                  ko: "시스템 공지: 내일 새벽 2시 정기점검 예정",
                  en: "System notice: Scheduled maintenance at 02:00 tomorrow.",
                })
              )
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
              persistentToast.info(t({ ko: "첫 번째 알림", en: "First notification." }));
              persistentToast.warning(t({ ko: "두 번째 알림", en: "Second notification." }));
              persistentToast.error(t({ ko: "세 번째 알림", en: "Third notification." }));
            }}
          >
            3개 연속 persistent
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              toast.success(t({ ko: "자동 닫힘 1", en: "Auto-close 1." }));
              persistentToast.error(t({ ko: "수동 닫힘 2", en: "Manual-close 2." }));
              toast.info(t({ ko: "자동 닫힘 3", en: "Auto-close 3." }));
            }}
          >
            자동/수동 혼합
          </Button>
        </div>
      </section>
    </div>
  );
}
