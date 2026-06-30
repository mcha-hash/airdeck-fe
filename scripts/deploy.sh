#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env.deploy ]; then
  echo "[ERR] .env.deploy 파일이 없습니다. .env.deploy.example 을 복사해 값을 채워주세요." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env.deploy
set +a

: "${DEPLOY_HOST:?DEPLOY_HOST 미설정}"
: "${DEPLOY_USER:?DEPLOY_USER 미설정}"
: "${NEXT_PUBLIC_API_BASE_URL:?NEXT_PUBLIC_API_BASE_URL 미설정}"
: "${NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN:?NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN 미설정}"

IMAGE="airdeck-fe:latest"
TAR="/tmp/airdeck-fe.tar"
REMOTE_TAR="/tmp/airdeck-fe.tar"
HOST_PORT="${HOST_PORT:-3000}"
CONTAINER_PORT=3000
CONTAINER_NAME="${CONTAINER_NAME:-airdeck-fe}"

echo "[1/4] 이미지 빌드 ($IMAGE)"
podman build \
  --build-arg NEXT_PUBLIC_API_BASE_URL="$NEXT_PUBLIC_API_BASE_URL" \
  --build-arg NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN="$NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN" \
  --build-arg NEXT_PUBLIC_GIT_SHA="$(git rev-parse --short HEAD)" \
  -t "$IMAGE" .

echo "[2/4] tar 아카이브 생성 ($TAR)"
podman save -o "$TAR" "$IMAGE"

echo "[3/4] 서버 전송 ${DEPLOY_USER}@${DEPLOY_HOST}:${REMOTE_TAR}"
scp "$TAR" "${DEPLOY_USER}@${DEPLOY_HOST}:${REMOTE_TAR}"

echo "[4/4] 원격 로드 및 컨테이너 재기동"
ssh "${DEPLOY_USER}@${DEPLOY_HOST}" bash -s <<REMOTE
set -euo pipefail
podman load -i ${REMOTE_TAR}
podman rm -f ${CONTAINER_NAME} >/dev/null 2>&1 || true
podman run -d \
  --name ${CONTAINER_NAME} \
  --restart=always \
  -p ${HOST_PORT}:${CONTAINER_PORT} \
  ${IMAGE}
rm -f ${REMOTE_TAR}
podman ps --filter name=${CONTAINER_NAME}
REMOTE

rm -f "$TAR"
echo "[OK] 배포 완료: http://${DEPLOY_HOST}:${HOST_PORT}"
