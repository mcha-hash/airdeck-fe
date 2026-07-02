# 커밋 & Push Command

현재 작업 중인 변경사항을 커밋하고 원격 저장소에 푸시한다.

### 작업 내용

- `git status`, `git diff`, `git log` 를 병렬로 실행해 현재 변경 내용과 최근 커밋 메시지 스타일을 파악한다.
- 변경 성격(feat / fix / refactor / docs / chore 등)을 분석해 이 저장소의 기존 커밋 메시지 스타일에 맞는 간결한 한국어 메시지를 작성한다.
- 민감 파일(.env, credentials, 인증서 등)이 포함될 가능성이 있으면 사용자에게 경고하고 중단한다.
- 관련 파일만 선택적으로 `git add` 한 뒤 `git commit` 한다. (`git add -A` 는 지양)
- **push 전 빌드 검증(필수):** `main` push 는 EC2 자동 배포를 트리거하고, 배포는 Docker 안에서 `npm run build`(= 전체 TypeScript 타입 체크)를 돌린다. 코드·설정·모듈 구조 변경이 포함되면 push 전에 로컬에서 **클린 프로덕션 빌드**(`rm -rf .next && npm run build`)로 **타입 체크 단계까지 통과**를 확인한다.
  - `dev` 핫리로드나 부분 `tsc` 는 프로덕션 전용 타입 오류(예: `isolatedModules` "File is not a module", `next/dynamic` RSC 제약, typed routes)를 **놓친다**. 실제로 이걸 안 돌려 배포 빌드가 깨진 사례 있음.
  - 빌드 로그에 `Running TypeScript ...` 다음 `Failed to type check` 가 없고 `Generating static pages (40/40)` 까지 가면 통과. (로컬에 이전 `next dev` 잔여 `.next/dev/types` 가 있으면 stale 타입 오류가 날 수 있으니 `rm -rf .next` 로 시작한다.)
- `git push` 로 현재 브랜치를 원격에 푸시한다.
- 커밋 해시, 변경 파일 수, push 결과를 간결하게 보고한다.
- push 후 배포가 트리거되므로, 가능하면 `gh run watch` 로 **Deploy 워크플로 성공까지 확인**하고 결과를 보고한다.
