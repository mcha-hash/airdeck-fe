# AirDeck 리팩토링 계획 (완료 · 아카이브)

> **⚠️ 이 문서는 종결되었다 (2026-08-13).** §3~§6 전 항목이 실행·검증·배포까지 완료되어 §9.4 규정대로 `docs/archive/` 로 이동했다.
> **active 개발 시 참조하지 말 것** — 아래 내용은 그 시점의 실행 기록이며, 지시서로 다시 읽으면 완료된 작업을 재실행하게 된다.
>
> 살아 있는 내용은 각 소관 문서로 흡수했다:
>
> | 흡수된 내용 | 현재 위치 |
> | --- | --- |
> | §5 파일 분할 기준 | `docs/4-project-structure.md` §4.3.1 |
> | §7 코드 분할 재작업 금지(정적 import ≠ 미분할) | `docs/14-performance-optimization.md` §2 마지막 행 |
> | §3 CI 게이트 실상 | `docs/15-test-plan.md` §5.1 |
> | §4 신설 테스트 인벤토리 | `docs/15-test-plan.md` §1.1 |
> | §6-1 타임스탬프 라벨 표기 기준 | `docs/i18n-glossary.md` §6.1 |
>
> 실행 결과 요약: 커밋 5개(`aaa72da` `f99bee3` `dd6b14a` `1f3a1fa` `6b644dd`), 테스트 178→183 스위트 / 1,499→1,514 케이스, CI 게이트 첫 실전 통과 후 dev 배포 성공.

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.2.0      |
| 작성일      | 2026-08-13 |
| 최종 수정일 | 2026-08-13 |
| 작성자      | junghoon   |

### 참조 문서

- [프로젝트 구조](./4-project-structure.md) — §4.3 기능 모듈 파일 구성, §10 파일 네이밍, §14 테스트 컨벤션. **§5 가 이 문서를 수정 대상으로 삼는다**
- [성능 최적화 분석](./14-performance-optimization.md) — 번들 축 진단. **⚠️ 본문 stale** — 번들 항목 상당수가 이미 구현 완료다. 상세는 §7
- [테스트 계획](./15-test-plan.md) — 테스트 레벨 정의·CI 게이트 도입 순서. **⚠️ §1.1 인벤토리와 §5.1 CI 서술이 stale** — 상세는 §3.4
- [i18n 용어집](./i18n-glossary.md) — §6 문자열 상수화의 영문 표기 기준

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                                                             |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------- |
| 1.0.0 | 2026-08-13 | junghoon | 최초 작성 — 구조 진단 결과를 P0~P3 실행 지시로 정리                                    |
| 1.2.0 | 2026-08-13 | junghoon | **종결·아카이브** — §3~§6 전 항목 완료. 살아 있는 내용을 소관 문서 5곳으로 흡수(상단 표), `docs/index.md` 등록 해제, `docs/archive/` 이동. §9.4 규정 이행 |
| 1.1.0 | 2026-08-13 | junghoon | 전문 에이전트 2인 교차 검증 반영. **코드 분할 항목 폐기**(이미 완료 확인 → §7 재작업 금지 목록으로 전환), 회귀 테스트 대상을 `readOnly`·hydration 실보유 파일로 재선정, 기준선 수치 전면 재실측, 문서 정비 2항목 통합, 작업 규칙(커밋·진행기록·롤백) 신설 |

---

## 0. 이 문서의 위치

**무엇을 담는가**: 2026-08-13 코드베이스 구조 진단에서 도출된 개선 항목을, **착수 즉시 실행 가능한 작업 지시**로 정리한 것. 각 항목은 근거 수치, 대상 파일, 구체적 조치, 검증 명령을 갖는다.

**무엇을 다루지 않는가**:

- **성능 진단 자체** — `docs/14` 소관. 단 그 문서의 번들 축은 **이미 구현이 앞서 나가 문서가 낡았다**. §7 에 재작업 금지 목록으로 정리해 두었으니 성능 작업 착수 전 §7 을 먼저 읽을 것.
- **테스트 전략 전반** — `docs/15` 소관. 본 문서 §4 는 그중 "화면 회귀 테스트 공백"만 다룬다.
- **아키텍처 전환** — App Router 서버 컴포넌트 전환, i18n 라이브러리 도입, 대형 컴포넌트 선제 분할은 **명시적 범위 밖**(§10).

**전제**: 작성 시점은 시범운용 기간(26.08~10) 진입 직후다. **큰 수술보다 회귀 방지가 우선**이라는 원칙이 우선순위 전체에 깔려 있다. 2,000줄 컴포넌트를 지금 쪼개는 것은 이득보다 위험이 크다고 판단해 §5 는 "기준만 세우고 기존 파일은 건드리지 않는다"로 설계했다.

**원칙**: 오버엔지니어링 금지(CLAUDE.md). 새 라이브러리·새 도구를 도입하지 않고, 이미 있는 것(GitHub Actions, Jest, `LangMap`)만으로 해결한다.

---

## 1. 기준선 실측 (2026-08-13)

> 아래 명령은 **Git Bash 기준**이다(프로젝트 기본 셸은 PowerShell). PowerShell 에서는 `Select-String`·`Measure-Object` 로 바꿔 쓰거나 Git Bash 에서 실행할 것.

착수 시점에 값이 달라져 있다면 **다른 작업이 코드베이스를 이미 변경한 것**이므로, 해당 항목의 조치 내용을 먼저 재확인한다.

| 측정 항목                            | 값                         | 재현 명령                                                                             |
| ------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------- |
| TS/TSX 파일                          | 664개                      | `find src -type f \( -name "*.ts" -o -name "*.tsx" \) \| wc -l`                        |
| 총 줄 수                             | 159,152줄                  | `find src -type f \( -name "*.ts" -o -name "*.tsx" \) -exec cat {} + \| wc -l`         |
| `tsc --noEmit`                       | **통과 (에러 0)**          | `npx tsc --noEmit`                                                                     |
| `npm run lint`                       | **에러 0 / 경고 18**       | `npm run lint`                                                                         |
| Jest                                 | 178 스위트 / 1,499 케이스 전건 통과 | `npm test`                                                                    |
| E2E 스펙                             | 7개                        | `find e2e -name "*.spec.ts" \| wc -l`                                                  |
| `any` 사용                           | 0건                        | `grep -rn ": any\b\|as any" src \| wc -l`                                              |
| 화면에서 API 직접 호출               | 3건                        | `grep -rn "useQuery(\|useMutation(" src/components src/app --include=*.tsx \| wc -l`   |
| 서비스가 제공하는 훅                 | 200개                      | `grep -rn "^export function use" src/services/*.ts \| wc -l`                           |
| 500줄 초과 컴포넌트                  | 53개                       | `find src/components -name "*.tsx" -exec wc -l {} + \| awk '$1>500 && $2!="total"' \| wc -l` |
| 800줄 초과 컴포넌트                  | 24개                       | 위 명령의 `$1>500` 을 `$1>800` 으로                                                    |
| `"use client"`                       | 417 tsx 중 301개           | `grep -rl '"use client"' src \| wc -l` / `find src -name "*.tsx" \| wc -l`              |
| `ko: "` 번역 리터럴                  | 4,006개 / 242 파일         | `grep -rohP 'ko:\s*"' src --include=*.tsx --include=*.ts \| wc -l`                      |

> **가장 중요한 한 줄**: `tsc` 와 `lint` 가 **이미 통과 상태**다. 따라서 **§3(P0)은 기존 코드를 단 한 줄도 고치지 않고 CI 설정 2줄 추가만으로 끝난다.**

---

## 2. 우선순위 요약

작업이 끝나면 이 표의 **상태 열에 완료일과 커밋 해시를 적는다**(§9.2). 중단 후 재개 시 이 표가 유일한 진행 기록이다.

| 항목 | 우선순위 | 무엇을                                   | 예상 비용 | 상태  |
| ---- | -------- | ---------------------------------------- | --------- | ----- |
| §3   | **P0**   | CI 에 `tsc --noEmit` + `lint` 추가       | 1시간     | ✅ 2026-08-13 |
| §4   | P1       | `readOnly`·hydration 회귀 테스트 5종     | 2~3일     | ✅ 2026-08-13 — 5파일 15케이스 추가(178→183 스위트 / 1,499→1,514 케이스). 단 `schedule-pax-tab` 은 `readOnly` prop 이 없어 동등 게이팅(`isCreating`·`onUpdate` 미전달)으로 대체 |
| §5   | P1 + P3  | 파일 분할 기준 문서화 + 죽은 코드·문서 드리프트 정리 | 2시간 | ✅ 2026-08-13 |
| §6   | P2       | 반복 번역 문자열 상수화 (상위 10개)      | 0.5일     | ✅ 2026-08-13 — `L` 상수 11종, 129파일 300곳 치환. 잔존 리터럴은 전부 정당: 영문 상이(Remove·Discard·DL·Loading PDFs…), `lib/status.ts` 도메인 라벨, `lib/notam-decode.ts` NOTAM 코드 해독표(UI 문자열 아님) |
| §6-1 | 후속      | `등록일시`·`수정일시` 영문 표기 통일      | 1시간     | ✅ 2026-08-13 — 1차에서 "영문 2갈래라 통일 시 화면 문구가 바뀜"을 이유로 보류했던 건. 제품 결정으로 **`Created At`/`Updated At` 채택**. 두 라벨은 상세 패널에서 항상 쌍으로 인접 렌더되므로 함께 변경(등록일시만 바꾸면 "Created At / Updated" 병렬). 기준은 `docs/i18n-glossary.md` §6.1 |
| §7   | —        | 코드 분할 — **이미 완료. 재작업 금지**   | —         | 완료 확인 (2026-08-13) |

---

## 3. P0 — CI 검사 게이트 신설

### 3.1 증상

`.github/workflows/test.yml` 이 `npm ci` + `npm test` 만 실행한다. **타입 검사도 린트도 CI 어디에서도 돌지 않는다.** `.husky/` 에는 `commit-msg`(commitlint) 만 있어 커밋 시점 검사도 없다.

핵심 위험은 `eslint.config.mjs:16` 의 `"react-compiler/react-compiler": "error"` 규칙이 **실행 경로를 갖지 못한다**는 것이다.

- CI → jest 만 실행
- husky → 커밋 메시지만 검사
- `next build` → **Next.js 16 부터 빌드 중 ESLint 를 실행하지 않는다** (실측 확인: 프로젝트 next `16.2.4`, `npx next --help` 에 `lint` 커맨드 없음, `node_modules/next/dist/lib/eslint/` 디렉토리 부재)

즉 prod 전용 React Compiler 가 만드는 크래시(과거 fleet "새 기체" 폼 크래시 — dev 정상 / prod 만 터짐)를 사전에 잡을 수단이 현재 0개다. 타입 에러는 `Dockerfile:25` 의 `npm run build` 가 잡지만 배포 단계라 피드백이 늦다.

### 3.2 조치

`.github/workflows/test.yml` 의 `steps` 를 아래와 같이 확장한다. 현재는 `- run: npm ci` 와 `- run: npm test` 가 빈 줄 없이 연속으로 붙어 있다.

```yaml
      - run: npm ci

      # 타입 검사·린트를 CI 게이트로 승격 (2026-08-13).
      # Next.js 16 부터 `next build` 가 ESLint 를 실행하지 않는다(next lint 제거). 그 결과
      # eslint.config.mjs 의 react-compiler 규칙(error)이 어디에서도 실행되지 않는 상태였다.
      # 이 규칙은 prod 전용 React Compiler 가 만드는 크래시를 잡는 유일한 수단이므로 여기서 돌린다.
      # 타입 에러는 Dockerfile 의 next build 도 잡지만, 배포 단계라 피드백이 늦어 앞으로 당긴다.
      - run: npx tsc --noEmit
      - run: npm run lint

      - run: npm test
```

**배치 이유**: 타입 검사 → 린트 → 테스트 순. 앞의 둘이 더 빨리 실패하므로 러너 시간을 절약한다.

**함께 처리할 것**: `docs/15-test-plan.md` §5.1 이 "CI 에서 Jest 도 Playwright 도 실행되지 않는다", "`next build` 가 ESLint 에러를 잡는다"고 적고 있으나 **둘 다 현재 거짓**이다. 이 항목 작업 시 해당 서술을 정정한다.

### 3.3 검증

```bash
npx tsc --noEmit          # exit 0
npm run lint              # "0 errors" (경고는 허용)
```

CI 반영 후 다음 push 의 Actions 로그에서 두 스텝이 초록인지 확인한다.

### 3.4 주의

- **`--max-warnings 0` 을 붙이지 말 것.** 현재 경고 18건(미사용 변수 11 / `react-hooks/exhaustive-deps` 6 / 기타 1)이 있어 즉시 CI 가 빨개진다. `eslint` 는 에러가 없으면 exit 0 이므로 지금 상태 그대로 통과한다. 경고를 차단선으로 올리려면 18건을 먼저 정리한 뒤 별도 작업으로 승격한다(§10).
- **배포 차단 위험과 비상 경로**: `deploy.yml` 이 `workflow_run` 으로 Test 성공을 요구하므로, 이 변경 이후 **린트/타입 실패는 곧 배포 차단**이다. 시범운용 중 긴급 핫픽스가 막히면 `deploy.yml` 을 **`workflow_dispatch` 로 수동 실행**해 게이트를 우회한다(해당 트리거가 이미 워크플로에 정의되어 있다).
- `deploy.yml` 자체는 수정 불필요. 검사가 추가되면 자동으로 배포 게이트가 강화된다.

---

## 4. P1 — 회귀 테스트 확충

### 4.1 증상

Jest 178 파일 중 대부분이 순수 로직(`lib`·`services`·`store`)과 페이지 단위 테스트다. 실제 반복 사고가 난 **화면 상태 전환** 유형은 검증이 얇다.

별도 컨벤션 절(`docs/4` §16)을 만들어야 했을 만큼 자주 터진 유형이 둘이다.

| 회귀 유형           | 내용                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------- |
| **`readOnly` 누수** | 편집용 컴포넌트를 조회 전용 컨텍스트에서 재사용할 때 편집 로직(hook enabled, 자동 보정, 컨트롤 disabled)이 새어 나감 |
| **hydration race**  | 외부 객체를 `useState` 초기값으로 받아 hydrate 하는 컴포넌트에서, 부모의 remount 와 겹쳐 일부 필드만 반영됨 (wb-manifest-calculator 실사례) |

### 4.2 대상 — 회귀 유형을 실제로 보유한 파일

> **주의**: 대형 detail-panel 5종(`schedule` / `reservation` / `heliports` / `fleet-schedule` / `crew-schedule`)을 대상으로 삼지 말 것. 그중 **`readOnly` prop 을 가진 파일은 하나도 없다**(전수 grep 0건). 아래가 실제 보유 파일이다.

**A. `readOnly` 누수 검증** — `readOnly` 를 실제로 받는 컴포넌트

| 대상                                              | 현재 테스트 | 할 일       |
| ------------------------------------------------- | ----------- | ----------- |
| `components/schedule/schedule-wb-tab.tsx`         | 없음        | 신규        |
| `components/schedule/schedule-ofp-tab.tsx`        | 없음        | 신규        |
| `components/schedule/schedule-pax-tab.tsx`        | 없음        | 신규 — ⚠️ **`readOnly` prop 없음**(2026-08-13 실측: 파일 내 `readOnly` 는 `<input>` 속성 1건뿐). `isCreating`·`onUpdate` 미전달이라는 동등 게이팅으로 검증 |
| `components/fleet-schedule/fleet-schedule-timeline-view.tsx` | 없음 | 신규     |
| `components/schedule/schedule-fpl-tab.tsx`        | **있음**    | **참고 패턴 — 여기 먼저 읽을 것** |

**B. hydration 검증** — 외부 객체를 `useState` 초기값으로 받는 컴포넌트

| 대상                                                    | 패턴                                            |
| ------------------------------------------------------- | ----------------------------------------------- |
| `components/resource/heliports/heliports-detail-panel.tsx` | `React.useState(() => toRequest(heliport))` — 전형적 hydration 지점 |

추가 대상은 착수 시 아래로 찾는다.

```bash
grep -rn "useState(() =>" src/components --include=*.tsx | grep -v __test__
```

### 4.3 조치

각 대상에 **회귀 시나리오 1~2개씩만** 추가한다. 전면 커버리지는 목표가 아니다.

```
A. readOnly 누수
   → readOnly=true 로 렌더 시 편집 컨트롤 disabled, 저장/삭제 버튼 미노출,
     자동 보정 로직 미동작
   → 기존 schedule-fpl-tab.test.tsx 가 이미 이 검증을 하고 있다. 그 구조를 복제한다.

B. hydration
   → 외부 객체 prop 을 A→B 로 교체했을 때 폼의 모든 필드가 B 를 반영하는가
```

**대상별 데이터 주입 방식이 다르다** — 첫 편집 전에 반드시 확인할 것.

| 컴포넌트 유형                            | 주입 방식                                                          |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `heliports-detail-panel`                 | 외부 객체 prop 직접 교체 (`heliport` prop)                         |
| `schedule-*-tab`                         | 자체 쿼리 훅으로 hydrate → `jest.mock("@/lib/api/client")` 로 응답 교체. `src/app/(main)/**/__test__/page.test.tsx` 의 mock 패턴 재사용 |
| `fleet-schedule-timeline-view`           | 엔티티 객체 + 자체 쿼리 병행                                        |

**작성 규칙**:

- 위치·네이밍은 `docs/4` §14 준수 → `components/<feature>/__test__/<name>.test.tsx`
- **`src/__test-utils__/render.tsx` 재사용 필수.** Provider 조립을 테스트마다 다시 짜지 말 것.
- 과도한 목킹이 필요해 테스트가 구현 세부에 결합된다면 **그 대상은 건너뛰고 사유를 §2 상태 열에 기록**한다. 통과만 하는 껍데기 테스트를 만들지 않는다.

### 4.4 검증

```bash
npx jest src/components/schedule/__test__/schedule-wb-tab.test.tsx
npm test    # 전건 통과 유지 (기준선: 178 스위트 / 1,499 케이스)
```

**완료 판정**: 대상 컴포넌트의 `readOnly` 분기를 의도적으로 제거했을 때 새 테스트가 **실제로 실패**해야 한다. 실패하지 않으면 그 테스트는 아무것도 검증하지 않는 것이다.

---

## 5. P1 + P3 — 문서 정비와 죽은 코드 제거

> 두 작업 모두 `docs/4-project-structure.md` 를 수정하므로 **반드시 한 번에 처리**한다. 나눠서 하면 같은 문서를 두 번 고치게 된다.

### 5.1 증상

**(가) 파일 분할 기준 부재** — 500줄 초과 컴포넌트 53개, 800줄 초과 24개(최대 `crew-schedule-timeline-view.tsx` 3,324줄). List-Detail 패턴 자체는 잘 지켜졌으나, `docs/4` §4.3 이 **"어떤 파일을 만들지"만 규정하고 "그 파일이 커지면 어떻게 할지"를 규정하지 않아** 정해진 5종 파일 안으로 모든 것이 계속 들어갔다.

**(나) 죽은 코드·문서 드리프트**

| 항목                                                        | 현재 상태                            |
| ----------------------------------------------------------- | ------------------------------------ |
| `src/data/mock-data.ts`, `src/data/mock-daily-flight-log.ts` | **참조 0건**인데 잔존                |
| `src/data/첨부 2. AW139 W&B Manifest(2025.05.07) (1).xlsx`   | W&B 기준값의 추적 근거 — 삭제 불가   |
| `docs/4` 의 mock 잔재                                        | §2.1 트리 / §2.2 표 / §10 표 / §11 체크리스트 / 경로 별칭 예시 / §15 표 |
| `docs/4` §10 네이밍 규약                                     | 서비스 파일 `-service` 접미사 요구 — 실제는 `schedule.ts` |
| `docs/7-execution-plan.md`                                   | "`src/data/mock-data.ts` 완전 삭제" 체크박스 미체크 |

### 5.2 조치

**(가) `docs/4` §4.3 하단에 분할 기준 추가**

기존 파일은 건드리지 않는다. 시범운용 중 2,000줄 컴포넌트를 쪼개는 것은 회귀 위험이 이득보다 크다.

```markdown
#### 4.3.1 파일 분할 기준

한 파일이 **500줄**을 넘으면 아래 순서로 분리한다. 기존 파일의 선제 분할은 하지 않으며,
**그 파일을 수정할 일이 생겼을 때 함께 적용**한다 (외과적 수정 원칙).

| 분리 대상         | 옮길 곳                                              |
| ----------------- | ---------------------------------------------------- |
| 탭 콘텐츠         | `<feature>-<tab>-tab.tsx`                            |
| 리스트 행/셀 렌더 | `<feature>-row.tsx` / `<feature>-cell.tsx`           |
| 파생 계산·변환    | `lib/<domain>.ts` (React 의존 없는 순수 함수)        |
| 다이얼로그        | `<feature>-<action>-dialog.tsx`                      |

**분리하지 않는 것**: 단일 폼의 필드 나열, 한 번만 쓰는 작은 헬퍼.
파일 수를 늘리는 것 자체가 목적이 아니다.
```

**(나) 죽은 코드 제거 + 문서 정정**

```
1. 삭제 전 참조 재확인 (필수)
   grep -rn "mock-data\|mock-daily-flight-log" src e2e scripts docs jest.config.js jest.setup.js

2. 0건 확인 후 삭제
   - src/data/mock-data.ts
   - src/data/mock-daily-flight-log.ts

3. xlsx 는 삭제하지 말고 이동 (판단 불필요 — 확정 지시)
   - "src/data/첨부 2. AW139 W&B Manifest(2025.05.07) (1).xlsx" → docs/archive/ 로 이동
   - 동시에 src/lib/wb-aircraft-data.ts:1 의 출처 주석 경로를 새 위치로 수정
     (이 주석은 규제 대상 W&B 기준값의 추적 근거이므로 경로가 깨지면 안 된다)

4. docs/4-project-structure.md 정정 — mock 잔재 전부
   - §2.1 전체 구조 트리에서 `data/` 행 제거
   - §2.2 디렉토리 역할 표에서 `data/` 행 제거
   - §9 경로 별칭 예시의 `import { mockData } from "@/data/mock-data";` 를 다른 예시로 교체
   - §10 파일 네이밍 표에서 "Mock 데이터 | mock- 접두사" 행 제거
   - §10 파일 네이밍 표의 "서비스 파일 | -service 접미사" 행을 "서비스 파일 | 도메인명.ts | schedule.ts" 로 정정
   - §11 신규 모듈 체크리스트에서 "2. Mock 데이터 (API 연동 전)" 단계 제거
   - §15 표의 Mock 데이터 행 제거
   - §6.1 의 "Mock 데이터는 제거됨" 서술은 유지 (삭제 후 사실이 됨)
   - 변경 이력 표에 버전 한 줄 추가

5. docs/7-execution-plan.md 의 "src/data/mock-data.ts 완전 삭제" 체크박스 체크
```

> **판단 근거**: 문서를 코드에 맞춘다. 현재 네이밍(`schedule.ts`)이 `schedule-service.ts` 보다 낫고 import 경로 `@/services/schedule` 가 이미 역할을 말해 준다. 31개 파일을 rename 하는 쪽은 이득이 없다.

### 5.3 검증

```bash
grep -rn "mock-data\|mock-daily-flight-log" src e2e scripts   # 0건
npx tsc --noEmit                                              # import 깨짐 없음
npm test
```

문서 측은 `docs/4` 변경 이력 표에 버전 한 줄이 추가되었는지 확인한다(해당 문서의 컨벤션).

---

## 6. P2 — 반복 번역 문자열 상수화

### 6.1 증상

`t({ ko: "...", en: "..." })` 를 호출부에 인라인으로 쓰는 방식이라 번역 카탈로그가 없다. `ko: "` 리터럴이 **4,006개 / 242 파일**에 흩어져 있어 누락 감사를 grep 으로밖에 할 수 없다. 과거 i18n 감사에서 "System 탭 `dt/dd`, 리스트 카운트, 카드 라벨까지 전수 검사"가 필요했던 것이 이 구조의 직접적 결과다.

### 6.2 반복 상위 문자열 (2026-08-13 실측)

```bash
grep -rhoP 't\(\{\s*ko:\s*"[^"]+"' src --include=*.tsx | sed 's/.*ko: //' | sort | uniq -c | sort -rn | head -20
```

| 회수 | 문자열         | 회수 | 문자열               |
| ---- | -------------- | ---- | -------------------- |
| 71   | 삭제           | 22   | 등록일시             |
| 38   | 취소           | 20   | 다시 시도            |
| 32   | 다운로드       | 16   | 시스템 / 시스템 정보 |
| 27   | 불러오는 중... | 16   | PDF 불러오는 중...   |
| 26   | 카드 보기      | 14   | 수정일시 / 선택      |
| 24   | 그리드 보기    | 13   | 삭제 실패            |
| 23   | 상태           |      |                      |

### 6.3 조치

**i18n 라이브러리를 도입하지 않는다.** 인라인 `t({ko,en})` 방식 자체는 유지한다 — 키 간접 참조가 없어 누락 시 런타임 오류가 안 나는 장점이 실제로 있다. 이 작업은 **순수 중복 제거**다.

```
1. src/lib/i18n/common.ts 신설 (LangMap 상수만)

   export const L = {
     delete:   { ko: "삭제",     en: "Delete" },
     cancel:   { ko: "취소",     en: "Cancel" },
     download: { ko: "다운로드", en: "Download" },
     ...
   } as const;

2. 범위는 §6.2 표의 상위 문자열로 못박는다. 그 아래는 손대지 않는다.
3. 호출부를 t(L.delete) 형태로 치환.
```

**제약**:

- **화면에 렌더되는 문자열이 단 하나도 바뀌면 안 된다.**
- 영문 표기는 `docs/i18n-glossary.md` 기준. 같은 한국어라도 문맥에 따라 영문이 다르면(예: PAX 는 한글 "승객" / 영문 "PAX") **묶지 말고 분리 유지**한다.
- 도메인 상태 라벨은 이미 `lib/status.ts` 가 `LangMap` 으로 관리한다(리터럴 93개). **그쪽과 중복 정의 금지.**

### 6.4 검증

`tsc`/`lint`/`test` 는 문자열 치환을 검증하지 못한다(키 간접 참조가 없어 타입이 안 걸린다). **완료 판정은 grep 으로 한다.**

```bash
npx tsc --noEmit && npm run lint && npm test

# 완료 판정: 치환 대상 문자열이 L 정의 1건만 남아야 한다
grep -rn 'ko: "삭제"' src        # → src/lib/i18n/common.ts 1건만
grep -rn 'ko: "취소"' src        # → 1건만
# ... §6.2 표의 각 문자열에 대해 반복
```

치환한 파일에서 `ko:` / `en:` 값이 원본과 같은지 diff 로 대조한다.

---

## 7. 코드 분할 — 이미 완료됨 (재작업 금지)

> **이 절은 작업 지시가 아니라 재작업 방지 기록이다.** `docs/14-performance-optimization.md` 의 번들 축을 읽고 착수하려는 사람은 반드시 여기를 먼저 볼 것.

### 7.1 왜 이 절이 필요한가

정적 `import` 문이 파일에 남아 있다는 것만으로는 "코드 분할 미착수"를 뜻하지 않는다. **소비처가 이미 `next/dynamic` 뒤에 있거나, `import type` 이거나, 모듈 내부에서 `await import` 하고 있으면 초기 번들에 들어가지 않는다.** 이 구분 없이 grep 결과만 보면 완료된 작업을 다시 하게 된다 — 본 문서 v1.0.0 이 실제로 그 오류를 냈다.

### 7.2 실측 결과 (2026-08-13)

| 라이브러리            | 상태          | 근거                                                                                                       |
| --------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `mapbox-gl` / `three` | **완료**      | `route-map.tsx` 소비처 4곳 전부 `dynamic(..., {ssr:false})` — `schedule-basic-tab.tsx`, `military-permits-detail-panel.tsx`, `app/(main)/notam/page.tsx`, `dashboard/route-weather-view.tsx` |
| `mapbox-gl` (패널)    | **완료**      | `heliports-detail-panel.tsx` / `waypoints-detail-panel.tsx` 는 `import type` 만 정적이고 런타임은 `(await import("mapbox-gl")).default` |
| `recharts`            | **완료**      | `weekday-flight-time-chart` 는 소비처 3곳 모두 lazy 래퍼 사용. `wb-weight-breakdown-chart` 는 소비 사슬 전체가 `schedule-detail-panel` 의 `dynamic` ScheduleWbTab 뒤에 있음 |
| `@react-pdf/renderer` | **완료**      | `lib/*-pdf.ts` 9개 전부 `import type { DocumentProps }` + 함수 내부 `await import("@react-pdf/renderer")`. 컴포넌트 소비처의 정적 import 는 전부 `import type` 또는 상수/헬퍼 |

`next/dynamic` 적용 지점은 현재 25곳이다.

### 7.3 남은 것

`mapbox-gl/dist/mapbox-gl.css` 정적 import 3곳(`heliports-detail-panel:45`, `waypoints-detail-panel:19`, `route-map.tsx:5`). **다만 세 파일 모두 이미 lazy 경계 뒤에 있어 실익이 없다.** 손대지 않는다.

### 7.4 결론

**번들 코드 분할은 더 할 일이 없다.** 성능 작업이 필요하면 `docs/14` 의 **런타임 리렌더 축**(최상위 tick 격리)과 **네트워크 축**(staleTime, fan-out)을 보라 — 그쪽이 미착수 영역이다. `docs/14` 본문은 이 완료 사실을 반영하지 못한 stale 상태이므로, 성능 작업 착수 시 그 문서를 먼저 갱신할 것.

---

## 8. 실행 순서와 파일 소유권

### 8.1 소유권 맵

여러 작업자(또는 여러 AI 세션)가 동시에 코드를 수정하는 상황을 전제로 한다. **소유 파일이 겹치는 항목은 동시에 돌리지 말 것.** 충돌 정보는 이 표가 유일한 출처다.

| 항목 | 소유 파일                                                        | 병렬 가능 여부                    |
| ---- | ---------------------------------------------------------------- | --------------------------------- |
| §3   | `.github/workflows/test.yml`, `docs/15-test-plan.md`             | **전 항목과 병렬 가능**           |
| §5   | `docs/4-project-structure.md`, `docs/7-execution-plan.md`, `src/data/*`, `src/lib/wb-aircraft-data.ts` | **전 항목과 병렬 가능** (소스 컴포넌트와 무교차) |
| §4   | `src/components/**/__test__/*.test.tsx` (신규 파일만)            | §6 과 **배타**                    |
| §6   | `src/lib/i18n/*` (신규), `src/components/**` (t 호출부)          | §4 와 **배타**                    |

### 8.2 권장 순서

```
1단계 — 전부 병렬 가능
  ├─ §3  CI 게이트        ← 가장 먼저. 이후 모든 작업이 이 게이트로 검증된다
  └─ §5  문서 정비 + 죽은 코드

2단계 — 순차
  §6  i18n 상수화  →  §4  회귀 테스트

   ※ §4 를 뒤에 두는 이유: §6 이 대상 컴포넌트의 문자열을 건드리므로,
     테스트를 먼저 쓰면 곧바로 깨져 다시 고쳐야 한다.

3단계 — 통합 검증
  npx tsc --noEmit && npm run lint && npm test
```

### 8.3 완료 조건

항목이 "끝났다"고 보고하기 전 아래를 모두 만족해야 한다.

```
□ npx tsc --noEmit        → exit 0
□ npm run lint            → 0 errors (경고 증가분이 있으면 사유 기록)
□ npm test                → 178 스위트 / 1,499 케이스 이상, 실패 0
□ 해당 항목의 "검증" 절   → 항목별 고유 판정 통과
□ 변경 파일이 §8.1 소유 범위를 벗어나지 않았는가
□ §2 우선순위 표의 상태 열에 완료일 + 커밋 해시를 기록했는가
```

---

## 9. 작업 규칙

### 9.1 커밋

이 저장소는 PR 없이 `main` 직 push 이며, commitlint + release-please 가 커밋 타입으로 CHANGELOG·버전을 만든다. **항목당 커밋 1개**로 묶어 항목 단위 `git revert` 가 가능하게 한다.

| 항목 | 커밋 타입 | 비고                                             |
| ---- | --------- | ------------------------------------------------ |
| §3   | `ci:`     | CHANGELOG 에 기능으로 잡히지 않음                |
| §4   | `test:`   | 동일                                             |
| §5   | `docs:`   | 죽은 코드 삭제가 포함되나 사용자 영향 0 이라 docs 로 묶는다 |
| §6   | `refactor:` | 동작 변경 없음                                  |

### 9.2 진행 기록

항목 완료 시 **§2 우선순위 표의 상태 열**에 `✅ 2026-08-XX (커밋해시)` 를 적는다. 중단 후 재개 시 이 표가 유일한 진행 기록이다 — §1 기준선 수치는 §3·§5 를 해도 변하지 않으므로 진행 여부를 알 수 없다.

### 9.3 롤백

각 항목은 커밋 1개이므로 `git revert <해시>` 로 되돌린다. 시범운용 중 배포된 뒤 문제가 발견되면 revert 후 `deploy.yml` 을 `workflow_dispatch` 로 수동 실행한다.

### 9.4 이 문서의 폐기

§3~§6 이 모두 완료되면 이 문서를 `docs/archive/` 로 이동하고 `docs/index.md` 에서 행을 제거한다. §7(재작업 금지 기록)만은 `docs/14` 로 흡수시킨 뒤 폐기한다 — 그 내용이 사라지면 완료된 코드 분할을 또 하게 된다.

---

## 10. 명시적 범위 밖

아래는 **의도적으로 하지 않는다.** 나중에 "왜 안 했지?"를 반복하지 않기 위해 사유와 함께 기록한다.

| 하지 않는 것                              | 사유                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 2,000줄 컴포넌트 선제 분할                | 시범운용 중 회귀 위험이 이득보다 큼. §5 로 "더 커지는 것"만 막는다                                     |
| App Router 서버 컴포넌트 전환             | 417 tsx 중 301개가 `"use client"`. 전환 비용이 크고, 인증 뒤 대시보드형 앱이라 SSR 이득이 제한적       |
| i18n 라이브러리 도입 (next-intl 등)       | 오버엔지니어링. 인라인 `t({ko,en})` 은 키 누락 런타임 오류가 없다는 실질 장점이 있음. §6 은 중복만 제거 |
| ESLint 경고 18건 정리 + `--max-warnings 0`| P0 를 즉시 적용 가능하게 두는 것이 우선. 기능 영향 없음                                                |
| 서비스 파일 `-service` 접미사 일괄 rename | 31개 파일 rename 대비 이득 없음. §5 에서 문서를 코드에 맞추는 쪽으로 정정                              |
| `noUncheckedIndexedAccess` 등 strict 강화 | 인덱싱 많은 도메인(타임라인·좌석)에서 실익은 있으나 기존 코드 전반에 에러가 쏟아짐. 별도 과제          |
| dev API 프록시 prod 빌드 배제             | `DEV_API_PROXY` 미설정 시 404 라 실피해 없음. 기본 타깃 dev 전환(2026-08-10)으로 사고 재발 차단됨      |

---

## 11. 착수 전 체크리스트

다른 세션이 코드를 변경하고 있을 수 있으므로, **착수 시점에 아래를 먼저 확인**한다.

```
□ git status 가 깨끗한가 (미커밋 변경이 섞이면 검증 결과를 신뢰할 수 없다)
□ §1 기준선 수치가 여전히 유효한가
    npx tsc --noEmit ; npm run lint ; npm test
    → 이미 실패하고 있다면 본 작업 이전의 문제다. 먼저 원인을 분리할 것
□ 착수할 항목의 소유 파일(§8.1)이 다른 작업자에게 점유되어 있지 않은가
□ 성능 관련 작업을 하려는 것이라면 — §7 을 읽었는가 (완료된 작업 재실행 방지)
```
