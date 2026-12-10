"use client";

import { useState } from "react";
import { Keyboard, Play } from "lucide-react";

import { cn } from "@/lib/utils";
import { RequirePermission } from "@/components/common/require-permission";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/components/layout/language-provider";
import { PresentationStyleOptions } from "@/components/presentation/presentation-hud";
import { PRESENTATION_SCENARIOS } from "@/lib/presentation/scenarios";
import { usePresentationStore } from "@/store/use-presentation-store";

// 설정 › 프레젠테이션 — 왼쪽에 고른 주제의 내용, 오른쪽에 주제 목록.
// 주제를 누르면 그 시나리오가 바로 재생된다(재생기는 (main) 레이아웃의 PresentationPlayer).
// 정의: docs/16-presentation.md
// 관리자(ADMIN) 전용 — 설정 메뉴와 같은 권한이다. 시나리오가 비행계획서 생성·운항 추가/삭제처럼
// 실제로 쓰기를 하므로 읽기 전용 계정에서는 재생할 수 없다.
export default function PresentationPage() {
  return (
    <RequirePermission module="setting">
      <PresentationTopics />
    </RequirePermission>
  );
}

function PresentationTopics() {
  const { t } = useLanguage();
  const start = usePresentationStore((s) => s.start);
  const options = usePresentationStore((s) => s.options);
  const setOption = usePresentationStore((s) => s.setOption);
  // 마우스를 올리거나 포커스한 주제 — 왼쪽에 그 주제의 단계를 미리 보여준다.
  const [previewId, setPreviewId] = useState(PRESENTATION_SCENARIOS[0].id);
  const preview =
    PRESENTATION_SCENARIOS.find((s) => s.id === previewId) ?? PRESENTATION_SCENARIOS[0];
  const PreviewIcon = preview.icon;

  return (
    <div className="grid h-full grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
      {/* 왼쪽: 고른 주제의 내용 + 화면 방식 */}
      <ScrollArea className="hidden min-h-0 rounded-xl border bg-card lg:block">
        <div className="flex flex-col gap-6 p-6">
          <div>
            <h2 className="text-lg font-semibold">{t("presentation.page.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("presentation.page.description")}
            </p>
          </div>

          <div className="rounded-xl border bg-background p-5" data-testid="presentation-preview">
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <PreviewIcon className="size-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold">{t(preview.title)}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t(preview.summary)}
                </p>
              </div>
            </div>
            <ol className="mt-5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {preview.steps.map((step, index) => (
                <li key={index} className="flex items-center gap-2.5 text-sm">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="truncate">{t(step.title)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border bg-background p-5">
            <p className="text-sm font-semibold">{t("presentation.page.styleTitle")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("presentation.page.styleDescription")}
            </p>
            <div className="mt-4 max-w-md">
              <PresentationStyleOptions options={options} onOption={setOption} t={t} />
            </div>
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Keyboard className="size-4" />
            {t("presentation.page.keyboard")}
          </p>
        </div>
      </ScrollArea>

      {/* 오른쪽: 주제 목록 */}
      <ScrollArea className="min-h-0 rounded-xl border bg-card">
        <div className="flex flex-col gap-2 p-4">
          <p className="px-1 text-sm font-semibold text-muted-foreground">
            {t("presentation.page.topics")}
          </p>
          {PRESENTATION_SCENARIOS.map((scenario, index) => {
            const Icon = scenario.icon;
            const active = scenario.id === preview.id;
            return (
              <div
                key={scenario.id}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setPreviewId(scenario.id)}
                onFocus={() => setPreviewId(scenario.id)}
                onClick={() => start(scenario.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    start(scenario.id);
                  }
                }}
                className={cn(
                  "group flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                )}
                data-testid={`presentation-topic-${scenario.id}`}
              >
                <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t(scenario.title)}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("presentation.page.stepCount", { count: scenario.steps.length })}
                  </p>
                </div>
                <Button size="sm" variant={active ? "default" : "outline"} tabIndex={-1} className="shrink-0">
                  <Play />
                  {t("presentation.page.start")}
                </Button>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
