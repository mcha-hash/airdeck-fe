"use client";

import Link from "@/components/common/link";
import { RequirePermission } from "@/components/common/require-permission";
import { useLanguage } from "@/components/layout/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

// 시연 시나리오 단계 (순서대로 진행)
const STEPS = [
  { href: "/dashboard", title: "setting.demo.step1Title", desc: "setting.demo.step1Desc" },
  { href: "/charter-reservation", title: "setting.demo.step2Title", desc: "setting.demo.step2Desc" },
  { href: "/schedule", title: "setting.demo.step3Title", desc: "setting.demo.step3Desc" },
  { href: "/crew-schedule", title: "setting.demo.step4Title", desc: "setting.demo.step4Desc" },
  { href: "/documentation/operational-fpl", title: "setting.demo.step5Title", desc: "setting.demo.step5Desc" },
  { href: "/documentation/wb", title: "setting.demo.step6Title", desc: "setting.demo.step6Desc" },
  { href: "/documentation/briefing", title: "setting.demo.step7Title", desc: "setting.demo.step7Desc" },
  { href: "/documentation/daily-flight-log", title: "setting.demo.step8Title", desc: "setting.demo.step8Desc" },
] as const;

export default function DemoPage() {
  const { t } = useLanguage();

  return (
    <RequirePermission module="setting">
      <ScrollArea className="h-full">
        <div className="flex flex-col gap-4 p-4 md:p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">{t({ key: "setting.demo.title" })}</h2>
            <p className="text-sm text-muted-foreground">{t({ key: "setting.demo.description" })}</p>
          </div>
          <ol className="flex flex-col gap-2">
            {STEPS.map((step, i) => (
              <li
                key={step.href}
                className="flex items-center gap-3 rounded-lg border border-border bg-card p-3"
              >
                <Badge variant="secondary" className="h-6 w-6 shrink-0 justify-center rounded-full p-0">
                  {i + 1}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{t({ key: step.title })}</p>
                  <p className="text-xs text-muted-foreground">{t({ key: step.desc })}</p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={step.href}>{t({ key: "setting.demo.go" })}</Link>
                </Button>
              </li>
            ))}
          </ol>
        </div>
      </ScrollArea>
    </RequirePermission>
  );
}
