---
effort: medium
disable-model-invocation: true
---

# 커밋 & Push Command

현재 작업 중인 변경사항을 커밋하고 원격 저장소에 푸시한다.

**배포 대상은 dev EC2 다.** main push → Test → `deploy.yml` → dev 박스(러너 레이블 `dev`).
운영(ops) 반영은 이 커맨드로 일어나지 않는다 — `/release` 가 담당한다. 즉 여기서는 마음 편히
자주 푸시해도 되고, 운영에 나가는 시점은 릴리스로만 통제된다.

### 작업 내용

- `git status`, `git diff`, `git log` 를 병렬로 실행해 현재 변경 내용과 최근 커밋 메시지 스타일을 파악한다.
- 변경 성격(feat / fix / refactor / docs / chore 등)을 분석해 이 저장소의 기존 커밋 메시지 스타일에 맞는 간결한 한국어 메시지를 작성한다.
- 민감 파일(.env, credentials, 인증서 등)이 포함될 가능성이 있으면 사용자에게 경고하고 중단한다.
- 관련 파일만 선택적으로 `git add` 한 뒤 `git commit` 한다. (`git add -A` 는 지양)
- **push 전 빌드 검증(필수):** `main` push 는 dev EC2 자동 배포를 트리거하고, 배포는 Docker 안에서 `npm run build`(= 전체 TypeScript 타입 체크)를 돌린다. 코드·설정·모듈 구조 변경이 포함되면 push 전에 로컬에서 **클린 프로덕션 빌드**로 **타입 체크 단계까지 통과**를 확인한다.
  - `dev` 핫리로드나 부분 `tsc` 는 프로덕션 전용 타입 오류(예: `isolatedModules` "File is not a module", `next/dynamic` RSC 제약, typed routes)를 **놓친다**. 실제로 이걸 안 돌려 배포 빌드가 깨진 사례 있음.
  - **먼저 dev 서버 실행 여부 확인**: `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000` (200/307 이면 켜짐). dev 서버는 `.next` 를 물고 돌기 때문에, 그 위에서 `rm -rf .next && npm run build` 를 하면 **실행 중 dev 서버가 build-manifest 소실로 깨진다(사고 이력)**.
  - **dev 미실행**: `rm -rf .next && npm run build` (기본 방식). 로컬에 이전 `next dev` 잔여 `.next/dev/types` stale 타입 오류 방지를 위해 `rm -rf .next` 로 시작.
  - **dev 실행 중(끄지 말 것)**: 격리 산출 디렉터리로 빌드해 dev 의 `.next` 를 건드리지 않는다 —
    `rm -rf .next-verify && BUILD_DIST_DIR=.next-verify npm run build` (검증 후 `rm -rf .next-verify`). `next.config.ts` 의 `distDir: process.env.BUILD_DIST_DIR ?? ".next"` 가 이를 지원(기본값은 `.next` 라 dev·배포 무영향). 같은 폴더라 `node_modules`·`.env*` 공유 → 추가 설치·복사 불필요. **사용자 dev 서버를 임의로 중지하지 않는다.**
    - 주의: Next 는 빌드 시 `tsconfig.json` 의 `include` 를 산출 dir 기준으로 재작성하므로, 커스텀 distDir 빌드 후 `tsconfig.json` 에 `.next-verify/types` 항목이 덧붙는다. 검증 후 **`git checkout -- tsconfig.json` 으로 원복**한다(커밋에 섞이지 않게).
  - 빌드 로그에 `Running TypeScript ...` 다음 `Failed to type check` 가 없고 `Generating static pages (40/40)` 까지 가면 통과.
- `git push` 로 현재 브랜치를 원격에 푸시한다.
- 커밋 해시, 변경 파일 수, push 결과를 간결하게 보고한다.
- push 후 dev 배포가 트리거되므로 Deploy 워크플로 성공 여부를 확인하되, **감시는 백그라운드로 돌려 사용자를 기다리게 하지 않는다.**
  - `gh run watch <run-id> --exit-status` 를 **백그라운드(run_in_background)** 로 실행한다. 커밋 해시·변경 파일 수·push 결과는 감시 완료를 기다리지 말고 **즉시** 보고한다.
  - run-id 는 push 직후 `gh run list --branch <branch> --limit 3` 으로 얻는다(방금 커밋 메시지와 매칭되는 in_progress 항목).
  - 배포 워크플로가 끝나면 백그라운드 태스크 완료 알림이 오므로, 그때 **성공/실패 결과만 별도로 간결히 보고**한다. 실패 시 로그 tail 로 원인을 덧붙인다.
