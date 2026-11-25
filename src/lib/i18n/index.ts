// 다국어 문구 조회. 문구 본문은 언어별 파일(src/locales/{ko,en,ja}.ts)에만 있고,
// 코드에는 키만 둔다: t("common.delete"), t("schedule.page.legCount", { count }).
import { en } from "@/locales/en";
import { ja } from "@/locales/ja";
import { ko, type MessageKey } from "@/locales/ko";

export type Lang = "ko" | "en" | "ja";
export type { MessageKey };

// 기존 템플릿 문자열과 같은 결과를 내도록 null/undefined 도 String() 으로 그대로 찍는다.
export type MsgParams = Record<string, string | number | boolean | null | undefined>;

/** 값으로 주고받는 문구 참조 — 키 문자열 또는 { key, params }. */
export type Msg = MessageKey | { key: MessageKey; params?: MsgParams };

export type TFn = (msg: Msg, params?: MsgParams) => string;

/** 날짜·숫자 포맷용 로케일 (Intl / toLocale*String). */
export const LOCALE_BY_LANG: Record<Lang, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };

const catalogs: Record<Lang, Record<MessageKey, string>> = { ko, en, ja };

export function translate(lang: Lang, msg: Msg, params?: MsgParams): string {
  const key = typeof msg === "string" ? msg : msg.key;
  const values = typeof msg === "string" ? params : msg.params;
  const text = catalogs[lang][key];
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in values ? String(values[name]) : m
  );
}
