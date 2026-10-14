// 브리핑 NOTAM 첨부 선택 브라우저 보관소 — localStorage.
//
// 기본은 전부 첨부이므로 "제외한 NOTAM 번호"만 브리핑 문서 키(briefingKey)별로 기억한다.
// 나중에 새로 발행된 NOTAM 은 자동으로 첨부 쪽에 들어간다. BE 저장 필드가 없어 임시로
// 같은 PC·같은 브라우저에서만 유지된다. 저장소 차단 등으로 실패해도 조용히 넘어간다.

const PREFIX = "airdeck-briefing-notam-excluded:";

/** 제외한 NOTAM 번호 목록. 없거나 실패하면 빈 배열. */
export function loadExcludedNotams(key: string): string[] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** 제외 목록을 저장한다. 비면 항목을 지운다. 실패는 무시. */
export function saveExcludedNotams(key: string, ids: string[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(ids));
  } catch {
    // 무시
  }
}
