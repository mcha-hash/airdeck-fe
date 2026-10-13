# 브리핑 시트 첨부 차트(SIGWX·WINTEM·NOTAM 지도) 저장 — BE 요청

운항스케줄 브리핑 탭의 첨부 차트 3종이 저장되지 않는다는 현업 요청에 대한 BE 저장 요청이다.
FE 는 임시로 브라우저(IndexedDB)에 보관 중이며(`src/lib/briefing-chart-store.ts`), BE 반영 시 교체한다.
명명은 기존 camelCase 준수, 신규 필드는 nullable 허용.

## 0. 현황

- 차트는 정부 항공기상(global.amo.go.kr)·NOTAM(aim.koca.go.kr) 사이트에서 **수동 캡처한 이미지**다. 두 사이트는 정적 이미지 URL 없이 JS 로 그려서 자동 수집이 불가하다.
- 종류 3가지: 저고도 SIGWX 예보 / 한반도 바람·기온(WINTEM) / NOTAM 지도.
- 브리핑 PDF 에 이미지로 임베드된다. 현재 `BriefingSheetRequest` 에 차트 필드가 없고, 이미지 저장 API 도 없다.
- 임시 브라우저 보관의 한계: **같은 PC·같은 브라우저에서만 유지**되고 다른 사용자(기장·운항관리사)는 볼 수 없다.

## 1. 요청 사항

### 1.1 저장 단위

- 키: 브리핑 문서 키와 동일 — `scheduleId` (연결편이면 1편째 스케줄 id. `/briefing-sheets/{scheduleId}` 와 같은 키).
- 슬롯: `SIGWX` / `WIND_TEMP` / `NOTAM_MAP` 3종, 슬롯당 이미지 1장(재업로드 시 교체).
- 형식: PNG/JPEG. 캡처본이라 장당 수백 KB~수 MB.

### 1.2 API (안)

| 동작 | 제안 |
|---|---|
| 업로드/교체 | `PUT /api/v1/briefing-sheets/{scheduleId}/charts/{slot}` — multipart `file` |
| 조회(목록) | `GET /api/v1/briefing-sheets/{scheduleId}/charts` → `[{ slot, contentType, size, uploadedBy, uploadedAt }]` |
| 이미지 받기 | `GET /api/v1/briefing-sheets/{scheduleId}/charts/{slot}/file` |
| 삭제 | `DELETE /api/v1/briefing-sheets/{scheduleId}/charts/{slot}` |

- 버전 관리는 불필요(최신 1장). 브리핑 데이터 버전(`/versions`)과 묶지 않는다.
- 권한은 브리핑 시트 쓰기 권한과 동일.

### 1.3 대안 (BE 판단)

`documents` 계열에 `briefing-chart` 문서 타입을 추가하는 방식도 가능하다. 단 슬롯 구분(3종)이 필요하므로 `slot` 파라미터를 함께 받아야 한다.

## 2. FE 반영 계획

BE 반영 후 `briefing-chart-store.ts` 의 `loadBriefingCharts` / `saveBriefingCharts` 를 위 API 호출로 교체한다. 화면 동작(첨부 즉시 저장, 탭 진입 시 복원)은 동일하다.
