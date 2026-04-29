# UI 반영 Command

`/sync-api` 이후, BE 신규 능력(엔드포인트·DTO 필드·enum 값)을 **실제 화면에 반영**한다. 타입·코드 정비가 아닌 **기능·UX 구현**이 목적.

### 전제
- `/sync-api`가 먼저 완료되어 타입 에러 0, 테스트 통과 상태.
- 실행 시점의 기준: **최근 sync-api 커밋** 또는 `git log --since="2 days ago"` 에서 마지막 `gen:api` 반영분.

### 작업 내용

1. **최근 변경 식별**
   - `git log --oneline -10` 및 `git show HEAD -- src/types/api.ts` 로 최근 sync-api 반영 내용 추출.
   - 다음 4종으로 분류:
     - ➕ **신규 엔드포인트** (`paths`에 추가된 것)
     - ✏️ **DTO 필드 변화** (추가/rename/enum 값 증감)
     - 🔄 **DTO 필드 rename/제거** (같은 DTO 인터페이스 블록 안에 `+ newName` 과 `- oldName` 이 동시에 등장 → rename 후보. 의미는 같지만 키 이름이 바뀐 경우.)
     - ➖ **폐기 엔드포인트** (UI에 dead reference 남아있는지)
   - @docs/04-backend-todo.md 완료 섹션에서 최근 🟢 반영 항목도 참조.

2. **UI 갭 분석**
   - 각 변경에 대해 소비처 확인:
     - 신규 엔드포인트 → 이 데이터를 보여줄 페이지/탭이 있는가? 없다면 신설 제안.
     - 신규 응답 필드 → 기존 리스트/상세/카드 컴포넌트에 노출이 필요한가?
     - 신규 요청 필드 → 기존 생성/수정 폼에 입력 필드 추가 필요?
     - 폐기 엔드포인트 → 아직 남은 dead UI 요소 정리.
     - **필드 rename/제거 → 옛 필드명 참조 잔존 grep**: `src/components/**`, `src/services/**` 에서 옛 키 이름을 검색. 옵셔널 필드라 TS strict 가 못 잡으면 런타임 silent fail 이 되므로 다음 패턴은 P0:
       - 옵셔널 가드 뒤 사용: `obj.oldField && handler(obj.oldField)` (가드가 항상 false → 클릭이 무동작)
       - fallback chain: `a.oldField ?? b.oldField ?? ...`
       - 핸들러 인자로 전달: `onClick={() => handler(c.oldField)}`
   - 분석 결과를 **P0/P1/P2** 우선순위 리포트로 출력:
     - P0 (필수): BE에 있는데 UI에 없음 (기능 누락) **또는 BE 가 더 이상 내려주지 않는 필드를 UI 가 silent 하게 참조 중 (런타임 무동작)**
     - P1 (권장): 새 필드 노출로 UX 개선 (예: `isDeletable` → 삭제 버튼 사전 disable)
     - P2 (선택): 삭제된 API의 잔존 UI 정리

3. **사용자 승인 대기**
   - 분석 리포트를 먼저 출력하고 **진행 여부와 우선순위 범위(P0만/P0+P1/전부)를 확인**.
   - 범위가 크면 항목 단위로 분할 진행 제안.

4. **구현**
   - 승인된 항목별로:
     - 신규 페이지/탭: `src/app/(main)/...` 라우트 + `src/components/.../*.tsx` 컴포넌트 생성.
     - 필드 노출: 기존 리스트/상세/카드 컴포넌트에 UI 요소 추가.
     - 폼 입력: 기존 생성/수정 폼에 input/select/checkbox 추가 + validation.
     - 네비게이션: 신규 페이지는 사이드바(@src/components/layout/) 링크 동시 반영.

   - **🚨 스타일 가이드 필수 준수 — 구현 시작 전 반드시 읽어야 할 문서:**
     - **@docs/9-style-guide.md** — 색상(OKLCH)·타이포그래피·간격·컴포넌트 패턴·카드 스타일·상호작용 패턴 전 범위. **특히 §7(컴포넌트 스타일 패턴), §8(레이아웃 패턴)을 먼저 숙지할 것.**
     - **@docs/8-wireframe.md** — §1 전체 레이아웃, §2 공통 패턴(List-Detail, Card 뷰, DetailPanel 폼 구조), 해당 도메인 페이지별 와이어프레임.
     - **@docs/4-project-structure.md** §4.4 공통 컴포넌트(PageHeader·StatusBadge·ConfirmDialog·DataTable), §4.5 확장 UI(`ui/custom/`의 DatePickerHybrid·TimePickerHybrid), §13 Status 배지 규칙.

   - **구현 전 체크리스트 (매번 확인)**:
     1. ☐ 해당 도메인의 **기존 페이지/컴포넌트를 최소 1개 이상 열어 패턴 확인** — 라우트·레이아웃·폼·스크롤·버튼 배치·헤더 스타일 답습. 예: `setting/*` 신규 페이지는 `setting/users`, `setting/roles` 구조를, 단일 폼 페이지는 `setting/system/system-settings-form.tsx`의 scroll+footer 구조를 따른다.
     2. ☐ 날짜/시간 입력은 `DatePickerHybrid`/`TimePickerHybrid`만 사용 (네이티브 `<input type="date/time">` 금지).
     3. ☐ 페이지 제목은 **PageHeader** 또는 동일 패턴의 sticky 헤더 사용 (§9.3 Users 페이지, §9.2 Roles 페이지처럼).
     4. ☐ 단일-폼 페이지라도 최소 `flex flex-col h-full` + `ScrollArea flex-1` + `border-t` footer 구조 유지 — 스크롤 동작 확인 필수.
     5. ☐ 카드 섹션은 `rounded-xl` (또는 `rounded-lg`) + `border` + `bg-card` + `p-4`/`p-6`, 제목은 `text-sm font-semibold` 또는 `text-base font-bold`.
     6. ☐ 색상은 `bg-primary`·`bg-muted/40`·`text-muted-foreground` 등 **시맨틱 토큰** 사용 — hex 코드·임의의 tailwind 색상(`bg-blue-500` 등) 직접 사용 금지 (배지 제외, §3 참조).
     7. ☐ 토스트는 `sonner`의 `toast.*` 기본 + 필요 시 `persistentToast` (`@/lib/toast`). 4-project-structure §12 참조.
     8. ☐ 버튼 사이즈는 `size="sm"` (h-8) 또는 기본(h-9) — 높이 혼재 금지.
     9. ☐ `cn()` 유틸리티 필수 사용 (조건부 클래스).
     10. ☐ 핸들러 인자로 전달되는 객체 필드가 **현재 BE 응답 타입에 실제로 존재**하는지 확인 — 옵셔널 가드(`x && f(x)`) 뒤일수록 silent fail 위험. (같은 의미가 다른 키 이름으로 옮겨졌을 수 있으므로 `src/types/api.ts` 의 해당 DTO 정의를 직접 열어 대조.)

   - **반례(하지 말 것)**:
     - 순수 `<div>`에 raw padding/margin 으로 섹션 구성 (Card 또는 rounded 컨테이너 사용)
     - `<h1>`/`<h2>` 에 임의 크기 클래스 (§4 타이포그래피 체계 위반)
     - Footer 없는 편집 폼 (Save 버튼이 리스트와 섞여버림)
     - `ScrollArea` 없이 긴 콘텐츠 (뷰포트 초과 시 스크롤 불가)
     - 동일 기능의 기존 컴포넌트(`DatePickerHybrid`, `StatusBadge`, `PageHeader`, `ConfirmationModal`, `PromptDialog`)를 재사용하지 않고 자체 구현

5. **검증**
   - `npx tsc --noEmit`, `npm run lint`, `npm test` 통과.
   - 기존 테스트 스위트(33개) 보존 + 신규 컴포넌트에 테스트 추가 (커버리지 80% 기준, Jest + RTL).

6. **문서 후속**
   - 신규 페이지 추가 시 `@docs/02-execution-plan.md` 변경 이력에 버전 bump 및 Phase 체크박스 반영.
   - 신규 요청 항목이 생기면 `@docs/04-backend-todo.md`에 등록.

7. **보고**
   - 반영 항목 목록, 신규 파일, 추가된 테스트 수, lint/test 결과.
   - 사람 판단이 필요한 잔여 항목은 별도 섹션으로 플래그.

### 주의

- **UI 구조·네비게이션 변경은 사람 판단 필수**. 자동 실행 전 반드시 승인 단계 거친다.
- 기존 UX 컨벤션(탭 구조, 패널 배치, 상태 배지 스타일)을 **깨지 말 것**. 동일 도메인 컴포넌트를 먼저 읽고 패턴 답습.
- 새 페이지는 최소 3곳 동시 반영: 라우트 파일 / 컴포넌트 파일 / 사이드바 링크.
- **대규모 변경 시**: 먼저 요약만 출력하고 사용자 승인 후 분할 진행.
- 타입 에러가 남아있으면 먼저 `/sync-api` 를 실행하라고 안내 후 중단.
