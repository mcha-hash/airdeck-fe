---
effort: high
disable-model-invocation: true
---

# 백엔드 API 싱크 Command

백엔드 Swagger API의 최신 변경을 FE 타입·코드·계약 문서에 반영한다.

### 작업 내용

1. **타입 재생성**
   - `npm run gen:api` 실행 (내부적으로 `openapi-typescript https://airdeck-be.across-system.kr/api-docs -o src/types/api.ts`).
   - 실행 실패(BE 서버 접근 불가 등) 시 원인 보고 후 중단.

2. **변경 분석**
   - `git diff src/types/api.ts` 로 추가/삭제/수정된 항목 추출:
     - 신규·폐기 엔드포인트 (`paths`)
     - 수정된 DTO 스키마 (필드 추가/제거/타입 변경/enum 값 변경)
   - 변경이 없으면 "No changes" 보고 후 종료.
   - 변경 규모가 크면(파일 N개 이상 영향 예상) 먼저 **요약 리포트**만 출력하고 사용자 승인 후 다음 단계 진행.

3. **FE 코드 반영**
   - `npx tsc --noEmit` 로 타입 에러 위치 식별.
   - 에러 발생 파일 중 다음 범위를 자동 수정:
     - `src/services/**/*.ts`
     - `src/components/**/*.tsx`
     - `src/app/**/*.tsx`
     - `src/**/__test__/*.test.ts(x)` (경로·목업 갱신)
   - `npm run lint` · `npm test` 통과까지 반복.

4. **계약 문서 업데이트** (해당되는 경우만)
   - `@docs/6-erd.md` — DTO 필드/enum 변경이 ERD 스키마에 해당하면 §3.x, §5.2 갱신.
   - `@docs/7-execution-plan.md` — 완료된 Phase 체크박스 토글만 (서술문은 건드리지 않음).
   - **위 2개 외 나머지 docs(1, 2, 3, 4, 8, 9, 10, 12 등)는 절대 수정하지 않는다** — 프로젝트 docs 정책(스키마 flux 중에는 계약 문서만 동기화).

5. **보고**
   - 변경 요약: 추가/삭제/수정 엔드포인트 수, 수정한 FE 파일 목록, 업데이트한 문서 목록.
   - 타입 체크·린트·테스트 최종 결과.
   - 사람 판단이 필요한 항목(의미 변경으로 보이는 필드 rename, 의도 불명확한 breaking change 등)은 별도 섹션으로 플래그.

### 주의

- `src/types/api.ts` 는 자동 생성 파일이다. 직접 수정 금지 (파일 헤더에 명시됨).
- `.env`, 인증 토큰 등 민감 정보가 응답 예시에 노출돼 있으면 커밋 전 경고.
- 마이그레이션 규모가 커서 한 번에 처리하기 어려우면 사용자에게 보고 후 분할 진행 제안.
