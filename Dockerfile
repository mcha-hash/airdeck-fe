# syntax=docker/dockerfile:1.7

# ---------- deps ----------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# ---------- builder ----------
FROM node:20-alpine AS builder
WORKDIR /app

# NEXT_PUBLIC_* 값은 빌드 시점에 번들에 박히므로 ARG 로 받아 ENV 로 승격
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=$NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
# release-times.json: CI(deploy.yml)가 빌드 컨텍스트에 생성. 로컬 빌드 등 없을 때를 대비해
# 빈 맵으로 폴백 보장(런타임 read 실패 방지 + runner COPY 가 항상 성공하도록).
RUN test -f release-times.json || echo '{}' > release-times.json
RUN npm run build

# ---------- runner ----------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# Next.js standalone 출력: .next/standalone 에 독립 server.js + 최소 node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# What's New 가 런타임에 process.cwd()/CHANGELOG.md 를 읽으므로 standalone 이미지에 포함.
COPY --from=builder --chown=nextjs:nodejs /app/CHANGELOG.md ./CHANGELOG.md
# 버전별 릴리스 시각 맵(런타임에 changelog.ts 가 읽음). builder 에서 항상 생성됨.
COPY --from=builder --chown=nextjs:nodejs /app/release-times.json ./release-times.json

USER nextjs
EXPOSE 3000

# 헬스체크: 서버가 실제로 응답하는지 확인(hang 감지). 무응답이면 timeout 으로 실패 처리.
# 3회 연속 실패(~60s) 시 podman 이 unhealthy 표시 → deploy 의 --health-on-failure=kill +
# --restart=always 조합으로 컨테이너를 kill·자동 재기동(수동 재배포 없이 복구).
# node:20 은 global fetch 내장 → curl/wget 의존 없이 검사. HOSTNAME override 무관하게 loopback 접근.
HEALTHCHECK --interval=20s --timeout=8s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
