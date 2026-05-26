# Todo

## BE 작업 대기

- `PATCH /api/v1/operational-schedules/{id}/fuel` 전용 endpoint 추가 요청 (2026-05-26).
  - 사유: FINISHED/IN_FLIGHT/CANCELED 상태에서 BE 가 일반 PUT 을 거부 → 운항 종료 후 실제 fuel 소비량을 사후 기록할 수 없음. 운영 워크플로우상 ATD/ATA 기록 후 fuel 만 별도 갱신이 빈번.
  - 패턴: 기존 `PATCH /operational-schedules/{id}/delayreason` 동선과 동일 (어느 상태에서도 동작).
  - body: `{ departureFuel?: number, arrivalFuel?: number, fuelConsumed?: number }` (null = 미변경, 0 허용).
  - FE 작업: BE 머지 후 `services/schedule.ts` 에 `updateFuel` mutation 추가 + `ScheduleOpsTab` 의 fuel 입력 옆에 "지연 사유" 와 같은 즉시 저장 버튼 추가. delayreason 패턴 답습.

## 사람 판단 보류 항목

- employeeNo 기반 1종 (`flight-experience-retention`) 의 BE `DocumentResponse` 응답에서 employeeNo 가 어느 필드(현재 추정: `scheduleId` string PK 재활용)로 내려오는지 — BE 응답 실사 후 필요 시 별도 필드 매핑으로 분기
- BE swagger `DocumentResponse.type` enum 에 `CREW_INFO` 잔존 (endpoint path 는 이미 제거됨) — BE 정리 시점에 enum 도 함께 제거 예정. FE 는 신경 안 씀
- `project-issues` 신규 도메인 — BE 만 도입 (CRUD + status + toggle). FE 반영 안 함 (2026-05-21 결정)
- `system_event_log` 의 BE 협의 미확정 4항목:
  - `event_category` enum 안정화 여부 (FE 현재 free-string)
  - `severity` 도메인 (FE 현재 INFO/WARN/ERROR/CRITICAL/DEBUG 가정)
  - `is_read` / `read_at` 의 사용자 단위 (글로벌 vs 사용자별)
  - `target_users` 직렬화 형식 (CSV / JSON / 단일 id)
