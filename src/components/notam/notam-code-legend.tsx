"use client";

import * as React from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import type { Bilingual } from "@/lib/notam-decode";

// NOTAM 항목표는 값마다 해석문을 이미 한글로 병기한다. 여기서 메우는 건 해석문에 담기지
// 않는 두 가지 — (1) QCODE 5글자가 어떤 축으로 쪼개지는지, (2) 해석문에 남는 항공 용어.
// 항목마다 툴팁을 다는 대신 화면당 하나로 모은다(지도 팝업은 HTML 문자열이라 React
// 오버레이를 못 쓴다 — 항목별로 달면 두 화면의 정보량이 갈린다).

/** 목적(Purpose) — Q라인 3번째 축. 값이 5개로 고정된 ICAO enum. */
const PURPOSE_LEGEND: { code: string; label: Bilingual }[] = [
  { code: "N", label: { key: "notam.notam-code-legend.label" } },
  { code: "B", label: { key: "notam.notam-code-legend.label_2" } },
  { code: "O", label: { key: "notam.notam-code-legend.label_3" } },
  { code: "M", label: { key: "notam.notam-code-legend.label_4" } },
  { code: "K", label: { key: "notam.notam-code-legend.label_5" } },
];

/** 해석문에 그대로 남는 용어 — 한글로 풀어도 뜻이 안 통하는 것만. */
const GLOSSARY: { term: Bilingual; desc: Bilingual }[] = [
  {
    term: { key: "notam.notam-code-legend.term" },
    desc: { key: "notam.notam-code-legend.desc" },
  },
  {
    term: { key: "notam.notam-code-legend.term_2" },
    desc: { key: "notam.notam-code-legend.desc_2" },
  },
  {
    term: { key: "notam.notam-code-legend.term_3" },
    desc: { key: "notam.notam-code-legend.desc_3" },
  },
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-xs font-semibold text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}

/** 항목표의 코드 표기를 읽는 법 — /notam 헤더에서 연다. */
export function NotamCodeLegend() {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "h-8 w-8 text-muted-foreground",
            open && "bg-primary/10 text-primary hover:bg-primary/15",
          )}
          aria-label={t("notam.notam-code-legend.howToReadThe")}
          data-testid="notam-code-legend-trigger"
        >
          <BookOpen className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[340px] p-4 space-y-4"
        data-testid="notam-code-legend-content"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">
            {t("notam.notam-code-legend.howToReadThe")}
          </h3>
        </div>

        <Section title={t("notam.notam-code-legend.qcodeStructure")}>
          <p className="text-xs text-muted-foreground">
            {t("notam.notam-code-legend.q2LetterSubject")}
          </p>
          <p className="text-xs">
            <span className="font-mono">QMRLC</span>
            {" = "}
            <span className="font-mono text-muted-foreground">MR</span>
            {t("notam.notam-code-legend.runway")}
            <span className="font-mono text-muted-foreground">LC</span>
            {t("notam.notam-code-legend.closed")}
          </p>
        </Section>

        <Section title={t("notam.notam-code-legend.purpose")}>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {PURPOSE_LEGEND.map((p) => (
              <div key={p.code} className="flex items-baseline gap-1.5">
                <dt className="font-mono text-muted-foreground">{p.code}</dt>
                <dd>{t(p.label)}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title={t("notam.notam-code-legend.glossary")}>
          <dl className="space-y-1.5 text-xs">
            {GLOSSARY.map((g) => (
              <div key={t(g.term)}>
                <dt className="font-medium">{t(g.term)}</dt>
                <dd className="text-muted-foreground">{t(g.desc)}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </PopoverContent>
    </Popover>
  );
}
