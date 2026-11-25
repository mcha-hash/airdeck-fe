// 화면 언어를 따르는 PDF(탑승객 명단·FPL·브리핑) 공용 일본어 폰트.
// Pretendard 에는 가나·한자가 없어 ja 일 때만 NotoSansJP 를 글자 단위 대체 폰트로 붙인다.
// 등록만으로는 다운로드하지 않으므로(실제 사용 시 fetch) ko/en 문서는 비용이 없다.
import { Font } from "@react-pdf/renderer";
import type { Lang } from "@/lib/i18n";

Font.register({
  family: "NotoSansJP",
  fonts: [
    { src: "/fonts/NotoSansJP-Regular.otf", fontWeight: "normal" },
    { src: "/fonts/NotoSansJP-Bold.otf", fontWeight: "bold" },
  ],
});

/** 문서 기본 fontFamily — ja 는 한글 이름용 Pretendard 뒤에 NotoSansJP 를 대체 폰트로 둔다. */
export function pdfFontFamily(lang: Lang): string | string[] {
  return lang === "ja" ? ["Pretendard", "NotoSansJP"] : "Pretendard";
}
