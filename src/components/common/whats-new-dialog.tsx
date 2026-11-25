"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/layout/language-provider";
import { useWhatsNewStore } from "@/store/use-whats-new-store";
import type { ChangelogEntry } from "@/lib/changelog";
import { cn } from "@/lib/utils";

// 섹션 heading 영어 → 로컬 라벨 매핑
const SECTION_LABELS: Record<string, Msg> = {
  Features: { key: "common.whats-new-dialog.Features" },
  "Bug Fixes": { key: "common.whats-new-dialog.bugFixes" },
  "Performance Improvements": { key: "common.whats-new-dialog.performance" },
  Documentation: { key: "common.whats-new-dialog.Documentation" },
};

// 빌드 시각(ISO) → "YYYY-MM-DD HH:mm" (브라우저 로컬 타임). 파싱 실패 시 null.
function formatBuildDateTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface WhatsNewDialogProps {
  entries: ChangelogEntry[];
}

export function WhatsNewDialog({ entries }: WhatsNewDialogProps) {
  const { t } = useLanguage();
  const open = useWhatsNewStore((s) => s.open);
  const sync = useWhatsNewStore((s) => s.sync);
  const dismiss = useWhatsNewStore((s) => s.dismiss);

  // 마운트 시 sync → hasUnseen(헤더 배지) 갱신만 수행.
  // 다이얼로그는 자동으로 열지 않고, 헤더 버전 버튼 클릭 시에만 연다.
  React.useEffect(() => {
    sync();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const currentVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
  // 각 버전 시각 표기 우선순위: ① release-times.json 의 릴리스 시각(entry.dateTime)
  // → ② 최신(맨 위) 항목은 빌드(배포) 시각 → ③ CHANGELOG 날짜(date)만.
  // release-times.json 이 채워지면 모든 버전이 날짜+시각으로 표기된다.
  const latestDateTime = formatBuildDateTime(process.env.NEXT_PUBLIC_BUILD_TIME);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent className="sm:max-w-lg max-h-[85dvh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border flex-none">
          <DialogTitle className="text-lg font-semibold flex items-baseline gap-2">
            {t("common.whats-new-dialog.whatSNew")}
            {currentVersion && (
              <span className="text-sm font-mono text-muted-foreground">
                v{currentVersion}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="px-6 py-4 space-y-6">
            {entries.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {t("common.whats-new-dialog.noChangelogAvailable")}
              </p>
            ) : (
              entries.map((entry, idx) => {
                const displayTime =
                  formatBuildDateTime(entry.dateTime) ??
                  (idx === 0 ? latestDateTime : null) ??
                  entry.date;
                return (
                <div key={`${entry.version}-${idx}`} className={cn(idx > 0 && "border-t border-border pt-6")}>
                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-sm font-semibold font-mono">
                      v{entry.version}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {displayTime}
                    </span>
                  </div>

                  {entry.sections.length === 0 ? null : (
                    <div className="space-y-3">
                      {entry.sections.map((section) => {
                        const labelMap = SECTION_LABELS[section.heading];
                        const label = labelMap
                          ? t(labelMap)
                          : section.heading;
                        return (
                          <div key={section.heading}>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                              {label}
                            </h4>
                            <ul className="space-y-1">
                              {section.items.map((item, i) => (
                                <li
                                  key={i}
                                  className="text-sm text-foreground flex gap-2"
                                >
                                  <span className="text-muted-foreground flex-none mt-0.5">·</span>
                                  <span>
                                    {item.scope && (
                                      <span className="font-semibold">
                                        {item.scope}:{" "}
                                      </span>
                                    )}
                                    {item.text}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
