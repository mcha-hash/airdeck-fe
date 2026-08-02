// PDF 생성/다운로드 공용 유틸 — PAX/FPL/W&B 양식이 모두 사용.

/** 파일명에서 URL/파일시스템에 부적합한 문자 제거. */
function safe(s: string): string {
  return s.replace(/[^A-Za-z0-9_-]/g, "-");
}

// 업로드 파일명 허용 문자 — BE 가 파일명 문자를 검증한다(한글·공백·괄호 등이 있으면
// 400 "파일명에 허용되지 않는 문자가 포함되어 있습니다"). 확장자 구분용 dot 은 허용.
const UNSAFE_UPLOAD_CHARS = /[^A-Za-z0-9._-]/g;

/**
 * 사용자가 고른 업로드 파일명을 BE 검증을 통과하는 이름으로 정규화한다.
 *
 * FE 가 생성한 PDF 는 `safePdfFilename` 을 거쳐 이미 안전하지만, `<input type="file">` 로
 * 사용자가 직접 고른 파일은 한글 파일명이 그대로 전송돼 400 이 난다.
 *
 * - 이미 안전한 이름은 **그대로 둔다** (사용자가 붙인 의미 있는 이름을 지우지 않음).
 * - 일부만 안전하면 살아남은 부분을 쓴다 (예: `운용한계지정서_HL1001.pdf` → `HL1001.pdf`).
 * - 건질 게 없으면 `fallbackBase` 로 대체한다 (예: `스캔본.pdf` → `<fallbackBase>.pdf`).
 */
export function safeUploadFilename(
  original: string,
  fallbackBase: string,
): string {
  const dot = original.lastIndexOf(".");
  const rawBase = dot > 0 ? original.slice(0, dot) : original;
  const rawExt = dot > 0 ? original.slice(dot + 1) : "";
  const ext = rawExt.replace(UNSAFE_UPLOAD_CHARS, "").toLowerCase() || "pdf";

  const cleaned = rawBase
    .replace(UNSAFE_UPLOAD_CHARS, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");

  // 영숫자가 하나도 안 남으면 의미 없는 이름이라 fallback 을 쓴다.
  const base = /[A-Za-z0-9]/.test(cleaned) ? cleaned : safe(fallbackBase);
  return `${base}.${ext}`;
}

export function safePdfFilename(parts: {
  prefix: string;
  scheduleNo?: string | null;
  flightDate?: string | null;
  suffix?: string | number;
}): string {
  const { prefix, scheduleNo, flightDate, suffix } = parts;
  const sno = scheduleNo ?? "";
  const fd = flightDate ?? "";
  const base = sno
    ? `${prefix}_${safe(sno)}_${safe(fd)}`
    : `${prefix}_${safe(fd || "manifest")}`;
  const tail = suffix !== undefined && suffix !== "" ? `_${safe(String(suffix))}` : "";
  return `${base}${tail}.pdf`;
}

/** Blob 을 브라우저에서 즉시 다운로드 트리거. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    // revoke 는 click 직후 호출 시 일부 브라우저(Safari 등)에서 다운로드가 취소됨 → 짧은 지연.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
