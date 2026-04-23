# 백엔드 수정 요청 / 논의 대기 목록

프런트 구현 중 발견했으나 **백엔드 스펙/구현 변경이 필요한 사항**을 트래킹한다.
실행계획(`docs/02-execution-plan.md`) §10 "미정 / 협의 필요"와 별개로,
"BE 변경이 들어와야 프런트가 완결되는" 건만 여기에 남긴다.

- 상태: `🟡 요청 전` / `🟠 요청됨` / `🟢 반영됨` / `⚫ 보류`
- 해결된 건은 `## 완료` 섹션으로 이동하거나 삭제.

### 참조 문서

- [ERD](./01-erd.md)
- [실행계획](./02-execution-plan.md)
- [백엔드 도메인 핸드오프](./03-backend-domain-handoff.md) — 이 대기 항목들을 포함한 FE 관점 도메인 요약

---

## 대기 중

### 5. operation_schedule에 reservation_contract 연결 필드 + 리스트 필터 추가
- **상태**: 🟢 부분 반영 (2026-04-23, sync-api 재실행에서 BE 필드 추가 확인)
- **BE 반영**: `ScheduleResponse`, `ScheduleCreateRequest`, `ScheduleUpdateRequest` 에 `reservationContractId?: string` 추가됨.
- **FE 반영 완료**:
  - `handleAddSchedule` 에서 `body.reservationContractId = reservationId` 자동 포함.
  - Schedules 탭 필터: 클라이언트 사이드로 `s.reservationContractId === reservationId` 필터링 적용.
  - 임시 고지 문구 제거.
- **잔여 요청 사항**: `ScheduleListRequest` 에 `contractId?: string` 쿼리 파라미터 추가 (현재는 날짜 범위로 받아 FE 에서 후 필터링 — 네트워크 효율을 위해 서버 필터 권장).

### 1. Crew 비활성화 이중 경로 정리 (진행 중)
- **상태**: 🟢 부분 반영 (2026-04-23)
  - BE: `PATCH /api/v1/crew-members/{id}/activate` 추가 (sync-api 감지)
  - FE: `useActivateCrew` 훅 신설, `crew-detail-panel` 헤더에 INACTIVE일 때 Activate 버튼 노출(Deactivate와 대칭) — apply-ui 반영 완료
- **잔여 결정 필요**: `PUT /api/v1/crew-members/{id}` 에서 `status=INACTIVE` 로의 전이를 어떻게 처리할지(거부 vs `deactivateReason` 필수 검증) — BE 결정 후 FE Status Select 동작 재조정 필요.
- **배경**: Crew 상세 화면에서 `status=INACTIVE`로 만들 수 있는 경로가 두 개다.
  1. 헤더의 **Ban 버튼** → `PATCH /api/v1/crew-members/{id}/deactivate?reason=...` · `deactivateReason` 저장
  2. **Stats & Status의 Status Select → INACTIVE + Save** → `PUT /api/v1/crew-members/{id}` · 사유 없이 status만 치환
- **문제점**
  - (2) 경로로 비활성화되면 `deactivateReason`이 비어 감사/이력 추적 불가.
  - 재활성화(→ACTIVE)는 전용 엔드포인트가 없어 `PUT`으로만 가능 → 비대칭.
- **원하는 동작 (논의 결과 반영 예정)**
  - 옵션 A (엄격): `PUT`에서 `status=INACTIVE`로의 전이를 거부하고, 비활성화는 반드시 deactivate 엔드포인트를 통해서만 가능.
  - 옵션 B (완화): `PUT`으로 INACTIVE 전환 시 `deactivateReason` 필수 검증.
  - 재활성화용 `PATCH /activate` 엔드포인트 추가 여부 결정.
- **프런트 영향**: `src/components/resource/crew/crew-detail-panel.tsx` — BE 결정 후 Status Select 동작(disable/hint/유지) 재조정.

### 2. Crew "삭제 가능 여부" 사전 조회 필드 추가 + flight-hours 집계 일관성
- **상태**: 🟠 요청됨 (2026-04-22, 실사례 발견)
- **배경 — 실사례**: `Employee No = T-4vakh3` (uuid: `5d9a78ad-c41f-4fb4-af0b-24a334d3c79b`)
  - 리스트 `Crew.totalFlightHours` = 0
  - 디테일 `GET /flight-hours` 응답의 `totalHours` = 0
  - 그런데 `DELETE /api/v1/crew-members/{id}` 실패. 실제 응답:
    ```json
    {
      "error": {
        "code": "CREW_002",
        "message": "비행 이력이 존재하여 삭제할 수 없습니다. 비활성화를 사용해주세요.",
        "details": null,
        "timestamp": "2026-04-22T16:28:45.326363396",
        "path": "/api/v1/crew-members/5d9a78ad-c41f-4fb4-af0b-24a334d3c79b"
      }
    }
    ```
  - 즉, BE는 "비행 이력이 **존재**한다"(레코드 존재)고 답하는데, FE가 조회하는 `flight-hours` API는 **시간 합계가 0h**라고 답함 → **두 엔드포인트의 데이터 소스/집계 기준이 불일치**.
  - FE는 `totalHours > 0`으로 "이력 있음"을 판단해 삭제 버튼을 disable하지만, 이 케이스는 검출 불가 → 사용자는 "Flight 0h인데 왜 삭제 안 되지?" 혼란.
- **확인된 점 (이미 OK)**:
  - ✅ 에러 응답에 `code` 식별자(`CREW_002`) 포함됨.
  - ✅ `message`가 충분히 사용자 친화적 한국어 → FE에서 별도 메시지 매핑 불필요. apiClient가 그대로 toast 노출.
- **요청 사항**:
  1. **(핵심) "삭제 가능 여부" 사전 조회 필드**: `CrewMemberResponse`(리스트/상세 공통)에 다음 둘 중 하나 추가.
     - (A) `isDeletable: boolean` + `deleteBlockedReason?: string` (문자열 상수 예: `"FLIGHT_HISTORY_EXISTS"`)
     - (B) 별도 `GET /api/v1/crew-members/{id}/deletable` → `{ deletable: boolean, reason?: string }`
     - → FE가 **삭제 버튼을 사전에 disable**하고, 리스트에서도 "삭제 불가" 배지를 표시 가능.
  2. **(부차) `flight-hours` 집계 기준 명세**: `totalHours`가 "레코드 개수 × 시간"인지 "실제 로그된 비행 시간 합"인지 문서화. 레코드는 있는데 시간이 0인 케이스(T-4vakh3 처럼)가 정상인지 확인.
  3. **(공통) 타 리소스 동일 스펙**: fleet, heliport, passenger, company 등도 같은 패턴(`code`/`message`/`isDeletable`)으로 통일.
- **프런트 영향**:
  - `src/app/(main)/resource/crew/page.tsx:handleDelete` — 현재 apiClient의 BE 메시지 toast에만 의존(보조 안내 제거됨). `code` 기반 분기는 불필요.
  - `src/components/resource/crew/crew-detail-panel.tsx` — BE가 `isDeletable`을 제공하면 `hasFlightHistory` 판단을 해당 필드로 교체. 이렇게 하면 `T-4vakh3` 같은 "시간 0인데 레코드 있음" 케이스도 사전 차단 가능.
  - `src/components/resource/crew/crew-list-panel.tsx` / `crew-card.tsx` — 리스트의 "이력 있음" 힌트를 `totalFlightHours > 0` 대신 `!isDeletable`로 교체하면 리스트/상세 간 판정 일관성 확보.

### 3. CrewMemberResponse.totalFlightHours 의미 확정
- **상태**: 🟡 요청 전
- **배경**: 리스트 화면(`crew-list-panel.tsx`, `crew-card.tsx`)에서 "비행 이력 있음" 힌트를 `totalFlightHours > 0`으로 표시 중. 이 값이
  - (a) 수동 입력 누적시간인지
  - (b) 비행 로그에서 자동 집계한 실시간 값인지
  에 따라 힌트 정확도가 달라짐.
- **원하는 동작**: 자동 집계가 원칙. 자동이 어렵다면, 리스트 응답에 `hasFlightHistory: boolean` 플래그 추가(N+1 방지 목적).
- **프런트 영향**: 자동 집계로 확정되면 현재 로직 그대로 유지. 플래그 추가 시 리스트 힌트 기준을 해당 플래그로 교체.

---

## 완료

### 4. reservation_schedule 제거 (병합 → operation_schedule) — 2026-04-23 반영 완료
- **BE 반영 확인**: sync-api 감지
  - `/api/v1/reservation-schedules/*`, `/api/v1/reservation-contracts/{id}/schedules/*` 엔드포인트 폐기
  - `ScheduleCreateFlatRequest`, `ScheduleFullResponse`, `ScheduleResponse.estimated_*` 계열 스키마 제거
  - 대체: `/api/v1/operational-schedules` 단일 경로로 통합
- **FE 반영 완료** (이번 sync-api Phase 1):
  - `src/services/reservation.ts` — schedule 관련 함수 4종 + 훅 4종 제거
  - `src/components/charter-reservation/reservation-detail-panel.tsx` — Schedules 탭을 `operation_schedule` 기반으로 재배선 (신규 Aircraft/Callsign 필드 추가, `scheduleDate→flightDate`, `preferredEtd/Eta→etd/eta`)
  - `src/services/__test__/reservation.test.ts` — 스케줄 서브리소스 테스트 제거
  - `src/components/schedule/schedule-detail-panel.tsx`, `src/services/__test__/schedule.test.ts` — `ScheduleCreateRequest` 새 필드 네이밍 반영
- **잔여 후속**: reservation↔operation_schedule 연결 FK/필터 추가 → **#5 신규 항목으로 분리**
- **상태 어휘**: `operation_schedule.status` 6단계(`PENDING/PLANNED/CONFIRMED/IN_FLIGHT/FINISHED/CANCELED`) 유지 확인

---

## 기록 규칙
- 신규 항목은 **대기 중** 최상단에 `### N. 제목` 형식으로 추가.
- 상태/배경/원하는 동작/프런트 영향 4줄은 필수.
- BE가 반영 완료하면 간단한 확인(테스트 케이스 or API 응답 샘플) 후 **완료**로 이동.
