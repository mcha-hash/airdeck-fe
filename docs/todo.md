# Todo

## BE 작업 대기

- 일일 운항일지(Daily Flight Log) Tier1 확장 필드 7종 — `docs/daily-flight-log-be-fields.md` 참조. BE 컬럼 + swagger 추가, `weatherSummary` deprecate 여부 결정. 머지 후 FE `gen:api` + 생성/뷰 다이얼로그·PDF·documentation 연동.

## 사람 판단 보류 항목

- BE swagger `DocumentResponse.type` enum 에 `CREW_INFO` 잔존 (endpoint path 는 이미 제거됨) — BE 정리 시점에 enum 도 함께 제거 예정. FE 는 신경 안 씀
- `project-issues` 신규 도메인 — BE 만 도입 (CRUD + status + toggle). FE 반영 안 함 (2026-05-21 결정)
- `system_event_log` 의 BE 협의 미확정 4항목:
  - `event_category` enum 안정화 여부 (FE 현재 free-string)
  - `severity` 도메인 (FE 현재 INFO/WARN/ERROR/CRITICAL/DEBUG 가정)
  - `is_read` / `read_at` 의 사용자 단위 (글로벌 vs 사용자별)
  - `target_users` 직렬화 형식 (CSV / JSON / 단일 id)
