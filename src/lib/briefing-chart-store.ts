// 브리핑 첨부 차트(SIGWX·WINTEM·NOTAM 지도 캡처) 브라우저 보관소 — IndexedDB.
//
// BE 에 차트 저장 필드가 없어(요청서: docs/briefing-chart-be-request.md) 임시로 브라우저에 둔다.
// 같은 PC·같은 브라우저에서만 유지되고 다른 사용자에게는 보이지 않는다. BE 반영 시 교체 대상.
// 캡처 이미지는 장당 수백 KB~수 MB 라 localStorage(~5MB) 대신 IndexedDB 를 쓴다.
// 사생활 모드·저장소 차단 등으로 실패할 수 있어 모든 접근은 실패해도 조용히 넘어간다.

export type ChartImages = {
  sigwx: string;
  windTemp: string;
  notam: string;
};

export const EMPTY_CHARTS: ChartImages = { sigwx: "", windTemp: "", notam: "" };

const DB_NAME = "airdeck-briefing-charts";
const STORE = "charts";

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** 브리핑 문서 키(briefingKey)의 차트를 읽는다. 없거나 실패하면 null. */
export async function loadBriefingCharts(key: string): Promise<ChartImages | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as ChartImages | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** 차트를 저장한다. 3종 모두 비면 항목을 지운다. 실패는 무시. */
export async function saveBriefingCharts(key: string, charts: ChartImages): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const store = db.transaction(STORE, "readwrite").objectStore(STORE);
      const empty = !charts.sigwx && !charts.windTemp && !charts.notam;
      const req = empty ? store.delete(key) : store.put(charts, key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
