"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/components/layout/language-provider";

function formatBuildTime(iso: string): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function AboutSection() {
  const { t } = useLanguage();

  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "-";
  const gitSha = process.env.NEXT_PUBLIC_GIT_SHA ?? "-";
  const buildTime = formatBuildTime(process.env.NEXT_PUBLIC_BUILD_TIME ?? "");

  const rows: { label: { ko: string; en: string }; value: string; mono?: boolean }[] = [
    { label: { ko: "앱 버전", en: "App version" }, value: `v${version}`, mono: true },
    { label: { ko: "빌드 커밋", en: "Build commit" }, value: gitSha, mono: true },
    { label: { ko: "빌드 시각", en: "Build time" }, value: buildTime, mono: true },
  ];

  return (
    <Card className="p-4">
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
        {t({ ko: "앱 정보", en: "About" })}
      </h3>
      <dl className="space-y-2">
        {rows.map(({ label, value, mono }) => (
          <div key={label.en} className="flex items-center gap-3 text-sm">
            <dt className="w-28 flex-none text-muted-foreground text-xs">
              {t(label)}
            </dt>
            <dd className={mono ? "font-mono text-foreground text-xs" : "text-foreground text-xs"}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
