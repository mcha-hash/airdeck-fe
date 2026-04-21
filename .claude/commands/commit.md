# 커밋 & Push Command

현재 작업 중인 변경사항을 커밋하고 원격 저장소에 푸시한다.

### 작업 내용

- `git status`, `git diff`, `git log` 를 병렬로 실행해 현재 변경 내용과 최근 커밋 메시지 스타일을 파악한다.
- 변경 성격(feat / fix / refactor / docs / chore 등)을 분석해 이 저장소의 기존 커밋 메시지 스타일에 맞는 간결한 한국어 메시지를 작성한다.
- 민감 파일(.env, credentials, 인증서 등)이 포함될 가능성이 있으면 사용자에게 경고하고 중단한다.
- 관련 파일만 선택적으로 `git add` 한 뒤 `git commit` 한다. (`git add -A` 는 지양)
- `git push` 로 현재 브랜치를 원격에 푸시한다.
- 커밋 해시, 변경 파일 수, push 결과를 간결하게 보고한다.
