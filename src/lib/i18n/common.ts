/** 3회 이상 반복되는 공통 UI 문자열. 도메인 상태 라벨은 lib/status.ts 소관이므로 여기 두지 않는다. */
export const L = {
  delete: { key: "common.delete" },
  cancel: { key: "common.cancel" },
  download: { key: "common.download" },
  loading: { key: "common.loading" },
  cardView: { key: "common.cardView" },
  gridView: { key: "common.gridView" },
  status: { key: "common.status" },
  retry: { key: "common.retry" },
  loadingPdf: { key: "common.loadingPdf" },
  createdAt: { key: "common.createdAt" },
  updatedAt: { key: "common.updatedAt" },
} as const;
