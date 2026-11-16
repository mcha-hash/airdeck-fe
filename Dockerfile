# syntax=docker/dockerfile:1.7

# ---------- deps ----------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# ---------- builder ----------
FROM node:20-alpine AS builder
WORKDIR /app

# NEXT_PUBLIC_* 값은 빌드 시점에 번들에 박히므로 ARG 로 받아 ENV 로 승격 (vite.config.ts 가 읽음)
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=$NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

COPY --from=deps /app/node_modules ./node_modules
COPY . .
# CHANGELOG.md·release-times.json(CI(deploy.yml)가 빌드 컨텍스트에 생성)은 빌드 시 번들에 포함된다.
# 로컬 빌드처럼 release-times.json 이 없으면 빈 맵으로 폴백(vite.config.ts).
RUN npm run build

# ---------- runner ----------
# 정적 파일(dist)만 nginx 로 서빙한다. Node 런타임 없음.
FROM nginx:1.27-alpine AS runner

# 리스닝 주소. 배포 유닛(deploy/airdeck-fe.service)이 `--network host -e HOSTNAME=127.0.0.1` 로
# loopback 에만 바인딩한다. nginx 이미지가 시작 시 templates/*.template 을 envsubst 로 치환.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 3000
