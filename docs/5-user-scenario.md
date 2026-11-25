# AirDeck 사용자 시나리오 정의서

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.0.1      |
| 작성일      | 2026-06-11 |
| 최종 수정일 | 2026-07-07 |
| 작성자      | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md) — 엔티티/상태/비즈니스 규칙(B-001~022)
- [PRD](./2-prd.md) — 기능 우선순위·권한 매핑
- [프로젝트 구조](./4-project-structure.md) — §14 테스트 컨벤션 (Jest 단위 + Playwright E2E)
- [도메인 관계 가이드](./10-domain-relations.md) — 상태 전환·UX 체크포인트

---

## 0. 문서 목적 및 사용법

본 문서는 **테스트 케이스 작성의 기준(SSOT)** 으로 사용한다. 코드베이스에 **실제 구현된 사용자 동작**을 추출하여 시나리오로 정리했으며, 각 시나리오는 그대로 1개 이상의 테스트 케이스(Jest 단위/컴포넌트 또는 Playwright E2E)로 전개될 수 있도록 설계되었다.

> **주의**: 본 문서는 PRD(v1.6.0, 2026-04-21)·도메인 정의서가 작성된 이후 상당히 진척된 **현재 구현 상태(2026-06-11 기준)** 를 반영한다. PRD 표의 "미구현(❌)" 항목 다수가 이미 구현되었고, PRD에 없던 신규 모듈(기단 스케줄, 웨이포인트, 군 허가, 운항 허가, VIP 유형, 문서 양식 11종, 이벤트/트랜잭션 로그)이 추가되었다.

### 0.1 시나리오 ID 체계

```
US-<MODULE>-<NNN>
```

| 접두사     | 모듈           | 접두사     | 모듈                     |
| ---------- | -------------- | ---------- | ------------------------ |
| `US-AUTH`  | 인증/세션      | `US-RSC`   | 리소스 (10종 서브모듈)   |
| `US-LAYOUT`| 전역 레이아웃  | `US-DOC`   | 문서 (12종 양식 + 관리)  |
| `US-DASH`  | 대시보드       | `US-SET`   | 설정 (사용자/역할/시스템) |
| `US-RES`   | 전세 예약      | `US-LOG`   | 이벤트/트랜잭션 로그     |
| `US-SCH`   | 운항 스케줄    | `US-CRW`   | 승무원 스케줄            |
| `US-FLT`   | 기단 스케줄    |            |                          |

### 0.2 액터(Actor) 정의

| 액터          | 설명                                          | 주요 권한                         |
| ------------- | --------------------------------------------- | --------------------------------- |
| Administrator | 시스템 전체 관리                              | 모든 모듈 + 설정/로그/문서 관리   |
| Dispatcher    | 운항 스케줄링·승무원 배정·실시간 운항 관리    | 스케줄/크루/리소스/문서 관리      |
| Pilot         | 본인 스케줄·브리핑·운항일지 조회/기록         | 스케줄 조회, 문서 기록            |
| Sales Rep     | 예약·고객사 관리                              | 예약/고객사 관리                  |
| Viewer        | 대시보드·스케줄 읽기 전용                      | 조회만                            |

> 권한 기반 UI 제어(LNB 메뉴 표시/숨김, CRUD 버튼 노출)는 `usePermissions().canRead(module)` 으로 구현되어 있다. 권한이 없는 사용자의 시나리오는 §11 권한 시나리오에서 별도 정의한다.

### 0.3 시나리오 작성 포맷

각 시나리오는 다음 필드를 갖는다.

- **액터**: 시나리오를 수행하는 역할
- **전제조건**: 시나리오 시작 전 충족되어야 할 상태
- **절차**: 사용자가 수행하는 순차적 동작
- **기대결과**: 검증 대상(UI 변화, API 호출, 토스트, 상태 전이)
- **관련규칙**: 도메인 정의서 비즈니스 규칙(B-XXX) 또는 제약

### 0.4 공통 UI 패턴 (전 모듈 공유)

대부분의 CRUD 페이지는 동일한 패턴을 사용하므로, 아래 공통 동작은 각 모듈에서 반복 기술하지 않고 본 절을 참조한다.

| 패턴                | 동작                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------ |
| **List-Detail 패널**| 좌측 목록 / 우측 상세(`ResizablePanel`, 드래그로 30~70% 조절). 미선택 시 우측 빈 상태 안내 |
| **뷰 전환**         | 카드/그리드(일부 타임라인) 토글 버튼                                                       |
| **DynamicFilters**  | text/select/date-range/combobox 필터 + 일괄 초기화                                         |
| **외부 진입**       | URL `?id=<pk>` 진입 시 목록 로드 후 해당 항목 자동 선택 (1회만 적용)                       |
| **생성**            | "새 <항목>" 버튼 → 우측 신규 폼 → 저장 → 성공 토스트 + 목록 갱신                           |
| **수정**            | 항목 선택 → 우측 폼 필드 변경 → 저장 → 성공 토스트                                         |
| **삭제**            | 우측 헤더 삭제 버튼 → `ConfirmationModal` 확인 → 삭제 → 토스트 + 목록 갱신                 |
| **로딩/에러**       | 로딩 시 스피너/Skeleton, 에러 시 AlertCircle + "다시 시도" 버튼                            |
| **i18n**            | 모든 노출 텍스트 한/영/일 제공(`src/locales/{ko,en,ja}.ts`, `useLanguage().t`), 헤더 언어 드롭다운으로 즉시 전환                |
| **PK 불변**         | 생성 후 PK 필드(등록번호/사번/코드/허가번호 등)는 `disabled`, 수정 불가                    |

> **공통 테스트 케이스(전 List-Detail 모듈 공통 적용)**: 목록 로드 / 필터 적용 / 키워드 검색(부분일치·대소문자무시) / 뷰 전환 / 항목 선택 시 상세 표시 / `?id=` 외부 진입 자동 선택 / 패널 너비 조절 / 생성·수정·삭제 / 로딩·에러 상태. 각 모듈 시나리오는 이 공통 케이스에 **모듈 고유 규칙**을 더한 것이다.

---

## 1. 인증 / 세션 (US-AUTH)

**경로**: `/login` · **구현 상태**: 🟢 구현 완료 (실제 API 연동)

### US-AUTH-001 — 정상 로그인

- **액터**: 전체
- **전제조건**: 유효한 계정 보유, 미인증 상태
- **절차**:
  1. `/login` 접근
  2. 사용자 ID 입력 (`data-testid="login-loginId"`)
  3. 비밀번호 입력 (마스킹, `data-testid="login-password"`)
  4. "Login" 버튼 클릭 (`data-testid="login-submit"`)
- **기대결과**:
  - `POST /auth/login` 호출, 성공 시 `/dashboard` 로 `router.replace` 리다이렉트
  - 세션 쿠키(HttpOnly) 저장, `UserInfoResponse`(fullName/loginId/roles) 로드
- **관련규칙**: PRD §2.3 인증 흐름

### US-AUTH-002 — 로그인 실패 (HTTP 상태별 메시지)

- **액터**: 전체
- **전제조건**: 미인증 상태
- **절차**: 잘못된 자격증명/비정상 계정으로 로그인 시도
- **기대결과**: 상태코드별 한/영 에러 메시지가 폼 하단(`data-testid="login-error"`)과 sonner 토스트로 표시
  - 400/422 → "아이디와 비밀번호를 확인해주세요"
  - 401 → "아이디 또는 비밀번호가 올바르지 않습니다"
  - 403 → "계정이 비활성 상태입니다…"
  - 404 → "존재하지 않는 계정입니다"
  - 423 → "계정이 잠겼습니다…"
  - 429 → "로그인 시도가 너무 많습니다…"
  - 500+ → "서버에 일시적인 문제가 발생했습니다…"
  - 네트워크 오류(TypeError) → "네트워크 연결을 확인해주세요"
- **관련규칙**: 입력 변경 시 에러 메시지 초기화

### US-AUTH-003 — 미인증 라우팅 가드

- **액터**: 미인증 사용자
- **전제조건**: 세션 없음
- **절차**: `/login` 외 보호된 경로 직접 접근
- **기대결과**: `AuthProvider` 가 초기 로드 시 `fetchMe()` 호출 → 401 응답 시 `/login` 자동 리다이렉트

### US-AUTH-004 — 로그아웃

- **액터**: 인증 사용자
- **절차**: 헤더 우상단 프로필 드롭다운 → "로그아웃" 클릭
- **기대결과**: `logout()` (POST /auth/logout) → 세션 삭제 → `/login` 리다이렉트

### US-AUTH-005 — 세션 카운트다운 & 자동 갱신

- **액터**: 인증 사용자
- **전제조건**: 로그인 상태, 헤더에 `SessionCountdown` 표시(MM:SS)
- **절차**:
  1. 카운트다운이 1초 단위로 감소하는지 관찰
  2. 만료 1분 전 상태에서 백그라운드 자동 갱신 발생 관찰
  3. 카운트다운 클릭(정상 상태) → 즉시 연장
- **기대결과**:
  - 정상: 기본 배경 / 1분 미만: 노란색 / 만료: 빨간색
  - 정상 클릭 → 세션 연장 + 카운트다운 초기화
  - 만료 1분 전 자동 갱신 실패 → 401 처리 후 `/login` 유도
- **관련규칙**: 프로젝트 구조 §14.2 (카운트다운 1초 갱신은 E2E 검증 대상)

---

## 2. 전역 레이아웃 (US-LAYOUT)

**구현 상태**: 🟢 구현 완료

### US-LAYOUT-001 — 테마 전환(라이트/다크)

- **절차**: 헤더 테마 토글(달/태양 아이콘) 클릭
- **기대결과**: Light↔Dark 전환, `localStorage.theme` 저장, `<html class="dark">` 동기화, 새로고침 후 유지

### US-LAYOUT-002 — 언어 전환(KO/EN)

- **절차**: 헤더 언어 토글(KO/EN) 클릭
- **기대결과**: 전체 UI(LNB 메뉴 포함) 즉시 번역, `localStorage.lang` 저장, `<html lang>` 동기화, View Transition 애니메이션(지원 시)

### US-LAYOUT-003 — LNB 네비게이션

- **전제조건**: 인증 상태
- **절차**:
  1. 확장형 메뉴(리소스/문서/설정) 클릭 → 확장/축소
  2. 자식 항목 클릭 → 해당 페이지 이동
  3. 현재 경로 활성 강조 확인
- **기대결과**:
  - 활성 경로는 파란 배경+텍스트 강조, Chevron 90도 회전
  - 권한 없는 모듈 메뉴는 숨김(`canRead`)
  - 메뉴 트리: 대시보드 / 전세 운송 / 운항 스케줄 / 기단 스케줄 / 승무원 스케줄 / 리소스(거래처·크루·기체·헬리포트·웨이포인트·군허가·운항허가·승객·VIP유형·연료기본값) / 문서(운항일지·운항FPL·W&B·브리핑·로그북·탑승객명단·이착륙허가·비행경험증명·비행경력증명·비행경험보유·관리) / 이벤트 로그 / 트랜잭션 로그 / 설정(사용자·역할·시스템·사용자설정·세션모니터링)

### US-LAYOUT-004 — 토스트 히스토리 팝오버

- **절차**: 헤더 종 아이콘 클릭 → 알림 기록 팝오버
- **기대결과**:
  - 미읽음 개수 배지(99+ 상한), 팝오버 열면 `markSeen()` 처리
  - 항목별 상태 색점(success/error/warning/info/message) + 메시지(최대 2줄) + 시간(HH:MM)
  - "비우기" 버튼 → 전체 삭제 → 빈 상태 메시지
  - sessionStorage 기반(새로고침 시 초기화)

### US-LAYOUT-005 — 이벤트 로그 팝오버

- **절차**: 헤더 종이 아이콘 클릭 → 이벤트 로그 팝오버
- **기대결과**:
  - severity 배지 + 제목 + 실행자(actionBy) + 시간
  - 항목 클릭/체크 버튼 → 읽음 처리(PATCH isRead)
  - "모두 읽음" → 미읽 일괄 처리, "View All" → `/event-logs`

### US-LAYOUT-006 — 사용자 드롭다운

- **절차**: 헤더 프로필 아바타(이니셜) 클릭
- **기대결과**: 메뉴 표시 — 사용자명, "프로필"(`/setting/users?loginId=<현재ID>`), "시스템"(`/setting/system`), "로그아웃"

---

## 3. 대시보드 (US-DASH)

**경로**: `/dashboard` · **구현 상태**: 🟢 구현 완료 (KPI 7종 + 위젯 6종, 날씨 연동)

### US-DASH-001 — 대시보드 자동/수동 새로고침

- **액터**: 전체
- **절차**:
  1. 페이지 진입 → 새로고침 바 "업데이트 HH:MM:SS" 확인
  2. 60초 경과 시 자동 갱신 관찰
  3. "새로고침" 버튼 수동 클릭
- **기대결과**: schedules/aircrafts/crews/clearances 쿼리 무효화 + 시간 표시 갱신, 로딩 중 Skeleton 표시

### US-DASH-002 — KPI 카드 조회 및 이동

- **액터**: 전체
- **전제조건**: 당일 운항/예약/기체 데이터 존재
- **절차**: 9종 KPI 카드 확인 및 클릭
- **기대결과**:
  | KPI | 값/힌트 | 클릭 이동 |
  | --- | --- | --- |
  | 오늘 운항 진행 | `완료/총합`, "진행 N·남은 M" | `/schedule` |
  | 다음 출발 | ETD(HH:MM), "기체→도착지·N분 후", 10분 내 "SOON" 배지 | `/schedule?id=<id>` |
  | 항공기 가용 | `가용/총합`, "운항·정비·정지" | `/resource/fleet` |
  | 활성 예약 | draft+confirmed+executing 수 | `/charter-reservation` |
  | 기체 만료 임박 | "7일 N·30일 M" | Popover → `/resource/fleet?id=<등록번호>` |
  | 면허·신검 만료 임박 | "7일 N명·30일 M명" | Popover → `/resource/crew?id=<사번>` |
  | Clearance 만료 임박 | "7일 N·30일 M" | Popover → `/resource/heliports?id=<코드>` |
  | 자격유지 주의 | "임박 N명·만료 M명" (VALID/EXPIRED/WARNING) | Popover → `/resource/crew?id=<사번>` |
  | 근무시간 한도 | "초과 N명·임박 M명" (FOM 2.8.1 누적 한도) | Popover → `/resource/crew?id=<사번>` |
  - Tint: 정상/success/warning(주황)/destructive(빨강) 색상 규칙 적용

### US-DASH-003 — 운항 타임라인 위젯 (날씨 연동)

- **절차**:
  1. Timeline/Grid 뷰 토글
  2. Weather Strip 날짜 피커(←→)로 전일/익일 전환, 공항 선택
  3. 야간 운항(06:00 전/22:00 후) 알림 확인
- **기대결과**:
  - Timeline: 항공기 행 × 시간축(06:00~22:00), 운항 막대(ETD~ETA), Sunrise/Sunset 마커
  - Weather Strip: Open-Meteo 현재 기상 + 일출/일몰 (sticky)
  - 0건/로딩/에러 상태 각각 표시
- **관련규칙**: 노선/대시보드 날씨는 Open-Meteo 단독 (메모: project_route_weather)

### US-DASH-004 — 운항 요약 & 정시성(OTP)

- **기대결과**: 총 비행시간(카운트업 애니)·소비 연료·누적 탑승객·완료/취소 통계, OTP 칩(정시/지연/조기·평균지연·주요 사유)

### US-DASH-005 — 항공기 현황 패널

- **절차**: 상태별 그룹(가용/운항중/정비/운항정지) 헤더 클릭 → 확장/축소
- **기대결과**: 기체별 등록번호+기종, 가용=다음 운항/Idle, 운항중=노선·ETA(+지연), 정비/정지=사유, 우측 활용도/점검 due 배지(D-N, 초과 시 "오버드")

### US-DASH-006 — 조치 필요 패널

- **기대결과**: 우선순위순(critical 먼저) 항목 표시 후 클릭 시 해당 상세 이동
  - ATD/ATA 미기록(critical), 확정 준비 미비(PIC/FPL/W&B/브리핑 누락, warn), 기체/승무원/clearance 만료(D-N)
  - 빈 상태: "조치 필요 없음"

### US-DASH-007 — 외부 운항 도구

- **절차**: AMO/Flightradar24/UBIKAIS/Spidertracks/SkyTrac 버튼 클릭
- **기대결과**: 각 새 탭에서 열림(referrer 제거)

---

## 4. 전세 예약 (US-RES)

**경로**: `/charter-reservation` · **구현 상태**: 🟢 구현 완료 (Card/Grid/Timeline, CRUD, 상태전이, 운항편 동시 생성)

### US-RES-001 — 예약 목록 조회 및 필터

- **액터**: Sales Rep, Dispatcher, Administrator
- **절차**:
  1. 뷰 전환(Card/Grid/Timeline, 기본 Timeline)
  2. 필터: 계약번호·거래처·비행기간(date-range) 입력
  3. 상태 카드(`ReservationStatusCards`) 클릭 → DRAFT/CONFIRMED/EXECUTING/COMPLETED/CANCELED 필터
- **기대결과**:
  - 필터 조건이 BE 쿼리로 반영, 계약번호 가나다순 정렬
  - 날짜 필터 미설정 시 과거 예약(endDate < today) 자동 숨김
  - 상태 카드의 active status는 selectedId와 분리 관리
  - Timeline 뷰: 예약별 일자 운항 틱(date/status/count), 호버 시 운항편 목록 tooltip(콜사인/노선/ETD-ETA/PIC·SIC 결손)

### US-RES-002 — 예약 생성 (단일)

- **액터**: Sales Rep, Dispatcher
- **전제조건**: 거래처 ≥1개 등록
- **절차**:
  1. "새 예약 생성" 클릭 또는 단축키 `n`
  2. 거래처(`CompanyCombobox`), 시작일/종료일(`DatePickerHybrid`) 입력 [필수]
  3. 목적/지역/사용자구분/탑승객 수/메모 입력 [선택]
  4. "저장" 클릭
- **기대결과**:
  - `reservationSchema` 검증(companyId/startDate/endDate 필수, startDate ≤ endDate)
  - `POST /reservation-contracts` → 성공 토스트 + 상세 진입, 초기 status = DRAFT
- **관련규칙**: B-001(시작일≤종료일)

### US-RES-003 — 예약 + 정기편 동시 생성

- **액터**: Dispatcher
- **전제조건**: 거래처·항공기·헬리포트 마스터 존재
- **절차**:
  1. 신규 예약 폼에서 기본 정보 입력
  2. Schedules 탭 → 기체/출발지/도착지/ETD/ETA 입력
  3. 반복 요일 선택(예: 월·수·금)으로 정기편 구성
  4. 임시 스케줄(`draftSchedules`) 저장
  5. 예약 저장
- **기대결과**:
  - 예약 기간 내 선택 요일별로 자동 열거, 예약 저장 후 직렬 생성(진행 카운트 표시)
  - 성공/부분실패/전체실패 토스트 분기
  - 예약↔운항 1:N 연결(reservationContractId)
- **관련규칙**: B-003(ETA≥ETD, 자정 wrap 허용), B-013(예약 기간 범위 내), B-020(정기편 직렬 생성)

### US-RES-004 — 예약 상세 조회 및 수정

- **절차**: 목록 항목 선택 → Profile/Flight Details/Schedules/System 탭 확인 → 필드 수정 → 저장
- **기대결과**: `PUT /reservation-contracts/{id}` 성공 토스트. Schedules 탭은 해당 예약 소속 운항만 표시

### US-RES-005 — 예약 상태 전이

- **액터**: Sales Rep, Dispatcher
- **절차**: 상세에서 상태 Select(목표값) → "상태 적용" 클릭. CANCELED 선택 시 사유 입력 다이얼로그
- **기대결과**:
  - `POST /reservation-contracts/{id}/status/{target}` (CANCELED는 `?reason=` 포함)
  - 전이 순서 DRAFT→CONFIRMED→EXECUTING→COMPLETED, CANCELED는 어느 단계든 가능 (BE가 제약 강제, FE 사전 가드 없음 → BE 거부 시 토스트 에러)
- **관련규칙**: B-002, B-008(예약 취소 시 연관 스케줄 CANCELED), B-009(전 운항 FINISHED 시 자동 COMPLETED)

### US-RES-006 — 예약 내 운항편 추가/수정/삭제

- **액터**: Dispatcher
- **절차**: Schedules 탭에서 운항 추가(단일/정기), 행 edit 아이콘(`ScheduleEditDialog`) 수정, trash 아이콘 삭제
- **기대결과**:
  - 추가: aircraftId/출발-도착지 필수, flightDate 또는 반복요일 필수, 예약 기간 검증, `POST /operational-schedules`
  - 비행시간 계산(`computeFlightDuration`), 기존 예약은 즉시 생성 / 신규 예약은 draft 보관 후 일괄 생성

### US-RES-007 — 예약 삭제

- **절차**: 상세 헤더 삭제 → 확인 → `DELETE /reservation-contracts/{id}` → `onDeleted()` 콜백

---

## 5. 운항 스케줄 (US-SCH)

**경로**: `/schedule` · **구현 상태**: 🟢 구현 완료 (Card/Grid/Date 뷰, 인라인 상태전이, ATD/ATA, 회항, 연료, 노선 지도, 문서 탭)

### US-SCH-001 — 스케줄 목록 조회 및 필터

- **액터**: Dispatcher, Pilot(조회), Viewer(조회)
- **절차**:
  1. 뷰 전환(Card/Grid/Date, 기본 Date)
  2. 필터: 계약ID·기체·출발지·도착지·기간(기본 next7)
  3. 상태 바(All/PENDING/PLANNED/CONFIRMED/IN_FLIGHT/FINISHED/CANCELED) 선택
- **기대결과**:
  - 목록 params(startDate/endDate/status), 날짜 ASC→ETD ASC 정렬
  - 날짜 미설정 시 과거 운항 숨김
  - URL `?id=&date=` 진입 시 선택 + 날짜 필터 동기화
  - Date 뷰: 일자 그룹, 오늘 그룹 "TODAY" 배지

### US-SCH-002 — 스케줄 생성/수정 (기본 정보)

- **액터**: Dispatcher
- **절차**: 항공기·출발지·도착지(Select), 운항일(`DatePickerHybrid`), ETD/ETA(`TimePickerHybrid`), 콜사인·노선·메모·탑승객 수 입력 → "Save"
- **기대결과**:
  - `scheduleSchema` 검증(aircraftId/출발-도착지/flightDate/etd/eta 필수)
  - 신규 `POST /operational-schedules`, 수정 `PUT /operational-schedules/{id}` (reservationContractId 보존)
- **관련규칙**: B-017(IN_FLIGHT/FINISHED/CANCELED 상태에서 기본 정보 수정 불가, 단 연료만 변경 시 별도 안내)

### US-SCH-003 — 인라인 상태 전이 (목록)

- **액터**: Dispatcher
- **절차**: 목록 행의 Status 배지 클릭 → 드롭다운에서 6개 상태 중 선택 (현재 상태에 체크마크). CANCELED 선택 시 사유 입력
- **기대결과**:
  - `PATCH /operational-schedules/{id}/status` (CANCELED는 `{status, cancelReason}`)
  - BE 거부 시 apiClient 자동 토스트 에러
- **관련규칙**: B-005(6개 상태 FE 선택 가능, BE 전이 제약 강제), B-014(IN_FLIGHT는 CANCELED 불가 — BE 강제)

### US-SCH-004 — ATD/ATA 기록 및 자동 상태 전이

- **액터**: Dispatcher, Pilot
- **전제조건**: ATD는 스케줄이 CONFIRMED 이상(CONFIRMED/IN_FLIGHT/FINISHED), ATA는 IN_FLIGHT 이상(IN_FLIGHT/FINISHED) 상태. PLANNED 등 미확정 상태에서는 입력 차단(운항 의미 없음). 단 이미 저장된 ATD/ATA 값이 있으면 상태와 무관하게 사후 보정 입력 허용.
- **절차**: Ops 탭 → ATD/ATA(`TimePickerHybrid`) 입력 → "기록" 클릭
- **기대결과**:
  - "시각 저장"(ATD/ATA)·"수행자 저장"(이착륙 수행자·횟수, 엔진시각·연료량 아래 별도 카드) 버튼 모두 `PATCH /operational-schedules/{id}/operation` 호출
  - `PATCH /operational-schedules/{id}/actual-times` 는 저장된 ATD/ATA 개별 삭제(Clear 버튼)에만 사용
  - 신규 입력 시 자동 상태 전이 컨펌: ATD만 신규→IN_FLIGHT, ATA 신규→FINISHED
  - 저장된 값 있을 때 Clear 버튼으로 삭제
- **관련규칙**: B-006(ATA≥ATD), B-012(ATD→IN_FLIGHT), B-013(ATA→FINISHED), B-014(ATA 시 PIC/SIC 비행시간 자동 갱신은 BE 처리)

### US-SCH-005 — 지연 사유 기록

- **절차**: Ops 탭 → 지연 사유 Textarea 입력 → "저장"
- **기대결과**: `PATCH /operational-schedules/{id}/delayreason`, IN_FLIGHT/FINISHED/CANCELED 포함 어느 상태에서도 동작 (PUT partial update에서는 제외)
- **관련규칙**: 메모 project_delay_reason_endpoint

### US-SCH-006 — 회항(Divert) 기록

- **절차**: Ops 탭 → 변경 도착지 + 회항 사유 입력 → "저장"
- **기대결과**: `PATCH /operational-schedules/{id}/divert` (arrivalHeliportId + divertReason 필수), 상태 제한 없음

### US-SCH-007 — 연료 기록

- **절차**: Ops 탭 → 출발/도착/소비 연료 입력 → "저장"
- **기대결과**: `PATCH /operational-schedules/{id}/fuel` (변경 필드만 body), IN_FLIGHT/FINISHED/CANCELED 포함 동작

### US-SCH-008 — 노선 미리보기 지도

- **절차**: 스케줄 상세에서 노선 지도(3D 아크) + 기상 오버레이(바람 파티클/강수) 확인
- **기대결과**: 출발↔도착 3D 아크 렌더, 바람/강수 오버레이(Open-Meteo), 전체화면·리사이즈 동작
- **관련규칙**: 메모 project_route_weather (METAR/TAF 미적용)

### US-SCH-009 — 문서 탭(Basic/Ops/Crew/Pax + FPL/OFP/W&B/Briefing) 연동

- **절차**: 상세에서 탭 그룹 확인 → (1) 기본정보/운항/승무원/탑승객 입력, (2) FPL/OFP/W&B/브리핑 문서 작성
- **기대결과**: 
  - Basic/Ops/Crew/Pax는 스케줄 정보 폼 탭
  - FPL/OFP/W&B/Briefing은 별도 문서 탭(각각 versionsQuery 캐시 공유)
  - 목록 행에 배지(FPL/OFP/W&B/BRIEF 데이터 저장 여부 색상 + PDF 존재 체크마크)
  - OFP 탭: 다중레그 운항계획서 자동 조립, "미리보기 → 확정 → 반려" 워크플로우

### US-SCH-009-A — 연결편(trip) 확정 및 해제

- **액터**: Dispatcher
- **전제조건**: 같은 날 같은 기체 복수 스케줄(N≥2개) 선택 가능, grid/date 뷰에서 체크박스 활성화
- **절차**:
  1. 목록 뷰(Grid/Date)에서 다중 스케줄 체크박스 선택 (같은 tripId 소속 또는 미소속)
  2. 선택 헤더에 "연결편 확정" 버튼 노출 (tripId 없을 때) 또는 "연결편 해제" (이미 tripId 있을 때)
  3. "연결편 확정" 클릭 → `POST /ofps` (scheduleIds 배열)
  4. "연결편 해제" 클릭 → `DELETE /ofps/{tripId}` (현재 tripId 역정)
- **기대결과**:
  - 확정 시 BE가 새 tripId 채번, 선택된 스케줄들에 tripId/legSequence 파생 할당
  - 목록의 trip 배지(`L1`, `L2`) 업데이트, 이티너러리 레일 시각화(진행방향 화살표)
  - 해제 시 tripId 제거, 단독 스케줄로 복귀
  - 성공/실패 토스트, 목록/상세 자동 갱신 (scheduleKeys invalidate)
- **관련규칙**: 메모 project_ofp_multileg (BE 서버렌더 /ofps/{id}/pdf, FE 배선 complete)

### US-SCH-010 — 출발/도착 미기록 경고

- **기대결과**: ETD 경과+ATD 미기록 또는 ETA 경과+ATA 미기록 시 목록 콜사인 셀에 alert 아이콘

### US-SCH-011 — 일일 운항일지 생성/보기 (Date 뷰)

- **절차**: Date 뷰 그룹 헤더 → 기존 로그 없으면 "생성"(`DailyFlightLogCreateDialog`), 있으면 "보기"(`DailyFlightLogViewDialog`)
- **기대결과**: 생성 모달에 해당 날짜 전체 스케줄 표시
- **관련규칙**: B-021(operation_date UNIQUE — 날짜당 1건, 수정만 가능)

---

## 6. 승무원 스케줄 (US-CRW)

**경로**: `/crew-schedule` · **구현 상태**: 🟢 타임라인 뷰 + FDP 한도 + 드래그/스왑

### US-CRW-001 — 승무원 타임라인 조회

- **액터**: Dispatcher, Administrator / Pilot(본인)
- **절차**: 전체 승무원 행 × 기간(기본 7일) 타임라인 로드, 운항 막대(ETD~ETA) 확인
- **기대결과**: 역할(PIC/SIC/MECHANIC)별 배지 색상 구분, FDP 한도 표시(월 100h/연 1000h)

### US-CRW-002 — 승무원 상세 패널

- **절차**: 타임라인 행 클릭 → 상세 Dialog
- **기대결과**: 이름/사번/자격/누적시간, 기간 내 배정 운항 목록, referenceDate 기반 windowed 비행시간

### US-CRW-003 — 배정 드래그/스왑 제약

- **절차**: 운항 막대 드래그 시도
- **기대결과**: 드래그 잠금 조건 — readOnly / 과거 날짜 / status∈{IN_FLIGHT,FINISHED,CANCELED} / 오늘이며 ETD≤현재. 겹침 시 swap 1건만 허용
- **관련규칙**: B-002(시간대 중복 배정 금지), 12h rest 추가 구현

---

## 7. 기단 스케줄 (US-FLT)

**경로**: `/fleet-schedule` · **구현 상태**: 🟢 타임라인 + 드래그/스왑 (PRD에 없던 신규)

### US-FLT-001 — 기단 타임라인 조회

- **액터**: Dispatcher
- **절차**: 기체 행 × 기간 타임라인 로드, 기종별 그룹화
- **기대결과**: 운항 막대(상태별 색상), URL `?schedule=<id>` 진입 시 자동 scrollIntoView + FlightPopover 오픈

### US-FLT-002 — 기체 배정 드래그/스왑

- **절차**: 같은 기체 행 내 운항 막대 시간 조정 드래그
- **기대결과**: 같은 기체 행 내에서만 시간 조정, 시간 충돌 시 swap 1건 제외 거부(시간 유지·기체 교환)
- **관련규칙**: B-005(같은 기체·날짜 시간 겹침 금지, CANCELED 제외)

---

## 8. 리소스 (US-RSC)

**경로**: `/resource/*` · **구현 상태**: 🟢 10종 서브모듈 모두 List-Detail + DynamicFilters

> 공통 동작은 §0.4 참조. 아래는 서브모듈 **고유 규칙**만 기술.

### 8.1 Fleet (항공기) — `/resource/fleet`

#### US-RSC-FLEET-001 — 항공기 CRUD

- **액터**: Administrator, Dispatcher
- **필터**: 키워드(등록번호/기종/제조사)
- **폼**: 기본(등록번호[PK]·타입·모델·제조사·시리얼·제조일·상태·사진) / 제원(탑승객·무게·연료·속도·범위·CG·총비행시간) / 인증(등록증만료·보험만료·AOC·메모) / 시스템(조회)
- **기대결과**: 상태 Select(AVAILABLE/IN_FLIGHT/MAINTENANCE/GROUNDED) + StatusBadge, 사진 업로드(registrationNo PK), 필수=등록번호
- **관련규칙**: B-004(상태 기반 배정 — MAINTENANCE/GROUNDED 배정 불가는 스케줄 측 검증)

### 8.2 Crew (승무원) — `/resource/crew`

#### US-RSC-CREW-001 — 승무원 CRUD

- **액터**: Administrator, Dispatcher
- **필터**: 키워드(이름/사번) + 역할 + 상태(ACTIVE/INACTIVE)
- **폼**: 기본(사번[필수]·성명한글[필수]·성명영문·로그인ID·생년월일·입사일·전화·이메일[필수]) / 역할·면허(역할·면허종류·면허번호·면허만료·신검만료) / **자격유지**(법정 3요건 신호등 + 충족카운트 + D-N, GET /crew-members/{id}/currency) / **근무한도**(FOM 2.8.1 누적 한도, GET /crew-members/{id}/duty-limits + /duty-time) / 통계(비행시간 KPI·체중) / 경력 탭 / 시스템
- **기대결과**: 면허/신검 만료 D-N 배지(≤30일 황색, 만료 적색), 자격유지는 법정 요건(최근비행·야간비행·계기) 3자리 신호등(적록황) 표시, 근무한도는 초과/임박 상태 배지(적황)

#### US-RSC-CREW-002 — 활성화/비활성화 상태 전이

- **절차**: 헤더 Ban/CheckCircle2 아이콘 → `PromptDialog` 사유 입력 → 상태 변경
- **기대결과**: 비활성화 시 비행이력 유지, 활성화 시 재배정 가능

#### US-RSC-CREW-003 — 비행 이력 기반 삭제 제약

- **기대결과**: 비행 이력 있으면 상단 황색 경고 배너 + "비활성화 권장", 삭제 버튼 disabled. 이력 없으면 삭제 가능

#### US-RSC-CREW-004 — 기종 자격(경력) 관리

- **절차**: 경력 탭(`CrewExperienceSection`)에서 crew_experience 추가/제거
- **관련규칙**: B-001(기종 한정자격 qualified 시에만 배정 — 스케줄 측 검증)

### 8.3 Clients (고객사) — `/resource/clients`

#### US-RSC-CLIENT-001 — 고객사 CRUD

- **액터**: Administrator, Sales Rep
- **필터**: 키워드(회사명/대표자/사업자번호) + 상태
- **폼**: 기본(회사명[필수]·사업자번호·대표자·업종[`ComboboxHybrid`]·상태) / 연락처 / 메모 / 시스템

### 8.4 Heliports (헬기장) — `/resource/heliports`

#### US-RSC-HELI-001 — 헬기장 CRUD + 지도

- **액터**: Administrator, Dispatcher
- **필터**: 키워드(코드/이름/지역) + 상태
- **폼**: 기본(코드[PK]·이름·유형·상태·위경도) / 위치(Mapbox) / 고도·운영정보 / 운항허가(inline) / 시스템
- **기대결과**: Mapbox 마커 드래그로 위경도 수정, 지도 테마 연동(라이트→light/다크→dark)
- **관련규칙**: B-018(inactive 헬기장 신규 배정 차단 — 스케줄 측), B-019(clearance 유효성 검증)

### 8.5 Passengers (탑승객) — `/resource/passengers`

#### US-RSC-PAX-001 — 탑승객 CRUD

- **액터**: Administrator, Dispatcher
- **필터**: 키워드(이름/연락처) + 거래처(클라이언트사이드 매칭) + 상태
- **폼**: 기본(이름[필수]·영문·생년월일·성별·국적·거래처·내외부·직책·체중) / 연락처(이메일[필수]·휴대폰·주소·비상연락처) / 신원·동의 / 메모 / 사진(email PK)
- **기대결과**:
  - enum 정규화(gender/internalExternal/idType/privacyConsent toUpperCase 후 Select 매칭)
  - 개인정보 동의=YES일 때만 만료일 입력 활성화
- **관련규칙**: B-015(soft delete deletedAt), Passenger PK=email 자연키(메모 feedback_passenger_entry_id_vs_crew)

### 8.6 Waypoints (경유지) — `/resource/waypoints`

#### US-RSC-WP-001 — 웨이포인트 CRUD + 지도

- **액터**: Dispatcher
- **필터**: 키워드(코드/이름) — **클라이언트사이드**(BE keyword 미지원)
- **폼**: 기본(코드[PK]·이름) / 위치(위경도, Mapbox 클릭으로 입력) / 시스템
- **기대결과**: 지도 클릭 시 위경도 자동 입력, 군 허가의 경유 시퀀스에서 참조됨

### 8.7 Military Permits (군 허가) — `/resource/military-permits`

#### US-RSC-MIL-001 — 군 허가 CRUD + 경유 시퀀스

- **액터**: Dispatcher, Administrator
- **필터**: 키워드(허가번호/발급부대)
- **폼**: 식별(허가번호[PK]·상태) / 노선(출발·도착 헬리포트[`SearchableCombobox`]·경유 웨이포인트 시퀀스) / 유효기간·발급(validFrom·validTo·발급부대) / 문서(PDF 경로) / 시스템
- **기대결과**:
  - 경유 시퀀스: SearchableCombobox 선택 → "추가" → chip 리스트(1. KSUL, 2. …), X로 제거, 중복 추가 시 경고 토스트, 직항(경유 없음) 표시
  - `militaryPermitSchema`(허가번호 필수, validFrom≤validTo)
- **관련규칙**: 상태 enum MILITARY_PERMIT_STATUS(ACTIVE/EXPIRED/REVOKED)

### 8.8 Ops Clearances (운항 허가) — `/resource/ops-clearances`

#### US-RSC-OPS-001 — 운항 허가 CRUD

- **액터**: Dispatcher, Administrator
- **필터**: 키워드(허가번호/승인자/스케줄)
- **폼**: 기본(허가번호[PK]·스케줄ID[`SearchableCombobox`, formatScheduleLabel]·승인자) / 유효기간 / 상태(OPS_CLEARANCE_STATUS, optional "—없음—") / 메모 / 시스템
- **기대결과**: 스케줄 목록은 page에서 1회 로드 후 전달(중복 fetch 방지), `opsClearanceSchema`(clearanceNo 필수)

### 8.9 VIP 유형 (VIP Types) — `/resource/vip-types`

#### US-RSC-VIP-001 — VIP 유형 CRUD

- **액터**: Administrator
- **필터**: 키워드(코드/명칭)
- **폼**: 기본(코드[PK, 대문자영숫자 `/^[A-Z0-9]+$/`]·명칭[필수]·설명) / 시스템
- **기대결과**: `POST/PUT/DELETE /vip-types` (code 검증 실패 시 토스트), 삭제 시 "연결된 승객 데이터 영향" 경고

### 8.10 연료 기본값 (Fuel Defaults) — `/resource/fuel-defaults`

#### US-RSC-FUEL-001 — 연료 기본값 CRUD

- **액터**: Administrator, Dispatcher
- **필터**: 키워드(노선)
- **폼**: 기본(노선[`SearchableCombobox`]·연료(kg)[필수]) / 시스템
- **기대결과**: 스케줄 신규 생성 시 departureFuel auto-fill lookup, `POST/PUT/DELETE /route-segment-defaults`

---

## 9. 문서 (US-DOC)

**경로**: `/documentation/*` · **구현 상태**: 🟢 12종 양식 + 관리(휴지통/아카이브)

> **공통 동작**: 각 양식은 List-Detail + DynamicFilters(date-range/스케줄번호/공항/파일명) + PK별 그룹화(version DESC) + PDF 뷰어(`FplPdfViewer` 공유, blob URL fetch→display→revoke) + 다운로드 + 삭제(soft delete→휴지통). 아래는 양식별 **PK 스킴**과 고유 사항.

### US-DOC-001 — PDF 미리보기/다운로드 (공통)

- **액터**: Dispatcher, Pilot, Administrator
- **전제조건**: 해당 양식 문서 ≥1건
- **절차**: 목록 항목 선택 → 우측 패널 PDF 렌더 → "Download" 클릭
- **기대결과**:
  - blob URL 생성 후 PDF 표시(로딩 스피너/에러 카드/성공), 다운로드 시 올바른 MIME·파일명(`safePdfFilename`)
  - 스케줄-keyed 문서는 `/schedule?id=&date=` 백링크
- **관련규칙**: 스타일가이드 §7 PdfPreviewDialog 표준

### US-DOC-002 — 문서 삭제

- **절차**: 삭제 → `ConfirmationModal` → `DELETE /documents/{type}/{key}?version=N`
- **기대결과**: 휴지통 이동(soft delete), list/globalList 쿼리 무효화

### US-DOC-003 — 양식별 PK 스킴 및 그룹화

| 양식 | 경로 | PK 스킴 | 고유사항 |
| --- | --- | --- | --- |
| Briefing Sheet | `/documentation/briefing` | `scheduleId`+version | 스케줄 메타 조인 |
| Operational FPL | `/documentation/operational-fpl` | `scheduleId`+version | 스케줄 상태 배지 |
| Operational FPL (OFP) | `/documentation/operational-fpl` (탭) | `ofpId`(trip PK) | 다중레그 운항계획서, 서버렌더 PDF (미리보기→확정→반려) |
| Weight & Balance | `/documentation/wb` | `scheduleId`+version | 매니페스트 계산기·CG 엔벨로프 차트 |
| Daily Flight Log | `/documentation/daily-flight-log` | `docDate`(날짜) | 날짜별 그룹 |
| Logbook | `/documentation/logbook` | `registrationNo`(기단) | 항공기 마스터 조인 |
| Passenger Manifest | `/documentation/passenger-manifest` | `scheduleId`+`passengerId` | 업로드 시 manifestType(LONG_TERM_CHARTER/REGULAR) |
| Takeoff/Landing Permit | `/documentation/takeoff-landing-permit` | `scheduleId`+version | **카드 기반 상세**(PDF 뷰어 아님) |
| Flight Experience Cert. | `/documentation/flight-experience-certificate` | `employeeNo` | 크루 마스터 조인 |
| Flight Career Cert. | `/documentation/flight-career-certificate` | `employeeNo` | 크루 마스터 조인 |
| Flight Experience Retention | `/documentation/flight-experience-retention` | `employeeNo` | 크루 마스터 조인 |
| Airworthiness Cert. | `/documentation/airworthiness-certificate` | `registrationNo` | 항공기 마스터 조인 (메뉴 미노출) |

- **관련규칙**: 메모 project_documents_employeeno_field (logbook=registrationNo, FCC/FEC/FER=employeeNo, daily-flight-log=date, 나머지=scheduleId)

### US-DOC-004 — 문서 관리 (휴지통/아카이브, 관리자 전용)

- **액터**: Administrator (비관리자는 권한 에러)
- **경로**: `/documentation/management`
- **절차**:
  1. 휴지통: 복원 / 아카이브 이동 / 즉시 영구삭제(retention date) / 휴지통 비우기
  2. 아카이브: 복원 / 언아카이브
- **기대결과**: 비관리자 권한 에러 표시, 관리자 라이프사이클 동작(`useRestoreItem/useArchiveItem/usePurgeNow/useEmptyTrash/useUnarchiveItem`), 요약 카드 카운트

---

## 10. 설정 & 로그 (US-SET / US-LOG)

### 10.1 사용자 (Users) — `/setting/users`

#### US-SET-USER-001 — 사용자 CRUD

- **액터**: Administrator
- **필터**: fullName + userId(부분검색) + role(드롭다운)
- **폼**: 계정정보(userId[PK]·fullName·email·organization·status·roles[다중체크박스]) / 보안(초기 비밀번호·임시 비밀번호 체크박스) / 시스템(조회)
- **기대결과**:
  - 생성: `POST /users` 필수=userId/password/fullName/email, `?loginId=` 진입 시 자동 선택
  - 수정: `PUT /users/{id}` (userId 읽기전용), "비밀번호 재설정" → `PUT /users/{id}/password`
  - 삭제: `DELETE /users/{id}` (danger 다이얼로그)

### 10.2 역할 (Roles) — `/setting/roles`

#### US-SET-ROLE-001 — 역할 CRUD

- **액터**: Administrator
- **필터**: 없음
- **폼**: 프로필(userId[PK]·displayName·description·permissionLevel 0~10) / 시스템(Built-in 여부)
- **기대결과**: `POST/PUT/DELETE /user-roles`, **Built-in 역할 삭제 버튼 disabled**(수정만 가능)

### 10.3 시스템 설정 (System) — `/setting/system`

#### US-SET-SYS-001 — 시스템 설정 편집/저장

- **액터**: Administrator
- **절차**:
  1. Scope 탭(SERVER/FRONT) 선택
  2. 좌측 카테고리 선택 → 우측 설정 편집(BOOLEAN=Switch, NUMBER=숫자, STRING=텍스트, sensitive=password)
  3. "Save Changes" 클릭
- **기대결과**:
  - 변경 항목만 추적(노란 배경), 카테고리별 변경 수 배지
  - 각 변경 `PATCH /settings/{key}`, "N개 저장(M개 실패)" 토스트
  - 개별 리셋(`/reset`), 전체 초기화(warning 다이얼로그), Export(JSON 다운로드), Import 다이얼로그
  - restart-pending=true 시 노란 배너

### 10.4 사용자 개인 설정 (User Settings) — `/setting/user-settings`

#### US-SET-USERSET-001 — 개인 설정 편집

- **액터**: 인증 사용자(본인)
- **기대결과**: `GET /user-settings`(13필드), 카테고리별 편집, `PATCH /user-settings`(변경 필드만)
- **관련규칙**: 메모 project_user_settings_wide_schema (BE 13필드 고정)

### 10.5 세션 모니터링 (Sessions) — `/setting/sessions`

#### US-SET-SESSIONS-001 — 활성 세션 조회 및 강제 로그아웃

- **액터**: Administrator
- **절차**:
  1. 세션 목록 로드 (30초 자동 폴링)
  2. "새로고침" 수동 클릭
  3. 대상 세션 우측 "강제 로그아웃" 클릭 → 확인 다이얼로그
- **기대결과**:
  - 테이블: employeeNo/fullName/loginId/IP/로그인 시각/마지막활동 컬럼
  - `GET /admin/sessions` (AdminSessionResponse[]) 자동 폴링
  - `DELETE /admin/sessions/{sessionId}` (강제 종료)
  - 성공 토스트, 목록 즉시 갱신
- **관련규칙**: 메모 project_admin_session_monitor

### 10.6 이벤트 로그 (Event Logs) — `/event-logs`

#### US-LOG-EVENT-001 — 이벤트 로그 조회/필터/읽음

- **액터**: Administrator
- **절차**:
  1. 필터: keyword(제목/소스테이블/사용자) + severity + eventCategory(동적)
  2. 카드/그리드 뷰, 20개/페이지 페이지네이션
  3. 항목 클릭 → 우측 상세(설명·변경사항 JSON)
  4. "Mark all as read" 클릭
- **기대결과**: 클라이언트사이드 필터링, actionAt 역순 정렬, `PATCH /event-logs/mark-as-read`(ID 배열), 미읽 파란 점 표시

### 10.7 트랜잭션 로그 (Transaction Logs) — `/transaction-logs`

#### US-LOG-TX-001 — 트랜잭션 로그 조회/자동갱신

- **액터**: Administrator
- **절차**:
  1. 필터: keyword + endpoint(콤보박스, 서버) + action(POST/PUT/PATCH/DELETE) + range(기본 today)
  2. 카드/그리드 뷰, 항목 클릭 → 요청/응답 바디·상태코드
- **기대결과**: 서버 필터(`?endpoint=&action=&from=&to=`) + 클라이언트 keyword, **30초 자동 갱신**("auto 30s" 표시), 수동 새로고침

---

## 11. 권한 기반 시나리오 (교차 검증)

> 권한 UI 제어는 `usePermissions` 기반. 백엔드 인증 서버의 roles/permissionLevel에 의존하므로 BE 연동 상태에서 검증.

### US-PERM-001 — LNB 메뉴 접근 제어

- **절차**: 권한이 제한된 역할(예: Viewer)로 로그인
- **기대결과**: `canRead(module)=false` 인 모듈의 LNB 메뉴 숨김

### US-PERM-002 — CRUD 버튼 제어

- **기대결과**: 관리 권한 없는 역할은 생성/수정/삭제 버튼 비노출 또는 읽기전용 폼

### US-PERM-003 — 관리자 전용 영역

- **기대결과**: `/documentation/management`, 설정/로그 영역은 비관리자 접근 시 권한 에러 표시

---

## 12. 테스트 케이스 전개 가이드

본 시나리오로부터 테스트 케이스를 도출할 때 아래 템플릿을 사용한다 (프로젝트 구조 §14 컨벤션 준수).

```markdown
### TC-<MODULE>-<NNN>: <시나리오 제목>
- **출처 시나리오**: US-XXX-NNN
- **유형**: Unit(Jest) | Component(RTL) | E2E(Playwright)
- **사전조건**: <상태/데이터>
- **수행 단계**:
  1. ...
- **기대결과**: <검증 항목>
- **관련규칙**: B-XXX
```

### 12.1 테스트 계층 매핑 권장

| 시나리오 성격                              | 권장 계층            |
| ------------------------------------------ | -------------------- |
| 상태 변환·포매팅·계산 로직(비행시간/D-N)   | Unit (Jest)          |
| 폼 검증·StatusBadge·필터 컴포넌트 DOM      | Component (RTL)      |
| 로그인·라우팅 가드·쿠키·세션 카운트다운    | E2E (Playwright)     |
| 상태 전이·ATD/ATA 자동 전환·토스트         | E2E (Playwright)     |
| CRUD 전체 흐름(생성→수정→삭제)             | E2E (Playwright)     |

### 12.2 우선순위 (P0 시나리오 — 먼저 작성)

1. US-AUTH-001~003 (로그인/가드)
2. US-RES-002/003/005 (예약 생성·정기편·상태전이)
3. US-SCH-002/003/004 (스케줄 CRUD·인라인 전이·ATD/ATA)
4. US-DOC-001 (PDF 미리보기/다운로드)
5. 각 리소스 모듈 CRUD (US-RSC-*-001)

---

## 부록 A. 비즈니스 규칙 ↔ 시나리오 매핑

| 규칙 | 내용 | 검증 시나리오 |
| --- | --- | --- |
| B-001 | 기종 한정자격 보유 필수 | US-RSC-CREW-004, US-CRW-* |
| B-002 | 승무원 시간대 중복 배정 금지 | US-CRW-003 |
| B-003 | PIC 필수, SIC 선택 | US-RES-001(tooltip 결손), US-SCH-009 |
| B-004 | 항공기 상태 기반 배정 | US-RSC-FLEET-001, US-SCH-002 |
| B-005 | 항공기 시간대 중복 배정 금지 | US-FLT-002 |
| B-006~009 | 예약→스케줄 전환 | US-RES-003/005/006 |
| B-010~014 | 운항 상태 전환(자동) | US-SCH-003/004 |
| B-015~017 | 탑승객 스냅샷/soft delete | US-RSC-PAX-001, US-SCH-002 |
| B-018~019 | 헬리포트 운영/인가 | US-RSC-HELI-001, US-RSC-OPS-001 |
| B-020~022 | 데이터 무결성(비행시간/로그 UNIQUE/만료) | US-SCH-004/011, US-RSC-PAX-001 |

## 부록 B. 데이터 소스 현황

- 다수 모듈이 **실제 BE API 연동** 상태(services 레이어 + React Query). 일부 잔여 mock 은 BE 릴리즈 후 교체 예정(메모 project_backend_release).
- 본 시나리오의 API 엔드포인트는 현재 구현 기준이며, swagger 갱신(`npm run gen:api`) 시 `src/types/api.ts` 와 함께 정합 확인 필요.
