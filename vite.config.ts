import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";

const root = __dirname;

function readOrEmpty(file: string): string {
  try {
    return fs.readFileSync(path.resolve(root, file), "utf-8");
  } catch {
    return "";
  }
}

export default defineConfig(({ command, mode }) => {
  const isBuild = command === "build";
  // .env / .env.local / .env.[mode] + 셸 환경변수(Docker ARG→ENV) 에서 읽는다.
  const env = loadEnv(mode, root, ["NEXT_PUBLIC_", "DEV_API_PROXY"]);
  const pkg = JSON.parse(readOrEmpty("package.json")) as { version: string };

  // 코드가 쓰는 `process.env.NEXT_PUBLIC_*` 리터럴을 빌드 시점 값으로 치환한다.
  const publicEnv: Record<string, string | undefined> = {
    NEXT_PUBLIC_API_BASE_URL: env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    // 빌드(=배포) 시각. What's New 최신 항목의 시각 표기용. 빌드 시 1회 고정.
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  };
  const define: Record<string, string> = {
    // What's New: CHANGELOG.md 와 CI 가 만든 release-times.json(없으면 빈 문자열)을 번들에 포함.
    __CHANGELOG_RAW__: JSON.stringify(readOrEmpty("CHANGELOG.md")),
    __RELEASE_TIMES_RAW__: JSON.stringify(readOrEmpty("release-times.json")),
  };
  for (const [key, value] of Object.entries(publicEnv)) {
    define[`process.env.${key}`] = value === undefined ? "undefined" : JSON.stringify(value);
  }

  return {
    plugins: [
      react({
        // React Compiler 는 Babel 플러그인이라 dev 에서 켜면 모든 파일을 Babel 로 처리해
        // dev 서버가 느려진다. prod build 에서만 켠다.
        babel: { plugins: isBuild ? ["babel-plugin-react-compiler"] : [] },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(root, "src"),
        // pdfjs-dist 의 optional Node `canvas` import 를 빈 모듈로 대체.
        canvas: path.resolve(root, "src/lib/empty-stub.js"),
      },
    },
    define,
    server: {
      port: 3000,
      // 로컬 dev 전용 API 프록시. FE·BE 출처가 달라 BE 의 SameSite=Lax·Secure 인증 쿠키가
      // cross-site 로 차단되므로, 브라우저는 FE 출처(/api/*)만 호출하고 여기서 BE 로 중계한다.
      // `.env.local` 에 DEV_API_PROXY=1 일 때만 켠다. 대상 기본값은 **dev** BE
      // (운영을 기본값으로 두면 로컬 개발로 운영 데이터를 바꾸게 된다 — 2026-08-10 실제 발생).
      proxy: env.DEV_API_PROXY
        ? {
            "/api": {
              target: env.DEV_API_PROXY_TARGET ?? "https://dev-airdeck.across-system.kr",
              changeOrigin: true,
              secure: false, // dev 전용: BE self-signed 인증서 수용
            },
          }
        : undefined,
    },
    preview: { port: 3000 },
  };
});
