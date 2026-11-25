# 스타일 가이드 기반 UI 작업 Command

UI 관련 작업(기능 추가·버그 수정·리팩토링·리뷰)을 적절한 서브에이전트에 위임한다.
스타일 가이드와 프로젝트 구조 문서를 컨텍스트로 함께 전달.

## ARGUMENTS

`$ARGUMENTS` — 작업 설명을 자유 텍스트로 입력. 파일 경로(`@src/...`) 포함 가능.

예시:

- `/ui-task 대시보드 today flights 에 today 버튼 추가`
- `/ui-task @src/components/schedule/schedule-detail-panel.tsx crew 삭제 버그 수정`
- `/ui-task kpi row UI 검토`

## 작업 흐름

### 1. 작업 성격 분류 + 에이전트 선택

`$ARGUMENTS` 를 읽고 다음 매핑으로 위임 대상 결정:

| 성격                                               | 위임 에이전트                                    |
| -------------------------------------------------- | ------------------------------------------------ |
| 신규 컴포넌트·기능·라우트·폼·페이지 추가           | `frontend-developer`                             |
| 기존 코드 리팩토링·중복 제거·구조 정리·테스트 회복 | `refactoring-specialist`                         |
| 디자인 시안·인터랙션 패턴·접근성·디자인 시스템     | `ui-designer`                                    |
| 코드/UI 리뷰만 (read-only, 수정 금지)              | `frontend-developer` 에 "검토만, 수정 금지" 명시 |

성격이 모호하면(`/ui-task 대시보드 개선` 류) 위임 전에 구체화 질문 1~2개로 압축.

### 2. 컨텍스트 인계 — 에이전트 프롬프트에 다음 문서 참조 강제

- **`@docs/9-style-guide.md`** (필수) — 색상(OKLCH)·타이포·간격·§7 컴포넌트 패턴·§9 상호작용
- **`@docs/4-project-structure.md`** §4.4 공통 컴포넌트(PageHeader·StatusBadge·ConfirmDialog·DataTable), §4.5 확장 UI(`ui/custom/`)

### 3. 반례 (스타일 가이드 위반 금지) — 에이전트 프롬프트에 명시 전달

- ❌ 네이티브 `<input type="date">` / `<input type="time">` (§7 — `DatePickerHybrid` / `TimePickerHybrid` 사용)
- ❌ hex 코드·raw tailwind 색상(`bg-blue-500` 등). 배지 한정 raw 색상 허용은 §3 참조
- ❌ `PageHeader` / `StatusBadge` / `ConfirmationModal` / `DatePickerHybrid` / `TimePickerHybrid` 자체 재구현
- ❌ footer 없는 편집 폼, `ScrollArea` 없는 긴 콘텐츠
- ❌ `TooltipProvider` 추가 wrap (Tooltip 컴포넌트 내장)
- ❌ 좌측 컬러 바 디자인 (사용자 메모리 — 배지/보더/틴트 사용)

### 4. i18n 적용

새 라벨·메시지·툴팁은 `src/locales/{ko,en,ja}.ts` 세 파일에 같은 키로 추가하고 코드에서는 `useLanguage()` 의 `t("키")` 로만 참조 (docs/4-project-structure.md §15).

### 5. 검증 — 에이전트 작업 후

- `npx tsc --noEmit` — 0 error
- `npm run lint` — 0 error / 0 warning
- `npx jest --silent` — 기존 통과 수 유지 (현재 227)

세 검증 모두 통과 시 보고. 실패 시 원인 분석 + 수정 후 재검증.

### 6. 보고

- 수정/추가한 파일 목록 + 라인 수
- 검증 결과 (수치)
- 임의 변경(plan 외) 있으면 명시
- 사람 판단이 필요한 잔여 항목

## 주의

- **UI 구조·네비게이션 변경은 사람 판단 필수** — 자동 실행 전 승인 단계 거친다.
- **기존 컨벤션 유지** — 동일 도메인 컴포넌트(예: `setting/users`, `resource/fleet`) 를 먼저 열어 라우트·레이아웃·헤더·footer 패턴 답습.
- **오버엔지니어링 금지** — 한 줄 수정으로 끝날 일을 helper/추상화로 부풀리지 말 것.
- **검토(read-only) 모드** 일 땐 에이전트에 "코드 수정 금지, 발견 사항만 카테고리·심각도별 보고" 를 굵게 명시.
- 가능한 전문에이전트를 활용한다.
