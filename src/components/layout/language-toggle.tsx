"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { type Lang, useLanguage } from "./language-provider";

const LANG_OPTIONS: { value: Lang; code: string; label: string }[] = [
  { value: "ko", code: "KO", label: "한국어" },
  { value: "en", code: "EN", label: "English" },
  { value: "ja", code: "JA", label: "日本語" },
];

export function LanguageToggle() {
  const { lang, setLang, t } = useLanguage();
  const current = LANG_OPTIONS.find((o) => o.value === lang) ?? LANG_OPTIONS[1];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("layout.language-toggle.selectLanguage")}
          className={cn(
            "inline-flex items-center justify-center h-9 px-2.5 rounded-md",
            "text-xs font-semibold font-mono tracking-wide transition-colors",
            "text-muted-foreground hover:text-foreground hover:bg-accent",
          )}
        >
          {current.code}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={lang}
          onValueChange={(v) => setLang(v as Lang)}
        >
          {LANG_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
