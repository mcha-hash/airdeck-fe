/** 3회 이상 반복되는 공통 UI 문자열. 도메인 상태 라벨은 lib/status.ts 소관이므로 여기 두지 않는다. */
export const L = {
  delete: { ko: "삭제", en: "Delete" },
  cancel: { ko: "취소", en: "Cancel" },
  download: { ko: "다운로드", en: "Download" },
  loading: { ko: "불러오는 중...", en: "Loading..." },
  cardView: { ko: "카드 보기", en: "Card view" },
  gridView: { ko: "그리드 보기", en: "Grid view" },
  status: { ko: "상태", en: "Status" },
  retry: { ko: "다시 시도", en: "Retry" },
  loadingPdf: { ko: "PDF 불러오는 중...", en: "Loading PDF..." },
  createdAt: { ko: "등록일시", en: "Created At" },
  updatedAt: { ko: "수정일시", en: "Updated At" },
} as const;
