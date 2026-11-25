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
        title={t("dev.toast-test.page.toastTest")}
        description={t("dev.toast-test.page.devPageDescription")}
      />

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("dev.toast-test.page.sonnerDefaultToasts")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("dev.toast-test.page.sonnerDefaultToastsDesc")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              toast(t("dev.toast-test.page.generalMessage"))
            }
          >
            toast.message
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.success(
                t("dev.toast-test.page.savedSuccessfully")
              )
            }
          >
            toast.success
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.error(
                t("dev.toast-test.page.failedToSave")
              )
            }
          >
            toast.error
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.warning(
                t("dev.toast-test.page.sessionWillExpireSoon")
              )
            }
          >
            toast.warning
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.info(
                t("dev.toast-test.page.systemNoticeScheduledMaintenance")
              )
            }
          >
            toast.info
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("dev.toast-test.page.persistentToastTitle")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("dev.toast-test.page.persistentToastDesc")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              persistentToast.message(
                t("dev.toast-test.page.thisMessageMustBe")
              )
            }
          >
            persistentToast.message
          </Button>
          <Button
            onClick={() =>
              persistentToast.success(
                t("dev.toast-test.page.largeFileUploadComplete")
              )
            }
          >
            persistentToast.success
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              persistentToast.error(
                t("dev.toast-test.page.insufficientPermissionsToSave")
              )
            }
          >
            persistentToast.error
          </Button>
          <Button
            onClick={() =>
              persistentToast.warning(
                t("dev.toast-test.page.sessionWillExpireSoon")
              )
            }
          >
            persistentToast.warning
          </Button>
          <Button
            onClick={() =>
              persistentToast.info(
                t("dev.toast-test.page.systemNoticeScheduledMaintenance_2")
              )
            }
          >
            persistentToast.info
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("dev.toast-test.page.consecutiveCalls")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("dev.toast-test.page.consecutiveCallsDesc")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              persistentToast.info(t("dev.toast-test.page.firstNotification"));
              persistentToast.warning(t("dev.toast-test.page.secondNotification"));
              persistentToast.error(t("dev.toast-test.page.thirdNotification"));
            }}
          >
            {t("dev.toast-test.page.threeConsecutivePersistent")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              toast.success(t("dev.toast-test.page.autoClose1"));
              persistentToast.error(t("dev.toast-test.page.manualClose2"));
              toast.info(t("dev.toast-test.page.autoClose3"));
            }}
          >
            {t("dev.toast-test.page.mixedAutoManual")}
          </Button>
        </div>
      </section>
    </div>
  );
}
