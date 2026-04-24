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

### 요약 (2026-04-24 기준)

| #  | 항목                                        | 상태         | 다음 액션 / 잔여                                       |
| -- | ----------------------------------------- | ---------- | ------------------------------------------------- |
| 8  | 핵심 도메인 PK 비즈니스 키 전환 (7개 테이블)               | ✅ 완료       | 2026-04-24 — sync-api 로 BE 반영 확인, FE UI Selector/FK body/폼 PK required 반영 완료. **완료** 섹션 참조 |
| 7  | `POST /customer-passengers` 500 오류        | 🟢 FE 대응 완료 | #8 `email` PK 확정 — FE email 필수화로 해결 (2026-04-23) |
| 6  | HTTPS 전환 + HttpOnly Cookie 인증 (통합)        | 🟡 요청 전    | BE 논의 (Phase 0 질문 8개, 2026-04-24 예정)              |
| 5  | `ScheduleListRequest` 서버 필터 추가            | ✅ 완료       | 2026-04-24 — `reservationContractId?` 쿼리 파라미터 추가 반영. **완료** 섹션 참조 |
| 1  | Crew 비활성화 경로 단일화 — **옵션 A 채택**            | 🟢 부분 반영   | BE `PUT /crew-members/{id}` 에서 status 전이 거부 정책 요청 |
| 2  | Crew `isDeletable` 필드 + flight-hours 일관성  | 🟠 요청됨     | BE 구현 대기 (실사례 T-4vakh3)                           |
| 3  | `CrewMemberResponse.totalFlightHours` 명세  | 🟡 요청 전    | 자동 집계 vs 수동 누적 기준 답변 대기                           |
| 4  | `reservation_schedule` → `operation_schedule` 통합 | ✅ 완료 | 2026-04-23 — 완료 섹션 참조                             |

---

## 대기 중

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

### 6. HTTPS 전환 + HttpOnly Cookie 인증 (통합 작업)
- **상태**: 🟡 요청 전 (2026-04-23 제기, BE 담당자 출근일 2026-04-24 논의 예정)
- **배경**:
  - 현재 FE 는 `localStorage` 에 `access_token`/`refresh_token` 저장 → XSS 노출 위험.
  - BE 가 HttpOnly Cookie 방식을 지원한다는 이야기가 있어 전환 예정.
  - **HTTPS 전환이 선행 조건** — HttpOnly 쿠키의 `Secure` 속성은 HTTPS 에서만 동작, 또한 크로스 오리진(FE 3000 ↔ BE 8093) 쿠키는 `SameSite=None; Secure` 요구. HTTP 상태로 Cookie 만 전환 시 MITM 스니핑에 취약.
  - 따라서 **Phase 1: HTTPS 전환 → Phase 2~6: Cookie 인증 전환** 순서로 진행.

#### Phase 0 — BE 스펙 확인 (착수 전 필수)
> BE 담당자 답변을 받지 못하면 FE 작업 착수 불가. 아래 질문지를 공유할 것.

**🔐 HTTPS 관련**
  1. BE 호스트가 HTTPS 로 서빙되는지, 인증서 전략은 무엇인지 (Let's Encrypt / 사내 CA / self-signed).
  2. 리버스 프록시(nginx/traefik) 로 FE/BE 를 같은 도메인 하위 경로에 얹을 계획이 있는지 (→ 있으면 `SameSite=Lax` 가능, 없으면 `SameSite=None; Secure` 강제).
  3. HTTPS 종료 지점이 BE 애플리케이션 앞단인지(프록시), 애플리케이션 자체인지.

**🍪 Cookie 관련**
  4. **CORS**: `Access-Control-Allow-Credentials: true` + `Access-Control-Allow-Origin` 이 와일드카드(`*`) 가 아닌 **명시적 origin**(예: `https://192.168.0.20:3000`, 스테이징/로컬 포함) 으로 설정되어 있는지.
  5. **로그인 응답 형태**: `POST /api/v1/auth/login` 응답이 `Set-Cookie` 로만 토큰을 내려주는지, 아니면 기존 body(`TokenResponse`) 에도 함께 포함되는지 (FE 가 body 토큰 처리 코드를 완전히 제거할지 공존시킬지 결정 근거).
  6. **CSRF 방어 방식**: 쿠키 기반 인증은 CSRF 에 취약 — BE 는 어떻게 방어하는지.
     - (a) `SameSite=Strict/Lax` 쿠키 단독 (같은 도메인 구성 시 가능)
     - (b) Spring Security 기본 — `X-XSRF-TOKEN` 헤더 + `XSRF-TOKEN` 쿠키 (Double Submit)
     - (c) 별도 CSRF 토큰 엔드포인트 발급
  7. **Refresh 동작**: `POST /api/v1/auth/refresh` 가 body 없이 쿠키만으로 동작하는지, 아니면 기존 `{ refreshToken }` body 가 여전히 필요한지.
  8. **Logout 동작**: `POST /api/v1/auth/logout` 이 BE 에서 `Set-Cookie: ... Max-Age=0` 으로 쿠키 제거를 완전히 처리하는지, FE 가 추가로 수행할 정리가 있는지.

#### Phase 1 — HTTPS 전환 (인프라 + FE env)
> BE 인프라 측 HTTPS 서빙 준비 완료 후 착수.

- **환경변수 4종 갱신**: `.env`, `.env.deploy`, `.env.deploy.example`, `.env.example` 의 `NEXT_PUBLIC_API_BASE_URL` 값 `http://` → `https://`
- **이미지 재빌드 필수**: `NEXT_PUBLIC_*` 은 빌드타임에 번들에 박히므로 `scripts/deploy.sh` 재실행 → `airdeck-fe:latest` 이미지 재생성 + 컨테이너 재기동
- **FE 서빙 HTTPS 화**: Mixed Content 차단 방지를 위해 FE(3000) 도 HTTPS 로 서빙. 인프라 결정에 따라 (a) nginx/traefik 리버스 프록시 앞단, (b) Next.js 자체 HTTPS (비권장), (c) 기존 CDN/LB 위임 중 선택.
- **인증서 배포**: self-signed 인 경우 사원 PC 에 루트 인증서 설치 가이드 필요.
- **로컬 dev 환경**: `npm run dev` 는 기본 HTTP. BE 가 `Secure` 쿠키를 주면 로컬에서 수신 실패 → `next dev --experimental-https` + mkcert 또는 dev 전용 BE `Secure` off 협의.
- **검증 포인트**: 브라우저에서 `https://FE-host` 접속 → 자물쇠 정상 → BE API 호출 네트워크 탭에서 `https://...` 로 나가는지 확인.

#### Phase 2 — API 클라이언트 전환 (`src/lib/api/client.ts`)
- `attachAuthHeader()` **제거** — Authorization 헤더 주입 삭제.
- 모든 `fetch` 호출에 **`credentials: "include"`** 추가.
- `refreshAccessToken()` 재작성: body 없이 `POST /auth/refresh` 호출 (쿠키만으로 갱신).
- Phase 0-6 결과에 따라 CSRF 토큰 주입 로직 추가:
  - (b) 선택 시 → 쿠키 `XSRF-TOKEN` 값을 읽어 `X-XSRF-TOKEN` 헤더로 주입
  - (c) 선택 시 → 앱 부팅 시 `/csrf` 엔드포인트 호출해 토큰 캐시
- 401 처리 로직 유지하되 `clearTokens()` 호출부 제거.

#### Phase 3 — 토큰 저장소 폐기
- **`src/lib/auth/token-storage.ts` — 파일 삭제**.
- `src/services/auth.ts` 수정:
  - `login()`: `setTokens()` 호출 제거 (body 응답이 남아있어도 무시).
  - `refresh()`: `refreshToken` body 없이 호출.
  - `logout()`: `refreshToken` body 없이 호출, `clearTokens()` 제거.
  - `useMe().enabled: !!getAccessToken()` → **`enabled: true`** (세션 여부 서버 판정).
  - `getAccessToken`/`setTokens`/`clearTokens` re-export 제거.

#### Phase 4 — AuthProvider 재설계 (`src/components/providers/auth-provider.tsx`)
- 마운트 시 `getAccessToken()` 체크 로직 → **`fetchMe()` 직접 호출** 로 변경.
  - 성공 → 로그인 상태, `user` 세팅.
  - 실패(401) → `/login` 리다이렉트.
- 2단 체크가 1번 호출로 단순화.

#### Phase 5 — 로그인 페이지 + 테스트 업데이트
- `src/app/login/page.tsx` — 성공 후 토큰 저장 로직 제거 확인 (이미 없으면 무변경), 성공 시 `/dashboard` 리다이렉트만 유지.
- 테스트 3종 업데이트:
  - `src/lib/api/__test__/client.test.ts` — `Authorization` 헤더 단언 제거 + `credentials: "include"` 단언 추가, refresh 시 body 없는 요청 mock.
  - `src/services/__test__/auth.test.ts` — `setTokens/clearTokens` mock 제거, fetch mock 만 유지.
  - `src/components/providers/__test__/auth-provider.test.tsx` — `getAccessToken` mock 제거, `fetchMe` 직접 mock (성공/401 두 케이스).

#### Phase 6 — 배포 & 검증
1. 로컬 dev: login → /dashboard → **새로고침 후 세션 유지** 확인.
2. DevTools Application 탭: **Cookies** 에 HttpOnly 토큰 존재, **localStorage** 에 `airdeck.*_token` 부재 확인.
3. 401 시뮬레이션: BE 세션 만료 유도 → refresh 동작 or `/login` 이동 확인.
4. 로그아웃: 쿠키 삭제 + `/login` 이동 확인.
5. `/deploy` 로 192.168.0.20 배포, 운영 환경에서 1~4 재검증.

- **영향 파일 요약 (7개 핵심 + 테스트 3종 + env 4종 + 배포 스크립트)**:
  - `.env*` 4종, `scripts/deploy.sh`
  - `src/lib/api/client.ts`, `src/services/auth.ts`, `src/components/providers/auth-provider.tsx`, `src/app/login/page.tsx`
  - `src/lib/auth/token-storage.ts` — **삭제**
  - 테스트 3종
- **작업 규모**: 1인 기준 **2~4시간** (Phase 0 BE 답변이 매끄러울 때), HTTPS 인프라 준비 시간 제외.
- **진행 일정**: BE 답변 수령 → `feat/auth-httponly-cookie` 브랜치 생성 → Phase 1~6 순차 수행 → PR → 스테이징 검증 → main merge.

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
