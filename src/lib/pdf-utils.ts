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

// PDF 매직바이트(%PDF-) 검증 — BE 가 에러 JSON/HTML 을 200 OK 로 반환해도 react-pdf 뷰어까지
// 넘기지 않고 여기서 형식 오류로 조기 판별한다 (InvalidPDFException 예방).
const PDF_MAGIC_BYTES = "%PDF-";

export type PdfBlobIssue = "empty" | "invalid-format";

// Blob.text()/arrayBuffer() 는 jsdom(jest 환경)에 미구현이라 FileReader 로 읽는다
// (실브라우저·jsdom 양쪽에서 동작하는 공통 분모).
function readBlobHeaderText(blob: Blob, byteLength: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Blob read failed"));
    reader.readAsText(blob.slice(0, byteLength));
  });
}

/** Blob 이 PDF 매직바이트로 시작하는지 검사. 문제 없으면 null, 있으면 원인 코드. */
export async function checkPdfBlob(blob: Blob): Promise<PdfBlobIssue | null> {
  if (blob.size === 0) return "empty";
  const header = await readBlobHeaderText(blob, PDF_MAGIC_BYTES.length);
  return header === PDF_MAGIC_BYTES ? null : "invalid-format";
}

// client.ts 의 currentLang() 과 동일 패턴 — 이 함수는 React 컨텍스트 밖(hook 내부)에서도
// 호출되므로 localStorage 를 직접 조회한다.
function currentLang(): "ko" | "en" {
  if (typeof localStorage === "undefined") return "en";
  return localStorage.getItem("lang") === "ko" ? "ko" : "en";
}

/** checkPdfBlob 결과를 사용자에게 보여줄 진단 문구로 변환 (기술적 상세 라인용). */
export function pdfBlobIssueMessage(issue: PdfBlobIssue): string {
  if (issue === "empty") {
    return currentLang() === "ko"
      ? "빈 응답입니다 (0 bytes)."
      : "The response is empty (0 bytes).";
  }
  return currentLang() === "ko"
    ? "PDF 형식이 아닙니다 (%PDF- 헤더 없음)."
    : "Not a valid PDF (missing %PDF- header).";
}

function readBlobBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Blob read failed"));
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * 본문 PDF 뒤에 첨부 PDF 들을 순서대로 이어 붙인다(브리핑 + OFP + W&B 등).
 * 첨부 중 PDF 가 아니거나 깨진 것은 건너뛴다 — 본문 PDF 생성까지 막지 않는다.
 * pdf-lib 는 합칠 때만 필요해 동적 import 로 지연 로드한다.
 */
export async function mergePdfBlobs(main: Blob, appendix: Blob[]): Promise<Blob> {
  if (appendix.length === 0) return main;
  const { PDFDocument } = await import("pdf-lib");
  const merged = await PDFDocument.load(await readBlobBytes(main));
  for (const blob of appendix) {
    try {
      if ((await checkPdfBlob(blob)) !== null) continue;
      const src = await PDFDocument.load(await readBlobBytes(blob));
      const pages = await merged.copyPages(src, src.getPageIndices());
      for (const p of pages) merged.addPage(p);
    } catch {
      // 깨진 첨부는 건너뛴다
    }
  }
  const bytes = await merged.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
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
