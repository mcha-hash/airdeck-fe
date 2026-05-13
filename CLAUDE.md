# 프로젝트 전역 지침

- 모든 대화는 한국어로 진행
- 오버엔지니어링 금지
- 지침에 있는 기능만을 정확하게 구현할 것

# 개발 지침

- docs/2-prd.md의 기술 스택 내용을 참조하여 개발한다.
- docs/4-project-structure.md의 프로젝트 구조 원칙을 적용한다 (테스트 컨벤션 포함).
- UI 관련 작업은 docs/9-style-guide.md 내용을 참조하여 적절한 에이전트를 통해 개발한다.
- 폼 필드 작성·검토 시 **docs/9-style-guide.md §7 "구조화 입력 컴포넌트 규칙"** 표를 반드시 사전 확인한다. BE swagger 가 `string` 으로 직렬화하더라도 필드 *의미*(날짜·시각·enum·마스터 PK 참조·duration)에 맞는 컴포넌트(`DatePickerHybrid`·`TimePickerHybrid`·shadcn `Select`·`SearchableCombobox`)를 의무 적용한다. 자유 텍스트 `<Input>` 은 비구조화 필드(이름·메모 등)에만 허용.
