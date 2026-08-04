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
  { code: "N", label: { ko: "즉시 주의", en: "Immediate attention" } },
  { code: "B", label: { ko: "PIB 포함", en: "PIB entry" } },
  { code: "O", label: { ko: "항공기 운항", en: "Flight operations" } },
  { code: "M", label: { ko: "기타(비운항)", en: "Miscellaneous" } },
  { code: "K", label: { ko: "점검표", en: "Checklist" } },
];

/** 해석문에 그대로 남는 용어 — 한글로 풀어도 뜻이 안 통하는 것만. */
const GLOSSARY: { term: Bilingual; desc: Bilingual }[] = [
  {
    term: { ko: "PIB", en: "PIB" },
    desc: {
      ko: "비행 전 정보 브리핑 — 출발 전 조종사에게 제공되는 NOTAM 요약본",
      en: "Pre-flight Information Bulletin — the NOTAM digest issued to crews before departure",
    },
  },
  {
    term: { ko: "평문 기술", en: "Plain language" },
    desc: {
      ko: "정해진 상태 코드가 없어 본문에 서술형으로 적은 경우",
      en: "No fixed status code — the condition is written out in the body text",
    },
  },
  {
    term: { ko: "트리거", en: "Trigger" },
    desc: {
      ko: "AIRAC 개정 예고 — 항공정보간행물(AIP) 변경이 곧 반영됨을 알리는 NOTAM",
      en: "AIRAC amendment notice — flags an upcoming AIP change",
    },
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
          aria-label={t({ ko: "코드 읽는 법", en: "How to read the codes" })}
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
            {t({ ko: "코드 읽는 법", en: "How to read the codes" })}
          </h3>
        </div>

        <Section title={t({ ko: "QCODE 구성", en: "QCODE structure" })}>
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "Q + 주제 2글자 + 상태 2글자",
              en: "Q + 2-letter subject + 2-letter status",
            })}
          </p>
          <p className="text-xs">
            <span className="font-mono">QMRLC</span>
            {" = "}
            <span className="font-mono text-muted-foreground">MR</span>
            {t({ ko: "(활주로) + ", en: " (Runway) + " })}
            <span className="font-mono text-muted-foreground">LC</span>
            {t({ ko: "(폐쇄)", en: " (Closed)" })}
          </p>
        </Section>

        <Section title={t({ ko: "목적 (Purpose)", en: "Purpose" })}>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {PURPOSE_LEGEND.map((p) => (
              <div key={p.code} className="flex items-baseline gap-1.5">
                <dt className="font-mono text-muted-foreground">{p.code}</dt>
                <dd>{t(p.label)}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title={t({ ko: "용어", en: "Glossary" })}>
          <dl className="space-y-1.5 text-xs">
            {GLOSSARY.map((g) => (
              <div key={g.term.en}>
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
