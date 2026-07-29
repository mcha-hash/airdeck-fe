---
effort: medium
disable-model-invocation: true
---

# 릴리스 Command

release-please 가 생성한 릴리스 PR 을 머지해 새 버전을 정식 릴리스한다.

### 작업 내용

- `gh pr list --state open` 으로 release-please 가 만든 릴리스 PR(브랜치 `release-please--*`, 제목 `chore(main): release ...`)을 찾는다.
- 열린 릴리스 PR 이 없으면 그 사실을 알리고 중단한다 (릴리스할 변경분이 없거나, main 에 머지 대기 중인 release-please PR 이 아직 안 생긴 상태).
- `gh pr diff <번호>` 로 **제안 버전**과 **CHANGELOG 변경 섹션(새 기능/버그 수정 등)** 을 요약해 사용자에게 보여주고, 이 내용으로 릴리스할지 확인받는다.
- 확인되면 `gh pr merge <번호> --squash` 로 머지한다. (릴리스는 되돌리기 어려운 외부 노출 행위이므로 머지 전 반드시 확인)
- 머지 후 결과를 보고한다:
  - 머지된 PR 번호·버전
  - release-please 가 곧 생성하는 git 태그 `vX.Y.Z` + GitHub Release (잠시 후 Actions 에서 확인 가능)
  - `deploy.yml` 이 재빌드/재배포되며, 배포 완료 후 헤더 버전 칩과 What's New 에 새 버전이 반영됨
- 실패 시 원인을 파악해 안내한다. 특히 "GitHub Actions is not permitted to create or approve pull requests" 류는 레포 설정(Settings → Actions → General → Workflow permissions → "Allow GitHub Actions to create and approve pull requests") 문제이고, PR 권한·브랜치 보호 규칙도 점검한다.

### 참고 (버전 정책)

- 알파 기간: feat·fix 모두 patch 증가(`0.1.1 → 0.1.2 …`). `release-please-config.json` 의 `bump-minor-pre-major` + `bump-patch-for-minor-pre-major` 설정.
- 베타 전환 시 1.0.0 으로 점프하려면 커밋 메시지 푸터에 `Release-As: 1.0.0` 한 줄을 넣고 push → release-please 가 다음 릴리스 PR 을 1.0.0 으로 만든다.
- 버전은 **이 커맨드(릴리스 PR 머지)로만** 올라간다. 일반 push 는 PR 을 갱신만 한다.
