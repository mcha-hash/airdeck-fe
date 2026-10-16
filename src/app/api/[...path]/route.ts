// 로컬 dev 전용 API 프록시 (Route Handler).
//
// FE(192.168.0.7)·BE(dev-airdeck.across-system.kr) 가 서로 다른 출처라 BE 의 SameSite=Lax·Secure 인증 쿠키가
// cross-site 로 차단된다. 브라우저가 FE 출처(/api/*)만 호출하게 하고 여기서 BE 로 중계하면
// 쿠키가 FE 출처의 first-party 가 되어 정상 동작한다.
//
// next.config 의 rewrites 는 self-signed BE 인증서를 우회할 수 없어(undici 가
// NODE_TLS_REJECT_UNAUTHORIZED 을 무시 → DEPTH_ZERO_SELF_SIGNED_CERT) Node 내장 https 로
// rejectUnauthorized:false 를 직접 지정해 중계한다.
//
// DEV_API_PROXY 가 없으면(Vercel 등 배포) 404 → 배포 무영향. .env.local 에서만 켠다.

import type { NextRequest } from "next/server";
import http from "node:http";
import https from "node:https";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 기본값은 **dev** 를 가리킨다. 운영을 기본값으로 두면 DEV_API_PROXY_TARGET 을 깜빡한 사람이
// 로컬 개발로 운영 데이터를 직접 변경하게 된다(2026-08-10 실제 발생). 운영 BE 를 봐야 할 때만
// .env.local 에서 명시적으로 덮어쓴다.
const TARGET = new URL(
  process.env.DEV_API_PROXY_TARGET ?? "https://dev-airdeck.across-system.kr",
);

// RFC 7230 hop-by-hop 헤더 — 프록시가 그대로 전달하면 안 됨.
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "proxy-authenticate",
  "proxy-authorization",
]);

async function handler(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  if (!process.env.DEV_API_PROXY) {
    return new Response("Not found", { status: 404 });
  }

  const { path } = await ctx.params;
  const targetPath = `/api/${path.join("/")}${req.nextUrl.search}`;

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const bodyBuf = hasBody ? Buffer.from(await req.arrayBuffer()) : undefined;

  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    if (key === "host" || HOP_BY_HOP.has(key)) return;
    headers[key] = value;
  });

  const client = TARGET.protocol === "http:" ? http : https;

  return new Promise<Response>((resolve, reject) => {
    const upstream = client.request(
      {
        protocol: TARGET.protocol,
        hostname: TARGET.hostname,
        port: TARGET.port,
        path: targetPath,
        method: req.method,
        headers,
        rejectUnauthorized: false, // dev 전용: BE self-signed 인증서 수용
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const resHeaders = new Headers();
          for (const [key, value] of Object.entries(res.headers)) {
            if (value === undefined || HOP_BY_HOP.has(key)) continue;
            if (key === "set-cookie") {
              for (const c of value as string[]) resHeaders.append("set-cookie", c);
            } else {
              resHeaders.set(key, Array.isArray(value) ? value.join(", ") : value);
            }
          }
          resolve(
            new Response(chunks.length ? Buffer.concat(chunks) : null, {
              status: res.statusCode ?? 502,
              headers: resHeaders,
            }),
          );
        });
      },
    );
    upstream.on("error", reject);
    if (bodyBuf) upstream.write(bodyBuf);
    upstream.end();
  });
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const HEAD = handler;
export const OPTIONS = handler;
