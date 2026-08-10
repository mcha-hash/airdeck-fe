---
effort: medium
disable-model-invocation: true
---

# 릴리스 Command

release-please 가 생성한 릴리스 PR 을 머지해 새 버전을 정식 릴리스한다.

**이 커맨드가 곧 ops(운영) 배포다.** 릴리스 PR 을 머지하면 `release-please.yml` 의 `deploy-ops`
잡이 그 커밋의 `:<sha>` 이미지를 재빌드 없이 `:latest` 로 재태깅해 ops 박스(러너 레이블 `ops`)에
올린다. 평상시 `/commit` 은 dev 에만 나가고, **운영에 나가는 유일한 경로가 여기**이므로 머지 전
확인 절차를 건너뛰지 않는다.

**"dev 검증 후 승격" 의 정확한 의미:** 릴리스 머지 커밋의 빌드는 `:dev`(dev)와 `:latest`(ops)로
**동시에** 나간다 — 순차 승격이 아니라 **동일 아티팩트를 양쪽이 공유**하는 구조다. 검증이 선행되는
것은 그 앞의 기능 커밋들이며(`/commit` → dev 배포), 릴리스 머지 커밋이 더하는 것은 `package.json`·
`CHANGELOG.md`·`.release-please-manifest.json` 의 버전 숫자뿐이라 기능 코드는 dev 에서 확인된 것과
같다. 이 전제는 **기능 커밋이 먼저 `/commit` 으로 dev 에 나가 있어야** 성립한다.

### 작업 내용

- **[선행 가드] 미커밋 변경 확인 — 건너뛰지 않는다.** `git status --porcelain` 으로 로컬 작업 트리를 먼저 본다.
  - 릴리스 대상은 **이미 원격 main 에 푸시된 커밋뿐**이다. 로컬에만 있는 수정은 release-please PR 에 애초에
    포함되지 않으므로 **조용히 누락**된다(릴리스는 성공하고 버전도 오르는데 그 수정만 없는 상태 → 가장 위험한 실패 모드).
  - 미커밋/미푸시 변경이 있으면 **파일 목록을 보여주고 중단 여부를 묻는다**: "이 변경들은 이번 릴리스에
    포함되지 않습니다. `/commit` 을 먼저 실행할까요, 아니면 현재 푸시된 상태로 릴리스할까요?"
  - 무관한 기존 미커밋 파일(다른 작업 WIP)만 있다면 그대로 진행해도 되지만, **판단은 사용자에게 맡긴다.**
  - `git log origin/main..HEAD` 로 **푸시 안 된 로컬 커밋**도 함께 확인한다 — 커밋은 했지만 push 를 안 한 경우도
    동일하게 누락된다.
- `gh pr list --state open` 으로 release-please 가 만든 릴리스 PR(브랜치 `release-please--*`, 제목 `chore(main): release ...`)을 찾는다.
- 열린 릴리스 PR 이 없으면 그 사실을 알리고 중단한다 (릴리스할 변경분이 없거나, main 에 머지 대기 중인 release-please PR 이 아직 안 생긴 상태).
- `gh pr diff <번호>` 로 **제안 버전**과 **CHANGELOG 변경 섹션(새 기능/버그 수정 등)** 을 요약해 사용자에게 보여주고, 이 내용으로 릴리스할지 확인받는다. 이때 **이 머지가 곧 ops 운영 배포임을 명시**한다.
- 확인되면 `gh pr merge <번호> --squash` 로 머지한다. (릴리스 = 운영 배포. 되돌리기 어려운 외부 노출 행위이므로 머지 전 반드시 확인)
- 머지 후 결과를 보고한다:
  - 머지된 PR 번호·버전
  - release-please 가 곧 생성하는 git 태그 `vX.Y.Z` + GitHub Release (잠시 후 Actions 에서 확인 가능)
  - 이어서 `deploy-ops` 잡이 ops EC2 에 배포하며, 완료 후 헤더 버전 칩과 What's New 에 새 버전이 반영됨
- **ops 배포 감시는 백그라운드로 돌려 사용자를 기다리게 하지 않는다.** 머지 결과는 즉시 보고하고,
  `gh run watch <run-id> --exit-status` 를 `run_in_background` 로 띄운다(run-id 는
  `gh run list --workflow release-please.yml --limit 3`). 완료 알림이 오면 성공/실패만 간결히 보고한다.
  - `deploy-ops` 는 같은 커밋의 dev 빌드(`:<sha>` 이미지)를 최대 15분 기다린 뒤 승격한다.
    즉 머지 직후 바로 끝나지 않고 Test → dev 빌드가 끝나야 진행된다 — 정상 동작이다.
  - 실패가 "이미지를 15분 내에 찾지 못했습니다" 면 원인은 ops 가 아니라 **Test 또는 dev 빌드 실패**다.
    `gh run list --workflow deploy.yml` 쪽 로그를 먼저 본다.
- 실패 시 원인을 파악해 안내한다. 특히 "GitHub Actions is not permitted to create or approve pull requests" 류는 레포 설정(Settings → Actions → General → Workflow permissions → "Allow GitHub Actions to create and approve pull requests") 문제이고, PR 권한·브랜치 보호 규칙도 점검한다.

### 참고 (버전 정책)

- 알파 기간: feat·fix 모두 patch 증가(`0.1.1 → 0.1.2 …`). `release-please-config.json` 의 `bump-minor-pre-major` + `bump-patch-for-minor-pre-major` 설정.
  - 이 설정에서 major 가 0 인 동안 minor 는 **BREAKING CHANGE 에만** 오른다. 그래서 feat 이 쌓여도 자동으로는 `0.2.0` 이 나오지 않는다 — 이정표를 버전에 드러내려면 아래 `Release-As` 를 쓴다.
- 마일스톤 점프: 커밋 메시지 푸터에 `Release-As: X.Y.Z` 한 줄을 넣고 push → release-please 가 **열려 있는 릴리스 PR 의 버전을 그 값으로 갈아끼운다**(기존 PR 을 먼저 머지할 필요 없음).
- 단계별 버전 기준:
  - **베타 = `0.9.x`** — 0.x 를 유지해 "아직 운항 서류 정본 아님" 신호를 남긴다 (2026-08-06 베타 배포 시 `0.1.10` → `0.9.0` 으로 점프).
  - **정식 운용 전환 = `1.0.0`** — 실제 go-live 에 아껴둔다. 베타 기간 중에는 쓰지 않는다.
- 버전은 **이 커맨드(릴리스 PR 머지)로만** 올라간다. 일반 push 는 PR 을 갱신만 한다.
