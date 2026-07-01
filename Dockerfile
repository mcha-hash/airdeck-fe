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
# Next standalone(server.js)이 읽는 keepAlive. 미설정 시 Node 기본 5s 라 nginx upstream
# keepalive 보다 짧아 커넥션 재사용 레이스(간헐 502 "upstream prematurely closed") 유발 가능.
# nginx keepalive 보다 크게 잡아 닫는 주체를 프록시로 고정(효과는 nginx 가 upstream keepalive 켠 경우).
ENV KEEP_ALIVE_TIMEOUT=65000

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
CMD ["node", "server.js"]
