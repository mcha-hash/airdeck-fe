// PDF 생성/다운로드 공용 유틸 — PAX/FPL/W&B 양식이 모두 사용.

/** 파일명에서 URL/파일시스템에 부적합한 문자 제거. */
function safe(s: string): string {
  return s.replace(/[^A-Za-z0-9_-]/g, "-");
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
