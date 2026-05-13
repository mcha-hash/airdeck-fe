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

### 요약 (2026-05-13 기준)

| #  | 항목                                        | 상태         | 다음 액션 / 잔여                                       |
| -- | ----------------------------------------- | ---------- | ------------------------------------------------- |
| 23 | 리소스 사진 업로드 API 3종 (passenger/crew/aircraft) | ✅ 완료 | 2026-05-13 sync-api — `GET/PUT/DELETE /api/v1/{customer-passengers\|crew-members\|aircrafts}/{id}/photo` 신설. 2026-05-13 apply-ui — FE 반영 완료 (공통 `PhotoAvatar`/`PhotoUploader` + 3 service photo hooks + detail-panel 헤더 32px + list-card 40px). 사람 판단: BE 저장 방식 불명 → 01-erd.md 보류 |
| 22 | W&B 리소스 standalone 화 + Response 스키마 재설계 | ✅ 완료 | 2026-05-12 sync-api — `/operational-schedules/{id}/wb` 폐기 → `/weight-balances` standalone. 평면 필드 → nested (`load: { fuelKg, baggageKg }`, `result: { aggregates, checks }`). `WeightBalanceCreateRequest` / `UpdateRequest` 분리. FE: weight-balance.ts·schedule-wb-tab·flightplan-derive·wb-manifest-calculator·테스트 일괄 마이그레이션 완료. |
| 21 | Daily Flight Log endpoint 신설 | 🟢 반영됨 | 2026-05-12 — BE `POST/GET/PUT/DELETE /api/v1/daily-flight-logs` + `/{id}` 신설. 상태 ✅ 완료 |
| 20 | Briefing → Briefing Sheet rename + PIC 확인 endpoint | 🟢 반영됨 | 2026-05-12 — BE `POST/GET/PUT/DELETE /api/v1/briefing-sheets` + `/{id}/confirm-pic` 신설. FE 측 schedule-briefing-tab 의 confirm-pic 워크플로우 보강 필요 (Phase C). 상태 ✅ 완료 |
| 19 | File DB Management 기능 명세 (Documentation → Management) | 🟢 반영됨 | 2026-05-12 — file-metadata 폐기 → documents 단일 리소스로 통합. Trash/Archive 라이프사이클 신설. 상태 부분 완료 (BE endpoint 반영, FE Management 페이지 UI 마이그레이션은 Phase C 작업) |
| 18 | 운항 문서 4종 통합 — PK 전략 확정 + Document Data endpoint 정합 | ✅ 완료 | 2026-05-12 — FPL/W&B/Briefing 은 scheduleID+`version`, Daily Flight Log 는 `operation_date` PK. PDF gen 은 document-{type}-controller 4종 → `/documents/{type}/{key}` 통합. Data endpoint: FPL `POST/GET/PUT /api/v1/flightplans/{id}`, W&B `/operational-schedules/{id}/wb` 유지, Briefing Sheet `/briefing-sheets/{id}` 신설, Daily Flight Log `/daily-flight-logs/{id}` 신설. file-metadata → documents 단일 통합. **완료 섹션 참조** |
| 17 | FPL 수정 흐름 — 데이터 영속화 정책으로 재전환 | ✅ 완료 | 2026-05-12 — BE FPL 데이터 영속화 정책 복귀. `POST/GET/PUT /api/v1/flightplans` + `/{id}` 신설. FE 어댑터 보강 필요. **완료 섹션 참조** |
| 16 | W&B 1:N 이력 조회 endpoint | ✅ 완료 | 2026-05-24 — `GET /documents/wb/{scheduleId}/list` 신설 확인 (sync-api). 화면 반영 완료 (schedule-wb-tab History 섹션) |
| 15 | 운항 문서 신규 endpoint 4종 (W&B / Flightplan / Build-Schedule / Trash·Archive) | ✅ 완료 | 2026-05-11 — BE 다수 endpoint + 6개 schema 추가. FE **화면 신설 완료** (탭 2종 + 페이지 3종) |
| 14 | 헬리포트 Clearance 필드 rename + status enum 좁힘 | ✅ 완료 | 2026-04-29 — BE 갱신, FE 18개 위치 + dashboard 1건 정합화. **완료** 섹션 참조 |
| 13 | 신규 도메인 3종 (ops-clearances / military-permits / waypoints) | ✅ 완료 | 2026-04-29 BE 신규 endpoint 7개 + 3개 schema 추가. FE 신규 페이지 3종 신설 완료 (커밋 934cfc0, 15e36ea) |
| 12 | ATD/ATA 기입 시 aircraft 자동 전이 + 사전 가드 | 🟡 요청 전 | 2026-04-29 — FE 임시 처리 완료(클라이언트 사이드 가드 + 추가 PUT). BE 정공법 요청 |
| 11 | `PassengerResponse` customer registry 스키마 복원 + `SchedulePassengerEntry` 분리 | ✅ 완료 | 2026-04-29 — sync-api 로 BE 반영 확인. **완료** 섹션 참조 |
| 10 | `ScheduleUpdateRequest.versionNo` 동봉 지원   | 🟡 요청 전    | 2026-04-28 — body 또는 If-Match 헤더 방식 택1 답변 대기      |
| 9  | Detail 응답 통합 + briefing endpoint 분리       | ✅ 완료       | 2026-04-28 — sync-api 로 BE 반영 확인. **완료** 섹션 참조    |
| 8  | 핵심 도메인 PK 비즈니스 키 전환 (7개 테이블)               | ✅ 완료       | 2026-04-24 — sync-api 로 BE 반영 확인, FE UI Selector/FK body/폼 PK required 반영 완료. **완료** 섹션 참조 |
| 7  | `POST /customer-passengers` 500 오류        | 🟢 FE 대응 완료 | #8 `email` PK 확정 — FE email 필수화로 해결 (2026-04-23) |
| 6  | HTTPS 전환 + HttpOnly Cookie 인증 (통합)        | ✅ 완료 | 2026-04-29 — BE HTTPS 서빙 + FE 4 Phase 반영 확인. **완료** 섹션 참조 |
| 5  | `ScheduleListRequest` 서버 필터 추가            | ✅ 완료       | 2026-04-24 — `reservationContractId?` 쿼리 파라미터 추가 반영. **완료** 섹션 참조 |
| 1  | Crew 비활성화 경로 단일화 — **옵션 A 채택**            | 🟢 부분 반영   | BE `PUT /crew-members/{id}` 에서 status 전이 거부 정책 요청 |
| 2  | Crew `isDeletable` 필드 + flight-hours 일관성  | 🟠 요청됨     | BE 구현 대기 (실사례 T-4vakh3)                           |
| 3  | `CrewMemberResponse.totalFlightHours` 명세  | 🟡 요청 전    | 자동 집계 vs 수동 누적 기준 답변 대기                           |
| 4  | `reservation_schedule` → `operation_schedule` 통합 | ✅ 완료 | 2026-04-23 — 완료 섹션 참조                             |

---

## 대기 중

### 21. Daily Flight Log endpoint 신설
- **상태**: 🟢 BE 반영 (2026-05-12 sync 감지)
- **요약**: `/api/v1/daily-flight-logs` POST/GET/PUT/DELETE + `/{id}` 신설. DailyFlightLogRequest/Response 스키마 추가.
- **FE 영향 (Phase C)**:
  - `src/services/daily-flight-log.ts` 신설 — list/detail/create/update/delete 훅
  - `/documentation/daily-operation-log` 페이지 미반영 상태로 BE 엔드포인트 대기 중이었음 → 이제 연결 가능
  - 근무 인원(morning/day/evening/night duty) + 노선별 승무원 폼 필드는 BE 스키마 구조 확인 후 추진

### 20. Briefing → Briefing Sheet rename + PIC 확인 endpoint
- **상태**: 🟢 BE 반영 (2026-05-12 sync 감지)
- **요약**: `/api/v1/briefing-sheets` POST/GET/PUT/DELETE + `/{id}/confirm-pic` 신설. BriefingSheetRequest/Response 스키마 신규.
- **FE 영향 (Phase C)**:
  - `src/services/schedule.ts` 의 `useBriefing` 훅이 기존 `/operational-schedules/{id}/briefing` 호출 → 미마이그레이션
  - `/schedule-briefing-tab.tsx` 의 confirm-pic 워크플로우 보강 필요 (제출→확인→PIC 서명 플로우)
  - Briefing Sheet 데이터 모델(위험등급·위험평가·유효기간 등)을 Briefing Packet 개념과 정확히 정의 필요

### 19. File DB Management 기능 명세 (Documentation → Management)
- **상태**: 🟡 요청 전 (2026-05-12 등록 — 운항 문서 통합 설계의 후속)
- **배경 / 현황**
  - 백엔드는 4종 운항 문서(FPL · W&B · Briefing Sheet · Daily Flight Log) 의 PDF 파일을 **단일 `file_metadata` 스키마** 로 통합 보관한다 (#15 / sync 2026-05-24 결과).
  - 현재 FE `Documentation → Management` 페이지는 **Trash / Archive 관리** 만 노출 (`management-content.tsx`). Admin 전용으로 휴지통·아카이브 라이프사이클을 제공.
  - 그러나 "File DB 전체에 대한 조회·필터·통계·재발급·일괄 메타 편집" 같은 본격적 관리 기능은 미정.
- **요청 / 합의 필요 사항**
  1. **Swagger 의 file_metadata 관리용 endpoint 일람**: BE 가 Trash/Archive 외에 admin 이 사용할 수 있는 endpoint (조회 필터, 메타 수정, 강제 재첨부 등) 를 정리해 공유.
  2. **Management 기능 목록 확정** — 후보:
     - 문서 타입별 전수 조회 (4종 cross filter)
     - 업로드 상태(`PENDING/COMPLETED/FAILED`) 별 집계 + 재시도
     - `content_hash` 기준 중복 탐지
     - 발급 주체(`uploaded_by_user_id`) / 기간 필터 + CSV export
     - 메타 강제 수정 (file_name rename, 잘못 분류된 document_type 정정)
  3. **권한 경계**: 현재 ADMINISTRATOR only. Dispatcher/Sales Rep 이 자기 문서만 보는 뷰가 필요한지 결정.
- **프런트 영향 (BE 확정 후 진행)**
  - `src/components/documentation/management/management-content.tsx` 에 Trash/Archive 외 "File 통합 관리" 탭 추가
  - `src/services/documents.ts` 의 `fetchDocumentGlobalList` 확장 (필터 파라미터) 또는 신규 `services/file-management.ts` 분리
  - 메타 수정 ConfirmationModal · audit log 연계 (`system_event_log` 자동 기록 확인)

### 18. 운항 문서 4종 통합 — PK 전략 확정 + Document Data endpoint 정합
- **상태**: 🟡 요청 전 (2026-05-12 등록 — 운항 문서 통합 설계 캡처)
- **PK 전략** (확정)

  | 문서 | PK | 개정 처리 |
  |---|---|---|
  | FPL (Flight Plan) | `scheduleId` (UUID, operation_schedule FK) | `version` 필드 +1 (1:N) |
  | Weight & Balance | `scheduleId` (UUID) | `version` 필드 +1 (1:N) |
  | Briefing Sheet | `scheduleId` (UUID) | `version` 필드 +1 (1:N) |
  | Daily Flight Log | `operation_date` (DATE, B-021 UNIQUE) | 동일 날짜 단건, 수정만 가능 |

- **Endpoint 분리 원칙**

  | 영역 | 책임 | 현재 BE 상태 |
  |---|---|---|
  | 4종 PDF 생성·보관 | `document-fpl-controller` / `document-wb-controller` / `document-briefing-sheet-controller` / `document-daily-flight-log-controller` — 각 컨트롤러가 PDF 렌더 + file_metadata 영속화 담당 | sync 2026-05-24 — `/api/v1/documents/{type}/{key}` 4종 endpoint 통합 완료 (`documents.ts` 의 `DocumentType` 4종과 정합) |
  | Document Data | 각 문서 본문(W&B 계산값, FPL 라우트, Briefing 요약 등) CRUD | 부분 반영 — `/operational-schedules/{id}/wb`·`/briefing`·`/flightplan` 존재, FPL 은 #17 보류로 BE 데이터 저장 폐기. **Briefing Sheet 의 Document Data 모델은 미확정** (현재 briefing_packet 만 존재) |
  | 단일 File DB | `file_metadata` 1개 스키마에 4종 파일 + 라이프사이클(Trash/Archive) 통합 | sync 2026-05-24 — `DocumentResponse.type` enum (`DAILY_FLIGHT_LOG | FPL | WB | BRIEFING_SHEET`) 로 통합 완료 |

- **확인 필요**
  1. **Briefing Sheet ↔ briefing_packet 관계**: "Briefing Sheet (출력 문서)" 와 "briefing_packet (운항 브리핑 데이터)" 가 동일 실체인지, 별도 출력 포맷인지 BE 확정 필요.
  2. **W&B / FPL `version` 필드 노출**: 현재 `DocumentResponse` 의 revision 필드명 / 증가 시점 / 동시성 충돌 처리 정책.
  3. **Daily Flight Log `operation_date` 충돌**: B-021 UNIQUE 위반 시 BE 에러 코드 (`DAILY_LOG_DUPLICATE` 등) 확정.
- **프런트 영향 (BE 확정 후 진행)**
  - `src/services/documents.ts` — `DocumentType` 4종 정합 ✅. `version` 파라미터 처리도 이미 골격 존재. BE 응답의 revision 필드명 확정 후 `fetchDocumentSingle` 의 `version` query param 명세만 보강.
  - `src/services/flightplan.ts` / `weight-balance.ts` — Data endpoint 의 PK/응답 필드 변경 시 OpenAPI 재생성 + 호출부 업데이트.
  - 신규 화면: Briefing Sheet 출력 (`/documentation/briefing` 은 현재 placeholder) — Data endpoint 확정 후 schedule-briefing-tab 패턴 재사용.

### 12. ATD/ATA 기입 시 항공기 상태 자동 전이 + 사전 가드
- **상태**: 🟡 요청 전 (2026-04-29 발견 — IN_FLIGHT 전이 경로 검토 후속)

#### 현상 / 필요성
- 현재 항공기 상태 변경은 `PUT /api/v1/aircrafts/{id}` 풀-페이로드 한 가지뿐. 디스패처가 Fleet 패널에서 수동 토글하는 게 유일한 IN_FLIGHT 전이 경로 (`docs/2-prd.md:297` 명시).
- 결과: `schedule.status=IN_FLIGHT` 인데 `aircraft.status=AVAILABLE` 같은 drift 가 발생 가능.
- B-012 (ATD → schedule.IN_FLIGHT) 는 이미 BE 가 자동 전이하므로, 항공기 상태도 같은 트랜잭션에서 동기화하는 게 자연스러움.

#### 요청 사항
1. **자동 전이** (`POST /api/v1/operational-schedules/{id}/times` 확장):
   - atd 신규 기입 케이스 → `aircraft.status = IN_FLIGHT` 갱신
   - ata 신규 기입 케이스 → `aircraft.status = AVAILABLE` 갱신
   - 두 갱신 모두 schedule status 갱신과 같은 트랜잭션 (atomic)
2. **사전 가드** (요청 거부):
   - ATD 신규 기입 시 항공기가 `AVAILABLE` 아니면 `400 + AIRCRAFT_NOT_AVAILABLE`
   - ATA 신규 기입 시 항공기가 `IN_FLIGHT` 아니면 `400 + AIRCRAFT_NOT_IN_FLIGHT`
   - error response `message` 는 사용자 친화적 한국어 ("항공기가 가용 상태가 아닙니다 (현재: MAINTENANCE)" 식)
3. **별건 (선택)**: 항공기 전용 status 전이 endpoint 도입 검토 (예: `PATCH /aircrafts/{id}/status`). crew 의 `/activate`·`/deactivate` 패턴과 정합 + PUT 풀-페이로드 비효율 해소.

#### FE 임시 처리 (반영 완료)
- `src/components/schedule/schedule-detail-panel.tsx` 의 `handleRecordTimes` 가:
  - `atdJustSet` / `ataJustSet` detect (기존 빈값 → 신규 입력만 트리거 — typo 정정 케이스 회피)
  - 클라이언트 사이드 사전 가드 (MAINT/GROUNDED 항공기 ATD 거부, ATA 는 IN_FLIGHT 항공기에만)
  - `POST /times` 후 추가 `PUT /aircrafts/{id}` 명시 호출로 `status` 동기화
- **한계**: atomic 보장 안 됨 (POST 성공 후 PUT 실패 시 drift 가능 — toast.warning 으로 사용자에게 수동 복구 안내). 모바일 등 미래 클라이언트는 가드를 모름.

#### BE 반영 후 후속 (FE 측)
- `handleRecordTimes` 의 `updateAircraftMutation` 호출 블록 제거
- 사전 가드도 BE 응답 코드(`AIRCRAFT_NOT_AVAILABLE` 등) 기반 toast 로 위임

### 10. `ScheduleUpdateRequest.versionNo` 동봉 지원 (낙관적 락)
- **상태**: 🟡 요청 전 (2026-04-28 발견 — sync-api §9 후속)
- **배경**: `ScheduleResponse` 가 `versionNo: number` 필드를 노출 (`Format: int64`, "낙관적 락 버전. 수정 PUT 시 동봉 → 서버가 충돌 감지" swagger description). 그러나 `ScheduleUpdateRequest` 스키마에 `versionNo` 필드가 부재 → FE 가 PUT body 에 동봉할 자리 없음.
- **요청 사항**: 다음 둘 중 하나로 통일.
  - (A) `ScheduleUpdateRequest` 에 `versionNo?: number` 추가 (body 동봉 방식). FE 가 `useUpdateSchedule` 호출 시 자동 첨부.
  - (B) `If-Match: <versionNo>` 헤더 방식 (REST 표준). swagger description 에 명시 + apiClient 가 헤더 주입.
- **충돌 응답 스펙**: 409 + `{ error: { code: "SCHEDULE_VERSION_CONFLICT", message: "..." } }` 권장. FE 가 사용자 친화 토스트로 처리.
- **프런트 영향**: BE 반영 후 `src/services/schedule.ts` `updateSchedule` 시그니처 + `schedule-detail-panel.tsx` 편집 모드 hidden field. 0.3일 예상.

### 7. `POST /api/v1/customer-passengers` 500 Internal Server Error — FE 대응 완료
- **상태**: 🟢 FE 대응 완료 (2026-04-23)
- **근본 원인 확정**: `customer_passenger` 의 PK 가 `email` (#8 스키마 개편 일부). `passengerName` 만 보내면 BE 가 PK 없이 insert 시도 → 500 반환.
- **검증 (curl)**:
  - `{ "passengerName": "test" }` → **HTTP 500** (SYSTEM_001)
  - `{ "passengerName": "test", "email": "hong@example.com" }` → **HTTP 201**
  - 응답의 `id` 값이 `email` 문자열 그대로 (`"hong@example.com"`) — BE 가 이미 email-as-PK 로 동작 중
- **FE 반영 (완료)**:
  - `src/lib/form-validation.ts` — `passengerSchema` 신설, `email: z.string().trim().min(1).email()` 필수화.
  - `src/components/resource/passengers/passengers-detail-panel.tsx` — `handleSubmit` 을 Zod 기반으로 교체, Email 라벨에 `*` 추가, `aria-invalid` / error message 표시.
  - `src/lib/__test__/form-validation.test.ts` — `passengerSchema` 5개 케이스 추가.
  - `passengers-detail-panel.tsx:128` non-null assertion → null guard (이전 방어 보강 유지).
- **BE 잔여 사항**:
  - OpenAPI 스키마 `PassengerRequest.required` 에 `email` 포함시켜야 함. 현재 스펙상 `email?: string` 이라 타입이 허용 → 일반 typo 잡기 어려움. sync-api 로 required 승격 후 자동 반영되면 완전 정합.
  - 중복 email 등록 시 의미 있는 에러 코드(예: `DUPLICATE_EMAIL`) 반환 권장.

### 1. Crew 비활성화 이중 경로 정리 — 옵션 A 채택
- **상태**: 🟢 부분 반영 (2026-04-23)
  - BE: `PATCH /api/v1/crew-members/{id}/activate` 추가 (sync-api 감지)
  - BE: `PATCH /api/v1/crew-members/{id}/deactivate` 기존 존재
  - FE: 헤더에 상태에 따라 Ban / Activate 아이콘 버튼 노출 (대칭 UI)
  - FE: **Status Select 제거** — 상태 전이 경로를 헤더 버튼으로 단일화 (2026-04-23 반영, crew-detail-panel Stats 섹션 간소화)
- **결정 (2026-04-23)**: **옵션 A (엄격)** 로 진행.
  - BE 에 `PUT /api/v1/crew-members/{id}` 에서 **`status=INACTIVE` 로의 전이 거부** 요청 예정 (내일 논의).
  - 비활성화/활성화는 반드시 `/deactivate`, `/activate` 엔드포인트만 사용.
  - FE 는 이미 Status Select 를 제거했으므로 BE 반영 유무와 무관하게 일관된 경로 유지.
- **BE 잔여 요청 사항**:
  - `PUT /api/v1/crew-members/{id}` 요청 body 의 `status` 필드에 `INACTIVE`→`ACTIVE`/`ACTIVE`→`INACTIVE` 전이가 포함되면 **400 Bad Request** 로 거부. 에러 `code`: `CREW_STATUS_VIA_PUT_FORBIDDEN` (문구 예시).
  - 또는 좀 더 완화된 대안: `PUT` 은 status 필드를 **silently 무시** (현재 DB값 유지). FE 관점에서는 A 와 사실상 동일.
- **프런트 영향 (반영 완료)**:
  - `src/components/resource/crew/crew-detail-panel.tsx` — Stats & Status 섹션의 Status Select 삭제, 섹션 제목 "Stats" 로 축소.
  - `formData.status` 내부 상태는 현재값(`crewMember.status`)을 그대로 유지 — BE 옵션 A 반영 후에는 `updateCrew` 요청 body 에서 `status` 필드를 제외하는 것도 고려 (추가 안전장치).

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

### 23. 리소스 사진 업로드 API 3종 (passenger / crew / aircraft) — 2026-05-13 BE 자발 추가 + 같은 날 FE 반영 완료
- **상태**: 🟢 BE/FE 모두 반영
  - BE: 2026-05-13 sync-api 감지 (FE 요청 항목이 아닌 BE 측 신규 추가)
  - FE: 2026-05-13 apply-ui 로 detail-panel + list-card 통합 완료
- **신규 endpoint (9개, 3 리소스 × GET/PUT/DELETE)**:
  - `GET/PUT/DELETE /api/v1/customer-passengers/{id}/photo`
  - `GET/PUT/DELETE /api/v1/crew-members/{id}/photo`
  - `GET/PUT/DELETE /api/v1/aircrafts/{id}/photo`
- **요청/응답 스펙**:
  - `GET`: binary 응답 (`*/*` content-type, 저장된 이미지 형식 그대로). 사진 미등록 시 4xx → FE 가 placeholder 폴백
  - `PUT`: `multipart/form-data` `file` 필드. 허용 mime: `image/jpeg | png | webp`, 최대 5MB → `PhotoInfoResponse`
  - `DELETE`: 204 No Content
- **신규 DTO**: `PhotoInfoResponse { contentType?: string, sizeBytes?: number, updatedAt?: date-time }`
- **FE 반영 완료**:
  - `src/lib/api/photo.ts` 신설 — `validatePhotoFile`(mime/5MB), `fetchPhotoBlob`, `uploadPhoto`(multipart), `deletePhoto` 공통 헬퍼
  - `src/services/{crew,passenger,aircraft}.ts` — 각각 `useXxxPhoto` / `useUploadXxxPhoto` / `useDeleteXxxPhoto` hooks 추가
  - `src/components/common/photo-avatar.tsx` (40px 원형, initials/icon fallback)
  - `src/components/common/photo-uploader.tsx` (32px 원형 + Dropdown 메뉴 Upload/Change/Remove, hover camera overlay, 로딩 spinner)
  - detail-panel 3종 헤더 좌측 아이콘 자리 → `PhotoUploader` 교체
  - list-card 3종 좌측 → `PhotoAvatar` 추가
  - 단위 테스트: `lib/api/__test__/photo.test.ts` (6 case), `components/common/__test__/photo-avatar.test.tsx` (6 case)
- **BE 저장 방식 확정 (2026-05-13)**:
  - 각 리소스 테이블 (`crew_member` / `customer_passenger` / `aircraft_info`) 에 3컬럼 추가 방식 — `profile_photo` (bytea), `profile_photo_content_type` (text), `profile_photo_updated_at` (timestamp)
  - 01-erd.md §3.4 / §3.6 / §3.7 갱신 완료 (v2.3.0)
  - file_metadata 통합 스키마(§3.18) 와 분리 — 운항 문서 PDF 와 리소스 사진은 라이프사이클이 다름

### 13. 신규 도메인 3종 추가 (Ops Clearance / Military Permit / Waypoint) — 2026-04-29 BE 반영, 2026-05-12 FE 완료
- **BE 변경 (sync-api 감지)**:
  - **운항 허가** — `/api/v1/ops-clearances` (list/create), `/{clearanceNo}` (detail), `/by-schedule/{scheduleId}` (스케줄별 조회). Schema `OpsClearanceResponse` + Request.
  - **군 허가** — `/api/v1/military-permits` (list/create), `/{permitNo}` (detail). Schema `MilitaryPermitResponse` + Request. 노선마다 허가 필요 여부 변경, 허가 번호 관리.
  - **웨이포인트** — `/api/v1/waypoints` (list/create), `/{code}` (detail). 헬리포트 외에 경유점으로 관리. Schema `WaypointResponse` + Request.
- **FE 반영 완료 (2026-05-12)**:
  - `src/app/(main)/resource/ops-clearances/page.tsx` + list/detail panels + 사이드바 링크 신설 (커밋 934cfc0)
  - `src/app/(main)/resource/military-permits/page.tsx` + 동일 패턴 신설 (커밋 934cfc0)
  - `src/app/(main)/resource/waypoints/page.tsx` + Mapbox 지도 카드 추가 (커밋 15e36ea)
  - 검증: tsc 0 / lint 0

### 17. FPL 수정 흐름 — 데이터 영속화 정책으로 재전환 — 2026-05-12
- **2026-05-12 결정 (재전환)**: ICAO Doc 4444 양식 항목을 BE 에 영속화하기로 변경. FPL 을 데이터 + PDF 이중 보관.
- **BE 에 전달한 자료**:
  - [`docs/12-fpl-icao-doc4444.md`](./12-fpl-icao-doc4444.md) — ICAO Item 매핑 + 검증 규칙 + 자동채우기 derive 로직 + 샘플 페이로드
  - [`docs/fpl-icao-doc4444.schema.json`](./fpl-icao-doc4444.schema.json) — JSON Schema (draft-07), 32개 필드 + 메타
- **BE 구현 요청**:
  - `POST /api/v1/operational-schedules/{scheduleId}/flightplan` — upsert (신규 또는 새 revision)
  - `GET /api/v1/operational-schedules/{scheduleId}/flightplan` — 최신 revision
  - `PUT` 또는 `PATCH` — 수정 정책 확정 (낙관적 락 `version` 충돌 시 409 + `FPL_VERSION_CONFLICT`)
  - `GET /api/v1/documents/fpl/{scheduleId}/list` — 이력 list (이미 `#18` 통합 PDF 패턴 정렬)
- **이전 결정 (2026-05-24 보류) — 폐기**:
  - 그동안 FE 는 `useFlightplanDraftStore` (zustand 메모리) + PDF 파일 첨부 only 로 운영
  - 본 재전환 후 zustand draft 는 BE 응답으로 hydrate 하도록 후속 작업 필요
- **FE 후속 (BE 반영 후 진행)**:
  - `useFlightplan` / `useUpsertFlightplan` (현재 dead code) 재활성화
  - `schedule-fpl-tab.tsx` 의 Save 버튼이 zustand commit 대신 BE POST 호출
  - 이력 list 화면 (sync-api 의 `/documents/fpl/{id}/list` 결과 활용)

### 16. W&B 1:N 이력 조회 endpoint — 2026-05-24 BE 반영
- **BE 변경 (sync-api 2026-05-24 감지)**: 문서 타입별 신규 endpoint 다수 신설:
  - `GET /api/v1/documents/wb/{scheduleId}/list` — W&B 이력 list (1:N 모델 활용)
  - 동일 패턴으로 FPL / Briefing Sheet / Daily Flight Log 도 `{scheduleId}/list` 신설
  - 폐기: `/api/v1/weight-balances`, `/api/v1/operational-flightplans`, `/api/v1/briefing-packets` 전사 list endpoint (`documents/{type}` 으로 통합)
- **FE 영향**: 아직 화면 반영 안 함. W&B 탭의 "이력 타임라인" 섹션은 후속 `/apply-ui` 작업.

### 15. 운항 문서 신규 endpoint 4종 (W&B / Flightplan / Build-Schedule / Trash·Archive) — 2026-05-11 반영 완료
- **BE 변경 (sync-api 감지)**:
  - **W&B (weight_balance)**: `GET/PUT/POST /api/v1/operational-schedules/{id}/wb` + alias `/.../weight-balance`. Schema `WeightBalanceCreateRequest` / `WeightBalanceUpdateRequest` 신설.
  - **Flightplan (operation_flightplan)**: `GET/POST /api/v1/operational-schedules/{id}/flightplan`. Schema `FlightplanRequest` / `FlightplanResponse` 신설.
  - **Build-Schedule helper**: `POST /api/v1/reservation-contracts/{id}/build-schedule` — FE 는 기존 `POST /operational-schedules` body 동봉 흐름 유지 (no-op 결정, D4).
  - **Trash / Archive 라이프사이클** (file-metadata + documents 양쪽 동일 패턴, 총 24 endpoint).
- **FE 반영 완료 (apply-ui)**:
  - `src/services/weight-balance.ts` / `src/services/flightplan.ts` / `src/services/document-lifecycle.ts` 3종 신설.
  - `src/components/schedule/schedule-wb-tab.tsx`, `schedule-fpl-tab.tsx` — schedule-detail-panel 에 탭 2개 추가 (`grid-cols-5` → `grid-cols-7`, FPL/W&B 탭 신설).
  - `/documentation/wb` 페이지 — `wbId` 보유 스케줄 필터 리스트 + 우측 W&B 상세 (`ScheduleWbTab` 재사용).
  - `/documentation/operational-fpl` 페이지 — 동일 패턴, `fplId` 보유 스케줄 리스트.
  - `/documentation/management` 페이지 — **Admin only** Trash/Archive 통합 UI. file-metadata + documents 리소스 토글, 휴지통/아카이브 탭 분리, batch 액션(empty/run-now/purge/restore/archive/unarchive) 전체 노출. `ConfirmationModal` 로 destructive ops 사전 확인.
- **잔여 후속**:
  - W&B 1:N 이력 뷰 → 별도 #16 항목 (BE endpoint 요청).
  - FPL POST upsert 가정 확인 → 별도 #17 항목.
- **검증**: tsc 0 / lint 0 / jest 227 pass.

### 14. 헬리포트 Clearance 필드 rename + status enum 좁힘 — 2026-04-29 반영 완료
- **BE 변경 (sync-api 감지)**:
  - `ClearanceRequest` / `ClearanceResponse` 의 `issuer` → `issuerCompany`, `issueDate` → `validFrom`, `expiryDate` → `validTo` rename.
  - `ClearanceRequest.status` 가 string → 좁은 enum `"ACTIVE" | "EXPIRED"` 로 좁혀짐.
- **FE 반영 완료**:
  - `src/components/resource/heliports/heliports-detail-panel.tsx` ~18 위치 일괄 rename (form state 초기값, draft.add/edit save body, 화면 표시, label, input id 등). `status` 는 onValueChange 가드 + Response→state 복사 시점 가드 추가 (BE Response 는 여전히 `string` 이라 좁힘 cast 필요).
  - `src/components/dashboard/kpi-row.tsx` `c.expiryDate` → `c.validTo` 1건.
- **검증**: tsc 0 / lint 0 / jest 227 pass.


### 6. HTTPS 전환 + HttpOnly Cookie 인증 (통합 작업) — 2026-04-29 반영 완료
- **BE 변경 확인**: BE 가 HTTPS(self-signed cert) 로 서빙 중 — `npm run gen:api` 가 `https://192.168.0.20:8093/api-docs` 호출. 자체 서명 cert 라 dev 머신에선 `NODE_TLS_REJECT_UNAUTHORIZED=0` 1회 우회 필요 (별도 follow-up — BE 담당자에게 mkcert 또는 사내 CA cert 적용 요청 메시지 정리됨).
- **FE 반영 완료** (Phase 1~4 모두 적용 확인):
  - **Phase 1 — 환경변수 4종**: `.env`, `.env.deploy`, `.env.deploy.example`, `.env.example` 의 `NEXT_PUBLIC_API_BASE_URL` 모두 `https://` 로 전환.
  - **Phase 2 — API 클라이언트** (`src/lib/api/client.ts`): `Authorization` 헤더 주입 제거, 모든 fetch 호출에 `credentials: "include"` 적용, `refreshAccessToken` 가 body 없이 쿠키만으로 호출.
  - **Phase 3 — 토큰 저장소 폐기**: `src/lib/auth/token-storage.ts` 파일 삭제 확인. `src/services/auth.ts` 의 `useMe.enabled: true` (세션 서버 판정) 적용.
  - **Phase 4 — AuthProvider 재설계** (`src/components/providers/auth-provider.tsx`): mount 시 `fetchMe()` 직접 호출, 401 시 `/login` 리다이렉트.
- **잔여 후속**:
  - BE cert 정상화 (mkcert 등) 적용 시 `NODE_TLS_REJECT_UNAUTHORIZED=0` 우회 영구 불요. 별도 운영 작업 (코드 변경 없음).
  - CSRF 방어 방식 (Phase 0 질문 6번) 가 (a)`SameSite` 단독 / (b)`X-XSRF-TOKEN` / (c)별도 endpoint 중 무엇으로 결정됐는지 — 현재 FE 는 별도 CSRF 토큰 주입 로직 없음. 운영 환경에서 cross-origin POST 차단 발생하면 그때 보강.

### 11. PassengerResponse customer registry 복원 + SchedulePassengerEntry 분리 — 2026-04-29 반영 완료
- **BE 변경 (sync-api 감지)**:
  - `PassengerResponse` 가 customer registry 전체 필드(22개) 로 복원 — `id`(호환 shim), `email`(PK), `companyId`, `passengerName`, `nameEn`, `birthDate`, `gender`, `nationality`, `idType`, `idNumber`, `phone`, `weightKg`, `emergencyContact`, `emergencyPhone`, `position`, `address`, `internalExternal`, `privacyConsent`, `privacyExpiryDate`, `memo`, `createdAt`, `updatedAt` 모두 복귀.
  - schedule manifest 행 전용 schema 로 `SchedulePassengerEntry` 신규 분리 (`id?`, `passengerId?`, `passengerName?`, `passengerWeight?`, `baggageWeight?`, `seatNo?`, `boardingStatus?`).
  - `PassengerRequest.companyId` 도 함께 복원.
  - 별건 정리: `/api/v1/flight-passenger-manifests` endpoint 폐기 (FE 미사용 확인됨).
  - 추가 BE 정리: `ScheduleCreateRequest` + `ScheduleUpdateRequest` → 단일 `ScheduleRequest` / `ReservationCreateRequest` + `ReservationUpdateRequest` → 단일 `ReservationRequest` 로 통합. `/api/v1/operational-crews` endpoint 도 폐기.
- **FE 반영 완료**:
  - `src/services/passenger.ts` — self-contained `Passenger` / `PassengerRequest` interface 제거 → OpenAPI 타입(`components["schemas"]["PassengerResponse"|"PassengerRequest"]`) 직접 alias.
  - `src/services/schedule.ts` — `ScheduleCreateRequest`/`ScheduleUpdateRequest` → `ScheduleRequest` 단일화. `SchedulePassengerEntry` 타입 export 추가, `useSchedulePassengers`/`fetchSchedulePassengers`/`addSchedulePassenger` 반환 타입 동기화.
  - `src/services/reservation.ts` — `ReservationCreateRequest`/`ReservationUpdateRequest` → `ReservationRequest` 단일화.
  - `src/components/schedule/schedule-detail-panel.tsx`, `src/components/charter-reservation/{schedule-edit-dialog,reservation-detail-panel}.tsx` — import 갱신, update 분기 required 필드 `|| undefined` 제거 (단일 schema 모든 분기 required 명시).
  - 테스트 (`services/__test__/{schedule,reservation}.test.ts`) — updateBody mock 에 required 필드 추가.
- **검증**: tsc 0 / lint 0 / jest 227 pass.

### 9. Detail 응답 통합 + briefing endpoint 분리 + crew path 자연키 — 2026-04-28 반영 완료
- **BE 변경 (sync-api 감지)**:
  - `ScheduleDetailResponse` / `ReservationDetailResponse` / `CrewMemberDetailResponse` / `FlightHistoryDetailResponse` / `HeliportDetailResponse` 5종 **삭제** → 각각 List 응답(`ScheduleResponse` 등)에 통합. 새 `ScheduleResponse` 가 `fplId`/`wbId`/`briefingId`/`versionNo` 등 detail 전용 필드를 모두 흡수.
  - `ScheduleResponse` 의 nested `schedule` 필드 제거 (평탄화).
  - 신규 endpoint:
    - `POST/GET /api/v1/operational-schedules/{id}/briefing` — briefing_packet 노출
    - `POST /api/v1/operational-schedules/{id}/briefing/confirm`
    - `GET /api/v1/operational-schedules/{id}/operation-export`
  - `BriefingCreateRequest` 신규 스키마.
  - Crew path 변경: `/operational-schedules/{id}/crew/{crewId}` → `/{id}/crew/{employeeNo}` (PK 자연키 전환의 추가 적용 — §8 의 "path `/{id}` 통일 원칙" 에서 예외).
  - `PassengerAddRequest.passengerId` required 승격.
- **FE 반영 완료**:
  - `src/services/reservation.ts` — `ReservationDetail = Reservation` alias.
  - `src/services/schedule.ts` — `ScheduleDetail = Schedule` alias, `removeCrew(scheduleId, employeeNo)` / `useRemoveCrew` 시그니처 변경.
  - `src/components/schedule/schedule-detail-panel.tsx` — crew remove 버튼 호출부 `c.employeeNo` 로 교체.
  - `src/components/charter-reservation/schedule-edit-dialog.tsx` — `detailQuery.data?.schedule` → `detailQuery.data` (평탄화 대응).
  - `src/services/__test__/schedule.test.ts` — `addSchedulePassenger` mock 에 `passengerId` 추가.
- **잔여 후속**:
  - ✅ briefing endpoint UI 반영 완료 (2026-04-29) — `services/schedule.ts` 의 `useBriefing/useUpsertBriefing/useConfirmBriefing` + `schedule-briefing-tab.tsx` (브리핑 유형/위험등급/위험평가/승무원·승객 브리핑/특이사항 폼 + 확정 버튼) + ScheduleDetailPanel "브리핑" 탭으로 노출.
  - ✅ operation-export endpoint UI 반영 완료 (2026-04-29) — `fetchOperationExport` + ScheduleDetailPanel 헤더 Export 버튼 (JSON 다운로드). 추후 PDF 렌더 도입 시 OperationExport 합성 데이터로 클라이언트 사이드 PDF 변환 권장.
  - ✅ ScheduleResponse 의 `fplId/wbId/briefingId` 필드 노출 — schedule-card 우측 chip(FPL/W&B/BRIEF), schedule-detail-panel 헤더 chip 모두 신규 필드 기반 (이전 `hasFpl/hasWb/hasBriefing` 제거).
  - ✅ Crew remove path `/{id}/crew/{employeeNo}` 반영 (`removeCrew`/`useRemoveCrew` 시그니처 변경).
  - ✅ `CrewResponse.employeeNo` 검증 결과 (2026-04-29): OpenAPI `CrewResponse` 스키마에는 `employeeNo` 필드 자체가 없고 **`crewId` 가 직원번호 역할** (path `/{id}/crew/{employeeNo}` 의 값으로 그대로 전달됨). FE 호출부 `schedule-detail-panel.tsx:1179` 를 `c.employeeNo` → `c.crewId` 로 교체. 옵셔널 가드 뒤 silent fail 이었던 문제 해소.

### 8. 핵심 도메인 PK 를 비즈니스 키로 전환 — 2026-04-24 반영 완료
- **배경**: DB 스키마에서 7개 테이블의 PK 가 **UUID → 도메인 비즈니스 키**로 변경. FE 는 대부분 리소스를 UUID 로 참조하고 있어 전수 리팩토링 필요.
- **변경 매트릭스 (최종)**:
  | 테이블                   | 새 PK                   | FK 전파                                              |
  | ---------------------- | ---------------------- | ---------------------------------------------- |
  | `aircraft_info`        | `registration_no`      | `operational_schedule.aircraft_id`             |
  | `crew_member`          | `employee_no`          | `operational_crew.crew_id`                     |
  | `customer_company`     | `business_no`          | `reservation_contract.company_id`              |
  | `customer_passenger`   | `email`                | FPL manifest 등 승객 참조 전반                         |
  | `heliport_info`        | `heliport_code`        | `operational_schedule.dep/arr_heliport_id`     |
  | `reservation_contract` | `contract_no`          | `operational_schedule.reservation_contract_id` |
  | `frontend_setting`     | `setting_key`          | (기존부터 key 기반)                                   |
- **BE 반영 확인 (sync-api)**:
  - 각 Response 에 `id?: string` 호환 shim 유지 (값은 PK 와 동일) + 비즈니스 키 필드 `required` 승격.
  - `AircraftResponse` 는 `id` 필드 완전 제거, `registrationNo?` 만 유지.
  - `CompanyRequest.email`, `CrewMemberRequest.email`, `PassengerRequest.email`, `CompanyRequest.businessNo`, `CrewMemberRequest.employeeNo`, `UserCreateRequest.userId` 등 PK/필수 필드 required 로 승격.
  - Path 파라미터는 통일적으로 `/{id}` 이름을 유지하되 값이 비즈니스 키로 전달됨 (swagger description 에 `PK (자연키)` 명시).
  - 2026-04-24 추가 sync-api: `UserCreateRequest.email` / `UserUpdateRequest.email` 도 `required` 승격 (기존 `email?` → `email`). FE 폼(`user-detail-panel.tsx`)은 이미 email 필수 검증 중이므로 테스트 목업(`services/__test__/user.test.ts`) 2 건만 보정. Swagger description 의 `[PK]` 라벨은 시각 강조를 위한 HTML `<span>` 포맷으로 변경되었으나 계약엔 영향 없음.
- **FE 반영 완료**:
  - Aircraft/Heliport/Company Select value 를 비즈니스 키로 교체: `reservation-detail-panel.tsx`, `schedule-edit-dialog.tsx`, `schedule-detail-panel.tsx`.
  - draft 스케줄 lookup 도 `h.heliportCode`/`a.registrationNo`/`c.businessNo` 기준.
  - Aircraft 는 타입상 `id` 부재 → `fleet-list-panel.tsx` / `fleet-detail-panel.tsx` / `app/(main)/resource/fleet/page.tsx` 모두 `registrationNo` 참조로 교체. `DataTable` 은 `T extends { id: string }` 제약이 있어 `data` 단계에서 `id = registrationNo` 매핑 추가.
  - `clients-detail-panel.tsx`, `crew-detail-panel.tsx`, `passengers-detail-panel.tsx` 의 `toRequest()` 초기값에 required 된 `email`/`businessNo` 포함.
  - 테스트 목업: `services/__test__/{aircraft,company,crew,passenger}.test.ts` 필수 필드 반영.
- **잔여 후속 (선택)**:
  - PK 필드(`registrationNo` / `heliportCode` / `businessNo` / `employeeNo` / `email`) 의 **수정 모드 disabled** 처리 — docs 원안 "추가 고려 사항" 항목. resource 상세 패널 대규모 수정 병렬 진행 중이라 이번 PR 범위 외로 두었음. 후속 PR 에서 반영 권장.
  - Passenger `email` path 에 `@` 인코딩 — `apiClient` 쪽에서 처리 안 될 경우 증상 발생 시 대응.
  - 중복 `email` 등록 시 BE `DUPLICATE_EMAIL` 류 에러 코드 반환 권장 (기존 요청 사항).

### 5. operation_schedule ↔ reservation_contract 연결 필드 + 리스트 서버 필터 — 2026-04-24 반영 완료
- **BE 반영 확인 (sync-api)**:
  - `ScheduleResponse`/`ScheduleCreateRequest`/`ScheduleUpdateRequest` 에 `reservationContractId?: string` (2026-04-23 부분 반영).
  - `ScheduleListRequest` 에 **`reservationContractId?: string` 쿼리 파라미터 추가** (2026-04-24 이번 sync-api 에서 확인).
- **FE 반영 완료**:
  - 2026-04-23: `handleAddSchedule` body 자동 주입, Schedules 탭 클라이언트 사이드 필터링.
  - 2026-04-24 (apply-ui): **서버 필터 전환 완료** — `ScheduleListParams` 에 `reservationContractId?: string` 추가, `reservation-detail-panel.tsx` 가 `useScheduleList({ startDate, endDate, reservationContractId })` 호출. 클라이언트 사이드 `useMemo` 필터 제거. `services/__test__/schedule.test.ts` 에 파라미터 전달 검증 케이스 추가.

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
