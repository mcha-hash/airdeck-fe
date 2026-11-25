"use client";

import type { Msg } from "@/lib/i18n";
import {
  ExternalLink,
  MapPin,
  Plane,
  Radar,
  Satellite,
  TreePine,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/layout/language-provider";

type LangMap = Msg;

const TITLE: LangMap = { key: "dashboard.quick-action-panel.title" };

interface ExternalAction {
  label: string;
  hint: LangMap;
  href: string;
  icon: typeof Plane;
}

// 운항 디스패처가 매일 조회하는 외부 사이트.
// 모두 별도 인증을 요구하므로 새 탭에서 열고 referrer 미전송.
const ACTIONS: ExternalAction[] = [
  {
    label: "AMO",
    hint: { key: "dashboard.quick-action-panel.hint" },
    href: "https://global.amo.go.kr/index.do",
    icon: Plane,
  },
  {
    label: "Flightradar24",
    hint: { key: "dashboard.quick-action-panel.hint_2" },
    href: "https://www.flightradar24.com/37.26,127.05/17",
    icon: Radar,
  },
  {
    label: "UBIKAIS",
    hint: { key: "dashboard.quick-action-panel.hint_3" },
    href: "https://ubikais.fois.go.kr:8030/common/login?systemId=sysUbikais",
    icon: TreePine,
  },
  {
    label: "Spidertracks",
    hint: { key: "dashboard.quick-action-panel.hint_4" },
    href: "https://app.spidertracks.io/login",
    icon: MapPin,
  },
  {
    label: "SkyTrac",
    hint: { key: "dashboard.quick-action-panel.hint_5" },
    href: "https://skyweb.skytrac.ca/Login.aspx?security=ssl",
    icon: Satellite,
  },
];

export function QuickActionPanel() {
  const { t } = useLanguage();

  return (
    <Card className="gap-2">
      <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
        <CardTitle className="text-sm font-semibold">{t(TITLE)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1.5 px-4 pb-4">
        {ACTIONS.map(({ label, hint, href, icon: Icon }) => (
          <Button
            key={href}
            asChild
            variant="outline"
            className="h-auto w-full justify-start py-2"
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center gap-2"
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col items-start leading-tight">
                <span className="text-sm font-medium">{label}</span>
                <span className="text-xs text-muted-foreground truncate">
                  {t(hint)}
                </span>
              </span>
              <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
            </a>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
