# Todo (2026-05-21 이어서)

## /apply-ui — 신규 5종 문서 endpoint UI 연동

`/sync-api` 2회 이후 BE 가 추가한 5개 문서 type. 기존 documentation 4종(`fpl`, `wb`, `briefing-sheet`, `daily-flight-log`) 패턴 답습.

| 문서 type | PK 기반 | 비고 |
|---|---|---|
| `external-crew-info` | employeeNo | 외부 크루 정보 |
| `flight-experience-retention` | employeeNo | 비행 경험 보유 |
| `flight-career-certificate` | scheduleId | 비행 경력 증명 |
| `flight-experience-certificate` | scheduleId | 비행 경험 증명 |
| `takeoff-landing-permit` | scheduleId | 이착륙 허가 |

각 type 은 5 endpoint 풀세트 (`/list`, `/{pk}`, `/{pk}/list`, `/{pk}/file`, base path).

### 작업 단위 (각 type 동일 패턴 반복)

1. `services/documents.ts` — `DocumentType` 유니온에 5종 추가
2. `src/components/documentation/{type}/` — list-panel / detail-panel / card / filters (briefing 패턴 참고)
3. `src/app/(main)/documentation/{type}/page.tsx` — 라우트
4. 사이드바 (`src/components/layout/`) — 메뉴 추가
5. i18n — 한/영 라벨

### 진입 전 점검

- `docs/9-style-guide.md` §7, §8 다시 확인
- `docs/4-project-structure.md` §4.4 / §4.5 공통 컴포넌트 재사용 우선
- `BriefingListPanel` (`/sync-api` 답변 시 본 그 파일) 을 가장 가까운 reference 로 답습

### 사람 판단 보류 항목

- `EVENT_TYPE` 상수 (`lib/status.ts:249`) 의 repurpose 여부 — BE eventCategory 와의 의미 매핑이 명확해질 때까지 보류
- `docs/6-erd.md` 의 `system_event_log` 섹션 divergence — BE 와 일괄 재작성 협의 필요
