# Todo

(현재 대기 작업 없음 — 2026-05-21 `/sync-api` + `/apply-ui` 로 passenger-manifest 신규 UI 연동 + crew-info 완전 제거 완료)

## 사람 판단 보류 항목

- employeeNo 기반 1종 (`flight-experience-retention`) 의 BE `DocumentResponse` 응답에서 employeeNo 가 어느 필드(현재 추정: `scheduleId` string PK 재활용)로 내려오는지 — BE 응답 실사 후 필요 시 별도 필드 매핑으로 분기
- BE swagger `DocumentResponse.type` enum 에 `CREW_INFO` 잔존 (endpoint path 는 이미 제거됨) — BE 정리 시점에 enum 도 함께 제거 예정. FE 는 신경 안 씀
- `project-issues` 신규 도메인 — BE 만 도입 (CRUD + status + toggle). FE 반영 안 함 (2026-05-21 결정)
- `system_event_log` 의 BE 협의 미확정 4항목:
  - `event_category` enum 안정화 여부 (FE 현재 free-string)
  - `severity` 도메인 (FE 현재 INFO/WARN/ERROR/CRITICAL/DEBUG 가정)
  - `is_read` / `read_at` 의 사용자 단위 (글로벌 vs 사용자별)
  - `target_users` 직렬화 형식 (CSV / JSON / 단일 id)
