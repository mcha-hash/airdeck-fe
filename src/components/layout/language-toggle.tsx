"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLanguage } from "./language-provider";

export function LanguageToggle() {
  const { lang, toggleLang } = useLanguage();
  const isKo = lang === "ko";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleLang}
          aria-label={isKo ? "언어 전환" : "Toggle language"}
          className={cn(
            "inline-flex items-center justify-center h-9 px-2.5 rounded-md",
            "text-xs font-semibold font-mono tracking-wide transition-colors",
            "text-muted-foreground hover:text-foreground hover:bg-accent",
          )}
        >
          {isKo ? "KO" : "EN"}
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        hideArrow
        className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
      >
        <div className="space-y-1">
          <p className="font-semibold">
            {isKo
              ? "표시 언어: 한국어 (Korean)"
              : "Display: English (영어)"}
          </p>
          <p className="text-xs opacity-70">
            {isKo
              ? "클릭하면 English 로 전환됩니다"
              : "Click to switch to 한국어"}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
