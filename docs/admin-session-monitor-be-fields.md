# 관리자 세션 모니터링(접속 세션·사번) — BE 엔드포인트·필드 요청

admin 계정이 **이 프론트엔드에 현재 접속해 있는 모든 세션**과 각 세션의 **사번(employeeNo)** 을 모니터링하려는 요건의 BE 계약.
현재 FE 구조로는 **두 가지 근본 갭** 때문에 구현 불가이며, 둘 다 BE 선행 작업이 필요하다.
명명은 기존 컨벤션(camelCase) 준수, 신규 응답 필드는 nullable 허용. swagger 갱신 후 FE `npm run gen:api` 로 타입 자동 반영.

## 0. 현재 갭 — 왜 FE 단독으로 불가능한가

| 갭 | 현황 | 근거 |
|---|---|---|
| **① 활성 세션 목록을 조회할 수단 없음** | 인증이 **HttpOnly 쿠키 기반 stateless**. FE 는 access/refresh 토큰조차 직접 못 보고, "누가 지금 접속 중"인지 알 방법이 없다. 세션은 Keycloak 이 보유. | `src/services/auth.ts:1-3,37-42` (쿠키 기반, body 토큰 무시) |
| **② 로그인 사용자 ↔ 사번 매핑이 끊김** | `GET /auth/me`(`UserInfoResponse`)·`GET /users`(`UserResponse`) 어디에도 `employeeNo` 가 없다. 로그인 사용자는 `loginId`/`keycloakUserId` 로만 식별되고, 사번은 **별도 승무원 도메인**(`CrewResponse.employeeNo`)에만 존재. 둘을 잇는 FK 가 없어 "어느 사번 직원이 접속 중인가"를 도출 불가. | `src/types/api.ts:6812-6821`(UserInfoResponse), `:3474-3497`(UserResponse) |

> 권한 골격은 이미 있다: ADMIN/OPERATOR/VIEWER 3-tier(`src/hooks/use-permissions.ts`), admin 전용 메뉴(`/setting/users`, `/event-logs`, `/transaction-logs`). **자리는 있고 데이터가 없는** 상태다.

---

## 1. 요청 ① — 사용자 ↔ 사번 매핑 (`employeeNo` 노출)

세션 모니터링의 전제. **계정과 승무원을 잇는 키**가 응답에 있어야 admin 이 "세션 = 사번"을 볼 수 있다.

### 1.1 `UserInfoResponse` / `UserResponse` 에 `employeeNo` 추가

| 필드 | 타입 | nullable | 설명 |
|---|---|---|---|
| `employeeNo` | string | **nullable** | 해당 계정에 연결된 승무원 사번(`crew_member.employee_no`). 승무원이 아닌 순수 관리자 계정 등은 `null`. |

- 계정(Keycloak user) ↔ 승무원(`crew_member`) 연결은 BE 가 보유한 매핑(예: `crew_member.login_id` 또는 Keycloak attribute `employeeNo`)으로 채운다.
- **둘 다에 추가**: `UserInfoResponse`(본인 `/auth/me`) + `UserResponse`(`/users` 목록). 후자가 있으면 §3 임시 화면이 즉시 동작한다.

> 매핑 저장 위치는 BE 결정. 후보: (a) Keycloak user attribute `employeeNo`, (b) `crew_member.login_id` FK. 어느 쪽이든 응답에는 평탄화된 `employeeNo` 로 내려준다.

---

## 2. 요청 ② — 활성 세션 조회 엔드포인트 (admin 전용)

Keycloak 이 보유한 **활성 user session** 을 BE 가 admin-cli 권한으로 조회해 래핑한다.

```
GET /api/v1/admin/sessions
```
- **권한**: ADMIN 역할만(서버측 강제). VIEWER/OPERATOR 는 403.
- 데이터 소스: Keycloak Admin REST `GET /admin/realms/{realm}/clients/{clientId}/user-sessions`(또는 realm 단위 세션). BE 가 client/realm 세션을 집계해 사용자별로 평탄화.
- 정렬·필터는 FE 처리(또는 `?activeWithin=` 옵션 선택적 제공).

### 응답: `AdminSessionResponse[]`

```jsonc
[
  {
    "sessionId": "a1b2c3d4-...",      // Keycloak session id
    "userId": "pilot01",              // loginId (username)
    "keycloakUserId": "6a8f1e3b-...", // Keycloak UUID
    "fullName": "홍길동",
    "employeeNo": "P001",             // §1 매핑. 비승무원 계정은 null
    "roles": ["OPERATOR"],            // 세션 사용자의 역할
    "ipAddress": "192.168.0.31",      // 마지막 접속 IP
    "started": "2026-06-25T08:12:00Z",   // 세션 시작(로그인) 시각
    "lastAccess": "2026-06-25T09:40:00Z",// 마지막 활동 시각
    "current": false                  // 요청자 본인 세션이면 true(FE 가 '나' 배지)
  }
]
```

| 필드 | 타입 | nullable | 설명 |
|---|---|---|---|
| `sessionId` | string(uuid) | no | Keycloak 세션 식별자. 강제 로그아웃(아래 선택 API) 시 키 |
| `userId` | string | no | loginId(username) |
| `keycloakUserId` | string(uuid) | no | Keycloak 내부 UUID |
| `fullName` | string | nullable | 표시명 |
| `employeeNo` | string | **nullable** | 사번(§1). 비승무원 계정 `null` |
| `roles` | string[] | nullable | 세션 사용자 역할 |
| `ipAddress` | string | nullable | 마지막 접속 IP |
| `started` | string(date-time) | no | 세션 시작 시각 |
| `lastAccess` | string(date-time) | no | 마지막 활동 시각 |
| `current` | boolean | no | 요청자 본인 세션 여부 |

> **동일 사용자 다중 세션**: 한 사용자가 여러 기기/탭으로 접속하면 세션이 N개 나올 수 있다. 응답은 **세션 단위**(사용자 단위가 아님). FE 가 필요 시 사용자별 그룹핑.

### 2.1 (선택) 강제 로그아웃 — 추후

```
DELETE /api/v1/admin/sessions/{sessionId}
```
- admin 이 특정 세션을 즉시 무효화(Keycloak `DELETE /admin/realms/{realm}/sessions/{session}`).
- **v1 범위 밖**. 모니터링(조회)만 먼저, 강제 로그아웃은 요건 확정 후.

---

## 요약 (BE 작업)

1. **매핑**: `UserInfoResponse`·`UserResponse` 에 `employeeNo`(nullable) 추가 — 계정↔승무원 연결.
2. **엔드포인트**: `GET /api/v1/admin/sessions`(ADMIN 전용) → `AdminSessionResponse[]`. Keycloak Admin REST 세션을 래핑.
3. (선택, 추후) `DELETE /api/v1/admin/sessions/{sessionId}` 강제 로그아웃.
4. swagger 갱신 → FE `npm run gen:api`.

## FE 후속 (BE 머지 후 구현)

- **신규 화면** `/setting/sessions`(또는 `/admin/sessions`): admin 전용. `AdminSessionResponse[]` 테이블 — 사번·이름·역할·IP·로그인 시각·마지막 활동·'나' 배지. `refetchInterval` 폴링으로 준실시간.
- `use-permissions` 에 sessions 모듈 추가(ADMIN read), LNB 관리 그룹에 메뉴 추가.
- i18n 양방향(`t({ko,en})`), §7 Tooltip 표준 적용.

---

## 부록 — BE 작업 전 FE 임시 대안 (별도, 비실시간)

§2 전까지 "최근 활동 사용자"를 **누적 로그 기반**으로 근사한다. **현재 세션이 아니라 과거 활동 이력**임을 UI 에 명시.

- 소스: `GET /api/v1/system/transaction-logs`(`TransactionLog{ userId, endpoint, action, time }`) + `GET /api/v1/users`.
- 방식: 트랜잭션 로그를 `userId` 로 그룹핑 → 각 사용자의 **최근 `time`** = "마지막 활동". 사용자 목록과 조인해 표시.
- 한계: (a) 조회(GET)는 트랜잭션 로그에 안 남을 수 있어 **쓰기 활동만 포착**, (b) 사번 매핑 없으면 `loginId` 까지만 표시(§1 후 사번 추가), (c) "접속 중" 아닌 "마지막 활동 시각" 근사.
