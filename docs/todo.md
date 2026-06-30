# Todo

## 완료

- ~~일일 운항일지(Daily Flight Log) Tier1 확장 필드 7종~~ — **완료 (2026-06-30)**. BE 가 7필드 컬럼 + swagger 추가(`weatherSummary` 는 `@deprecated`, 기존 값 `departureWeather` 로 이관). FE 연동 완료: 교대조/편조 행 편집기(`dispatcherShifts`/`flightCrewRoster`, JSON 배열 직렬화), 노선별 특이사항 3종(`regularRouteNotes`/`trainingCheckNotes`/`charterNotes`), 기상 분리(`departureWeather`/`enrouteDestWeather`) — 생성/뷰 오버레이 + PDF 문서에 반영. `issues` 라벨은 "그 외 특이사항" 으로 조정.

## 사람 판단 보류 항목

- `project-issues` 신규 도메인 — BE 만 도입 (CRUD + status + toggle). FE 반영 안 함 (2026-05-21 결정)
- `system_event_log` 의 BE 협의 미확정 4항목:
  - `event_category` enum 안정화 여부 (FE 현재 free-string)
  - `severity` 도메인 (FE 현재 INFO/WARN/ERROR/CRITICAL/DEBUG 가정)
  - `is_read` / `read_at` 의 사용자 단위 (글로벌 vs 사용자별)
  - `target_users` 직렬화 형식 (CSV / JSON / 단일 id)
