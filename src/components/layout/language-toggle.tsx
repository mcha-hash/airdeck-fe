"use client";

import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "./language-provider";

export function LanguageToggle() {
  const { lang, toggleLang, t } = useLanguage();

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleLang}
      aria-label={t({ ko: "언어 전환", en: "Toggle language" })}
      className="relative"
    >
      <Languages className="w-5 h-5" />
      {/* 현재 언어를 아이콘 우측 하단에 소형 라벨로 표시 */}
      <span className="absolute bottom-0.5 right-0.5 text-[9px] font-bold leading-none">
        {lang === "ko" ? "KO" : "EN"}
      </span>
    </Button>
  );
}
