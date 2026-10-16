# AirDeck 테스트 계획

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.0.7      |
| 작성일      | 2026-08-05 |
| 최종 수정일 | 2026-08-13 |
| 작성자      | junghoon   |

### 참조 문서

- [프로젝트 구조](./4-project-structure.md) — §14 테스트 컨벤션 (Jest 단위/컴포넌트 + Playwright E2E 파일 위치·네이밍 규칙)
- [사용자 시나리오 정의서](./5-user-scenario.md) — US-XXX 시나리오 전체, §12 테스트 케이스 전개 가이드·P0 우선순위
- [도메인 정의서](./1-domain-definition.md) — 비즈니스 규칙 B-001~022
- [실행계획](./7-execution-plan.md) — Phase 6(검증/비즈니스 규칙)·Phase 7(통합 테스트) 진행 상태

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용 |
| ----- | ---------- | -------- | --------- |
| 1.0.0 | 2026-08-05 | junghoon | 최초 작성 — 테스트 자산 현황 진단, 레벨 정의, E2E 우선순위, CI 게이트 도입 순서, 3인 팀 운영 원칙 |
| 1.0.1 | 2026-08-05 | junghoon | 실측 확인에 따른 정정 — 인벤토리 산술 오류, 과잉 일반화 서술, 작업 과정 잔재 정리, 누락 기능 추가, US-RES-003 우선순위 편입 |
| 1.0.2 | 2026-08-05 | junghoon | §7 1·6단계 실행 반영 — use-permissions 실패 해소, 안전 관련 lib 9개 모듈 테스트 추가(150 케이스), 인벤토리 97파일/963케이스 갱신, 미수정 결함 3건 기록 |
| 1.0.3 | 2026-08-05 | junghoon | 결함 3건 수정 완료 반영 — FDP 초과 표시 재스케일, FPL Item 18 `TALT/` 통일, OFP 기체 제원 미등록 시 폴백 제거+경고. 인벤토리 98파일/968케이스 |
| 1.0.4 | 2026-08-05 | junghoon | 실측 정정 — E2E 환경·상태 오류 반영. dev 환경 부재(NXDOMAIN) 확인, auth E2E 실패 상태(session/security spec) 기록, P0 E2E 착수 선행 조건 명시. §1.3 교훈 E2E 영역 적용 |
| 1.0.5 | 2026-08-13 | junghoon | 실측 재정정 — 인벤토리 178파일로 갱신, E2E 7스펙(업무 4종 신설) 반영, CI 테스트 게이트 신설 완료(`test.yml` + `deploy.yml` `workflow_run` 체이닝) 반영, §7 2·3단계 완료·4단계 부분 완료로 갱신, dev 환경 도메인 표기 오류(`dev.` → `dev-`) 정정, OPERATOR 의 resource write 범위를 "확인 필요"에서 "확인된 의도"로 확정 |
| 1.0.6 | 2026-08-13 | junghoon | §5.1 정정 — CI 에 타입 검사·린트 게이트 신설(`test.yml` 에 `npx tsc --noEmit` + `npm run lint` 추가, `docs/archive/16-refactoring.md` §3). "`next build` 가 ESLint 에러를 잡는다"는 서술이 거짓임을 실측 확인 후 정정(Next.js 16 은 빌드 중 ESLint 미실행 — `next lint` 제거) |
| 1.0.7 | 2026-08-13 | junghoon | 인벤토리 갱신 — `readOnly` 누수·hydration 회귀 테스트 5종 신설 반영(컴포넌트 24→29, 합계 178→183 파일 / 1,429→1,444 선언). 실행 기준 `npm test` 출력은 183 스위트 / 1,514 케이스 |

---

## 0. 이 문서의 위치

**무엇을 결정하는가**: 지금 있는 테스트 자산(Jest 단위·컴포넌트 다수, Playwright 7개 스펙 — 정확한 수치는 §1.1)이 실제로 무엇을 덮고 있는지 실측으로 확인하고, 어떤 것을 어느 레벨에서 검증할지, E2E 를 어떤 순서로 확장할지, CI 게이트를 언제 켤지, 3인 팀이 실제로 감당 가능한 순서로 정리한다.

**무엇을 다루지 않는가**: 개별 테스트 케이스의 상세 스펙(입력값·assertion) — 그건 `docs/5-user-scenario.md` §12 의 `TC-<MODULE>-<NNN>` 템플릿과 실제 테스트 코드가 담당한다. 성능/부하 테스트는 `docs/14-performance-optimization.md` 가 이미 별도 축으로 다루므로 본 문서는 기능 정합성 검증에 집중한다. 시각 회귀·접근성 자동검사·크로스 브라우저 확장은 §9 에서 보류 사유와 함께 명시적으로 범위 밖으로 둔다.

**원칙**: 오버엔지니어링 금지(CLAUDE.md). 새 도구를 도입하지 않고, 이미 있는 Jest + React Testing Library + Playwright(Chromium) + GitHub Actions 만으로 3인 팀(PM/Dev Lead/FE1/QA 겸임 1명 포함)이 굴릴 수 있는 계획만 담는다.

---

## 1. 현황 진단

### 1.1 테스트 자산 인벤토리 (실측, 2026-08-13 기준)

`find` 로 파일을 직접 세고, 테스트 선언 수는 `it`/`test` 문 정적 집계로 확인한 수치다.

| 레벨 | 도구 | 위치 | 파일 수 | 무엇을 덮는가 |
| --- | --- | --- | --- | --- |
| 단위(lib) | Jest | `src/lib/__test__/` | 52 | 순수 로직 — 포매팅, 도메인 계산(비행시간/D-N/근무 한도 등), status 매핑, NOTAM 디코딩, PDF 유틸 등 React 비의존 함수 |
| 서비스 | Jest | `src/services/__test__/` | 32 | API 서비스 레이어 — 요청 URL/쿼리 파라미터 직렬화, 키 팩토리, BE 응답 특이사항(`{ content: [...] }` 언래핑 등). `apiClient` mock 기반, 실 네트워크 없음 |
| 페이지 골든패스 | Jest + RTL | `src/app/(main)/**/__test__/page.test.tsx` | 41 | 목록 로드 → 렌더 / 빈 목록 / 에러 3케이스 반복 패턴 (예: `schedule/__test__/page.test.tsx`). 일부는 mutation body 까지 단언(§1.2) |
| 스토어 | Jest | `src/store/**/__test__/` | 17 | zustand 스토어 상태 전이·셀렉터 |
| 컴포넌트 | Jest + RTL | `components/{common 6, layout 5, schedule 7, crew-schedule 2, providers 2, resource/heliports 2, fleet-schedule 1, dashboard 1, documentation/generic 1, documentation/wb 1, notam 1}/__test__/` | 29 | 개별 컴포넌트 DOM 단위 + 순수 함수 헬퍼(`expiry-helpers` 등) + **`readOnly` 누수·hydration 회귀 5종**(2026-08-13 신설) |
| 훅/타입/기타 lib | Jest | `hooks/` 8, `lib/api/` 2, `lib/auth/` 1, `types/` 1 각 `__test__/` | 12 | `usePermissions` 등 훅 로직, apiClient, 타입 가드 |
| **합계** | | | **183개 파일 / `it`·`test` 선언 1,444개** | `it.each` 9개가 런타임에 다중 케이스로 전개되므로 실제 실행 케이스는 이보다 많다. 정확한 수치는 그 시점의 `npm test` 출력이 정본(§1.3 결론) |
| E2E | Playwright | `e2e/` | **7** | 아래 표 참조 |

E2E 스펙 7개 / `test()` 선언 25개:

| 파일 | 케이스 | 무엇을 덮는가 |
| --- | --- | --- |
| `e2e/auth/login.spec.ts` | 3 | 로그인 성공/실패 플로우, 인증 가드 |
| `e2e/auth/session.spec.ts` | 3 | 세션 카운트다운·갱신 |
| `e2e/auth/security.spec.ts` | 6 | HttpOnly 쿠키·SameSite·세션 하이재킹 회귀 |
| `e2e/schedule/schedule-create.spec.ts` | 4 | 스케줄 생성 폼 → POST body 단언 → 성공 토스트, 필수 필드 검증, 인라인 상태 전이(PATCH)·BE 거부 (P0 #2) |
| `e2e/schedule/schedule-times.spec.ts` | 2 | ATD/ATA 기록 → 자동 상태 전이(CONFIRMED→IN_FLIGHT→FINISHED), BE 4xx 시 입력 보존 (P0 #3) |
| `e2e/reservation/reservation-create.spec.ts` | 3 | 전세 운송(예약) 생성 POST body, 필드 단위 검증, 4xx 거부 (P0 #4) |
| `e2e/crew-schedule/timeline-drag.spec.ts` | 4 | 타임라인 드래그 → 확정 대기(staging) → 확정 PUT / 취소 / 연결편 크루 재배정 / 다중 선택 (P2 #11) |

즉 §3 의 P0 4개 중 3개(#2·#3·#4)가 자동화됐고, P2 #11(타임라인 드래그)도 선반영됐다. 미자동화로 남은 업무 화면은 **문서/PDF·리소스 CRUD·설정** 영역이다.

### 1.2 커버리지 공백

**"lib 로직은 두텁고 화면 통합 경로는 비었다"** 는 서술을 실측 코드로 뒷받침하면 다음과 같다.

- 페이지 테스트 대부분은 단순 골든패스(목록 로드·빈 목록·에러) 3종이 반복되지만, 일부 페이지(리소스/설정 카테고리)는 실제 mutation 호출과 요청 body 를 단언한다:
  - `src/app/(main)/resource/fleet/__test__/page.test.tsx:107` — `expect(postMock).toHaveBeenCalledWith("/api/v1/aircrafts", {...})`
  - `src/app/(main)/setting/system/__test__/page.test.tsx:158` — `expect(putMock).toHaveBeenCalledWith("/api/v1/server-settings/companyName", {...})`
  - `src/app/(main)/setting/user-settings/__test__/page.test.tsx:135,174,216` — `expect(putMock).toHaveBeenCalledWith("/api/v1/user-settings", {...})` 등
  다만 이들도 **단일 필드 CRUD** 만 검증하며, 진짜 공백은 다단계 워크플로다 — 상태 전이 연쇄(B-010~014), ATD/ATA 기록 후 자동 상태 전환, 예약 생성 후 즉시 스케줄 직렬 생성(US-RES-003 부분실패 분기) 같은 **흐름 제어와 분기 조건**이 E2E 에서만 검증 가능하다.
- `docs/5-user-scenario.md` §12.2 가 P0 로 지정한 5개 시나리오군 중 **자동화된 것은 3개**다 — 로그인/가드, 예약 생성, 스케줄 CRUD·인라인 전이·ATD/ATA. 남은 공백은 **PDF 미리보기/다운로드**와 **리소스 CRUD**이며, 정기편 동시 생성(US-RES-003)도 미착수다.
- CI 는 **Jest 를 게이트로 실행한다**(§5 에 워크플로 실측 근거). Playwright 는 여전히 CI 밖이라 E2E 회귀는 수동 실행에 의존한다.

### 1.3 알려진 이슈 (2026-08-05 해소 완료)

2026-08-05 시점에 `npm test` 는 1건 실패 상태였다 — `src/hooks/__test__/use-permissions.test.tsx` 에서 `OPERATOR` 역할의 `resource` 모듈 접근이 기대값 `"read"` 대신 `"write"` 를 반환.

진단 결과 **테스트 기대값이 낡은 것**으로 확인됐다. 커밋 `2f5d9b2`(2026-06-30)가 "OPERATOR resource write 권한 부여" 를 의도로 명시하며 `use-permissions.ts` 의 정책 주석과 매트릭스를 함께 `read`→`write` 로 변경했으나 테스트가 따라오지 않았다. 훅 로직 회귀가 아니므로 테스트 기대값과 테스트 이름을 정책에 맞춰 정정했다.

> **확인된 의도 (2026-08-13 팀 확인 완료 — 미결 이슈 아님)**: OPERATOR 는 Resource 모듈 10개 서브모듈(Fleet·Crew·Clients·Heliports·Passengers·Waypoints·군허가·운항허가·VIP유형·연료기본값) 전체에서 생성·수정·삭제가 가능하다. `canWrite("resource")` 단일 게이트에 서브모듈별 세분화가 없는 것은 **의도된 설계**이며, 커밋 `2f5d9b2` 메시지가 "헬기장" 한정으로 서술된 것은 커밋 메시지 쪽 표현이 좁았던 것이다(코드·정책이 정본). 따라서 `use-permissions.ts` 의 `resource: "write"` 와 그에 맞춰진 테스트 기대값은 **정상**이다 — 이후 감사에서 이 항목을 다시 결함/미결로 올리지 말 것. 서브모듈별 세분화가 필요해지면 그때 권한 모델 자체를 확장하는 별건 작업으로 다룬다.

과거 기록에는 "실패 7건(auth fetchMe 1건 + resource 페이지 6건)" 이 남아 있으나 현재는 재현되지 않는다.

**결론**: 이 문서 참조 시 여기 적힌 과거 목록이 아니라 그 시점의 `npm test` 직접 실행 결과를 우선한다. 이 원칙은 **E2E 영역에도 동일하게 적용된다** — 문서에 "구축돼 있음" 또는 "완료"로 기록되었다 해도, 실제 실행 결과가 다르면 실행 결과가 사실이다(§4.1 dev 환경, §3 auth E2E 사례 참조).

---

## 2. 테스트 레벨 정의

이 프로젝트는 **BE 가 진실 원천(source of truth)이고 FE 는 폼·상태·표시 로직 중심**이라는 특성이 있다(`docs/1-domain-definition.md` 비즈니스 규칙 B-001~022 는 최종적으로 BE 가 강제하며, `docs/7-execution-plan.md` Phase 6.6 의 FE 측 `validateCrewAvailability` 등 검증 함수도 아직 미착수 상태다). 이를 반영해 레벨별 책임을 아래와 같이 나눈다.

| 레벨 | 잡아야 할 것 | 잡지 말아야 할 것 |
| --- | --- | --- |
| 단위 (Jest, `lib/__test__`) | 포매팅, 도메인 계산(비행시간 합산·D-N·근무 한도 누적 등), 상태 배지 매핑, PDF 유틸(파일명 안전화 등), NOTAM/좌표 파싱 같은 순수 변환 함수 | BE 가 실제로 이 값을 계산해서 내려주는지(그건 BE 책임). React 렌더링 자체 |
| 서비스 (Jest, `services/__test__`) | FE 가 만드는 요청(URL·쿼리·body 직렬화)과 BE 응답을 어떻게 언래핑하는지(`{content:[...]}` 등 실측된 특이사항), React Query 키 팩토리 | 실제 BE 가 그 스펙대로 동작하는지(계약 테스트 아님 — mock 응답 기준) |
| 컴포넌트 (Jest + RTL) | 폼 필드 검증 메시지, `StatusBadge`/필터 DOM, `readOnly` prop 전파(§16.5 하이드레이션 컨벤션 참조), disabled 상태, 페이지 골든패스(로드/빈/에러) | 실 브라우저에서만 재현되는 것(쿠키 정책, 실제 라우팅 전환, PDF 렌더링 결과물) |
| E2E (Playwright, `e2e/`) | 실 브라우저·실 BE 필요한 것 — 쿠키 정책(HttpOnly/SameSite), 라우팅 가드, 버튼 클릭 → 토스트 → 목록 갱신까지의 전 구간, CRUD 생성→수정→삭제 흐름, PDF 다운로드, 상태 전이 시 자동 전환(B-010~014) | 순수 계산 로직 세부 케이스(단위 테스트 몫), BE 비즈니스 규칙 자체의 최종 강제(BE 몫 — FE 는 "BE 가 거부했을 때 토스트가 뜨는가"만 확인) |

**판단 원칙**: B-XXX 규칙의 데이터 정합성 자체(예: 승무원 시간대 중복 배정 금지 B-002)를 FE 가 사전 계산해서 막는 로직은 현재 코드에 없다(`docs/5-user-scenario.md` US-RES-005 도 "BE 가 제약 강제, FE 사전 가드 없음"으로 명시). 따라서 이런 규칙은 FE 단위 테스트 대상이 아니라, "BE 거부 응답 수신 시 에러 토스트가 뜨는가"를 E2E 또는 컴포넌트 레벨에서 얕게 확인하는 것으로 충분하다.

---

## 3. E2E 시나리오 우선순위

`docs/5-user-scenario.md` 의 US 번호를 근거로 삼는다. 다만 해당 카탈로그는 2026-06-11 기준 구현 상태를 기록한 것이며, 그 이후 추가된 기능(자동배정, 타임라인 드래그 편집 등)은 US 번호가 없어 별도로 검토한다.

문서 §12.2 가 제시한 5개 항목을 3인 팀이 실제로 유지보수 가능한 범위로 더 좁혔다. P0 는 "운항 안전에 직결 + 매일 실사용 + 회귀 시 파급력 큼" 인 것만 남긴다.

### P0 — 가장 먼저 (운항 안전·핵심 데이터 흐름)

| # | 시나리오 | 근거(US) | 왜 P0 인가 |
| --- | --- | --- | --- |
| 1 | 로그인/인증 가드/세션 | US-AUTH-001~003 | ✅ **자동화 완료**(`e2e/auth/` 3스펙 12케이스). 1.0.4 가 기록한 실패 2종은 해소됐다 — 한국어 로케이터는 `forceKoreanLanguage()` 로 `lang` 쿠키를 goto 전에 주입해서, 병렬 세션 간섭은 `chromium-auth` 프로젝트에 `workers: 1` 을 걸어서 |
| 2 | 스케줄 생성 + 인라인 상태 전이 | US-SCH-002, US-SCH-003 | ✅ **자동화 완료**(`e2e/schedule/schedule-create.spec.ts`). 매일 실사용되는 디스패처 핵심 업무. 상태 전이는 B-010~014 자동 전환과 얽혀 회귀 위험이 큼 |
| 3 | ATD/ATA 기록 + 자동 상태 전이 | US-SCH-004 | ✅ **자동화 완료**(`e2e/schedule/schedule-times.spec.ts`). 실제 운항 시각 기록 — 규제 제출용 근거 자료(daily_operation_log)의 원천 데이터. B-012/013 안전 크리티컬 |
| 4 | 예약 생성(단일) | US-RES-002 | ✅ **자동화 완료**(`e2e/reservation/reservation-create.spec.ts`). 전체 업무 파이프라인의 시작점. 실패하면 이후 스케줄/문서 생성 전부 막힘 |

### P1 — 그다음 (연쇄 영향·회귀 위험)

| # | 시나리오 | 근거(US) | 왜 P1 인가 |
| --- | --- | --- | --- |
| 5 | 예약 + 정기편 동시 생성 | US-RES-003 | 반복 요일 선택 → 임시 스케줄 직렬 생성 → 성공/부분실패/전체실패 토스트 분기. 단건 생성(US-RES-002)보다 상태 분기가 많아 E2E 필수 |
| 6 | 예약 상태 전이 | US-RES-005 | 계약 상태 자동 전이(B-008/009)가 연관 스케줄에 연쇄 영향 |
| 7 | 문서 PDF 미리보기/다운로드 | US-DOC-001 | 12종 문서 공용 패턴(`PdfPreviewDialog`) — 회귀 시 전 문서 영향. 다만 사용 빈도는 생성 시점 이후로는 조회 위주라 P0 보다 낮춤 |
| 8 | 승무원 CRUD | US-RSC-CREW-001 | 자격유지(currency)·근무한도(duty-limits) 판정 로직이 얽혀 있어 회귀 위험 |
| 9 | 항공기 CRUD | US-RSC-FLEET-001 | 상태(AVAILABLE 등)가 스케줄 배정 가드(B-004)에 직접 영향 |

### P2 — 여력이 될 때 (반복 패턴·낮은 빈도)

| # | 시나리오 | 근거 | 왜 P2 인가 |
| --- | --- | --- | --- |
| 10 | 승무원 일자별 자동배정 | US 미등재 | lib 테스트는 있으나 컴포넌트/E2E 미검증. 실패 시 스케줄 CRUD 수동 처리 가능하므로 P2 우선도 |
| 11 | 승무원 스케줄 타임라인 드래그/스왑 | US-CRW-001~003 | ✅ **자동화 완료**(`e2e/crew-schedule/timeline-drag.spec.ts`, 4케이스). P2 였으나 선반영 — jsdom 컴포넌트 테스트로는 실좌표 드래그·레이아웃 계산 재현이 불가능해 E2E 외 대안이 없다고 판단 |
| 12 | 나머지 리소스 CRUD(고객사/헬기장/웨이포인트/군허가/운항허가/VIP유형/연료기본값) | US-RSC-* | List-Detail 공통 패턴이 이미 검증됐고 패턴이 동일해 반복 커버리지 ROI 낮음 |
| 13 | 설정/로그(사용자·역할·시스템설정·세션모니터링·이벤트로그·트랜잭션로그) | US-SET-*, US-LOG-* | 관리자 전용, 사용 빈도 낮음 |
| 14 | 문서 관리(휴지통/아카이브), 연결편(trip) 확정/해제, OFP 워크플로우 | US-DOC-004, US-SCH-009-A | 부차 기능이거나(문서 관리는 admin 전용) 구현 비용 대비 현재 사용 빈도가 검증되지 않음 |

---

## 4. E2E 실무 제약과 대응

### 4.1 실 BE 의존 — 환경 선택

`playwright.config.ts` 의 기본 `baseURL` 은 `https://airdeck.across-system.kr`(운영 nginx 진입점)이다. 기존 `e2e/auth/` 3종은 로그인 시도·쿠키 검사·세션 갱신 mock(`page.route`) 위주라 운영 DB에 레코드를 남기지 않는다. 반면 P0 로 제안한 스케줄/예약 생성 CRUD 시나리오는 **실제 레코드를 생성**하므로 운영 환경에서 그대로 돌리면 데이터 오염이 발생한다.

**실제 채택된 해법(2026-08-13 정정)**: 별도 dev 환경을 쓰는 대신, **ops 를 대상으로 하되 쓰기 요청을 전부 목킹**하는 방식으로 해결했다. 각 업무 스펙이 `beforeEach` 에서 `**/api/v1/**` 를 가로채 GET/HEAD/OPTIONS 외 모든 메서드를 기본 `abort` 하는 가드를 먼저 등록하고, 그 뒤에 자기가 필요한 쓰기 endpoint 만 정확한 경로로 다시 라우팅해 가짜 응답을 준다(Playwright 는 나중에 등록한 route 가 먼저 매칭). 추가로 `page.on("request")` 로 비-GET 요청을 전량 기록해 개수까지 단언한다. 조회(GET)만 실 BE 를 쓰므로 운영 DB 오염이 구조적으로 차단된다.

| 환경 | 용도 | 근거 |
| --- | --- | --- |
| 로컬(`E2E_BASE_URL=http://localhost:3100`, 격리 빌드) | 미커밋 변경의 수동 시각 검증 전용 | 자동화 스위트에는 부적합(수동 리허설 절차, 격리 빌드 필요) |
| dev(`dev-airdeck.across-system.kr`) | 현재 자동화 스위트에서 미사용 | 2026-08-05 기록의 "NXDOMAIN" 은 **도메인 표기 오류**였다 — 실제 dev 도메인은 `dev.` 이 아니라 `dev-` 접두다(`docs/13-cloud-ops-runbook.md` 의 DNS 표 참조). 환경은 존재하며 `deploy.yml` 이 main push 마다 여기로 배포한다. 다만 위 목킹 방식으로 블로커가 해소돼 E2E 대상으로 쓰지 않는다 |
| ops(`airdeck.across-system.kr`) | **전 카테고리 기본 대상** (읽기 실 BE + 쓰기 목킹) | `playwright.config.ts` `baseURL` 기본값. auth 3종은 물론 신설된 업무 4종도 이 환경 기준 |

### 4.2 인증 처리 — 기존 패턴 재사용

권장했던 공용 헬퍼 추출은 **완료됐다** — `e2e/support/login.ts` 가 `LOGIN_ID`/`LOGIN_PASSWORD`/`hasCredentials` 와 `loginAndReachDashboard()`·`forceKoreanLanguage()` 를 제공하고, auth 3종이 이를 공유한다.

업무 스펙(schedule/reservation/crew-schedule)은 여기서 한 걸음 더 나가 **storageState 재사용**을 쓴다. `e2e/support/auth.setup.ts` 가 `setup` 프로젝트에서 1회만 로그인해 `e2e/.auth/user.json` 을 만들고, `chromium` 프로젝트가 이를 `storageState` 로 물어 매 테스트 로그인 왕복을 없앤다. auth 스펙 자체는 로그인/세션을 검증 대상으로 삼으므로 이 storageState 를 쓰지 않고 per-test 로그인을 유지한다(`chromium-auth` 프로젝트, `workers: 1`). 자격증명이 없는 환경에서는 setup 이 skip 되고 config 가 `storageState` 참조 자체를 분기해 빼므로, 파일 부재로 인한 하드 에러 없이 각 스펙의 `test.skip(!hasCredentials, ...)` 로 정상 건너뛴다.

### 4.3 테스트 데이터 준비/정리 — 해소됨

§4.1 의 목킹 방식을 채택하면서 "생성 레코드 정리(cleanup) 전략" 문제 자체가 사라졌다 — **아무것도 실제로 생성하지 않기 때문**이다. 현재 각 스펙의 데이터 전략은 둘 중 하나다:

- **실 BE GET + 쓰기 목킹**: `schedule-create`·`reservation-create` 는 콤보박스 항목(항공기·헬리포트·거래처) 등 마스터 데이터를 실 BE 에서 그대로 읽어 쓴다. 마스터가 비어 있으면 실패하지만, ops 환경에는 실 데이터가 있으므로 성립한다.
- **GET 까지 전량 목킹**: `schedule-times`·`timeline-drag` 는 결정론이 필요한 시나리오(상태 전이 순서, "오늘/내일" 기준 타임라인)라 조회까지 합성 데이터로 고정한다. `schedule-times` 는 실존하지 않는 합성 `scheduleId` 를 써서, 만약 인터셉트가 새면 실 BE 가 404 를 돌려주고 테스트가 실패하도록 설계했다 — **통과 자체가 유출이 없었다는 경험적 증거**가 된다.

남은 한계: 쓰기를 목킹한다는 것은 **BE 가 그 body 를 실제로 받아들이는지는 검증하지 않는다**는 뜻이다. 이 스펙들이 보장하는 것은 "FE 가 올바른 요청을 만들고, 응답에 올바르게 반응한다"까지이며, 계약(contract) 검증은 여전히 BE 몫이다.

---

## 5. CI 게이트 계획

### 5.1 현재 CI 실상 (2026-08-13 실측)

`.github/workflows/` 에는 워크플로 **3개**가 있다.

| 워크플로 | 트리거 | 잡 |
| --- | --- | --- |
| `test.yml` (name: `Test`) | `push: [main]`, `pull_request: [main]` | `test` — checkout → setup-node 20(npm 캐시) → `npm ci` → `npx tsc --noEmit` → `npm run lint` → `npm test` |
| `deploy.yml` | `workflow_run: {workflows: [Test], branches: [main], types: [completed]}`, `workflow_dispatch` | `build`(GHCR push) → `deploy`(dev EC2 self-hosted runner, Podman 교체) |
| `release-please.yml` | 릴리스 PR 자동화 | 버전/체인지로그 + `deploy-ops`(dev 이미지를 `:latest` 로 재태깅해 ops 승격) |

**즉 Jest 는 CI 게이트로 실제 동작한다.** 구조는 계획했던 "deploy.yml 안에 test 잡 추가"가 아니라 **워크플로 체이닝**이다:

- `deploy.yml` 은 `push` 를 직접 트리거로 두지 않고 `workflow_run` 으로 `Test` 완료를 감지한다. 같은 커밋에 테스트가 두 번 도는 것을 막기 위한 선택이다.
- `workflow_run` 은 실패·취소여도 "완료" 이벤트가 발생하므로, `build` 잡이 `if: github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success'` 로 **성공일 때만** 진행한다. 이것이 게이트의 실체다.
- `build` 는 `ref: ${{ github.event.workflow_run.head_sha || github.sha }}` 로 **테스트를 통과한 바로 그 커밋**을 명시 체크아웃한다.
- `workflow_dispatch` 수동 실행은 테스트 게이트를 우회한다(긴급 재배포용, 의도된 예외).
- `test.yml` 은 `concurrency: test-${{ github.ref }}` + `cancel-in-progress: true` — jest 는 부수효과가 없어 진행 중 취소가 안전하다는 판단(배포 쪽은 반대로 `cancel-in-progress: false`).

**타입 검사·린트도 CI 게이트다 (2026-08-13 신설).** `test.yml` 이 `npm test` 앞에서 `npx tsc --noEmit` 과 `npm run lint` 를 실행한다 — 앞의 둘이 더 빨리 실패하므로 러너 시간을 아끼는 배치다. `--max-warnings 0` 은 붙이지 않았다(현재 경고 18건이 있어 즉시 CI 가 빨개진다). `eslint` 는 에러가 없으면 exit 0 이므로 지금 상태 그대로 통과한다.

`npm run build`(`next build`)는 **타입 검사 한정으로** 여전히 게이트다 — `next.config.ts` 에 `typescript.ignoreBuildErrors` 무시 설정이 없어 타입 에러가 있으면 이미지 빌드가 실패한다. **다만 ESLint 는 잡지 못한다** — Next.js 16 부터 `next build` 는 ESLint 를 실행하지 않는다(`next lint` 커맨드 제거). 실측 근거: 프로젝트 next `16.2.4`, `npx next --help` 에 `lint` 커맨드 없음, `node_modules/next/dist/lib/eslint/` 디렉토리 부재. 따라서 `eslint.config.mjs` 의 `react-compiler/react-compiler: "error"` 규칙은 위 `npm run lint` 스텝이 생기기 전까지 CI·빌드 어디에서도 실행되지 않았다(`.husky/` 에도 `commit-msg` 만 있어 커밋 훅 경로도 없었다).

**남은 공백은 Playwright 뿐이다.** E2E 는 어떤 워크플로에도 들어 있지 않다.

### 5.2 PR 게이트의 실질 (알아둘 것)

`test.yml` 은 `pull_request: [main]` 도 걸어 두었지만, **이 저장소는 PR 워크플로를 쓰지 않고 main 에 직접 push 한다**(워크플로 파일 주석에 명시). 따라서 실제로 커밋마다 도는 것은 `push` 트리거이고, PR 트리거는 release-please 자동 PR 과 향후 PR 도입 대비다. "머지 차단"이 아니라 **"테스트 실패 시 배포 차단"** 이 현재의 게이트 의미다.

### 5.3 남은 도입 과제

1. ~~기존 실패 해소~~ · ~~PR/배포 전 게이트 신설~~ — 완료(§7 1~3단계).
2. **Playwright 편입 여부**: 여전히 미편입. 실 BE(ops) 의존이라 러너에서 네트워크·세션이 흔들릴 수 있고, `workers: 1` 직렬 실행이라 실행 시간도 CI 에 얹기엔 부담이다. 당분간 **배포 후 수동 스모크**(QA 담당이 `npm run test:e2e` 또는 `npm run test:e2e:auth` 1회 실행)를 유지한다.
3. 편입을 검토한다면 `main` push 후 별도 잡(배포 차단이 아닌 알림 전용) 또는 `workflow_dispatch`/야간 스케줄이 현실적이다. 판단 기준은 §7 5단계.

---

## 6. 역할과 운영 (3인 팀)

`docs/7-execution-plan.md` §6 의 역할 표를 그대로 인용한다 — 김정훈(PM/Dev Lead/FE1/QA 겸임), 정석호(Dev Lead 공동/Backend Lead), 김규현(QA/DevOps).

| 항목 | 원칙 |
| --- | --- |
| 테스트 추가 시점 | lib/서비스/컴포넌트 골든패스 테스트는 **기능 개발과 같은 PR**에서 작성(이미 정착된 패턴 — §1.1 의 테스트 파일이 기능별로 분산돼 있음이 근거). E2E 는 예외적으로 후행 허용(§4 의 dev 환경·fixture 준비가 선행돼야 하므로) |
| 실패 시 처리 | PR CI 실패 시 머지 금지, **작성자 본인이 직접 수정**(3인 체제에서 타인에게 위임하면 대기 비용이 큼) |
| flaky 판정 | 동일 코드에서 재실행 시 통과하면 flaky 로 이슈 기록만 하고, quarantine(skip) 은 하지 않는다 — 현재 팀 규모에서는 quarantine 관리 자체가 오버헤드다. 발견 즉시 이슈화하고 원인 파악 전까지는 재현 시도 |
| 코드 리뷰 | CLAUDE.md "목표 주도 실행" 원칙을 그대로 적용 — 버그 수정 PR 은 재현 테스트를 먼저 요구 |

---

## 7. 단계별 실행 계획

날짜는 약속하지 않는다. 각 단계는 다음 단계 착수 전 검증 가능한 완료 기준을 충족해야 한다.

**1단계 — 기존 실패 해소 ✅ 완료 (2026-08-05)**
- 작업: `use-permissions.test.tsx` 실패 원인 진단 후 수정 → §1.3 참조(테스트 기대값 스테일로 판정, 테스트만 정정)
- 완료 기준: `npm test` 0 실패 — 달성

**2단계 — PR 게이트 신설 ✅ 완료**
- 작업: `.github/workflows/test.yml` 신규 작성 — `push: [main]` + `pull_request: [main]` 에서 `npm ci && npm test`
- 결과: 계획과 달리 이 저장소는 main 직접 push 방식이라, PR 트리거보다 **push 트리거가 실질 게이트**로 동작한다(§5.2)

**3단계 — main 배포 전 게이트 ✅ 완료 (구현 형태 변경)**
- 작업(계획): `deploy.yml` 의 `build` 잡 앞단에 `npm test` 잡 추가
- 작업(실제): `deploy.yml` 을 **`workflow_run: {workflows: [Test]}` 로 전환**하고 `build` 잡에 `conclusion == 'success'` 조건을 걸었다. 같은 커밋에 테스트가 두 번 도는 것을 막기 위해 `deploy.yml` 안에는 테스트를 넣지 않는 쪽을 택했다
- 완료 기준 충족: 테스트 실패 시 build/deploy 가 진행되지 않으며, `head_sha` 명시 체크아웃으로 "테스트를 통과한 그 커밋"이 배포된다

**4단계 — P0 E2E 시나리오 자동화 🔶 부분 완료**
- 선행 조건(정정): dev 환경 재구축은 **선행 조건이 아니었다**. 1.0.4 가 블로커로 적은 `dev.airdeck.pullsky.com` NXDOMAIN 은 도메인 표기 오류였고(실제는 `dev-airdeck.pullsky.com`), 실제로는 **ops 대상 + 쓰기 전량 목킹**(§4.1·§4.3)으로 우회해 해소했다
- 완료: §3 P0 #2(`e2e/schedule/schedule-create.spec.ts`), #3(`e2e/schedule/schedule-times.spec.ts`), #4(`e2e/reservation/reservation-create.spec.ts`) 신설. 여기에 P2 #11(`e2e/crew-schedule/timeline-drag.spec.ts`)이 선반영됐다 — jsdom 으로 실좌표 드래그를 재현할 수 없어 E2E 로만 검증 가능한 영역이기 때문
- 인프라 정비도 함께 완료: `e2e/support/login.ts` 공용 헬퍼, `e2e/support/auth.setup.ts` storageState 재사용, 카테고리별 `outputDir`/`report` 분리(`E2E_CATEGORY`)
- **남은 것**: (a) `package.json` 에 `test:e2e:schedule` 등 **카테고리별 스크립트 미추가** — 현재 `test:e2e`(전체)와 `test:e2e:auth` 둘뿐이라 업무 카테고리 단독 실행은 `npx playwright test e2e/schedule` 로 직접 지정해야 한다. (b) "3회 연속 통과" 안정성 확인 기록 없음
- 미착수 P0/P1: 문서 PDF 미리보기/다운로드(P1 #7), 리소스 CRUD(P1 #8·#9), 예약+정기편 동시 생성(P1 #5)

**5단계 — E2E 정기 실행 편입 재검토**
- 작업: 4단계 스펙을 CI(main push 후 별도 잡, 또는 `workflow_dispatch` 수동/야간 스케줄)에 편입할지 재검토
- 완료 기준: 스펙 수·실행 시간이 3인 팀이 관리 가능한 수준(가늠 기준: 스펙 10개 미만, 전체 실행 5분 내외)인지 확인 후 편입 여부 결정. 초과 시 이 단계는 보류하고 배포 후 수동 스모크를 유지

**6단계 — 안전 관련 lib 테스트 강화 ✅ 1차 완료 (2026-08-05)**
- 작업: 미검증 상태였던 안전·규제 관련 lib 모듈에 단위 테스트 신규 추가 — `crew-rest`(휴식창), `crew-duty-limit`(근무 한도 FOM 2.8.1), `ofp-performance`(성능 계수), `fdp-progress`(비행근무시간 진척바), `wb-aircraft-data`(W&B 기준 데이터), `flightplan-icao`(FPL Item 조립), `tz`·`route-point`·`precip`(시각·좌표·강수 유틸)
- 결과: 9개 파일 / 150 케이스 추가 → §1.1 합계 갱신. `npm test` 전부 통과
- **부수 산출물 — 테스트가 찾아낸 결함 3건, 전부 수정 완료 (2026-08-05)**:
  1. `fdp-progress.ts` — 한도 초과 overflow segment 가 **어떤 입력에서도 렌더링되지 않았다**(`overflowPct` 상한이 항상 0 으로 수렴). 근무한도 초과 시각 경고가 죽어 있던 것. → 바 전체 폭을 "한도" 가 아니라 "완료+예정 실제 총량" 기준으로 재스케일하고 한도 지점에 눈금선(`limitMarkerPct`)을 그리도록 수정. 반환 타입이 `FdpSegment[]` → `FdpProgress` 로 바뀌어 호출부(승무원 상세 월간·연간 진척바)도 함께 갱신.
  2. `flightplan-icao.ts:216` — `buildIcaoFplMessage` 가 Item 18 이륙 교체비행장을 `DEP/` 로 출력했다. `docs/12-fpl-icao-doc4444.md` §3.2 는 `TALT/` 가 정답이고 `DEP/` 는 오기라고 명시하며, 자매 함수 `buildAtsFplTelegram`(:437)은 이미 교정된 상태였다. → `TALT/` 로 통일(타입 주석 포함).
  3. `ofp-draft.ts` — 등록기호 조회 실패 시 DEW 를 `0`, MTOW 를 `6400` 으로 폴백했다. `6400` 이 실재 기체(HL9609/9610)의 MTOW 와 같아 "조회 실패" 가 정상 데이터처럼 화면·PDF 에 인쇄됐다. → 폴백 제거(`number | undefined`), `draftToCalcInput` 이 미확정 시 throw 해 계산 자체를 차단, OFP 탭에 "기체 제원 미등록" 경고 배지 + PDF 생성 버튼 비활성, 표시값은 `—`.
- **남은 판단 거리**: `buildIcaoFplMessage` 와 `buildAtsFplTelegram` 의 Item 18 지시자 **출력 순서**가 서로 다르다(`DOF-OPR-REG-SEL-TALT` vs docs §8.3 의 `DOF-REG-SEL-OPR-TALT`). ICAO 는 Item 18 내 지시자 순서를 강제하지 않아 기능 결함은 아니나, 통일 여부는 별도 판단이 필요하다.
- 남은 미검증 영역: `flightplan-icao.ts` 는 520줄 중 공개 API 중심으로만 커버(내부 조립 세부는 `flightplan-ats.test.ts`·`units.test.ts` 가 분담), `ofp-calc.ts` 의 레그 0/1개·부분 결측 경계는 미커버

---

## 8. 비범위 / 보류

| 항목 | 판단 | 이유 |
| --- | --- | --- |
| 시각 회귀 테스트(스크린샷 diff) | 도입 안 함 | 다크모드 튜닝 시 Playwright 스왓치 보드로 임시 검증한 선례는 있으나, 상시 스위트로 만들면 3인 팀 유지보수 비용 대비 실익이 낮다(디자인 변경 빈도 낮음, shadcn 표준 컴포넌트 위주라 스타일 회귀 위험도 낮음) |
| 부하/성능 테스트 | 도입 안 함 | `docs/14-performance-optimization.md` 가 번들·렌더링 축을 이미 별도로 다루고 있고, 소수 항공사 대상 운영 규모상 부하 테스트 ROI 가 낮다 |
| 접근성(a11y) 자동검사 | 도입 안 함 | `axe-core` 등 신규 도구 추가는 "요청되지 않은 도구 도입 금지" 원칙에 위배. 필요 시 수동 점검으로 대체 가능하나 이 계획 범위 밖 |
| 크로스 브라우저 확장 | 도입 안 함 | `docs/7-execution-plan.md` Phase 7.4 가 이미 계획했으나 미착수 상태다. `playwright.config.ts` 도 Chromium 단일 프로젝트만 설정돼 있다. 실사용 브라우저 분포 데이터 없이 선반영하지 않는다 |
| 커버리지 % 수치 목표 | 새로 설정 안 함 | `docs/7-execution-plan.md` 는 "60% 이상"을 목표로 명시하지만 `@jest` coverage 도구가 실행되지 않아 실측치가 없다(미확인). 본 계획은 §1.2/§3 의 정성적 "화면 통합 경로 공백 해소"로 대체한다 |
| MSW 등 신규 테스트 인프라 도구 | 도입 안 함 | 현재 `jest.mock("@/lib/api/client")` 패턴이 테스트 파일 전반에 이미 정착돼 있어 교체 비용 대비 실익이 없다 |

---
