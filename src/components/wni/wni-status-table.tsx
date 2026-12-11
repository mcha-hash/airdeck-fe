"use client";

// 연동 상태 — /status 의 features 중 지금 실제로 쓸 수 있는 것만 보여준다(사용자 지시).
// 사용 불가·사양 대기·미설정 항목은 화면에 올리지 않는다.
import { useLanguage } from "@/components/layout/language-provider";
import { blockView, featureView } from "@/lib/wni-format";
import { useWniStatus, useWniUpperHazard } from "@/services/wni";
import {
  WniEmpty,
  WniLoading,
  WniQueryError,
  WniSection,
  WniStateBadge,
} from "@/components/wni/wni-common";

export function WniStatusTable() {
  const { t } = useLanguage();
  const query = useWniStatus();
  // /status 가 LIVE 라고 해도 그 기능의 실제 호출이 값을 주지 않으면 쓸 수 없는 것이다.
  // 상공 악천후는 실제 호출(/upper-hazard) 결과로 한 번 더 확인한다(확인 전에는 올리지 않는다).
  const upperHazard = useWniUpperHazard();
  const upperHazardLive = blockView(upperHazard.data?.status).hasValue;
  const features = (query.data?.features ?? []).filter(
    (f) =>
      featureView(f.status).kind === "value" &&
      (f.endpoint !== "upper-hazard" || upperHazardLive),
  );
  const liveView = featureView("LIVE");

  return (
    <WniSection
      testId="wni-status"
      title={t("wni.status.title")}
      description={t("wni.status.description")}
      actions={
        features.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <WniStateBadge view={liveView} />
            <span className="text-sm font-semibold tabular-nums">{features.length}</span>
          </span>
        )
      }
    >
      {query.isError ? (
        <WniQueryError onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <WniLoading className="min-h-40" />
      ) : !features.length ? (
        <WniEmpty>{t("wni.status.empty")}</WniEmpty>
      ) : (
        <>
          {!query.data?.enabled && (
            <p className="mb-3 text-sm font-medium text-destructive">{t("wni.status.disabled")}</p>
          )}
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-border bg-muted/50">
                <tr className="text-left text-xs font-semibold text-muted-foreground">
                  <th className="px-3 py-2">{t("wni.status.colFeature")}</th>
                  <th className="px-3 py-2">{t("wni.status.colStatus")}</th>
                  <th className="px-3 py-2">{t("wni.status.colNote")}</th>
                </tr>
              </thead>
              <tbody>
                {features.map((f) => (
                  <tr key={f.feature} className="border-b border-border align-top last:border-b-0">
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{f.feature}</div>
                      {f.wniApi && (
                        <div className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">
                          {f.wniApi}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <WniStateBadge view={liveView} />
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{f.note ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </WniSection>
  );
}
