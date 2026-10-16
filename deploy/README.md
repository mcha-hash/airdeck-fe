# AirDeck FE — EC2 자동 배포 (self-hosted runner + Podman)

**dev·ops 두 환경**으로 운영한다. 커맨드 2개가 환경 2개에 1:1 대응한다.

| 커맨드 | 트리거 | 대상 | 빈도 |
| --- | --- | --- | --- |
| `/commit` | `main` push | **dev** 박스 | 매번, 자동 |
| `/release` | 릴리스 PR 머지 | **ops** 박스 | 한 번씩, 확인 후 |

운영에 나가는 경로는 `/release` **하나뿐**이다. 평상시 push 는 dev 에만 반영되므로 자주 올려도 된다.

## 두 박스 구성

| 항목 | **ops (운영)** | **dev (개발)** |
| --- | --- | --- |
| 공개 URL | `airdeck.across-system.kr` | `dev-airdeck.across-system.kr` |
| 호스트명 | `ip-172-31-50-207` | `ip-172-31-58-240` |
| origin IP | `52.78.171.71` | `43.201.187.104` |
| 러너 이름 / 레이블 | `ip-172-31-50-207` / `ops` | `airdeck-dev` / `dev` |
| 이미지 태그 | `:latest` | `:dev` |

구성은 **완전히 동일**하다. 풀스택이 한 서버에 있고, **nginx 가 443(TLS)을 종단**해 경로별로 프록시한다:

```
인터넷 → nginx :443 (self-signed /etc/nginx/ssl/airdeck.crt, server_name _)
          ├─ /keycloak       → 127.0.0.1:9099  (Keycloak)
          ├─ /api, /swagger… → 127.0.0.1:8093  (Backend, HTTPS)
          └─ /  (그 외 전부) → 127.0.0.1:3000  (이 FE ← 우리가 배포)
```

FE 와 API 가 **같은 출처**라 CORS·터널이 필요 없다. 그리고 FE 는 접속한 origin 을 그대로 API base 로
쓰기 때문에(아래 참조), **이 그림 한 장이 두 환경 모두를 설명한다.**

**self-hosted runner** 라 인바운드 SSH·SSH 키·보안그룹 22번 개방이 **전혀 필요 없다** (러너가 EC2 에서
아웃바운드로 작업을 받아 로컬에서 podman 실행).

## API base 에 도메인을 박지 않는다 — 중요

`NEXT_PUBLIC_API_BASE_URL` 은 **빌드타임에 주입하지 않는다.** 미설정 시 `getBaseUrl()`
(`src/lib/api/base-url.ts`)이 `window.location.origin` 으로 폴백한다.

이유는 **dev·ops 가 같은 이미지를 써야 하기 때문**이다. 도메인을 번들에 인라인하면 환경마다 별도
빌드가 되어 서로 다른 아티팩트가 되고, ops 승격이 "재태깅" 이 아니라 "별도 빌드" 가 되어버린다.

> **"dev 검증 후 ops 승격" 의 정확한 의미:** 릴리스 머지 커밋의 빌드는 `:dev`(dev)와 `:latest`(ops)에
> **동시에** 걸린다 — 순차 승격이 아니라 **동일 아티팩트를 양쪽이 공유**하는 구조다. 검증이 선행되는
> 것은 그 앞의 기능 커밋들(`/commit` → dev 배포)이고, 릴리스 머지 커밋이 더하는 것은 버전 숫자뿐이다.
> 따라서 이 전제는 **기능 커밋이 먼저 `/commit` 으로 dev 에 나가 있어야** 성립한다.
실제로 2026-07-24 에는 이 문제 때문에 **번들 문자열을 수동 치환한 이미지**를 dev 박스에서 따로
만들어 쓰고 있었다 (2026-08-10 폐기).

부수 효과로 **도메인을 바꿔도 재빌드가 필요 없다** — A레코드만 교체하면 된다.

> **전제:** FE·BE 가 nginx 뒤 같은 출처여야 한다. BE 를 별도 도메인으로 분리하면 이 전제가 깨지므로
> 그때는 build-arg 주입을 되살려야 한다.

---

## 1회 수동 절차

### 1. EC2 — self-hosted runner 설치

리포 → **Settings → Actions → Runners → New self-hosted runner → Linux / X64** 에서 다운로드 URL 과
토큰을 얻어, **해당 박스에서 `kim.jungh` 계정으로** 실행한다 (토큰은 1시간 후 만료).

```bash
sudo -iu kim.jungh
mkdir -p ~/actions-runner && cd ~/actions-runner
curl -o actions-runner.tar.gz -L <UI 에 표시된 다운로드 URL>
tar xzf actions-runner.tar.gz

# ★ 레이블을 반드시 부여한다. <env> 를 dev 또는 ops 로 바꿔 쓴다 — 값을 그대로 복붙하면
#   반대편 박스의 러너 등록을 덮어쓸 수 있다.
./config.sh --url https://github.com/JH2305/AirDeck --token <토큰> \
  --name airdeck-<env> --labels <env> --unattended
```

서비스로 등록(부팅 시 자동 시작, `kim.jungh` 로 실행):
```bash
sudo ./svc.sh install kim.jungh
sudo ./svc.sh start
sudo ./svc.sh status     # active(running) 확인
```

> **⚠️ 레이블은 선택이 아니라 필수다.** self-hosted 러너는 **모두** `self-hosted` 레이블을 자동으로
> 갖는다. 따라서 레이블 없이 `runs-on: self-hosted` 로 두면 두 박스 중 **아무 곳이나** 잡힌다.
> `deploy.yml` 은 `[self-hosted, dev]`, `release-please.yml` 의 `deploy-ops` 는 `[self-hosted, ops]` 를
> 요구한다. 레이블이 없으면 해당 잡이 러너를 못 찾아 **무한 대기**한다.
>
> 등록 확인: `gh api repos/JH2305/AirDeck/actions/runners --jq '.runners[] | {name, status, labels: [.labels[].name]}'`

> **박스를 스냅샷으로 복제했다면:** `~/actions-runner/.runner` 에 **원본 박스의 러너 등록 정보가 그대로
> 복사**된다. 이 상태로는 재등록이 막히고(`already configured`), 무엇보다 **`./config.sh remove` 를
> 실행하면 GitHub 에서 원본(ops) 러너 등록이 삭제된다.** 반드시 로컬 파일만 지운다:
> ```bash
> cd ~/actions-runner && sudo ./svc.sh uninstall
> rm -f .runner .credentials .credentials_rsaparams .runner_migrated
> sudo rm -f /etc/systemd/system/actions.runner.*.service && sudo systemctl daemon-reload
> ```

### 2. Podman 사전 조건

- rootless Podman uid/gid 매핑 정상 (`/etc/passwd` 기본 그룹 = `airdeck`, `podman system migrate` 완료).
- 재부팅 생존: `loginctl enable-linger kim.jungh` + `systemctl --user enable podman-restart.service`.
  - linger 가 켜져 있어야 러너 서비스 컨텍스트에서 `/run/user/<uid>` 가 존재해 rootless podman 이 동작한다.
  - 확인: `loginctl show-user kim.jungh | grep Linger` → `Linger=yes`

### 2-1. 컨테이너 = systemd user 서비스 (`airdeck-fe.service`) — 필수

컨테이너를 CI 잡이 `podman run --replace` 로 직접 관리하면, 배포가 **실패/취소**될 때 `--replace` 가
기존 컨테이너를 먼저 제거한 뒤 새 컨테이너 생성 전에 중단되어 **컨테이너가 통째로 사라지고 사이트가
다운**된다(2026-07-01 실제 발생: `--health-on-failure` 플래그 오류로 `podman run` exit125 → 증발).
→ 컨테이너를 **systemd user 서비스**로 승격해 CI 잡 수명에서 분리하고, 배포는 서비스 재시작으로만 수행한다.
서비스가 유닛 정의를 영속 보관하고 `Restart=always` 로 자가복구하므로 "증발" 이 원천 차단된다.

1회 등록 (박스에서 `kim.jungh` 로, 컨테이너가 떠 있는 상태에서):
```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
# 이 podman 빌드에는 Quadlet 제너레이터가 없어 podman generate systemd 사용(deprecated 지만 동작)
podman generate systemd --new --name --restart-policy=always airdeck-fe \
  > ~/.config/systemd/user/airdeck-fe.service
systemctl --user daemon-reload
systemctl --user enable --now airdeck-fe.service
systemctl --user status airdeck-fe.service   # active (running) 확인
```

> **★ 박스마다 이미지 태그가 다르다.** 유닛의 `ExecStart` 마지막 인자를 환경에 맞게 확인한다 —
> **ops = `ghcr.io/jh2305/airdeck:latest`**, **dev = `ghcr.io/jh2305/airdeck:dev`**.
> 박스를 복제했다면 이 한 줄을 반드시 바꾼다. 안 바꾸면 dev 가 ops 이미지를 띄운다.
> ```bash
> grep -o 'ghcr.io/jh2305/airdeck:[a-z0-9]*' ~/.config/systemd/user/airdeck-fe.service
> ```

생성된 유닛의 사본은 `deploy/airdeck-fe.service` 에 참조/복구용으로 보관(**ops 기준**).
이후 배포는 `podman pull` + `systemctl --user restart airdeck-fe.service` 로 수행한다.

### 3. DNS (Cloudflare)

각 환경의 A레코드를 해당 박스 origin IP 로 등록하고 **Proxied(orange)** 로 둔다. SSL/TLS 모드는
존 전체 설정으로 **Full** (origin 이 self-signed 라 Full strict 면 526).

| 이름 | 타입 | 값 | 프록시 |
| --- | --- | --- | --- |
| `airdeck` | A | `52.78.171.71` | Proxied |
| `dev-airdeck` | A | `43.201.187.104` | Proxied |

> **⚠️ `dev.airdeck` 이 아니라 `dev-airdeck` 이다.** Cloudflare 무료 Universal SSL 은 apex 와
> `*.도메인` **1단계까지만** 커버한다. `dev.airdeck.across-system.kr` 처럼 점이 2개면 인증서 밖이라
> 엣지에서 TLS 에러가 난다(Advanced Certificate Manager 월 $10 또는 Business 플랜 필요).
> 서브시스템이 늘어도 `dev-<앱이름>` 규칙을 유지한다.

nginx 는 `server_name _` (와일드카드)라 도메인 추가 시 **박스 설정 변경이 필요 없다.**

### 4. GitHub Secrets (빌드용 1개)

리포 → Settings → Secrets and variables → Actions:

| Secret | 값 |
| --- | --- |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Mapbox public token |

> `GITHUB_TOKEN` 은 자동 제공 — GHCR push/pull 에 사용.
> `NEXT_PUBLIC_API_BASE_URL` 은 **CI 빌드에 더 이상 주입하지 않는다** (origin 폴백으로 대체, 위 참조).
> Secret 이 남아 있어도 워크플로가 참조하지 않으므로 무해하나 삭제해도 된다.
> **단 변수 자체는 계속 쓰인다** — 로컬 개발(`.env`)에서는 이 값이 최우선이고, `scripts/deploy.sh` 는
> 미설정 시 즉시 종료한다.
> SSH 방식에서 쓰던 `EC2_HOST`/`EC2_USER`/`EC2_SSH_KEY` 도 불필요.

### 5. 첫 배포

- **dev**: `main` 에 push 하거나 Actions 탭에서 `Deploy FE to dev EC2` 수동 실행
- **ops**: 릴리스 PR 머지 (`/release`)

박스에서 상태 확인:
```bash
podman ps
podman logs -f airdeck-fe
```

---

## 비고

- **롤백**: 유닛이 이동 태그(`:latest`/`:dev`)를 물고 있으므로, 로컬에서 그 태그를 이전 `:<SHA>` 에
  다시 붙이고 재시작하면 된다. systemd 관리 체계를 벗어나지 않는 방식이다 —
  `docs/13-cloud-ops-runbook.md` §4.3 참조.
- **`deploy-ops` 가 왜 `release-please.yml` 안에 있나**: GitHub 은 재귀 트리거 방지를 위해
  `GITHUB_TOKEN` 으로 만든 태그·릴리스에 대해 `push: tags` / `release: published` 워크플로를
  **발화시키지 않는다**. 별도 워크플로로 분리하면 영원히 안 돈다.
- **ops 배포는 dev 빌드를 기다린다**: `deploy-ops` 는 같은 커밋의 `:<SHA>` 이미지가 GHCR 에 올라올
  때까지 최대 15분 폴링한 뒤 승격한다. 머지 직후 바로 끝나지 않는 것이 정상이다(실측 ≈5분).
- **포트 바인딩 주의**: rootless `-p` 호스트 포워더(rootlessport)는 CI 작업 종료와 함께 죽어
  호스트:3000 이 끊긴다. 그래서 `--network host -e HOSTNAME=127.0.0.1` 로 loopback 직접
  바인딩(외부 비노출, nginx 만 접근).
- **러너 상태**: 리포 Settings → Actions → Runners 에서 Idle/Active 확인. 오프라인이면
  `sudo ~/actions-runner/svc.sh status`.
- **`scripts/deploy.sh` 는 레거시**: SSH 로 이미지를 밀어넣던 구 방식이며 CI 는 사용하지 않는다.
  이 스크립트는 `--build-arg NEXT_PUBLIC_API_BASE_URL` 을 여전히 주입하므로, 사용하면 도메인이 박힌
  이미지가 만들어져 dev/ops 승격 모델이 깨진다.
